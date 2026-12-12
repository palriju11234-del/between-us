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
import {
  advanceAfterDarkRound,
  enterAfterDarkGate,
} from "@/lib/modules/safety/after-dark";
import type {
  QuestionRow,
  RoundRow,
  SanitizedRoomState,
  SharedSanitizedRoomState,
} from "@/lib/supabase/types";

export type PlayableMode = "truth_or_dare" | "know_me" | "this_or_that";

export interface MatchActionResult {
  state: SanitizedRoomState;
  sharedState: SharedSanitizedRoomState;
}

function getExpiryIso(): string {
  const hours = Number(process.env.ROOM_EXPIRY_HOURS ?? "2");
  const ms = (Number.isFinite(hours) && hours > 0 ? hours : 2) * 3600 * 1000;
  return new Date(Date.now() + ms).toISOString();
}

async function createRoundForMode(params: {
  roomId: string;
  roundNumber: number;
  totalRounds: number;
  mode: PlayableMode;
  activePlayerId: string | null;
  distanceFriendlyOnly: boolean;
}): Promise<void> {
  const admin = getSupabaseAdminClient();

  if (params.mode === "truth_or_dare") {
    const { error } = await admin.from("rounds").upsert(
      {
        room_id: params.roomId,
        round_number: params.roundNumber,
        mode: "truth_or_dare",
        status: "pending",
        active_player_id: params.activePlayerId,
      },
      { onConflict: "room_id,round_number", ignoreDuplicates: true },
    );
    if (error) {
      throw new RoomServiceError(
        "Failed to initialize Truth or Dare round.",
        500,
      );
    }
    return;
  }

  const targetIntensity = getTargetIntensityForRound(
    params.roundNumber,
    params.totalRounds,
  );
  const prompt = await pickRandomUnusedPrompt({
    roomId: params.roomId,
    mode: params.mode,
    targetIntensity,
    distanceFriendlyOnly: params.distanceFriendlyOnly,
  });

  if (!prompt) {
    throw new RoomServiceError(
      "No prompts available. Run npm run seed:prompts first.",
      500,
    );
  }

  const { error } = await admin.from("rounds").upsert(
    {
      room_id: params.roomId,
      round_number: params.roundNumber,
      mode: params.mode,
      prompt_id: prompt.id,
      status: "active",
      active_player_id:
        params.mode === "know_me" ? params.activePlayerId : null,
    },
    { onConflict: "room_id,round_number", ignoreDuplicates: true },
  );

  if (error) {
    throw new RoomServiceError("Failed to create round.", 500);
  }
}

/**
 * Host-only: starts a match for Truth or Dare, Know Me, or This or That.
 */
export async function startMatch(
  session: PlayerSession,
  mode: PlayableMode,
): Promise<MatchActionResult> {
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
    return getAuthorizedRoomWithShared(session);
  }

  await admin.from("rounds").delete().eq("room_id", room.id);

  const [roomUpdateRes] = await Promise.all([
    admin
      .from("rooms")
      .update({
        status: "playing",
        selected_mode: mode,
        current_round: 1,
        expires_at: getExpiryIso(),
      })
      .eq("id", room.id),
    createRoundForMode({
      roomId: room.id,
      roundNumber: 1,
      totalRounds: room.settings.rounds,
      mode,
      activePlayerId: me.id,
      distanceFriendlyOnly: room.settings.play_style === "long_distance",
    }),
  ]);

  if (roomUpdateRes.error) {
    throw new RoomServiceError("Failed to start match.", 500);
  }

  return getAuthorizedRoomWithShared(session);
}

/**
 * Submits a private choice (or skip) for Know Me / This or That via atomic Postgres RPC.
 */
