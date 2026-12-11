import { getSupabaseAdminClient } from "@/lib/supabase/server";
import type { PlayerSession } from "@/lib/modules/players/session";
import {
  getTargetIntensityForRound,
  pickRandomUnusedPrompt,
} from "@/lib/modules/prompts/service";
import {
  getAuthorizedRoomState,
  RoomServiceError,
  verifyRoomMembership,
} from "@/lib/modules/rooms/service";
import { awardPoints, POINTS_PER_COMPLETION } from "@/lib/modules/scoring/service";
import type {
  RoundRow,
  SanitizedRoomState,
  SubmissionRow,
} from "@/lib/supabase/types";

function getExpiryIso(): string {
  const hours = Number(process.env.ROOM_EXPIRY_HOURS ?? "2");
  const ms = (Number.isFinite(hours) && hours > 0 ? hours : 2) * 3600 * 1000;
  return new Date(Date.now() + ms).toISOString();
}

/**
 * Host-only: selects Truth or Dare and starts Round 1.
 * Requires both players present and Ready.
 */
export async function startTruthOrDareMatch(
  session: PlayerSession,
): Promise<SanitizedRoomState> {
  const admin = getSupabaseAdminClient();
  const { room, players, me } = await verifyRoomMembership(session);

  if (room.host_player_id !== me.id) {
    throw new RoomServiceError("Only the host can start the match.", 403);
  }
  if (players.length < 2) {
    throw new RoomServiceError("Both players must join before starting.", 409);
  }
  if (!players.every((p) => p.ready)) {
    throw new RoomServiceError("Both players must be Ready before starting.", 409);
  }
  if (room.status === "playing") {
    return getAuthorizedRoomState(session);
  }

  // Clear any prior rounds from an earlier match in this room
  await admin.from("rounds").delete().eq("room_id", room.id);

  const { error: roomErr } = await admin
    .from("rooms")
    .update({
      status: "playing",
      selected_mode: "truth_or_dare",
      current_round: 1,
      expires_at: getExpiryIso(),
    })
    .eq("id", room.id);

  if (roomErr) {
    throw new RoomServiceError("Failed to start match.", 500);
  }

  const { error: roundErr } = await admin.from("rounds").insert({
    room_id: room.id,
    round_number: 1,
    mode: "truth_or_dare",
    status: "pending",
    active_player_id: me.id,
  });

  if (roundErr) {
    throw new RoomServiceError("Failed to initialize Round 1.", 500);
  }

  return getAuthorizedRoomState(session);
}

/**
 * Active player chooses 'truth' or 'dare' for the current pending round.
 */
export async function chooseTruthOrDare(
  session: PlayerSession,
  choice: "truth" | "dare",
): Promise<SanitizedRoomState> {
  const admin = getSupabaseAdminClient();
  const { room, me } = await verifyRoomMembership(session);

  if (room.status !== "playing" || room.selected_mode !== "truth_or_dare") {
    throw new RoomServiceError("Room is not in an active Truth or Dare match.", 409);
  }

  const { data: round, error: roundErr } = await admin
    .from("rounds")
    .select("*")
    .eq("room_id", room.id)
    .eq("round_number", room.current_round)
    .single<RoundRow>();

  if (roundErr || !round) {
    throw new RoomServiceError("Current round not found.", 404);
  }
  if (round.active_player_id !== me.id) {
    throw new RoomServiceError("Wait for your partner to choose.", 403);
  }
  if (round.status !== "pending" || round.prompt_id !== null) {
    return getAuthorizedRoomState(session);
  }

  const targetIntensity = getTargetIntensityForRound(
    round.round_number,
    room.settings.rounds,
  );
  const distanceFriendlyOnly = room.settings.play_style === "long_distance";

  const prompt = await pickRandomUnusedPrompt({
    roomId: room.id,
    mode: "truth_or_dare",
    category: choice,
    targetIntensity,
    distanceFriendlyOnly,
  });

  if (!prompt) {
    throw new RoomServiceError(
      "No prompts available. Run npm run seed:prompts first.",
      500,
    );
  }

  const { error: updateErr } = await admin
    .from("rounds")
    .update({
      prompt_id: prompt.id,
      status: "active",
    })
    .eq("id", round.id);

  if (updateErr) {
    throw new RoomServiceError("Failed to assign prompt.", 500);
  }

  await admin
    .from("rooms")
    .update({ expires_at: getExpiryIso() })
    .eq("id", room.id);

  return getAuthorizedRoomState(session);
}

