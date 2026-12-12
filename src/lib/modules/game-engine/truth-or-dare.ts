import { getSupabaseAdminClient } from "@/lib/supabase/server";
import type { PlayerSession } from "@/lib/modules/players/session";
import {
  getTargetIntensityForRound,
  pickRandomUnusedPrompt,
} from "@/lib/modules/prompts/service";
import {
  getAuthorizedRoomWithShared,
  RoomServiceError,
  verifyRoomMembership,
} from "@/lib/modules/rooms/service";
import { awardPoints, POINTS_PER_COMPLETION } from "@/lib/modules/scoring/service";
import type {
  RoundRow,
  SanitizedRoomState,
  SharedSanitizedRoomState,
  SubmissionRow,
} from "@/lib/supabase/types";

function getExpiryIso(): string {
  const hours = Number(process.env.ROOM_EXPIRY_HOURS ?? "2");
  const ms = (Number.isFinite(hours) && hours > 0 ? hours : 2) * 3600 * 1000;
  return new Date(Date.now() + ms).toISOString();
}

export interface RoomActionResult {
  state: SanitizedRoomState;
  sharedState: SharedSanitizedRoomState;
}

/**
 * Active player chooses 'truth' or 'dare' for the current pending round.
 */
export async function chooseTruthOrDare(
  session: PlayerSession,
  choice: "truth" | "dare",
): Promise<RoomActionResult> {
  const admin = getSupabaseAdminClient();
  const { room, me } = await verifyRoomMembership(session);

  if (room.status !== "playing" || room.selected_mode !== "truth_or_dare") {
    throw new RoomServiceError(
      "Room is not in an active Truth or Dare match.",
      409,
    );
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
    return getAuthorizedRoomWithShared(session);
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

  const [roundUpdateRes] = await Promise.all([
    admin
      .from("rounds")
      .update({
        prompt_id: prompt.id,
        status: "active",
      })
      .eq("id", round.id),
    admin.from("rooms").update({ expires_at: getExpiryIso() }).eq("id", room.id),
  ]);

  if (roundUpdateRes.error) {
    throw new RoomServiceError("Failed to assign prompt.", 500);
  }

  return getAuthorizedRoomWithShared(session);
}

/**
 * Resolves the active Truth or Dare turn with parallelized DB writes.
 */
export async function resolveTruthOrDareTurn(
  session: PlayerSession,
  action: "complete" | "confirm" | "skip",
): Promise<RoomActionResult> {
  const admin = getSupabaseAdminClient();
  const { room, me } = await verifyRoomMembership(session);

  if (room.status !== "playing" || room.selected_mode !== "truth_or_dare") {
    throw new RoomServiceError(
      "Room is not in an active Truth or Dare match.",
      409,
    );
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
    return getAuthorizedRoomWithShared(session);
  }

  const activePlayerId = round.active_player_id;
  if (!activePlayerId) {
    throw new RoomServiceError("Active player not set for this round.", 500);
  }

  if (action === "skip") {
    await Promise.all([
      admin.from("submissions").upsert(
        {
          round_id: round.id,
          player_id: activePlayerId,
          status: "skipped",
        },
        { onConflict: "round_id,player_id" },
      ),
      admin
        .from("rounds")
        .update({ status: "skipped", revealed_at: new Date().toISOString() })
        .eq("id", round.id),
      admin
        .from("rooms")
        .update({ expires_at: getExpiryIso() })
        .eq("id", room.id),
    ]);
    return getAuthorizedRoomWithShared(session);
  }

  if (round.status !== "active" || !round.prompt_id) {
    throw new RoomServiceError("Choose Truth or Dare first.", 409);
  }

  if (action === "complete") {
    if (me.id !== activePlayerId) {
      throw new RoomServiceError(
        "Only the active player can mark complete.",
        403,
      );
    }

    const requireConfirmation = room.settings.requirePartnerConfirmation ?? true;

    if (!requireConfirmation) {
      await Promise.all([
        admin.from("submissions").upsert(
          {
            round_id: round.id,
            player_id: activePlayerId,
            status: "confirmed",
          },
          { onConflict: "round_id,player_id" },
        ),
        awardPoints({
          roomId: room.id,
          roundId: round.id,
          playerId: activePlayerId,
          points: POINTS_PER_COMPLETION,
          reason: "truth_dare_completed",
        }),
        admin
          .from("rounds")
          .update({ status: "completed", revealed_at: new Date().toISOString() })
          .eq("id", round.id),
        admin
          .from("rooms")
          .update({ expires_at: getExpiryIso() })
          .eq("id", room.id),
      ]);
    } else {
      await Promise.all([
        admin.from("submissions").upsert(
          {
            round_id: round.id,
            player_id: activePlayerId,
            status: "submitted",
          },
          { onConflict: "round_id,player_id" },
        ),
        admin
          .from("rooms")
          .update({ expires_at: getExpiryIso() })
          .eq("id", room.id),
      ]);
    }

    return getAuthorizedRoomWithShared(session);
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
    throw new RoomServiceError(
      "Waiting for active player to complete first.",
      409,
    );
  }

  await Promise.all([
    admin
      .from("submissions")
      .update({ status: "confirmed" })
      .eq("id", activeSubmission.id),
    awardPoints({
      roomId: room.id,
      roundId: round.id,
      playerId: activePlayerId,
      points: POINTS_PER_COMPLETION,
      reason: "truth_dare_completed",
    }),
    admin
      .from("rounds")
      .update({ status: "completed", revealed_at: new Date().toISOString() })
      .eq("id", round.id),
    admin.from("rooms").update({ expires_at: getExpiryIso() }).eq("id", room.id),
  ]);

  return getAuthorizedRoomWithShared(session);
}