export async function submitSimultaneousChoice(
  session: PlayerSession,
  input: { choiceIndex?: number; skip?: boolean },
): Promise<MatchActionResult> {
  const admin = getSupabaseAdminClient();
  const { room, me } = await verifyRoomMembership(session);

  if (
    room.status !== "playing" ||
    (room.selected_mode !== "know_me" && room.selected_mode !== "this_or_that")
  ) {
    throw new RoomServiceError(
      "Room is not in an active simultaneous mode.",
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

  const isSkip = Boolean(input.skip);
  let choiceIndex: number | null = null;

  if (!isSkip) {
    if (
      typeof input.choiceIndex !== "number" ||
      !Number.isInteger(input.choiceIndex) ||
      input.choiceIndex < 0
    ) {
      throw new RoomServiceError("Please select an option.");
    }

    if (round.prompt_id) {
      const { data: q } = await admin
        .from("questions")
        .select("options")
        .eq("id", round.prompt_id)
        .maybeSingle<Pick<QuestionRow, "options">>();

      const optionsCount = q?.options?.length ?? 0;
      if (optionsCount > 0 && input.choiceIndex >= optionsCount) {
        throw new RoomServiceError("Selected option is out of range.");
      }
    }

    choiceIndex = input.choiceIndex;
  }

  const [rpcRes] = await Promise.all([
    admin.rpc("submit_simultaneous_answer", {
      p_room_id: room.id,
      p_round_id: round.id,
      p_player_id: me.id,
      p_choice_index: choiceIndex,
      p_skip: isSkip,
    }),
    admin.from("rooms").update({ expires_at: getExpiryIso() }).eq("id", room.id),
  ]);

  if (rpcRes.error) {
    throw new RoomServiceError(
      rpcRes.error.message || "Failed to record submission.",
      409,
    );
  }

  return getAuthorizedRoomWithShared(session);
}

/**
 * Advances to the next round (or completes the match) for all modes.
 */
export async function advanceMatchRound(
  session: PlayerSession,
): Promise<MatchActionResult> {
  const admin = getSupabaseAdminClient();
  const { room, players } = await verifyRoomMembership(session);

  if (room.status === "completed") {
    return getAuthorizedRoomWithShared(session);
  }
  if (room.status !== "playing" || !room.selected_mode) {
    throw new RoomServiceError("Match is not active.", 409);
  }
  if (room.selected_mode === "after_dark") {
    return advanceAfterDarkRound(session);
  }
  if (
    room.selected_mode !== "truth_or_dare" &&
    room.selected_mode !== "know_me" &&
    room.selected_mode !== "this_or_that"
  ) {
    throw new RoomServiceError("Unsupported mode.", 400);
  }

  const { data: currentRound } = await admin
    .from("rounds")
    .select("*")
    .eq("room_id", room.id)
    .eq("round_number", room.current_round)
    .single<RoundRow>();

  if (
    !currentRound ||
    (currentRound.status !== "completed" &&
      currentRound.status !== "skipped" &&
      currentRound.status !== "revealed")
  ) {
    throw new RoomServiceError("Current round is not resolved yet.", 409);
  }

  if (room.current_round >= room.settings.rounds) {
    await admin
      .from("rooms")
      .update({ status: "completed", expires_at: getExpiryIso() })
      .eq("id", room.id);
    return getAuthorizedRoomWithShared(session);
  }

  const nextRoundNumber = room.current_round + 1;
  const otherPlayer = players.find(
    (p) => p.id !== currentRound.active_player_id,
  );
  const nextActivePlayerId =
    otherPlayer?.id ?? currentRound.active_player_id ?? players[0]?.id ?? null;

  await Promise.all([
    admin
      .from("rooms")
      .update({ current_round: nextRoundNumber, expires_at: getExpiryIso() })
      .eq("id", room.id),
    createRoundForMode({
      roomId: room.id,
      roundNumber: nextRoundNumber,
      totalRounds: room.settings.rounds,
      mode: room.selected_mode,
      activePlayerId: nextActivePlayerId,
      distanceFriendlyOnly: room.settings.play_style === "long_distance",
    }),
  ]);

  return getAuthorizedRoomWithShared(session);
}

/**
 * Post-match actions from Results screen: rematch same mode or return to mode selection.
 */
export async function handleMatchPostAction(
  session: PlayerSession,
  action: "rematch" | "change_mode",
): Promise<MatchActionResult> {
  const admin = getSupabaseAdminClient();
  const { room, players } = await verifyRoomMembership(session);

  if (players.length < 2) {
    throw new RoomServiceError("Partner has left the room.", 409);
  }

  await admin.from("rounds").delete().eq("room_id", room.id);

  if (action === "change_mode" || !room.selected_mode) {
    await admin
      .from("rooms")
      .update({
        status: "lobby",
        selected_mode: null,
        current_round: 0,
        expires_at: getExpiryIso(),
      })
      .eq("id", room.id);

    return getAuthorizedRoomWithShared(session);
  }

  if (room.selected_mode === "after_dark") {
    return enterAfterDarkGate(session);
  }

  const mode =
    room.selected_mode === "know_me" || room.selected_mode === "this_or_that"
      ? room.selected_mode
      : "truth_or_dare";
  const starterId = room.host_player_id ?? players[0]?.id ?? null;

  await Promise.all([
    admin
      .from("rooms")
      .update({
        status: "playing",
        selected_mode: mode,
        current_round: 1,
        expires_at: getExpiryIso(),
      })
      .eq("id", room.id),
    createRoundForMode({
      roomId: room.id,
      roundNumber: 1,
      totalRounds: room.settings.rounds,
      mode,
      activePlayerId: starterId,
      distanceFriendlyOnly: room.settings.play_style === "long_distance",
    }),
  ]);

  return getAuthorizedRoomWithShared(session);
}