/**
 * Resolves the active Truth or Dare turn:
 * - 'complete': active player marks challenge complete (awaits partner confirm if required)
 * - 'confirm': partner confirms completion and awards +10 points
 * - 'skip': skips with zero penalty (always allowed)
 */
export async function resolveTruthOrDareTurn(
  session: PlayerSession,
  action: "complete" | "confirm" | "skip",
): Promise<SanitizedRoomState> {
  const admin = getSupabaseAdminClient();
  const { room, me } = await verifyRoomMembership(session);

  if (room.status !== "playing" || room.selected_mode !== "truth_or_dare") {
    throw new RoomServiceError("Room is not in an active Truth or Dare match.", 409);
  }

  const { data: round, error: roundErr } = await admin
    .from("rounds")
    .select("*")
    .eq("room_id", room.id)
    .eq("round_number", room.current_round)
    .single<RoundRow>();

  if (roundErr || !round) {
    throw new RoomServiceError("Current round not found.", 404);
  }

  if (round.status === "completed" || round.status === "skipped") {
    return getAuthorizedRoomState(session);
  }

  const activePlayerId = round.active_player_id;
  if (!activePlayerId) {
    throw new RoomServiceError("Active player not set for this round.", 500);
  }

  if (action === "skip") {
    await admin.from("submissions").upsert(
      {
        round_id: round.id,
        player_id: activePlayerId,
        status: "skipped",
      },
      { onConflict: "round_id,player_id" },
    );
    await admin
      .from("rounds")
      .update({ status: "skipped", revealed_at: new Date().toISOString() })
      .eq("id", round.id);
    await admin
      .from("rooms")
      .update({ expires_at: getExpiryIso() })
      .eq("id", room.id);
    return getAuthorizedRoomState(session);
  }

  if (round.status !== "active" || !round.prompt_id) {
    throw new RoomServiceError("Choose Truth or Dare first.", 409);
  }

  if (action === "complete") {
    if (me.id !== activePlayerId) {
      throw new RoomServiceError("Only the active player can mark complete.", 403);
    }

    const requireConfirmation = room.settings.requirePartnerConfirmation ?? true;

    if (!requireConfirmation) {
      await admin.from("submissions").upsert(
        {
          round_id: round.id,
          player_id: activePlayerId,
          status: "confirmed",
        },
        { onConflict: "round_id,player_id" },
      );
      await awardPoints({
        roomId: room.id,
        roundId: round.id,
        playerId: activePlayerId,
        points: POINTS_PER_COMPLETION,
        reason: "truth_dare_completed",
      });
      await admin
        .from("rounds")
        .update({ status: "completed", revealed_at: new Date().toISOString() })
        .eq("id", round.id);
    } else {
      await admin.from("submissions").upsert(
        {
          round_id: round.id,
          player_id: activePlayerId,
          status: "submitted",
        },
        { onConflict: "round_id,player_id" },
      );
    }

    await admin
      .from("rooms")
      .update({ expires_at: getExpiryIso() })
      .eq("id", room.id);
    return getAuthorizedRoomState(session);
  }

  // action === "confirm"
  if (me.id === activePlayerId) {
    throw new RoomServiceError("Your partner must confirm completion.", 403);
  }

  const { data: activeSubmission } = await admin
    .from("submissions")
    .select("*")
    .eq("round_id", round.id)
    .eq("player_id", activePlayerId)
    .maybeSingle<SubmissionRow>();

  if (!activeSubmission || activeSubmission.status !== "submitted") {
    throw new RoomServiceError("Waiting for active player to complete first.", 409);
  }

  await admin
    .from("submissions")
    .update({ status: "confirmed" })
    .eq("id", activeSubmission.id);

  await awardPoints({
    roomId: room.id,
    roundId: round.id,
    playerId: activePlayerId,
    points: POINTS_PER_COMPLETION,
    reason: "truth_dare_completed",
  });

  await admin
    .from("rounds")
    .update({ status: "completed", revealed_at: new Date().toISOString() })
    .eq("id", round.id);

  await admin
    .from("rooms")
    .update({ expires_at: getExpiryIso() })
    .eq("id", room.id);

  return getAuthorizedRoomState(session);
}

/**
 * Advances to the next alternating round or marks the match complete after the final round.
 */
export async function advanceTruthOrDareRound(
  session: PlayerSession,
): Promise<SanitizedRoomState> {
  const admin = getSupabaseAdminClient();
  const { room, players } = await verifyRoomMembership(session);

  if (room.status === "completed") {
    return getAuthorizedRoomState(session);
  }
  if (room.status !== "playing") {
    throw new RoomServiceError("Match is not active.", 409);
  }

  const { data: currentRound } = await admin
    .from("rounds")
    .select("*")
    .eq("room_id", room.id)
    .eq("round_number", room.current_round)
    .single<RoundRow>();

  if (
    !currentRound ||
    (currentRound.status !== "completed" && currentRound.status !== "skipped")
  ) {
    throw new RoomServiceError("Current turn is not resolved yet.", 409);
  }

  if (room.current_round >= room.settings.rounds) {
    await admin
      .from("rooms")
      .update({ status: "completed", expires_at: getExpiryIso() })
      .eq("id", room.id);
    return getAuthorizedRoomState(session);
  }

  const nextRoundNumber = room.current_round + 1;
  const otherPlayer = players.find(
    (p) => p.id !== currentRound.active_player_id,
  );
  const nextActivePlayerId = otherPlayer?.id ?? currentRound.active_player_id;

  await admin
    .from("rooms")
    .update({ current_round: nextRoundNumber, expires_at: getExpiryIso() })
    .eq("id", room.id);

  await admin.from("rounds").upsert(
    {
      room_id: room.id,
      round_number: nextRoundNumber,
      mode: "truth_or_dare",
      status: "pending",
      active_player_id: nextActivePlayerId,
    },
    { onConflict: "room_id,round_number", ignoreDuplicates: true },
  );

  return getAuthorizedRoomState(session);
}

/**
 * Post-match actions from Results screen: rematch same mode or return to mode selection.
 */
export async function handlePostMatchAction(
  session: PlayerSession,
  action: "rematch" | "change_mode",
): Promise<SanitizedRoomState> {
  const admin = getSupabaseAdminClient();
  const { room, players } = await verifyRoomMembership(session);

  if (players.length < 2) {
    throw new RoomServiceError("Partner has left the room.", 409);
  }

  await admin.from("rounds").delete().eq("room_id", room.id);

  if (action === "change_mode") {
    await admin
      .from("rooms")
      .update({
        status: "lobby",
        selected_mode: null,
        current_round: 0,
        expires_at: getExpiryIso(),
      })
      .eq("id", room.id);

    return getAuthorizedRoomState(session);
  }

  // Rematch in Truth or Dare
  const starterId = room.host_player_id ?? players[0]?.id ?? null;
  await admin
    .from("rooms")
    .update({
      status: "playing",
      selected_mode: "truth_or_dare",
      current_round: 1,
      expires_at: getExpiryIso(),
    })
    .eq("id", room.id);

  await admin.from("rounds").insert({
    room_id: room.id,
    round_number: 1,
    mode: "truth_or_dare",
    status: "pending",
    active_player_id: starterId,
  });

  return getAuthorizedRoomState(session);
}
