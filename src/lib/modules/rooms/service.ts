import crypto from "node:crypto";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import type {
  MatchSummary,
  PlayerRow,
  PlayStyle,
  PublicPlayer,
  QuestionRow,
  RoomRow,
  RoomSettings,
  RoundCount,
  RoundRow,
  SanitizedActiveRound,
  SanitizedRoomState,
  ScoreEventRow,
  SharedSanitizedRoomState,
  SubmissionRow,
} from "@/lib/supabase/types";
import type { PlayerSession } from "@/lib/modules/players/session";
import { getRoomScores } from "@/lib/modules/scoring/service";
import { purgeExpiredRooms } from "./cleanup";
import { generateRoomCode, normalizeRoomCode } from "./code";
import { projectSharedStateForPlayer } from "./projection";

export class RoomServiceError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function getExpiryIso(): string {
  const hours = Number(process.env.ROOM_EXPIRY_HOURS ?? "2");
  const ms = (Number.isFinite(hours) && hours > 0 ? hours : 2) * 3600 * 1000;
  return new Date(Date.now() + ms).toISOString();
}

function toPublicPlayer(
  player: PlayerRow,
  hostPlayerId: string | null,
): PublicPlayer {
  return {
    id: player.id,
    nickname: player.nickname,
    avatar_key: player.avatar_key,
    ready: player.ready,
    is_host: player.id === hostPlayerId,
    connected_at: player.connected_at,
    last_seen_at: player.last_seen_at,
  };
}

function extractChoiceIndex(
  payload: Record<string, unknown> | null,
): number | null {
  if (!payload) return null;
  const val = payload.choice_index;
  return typeof val === "number" && Number.isInteger(val) ? val : null;
}

/**
 * Builds a Broadcast-safe room state for both players in a room.
 * Parallelizes independent Supabase queries with Promise.all.
 * Strictly omits unrevealed answer_payloads and individual After Dark preferred tiers.
 */
export async function buildSharedSanitizedState(
  room: RoomRow,
  players: PlayerRow[],
): Promise<{
  sharedState: SharedSanitizedRoomState;
  choicesByPlayer: Record<string, number | null>;
}> {
  const admin = getSupabaseAdminClient();
  const playerIds = players.map((p) => p.id);
  const publicPlayers = players.map((p) =>
    toPublicPlayer(p, room.host_player_id),
  );

  let activeRound: SharedSanitizedRoomState["activeRound"] = null;
  let matchSummary: MatchSummary | null = null;
  let scores: Record<string, number> = {};
  const choicesByPlayer: Record<string, number | null> = {};

  if (room.status === "playing" && room.current_round > 0) {
    const [scoresResult, roundResult] = await Promise.all([
      getRoomScores(room.id, playerIds),
      admin
        .from("rounds")
        .select("*")
        .eq("room_id", room.id)
        .eq("round_number", room.current_round)
        .maybeSingle<RoundRow>(),
    ]);
    scores = scoresResult;
    const round = roundResult.data;

    if (round) {
      const [questionResult, subsResult, scoreEventsResult] = await Promise.all([
        round.prompt_id
          ? admin
              .from("questions")
              .select("id, category, prompt_text, answer_type, options, intensity")
              .eq("id", round.prompt_id)
              .maybeSingle<
                Pick<
                  QuestionRow,
                  | "id"
                  | "category"
                  | "prompt_text"
                  | "answer_type"
                  | "options"
                  | "intensity"
                >
              >()
          : Promise.resolve({ data: null }),
        admin
          .from("submissions")
          .select("*")
          .eq("round_id", round.id)
          .returns<SubmissionRow[]>(),
        round.status === "revealed"
          ? admin
              .from("score_events")
              .select("player_id, points")
              .eq("round_id", round.id)
              .returns<Pick<ScoreEventRow, "player_id" | "points">[]>()
          : Promise.resolve({ data: [] as Pick<ScoreEventRow, "player_id" | "points">[] }),
      ]);

      const prompt: SanitizedActiveRound["prompt"] = questionResult.data ?? null;
      const subs = subsResult.data ?? [];

      let activeSubmissionStatus: SanitizedActiveRound["active_submission_status"] =
        "none";
      if (round.active_player_id) {
        const activeSub = subs.find(
          (s) => s.player_id === round.active_player_id,
        );
        if (activeSub) {
          if (
            activeSub.status === "submitted" ||
            activeSub.status === "confirmed" ||
            activeSub.status === "skipped"
          ) {
            activeSubmissionStatus = activeSub.status;
          } else if (activeSub.status === "completed") {
            activeSubmissionStatus = "confirmed";
          }
        }
      }

      const submittedPlayerIds = subs
        .filter((s) => s.status === "submitted")
        .map((s) => s.player_id);

      for (const s of subs) {
        choicesByPlayer[s.player_id] = extractChoiceIndex(s.answer_payload);
      }

      let reveal: NonNullable<
        SharedSanitizedRoomState["activeRound"]
      >["reveal"] = null;

      if (round.status === "revealed") {
        const choices: Record<string, number> = {};
        for (const sub of subs) {
          const idx = extractChoiceIndex(sub.answer_payload);
          if (idx !== null) {
            choices[sub.player_id] = idx;
          }
        }

        const vals = Object.values(choices);
        const isMatch = vals.length >= 2 && vals[0] === vals[1];

        const pointsAwardedByPlayer: Record<string, number> = {};
        for (const ev of scoreEventsResult.data ?? []) {
          pointsAwardedByPlayer[ev.player_id] =
            (pointsAwardedByPlayer[ev.player_id] ?? 0) + ev.points;
        }

        reveal = {
          choices,
          isMatch,
          pointsAwardedByPlayer,
        };
      }

      activeRound = {
        id: round.id,
        round_number: round.round_number,
        mode: round.mode,
        status: round.status,
        active_player_id: round.active_player_id,
        prompt,
        active_submission_status: activeSubmissionStatus,
        submittedPlayerIds,
        reveal,
      };
    }
  } else if (room.status === "completed") {
    const [scoresResult, allRoundsResult, scoredRoundsResult] =
      await Promise.all([
        getRoomScores(room.id, playerIds),
        admin
          .from("rounds")
          .select("id, status")
          .eq("room_id", room.id)
          .returns<Pick<RoundRow, "id" | "status">[]>(),
        admin
          .from("score_events")
          .select("round_id")
          .eq("room_id", room.id)
          .returns<Pick<ScoreEventRow, "round_id">[]>(),
      ]);

    scores = scoresResult;
    const roundsList = allRoundsResult.data ?? [];
    const matchedRoundIds = new Set(
      (scoredRoundsResult.data ?? []).map((s) => s.round_id),
    );

    matchSummary = {
      roundsPlayed: roundsList.length,
      completedCount: roundsList.filter(
        (r) => r.status === "completed" || r.status === "revealed",
      ).length,
      skippedCount: roundsList.filter((r) => r.status === "skipped").length,
      matchedCount: matchedRoundIds.size,
    };
  } else {
    scores = await getRoomScores(room.id, playerIds);
  }

  const afterDark =
    room.selected_mode === "after_dark"
      ? {
          consentedPlayerIds: players
            .filter(
              (p) =>
                p.age_confirmed &&
                p.after_dark_opt_in &&
                Boolean(p.after_dark_tier),
            )
            .map((p) => p.id),
          agreedTier: room.settings.after_dark_tier ?? null,
        }
      : null;

  return {
    sharedState: {
      room: {
        id: room.id,
        code: room.code,
        status: room.status,
        host_player_id: room.host_player_id,
        selected_mode: room.selected_mode,
        current_round: room.current_round,
        settings: room.settings,
        expires_at: room.expires_at,
      },
      players: publicPlayers,
      scores,
      activeRound,
      matchSummary,
      afterDark,
    },
    choicesByPlayer,
  };
}

/**
 * Fetches and builds the Broadcast-safe room state for a given roomId.
 */
export async function getSharedSanitizedRoomState(
  roomId: string,
): Promise<SharedSanitizedRoomState | null> {
  const admin = getSupabaseAdminClient();
  const [roomRes, playersRes] = await Promise.all([
    admin
      .from("rooms")
      .select("*")
      .eq("id", roomId)
      .neq("status", "closed")
      .maybeSingle<RoomRow>(),
    admin
      .from("players")
      .select("*")
      .eq("room_id", roomId)
      .order("connected_at", { ascending: true })
      .returns<PlayerRow[]>(),
  ]);

  if (!roomRes.data || !playersRes.data) return null;
  const { sharedState } = await buildSharedSanitizedState(
    roomRes.data,
    playersRes.data,
  );
  return sharedState;
}

export async function buildPlayerAndSharedState(
  room: RoomRow,
  players: PlayerRow[],
  meId: string,
): Promise<{
  state: SanitizedRoomState;
  sharedState: SharedSanitizedRoomState;
}> {
  const { sharedState, choicesByPlayer } = await buildSharedSanitizedState(
    room,
    players,
  );
  const projected = projectSharedStateForPlayer(
    sharedState,
    meId,
    choicesByPlayer[meId] ?? null,
    sharedState.activeRound?.id ?? null,
  );
  if (!projected) {
    throw new RoomServiceError("Player session is no longer active.", 401);
  }
  return { state: projected, sharedState };
}

export async function createRoom(input: {
  nickname: string;
  avatarKey: string;
  playStyle: PlayStyle;
}): Promise<{
  state: SanitizedRoomState;
  sharedState: SharedSanitizedRoomState;
  session: PlayerSession;
}> {
  const nickname = input.nickname.trim();
  if (!nickname || nickname.length > 20) {
    throw new RoomServiceError("Nickname must be between 1 and 20 characters.");
  }
  if (!input.avatarKey) {
    throw new RoomServiceError("Please select an avatar.");
  }

  const admin = getSupabaseAdminClient();
  void purgeExpiredRooms();
  const settings: RoomSettings = {
    rounds: 10,
    play_style: input.playStyle,
    requirePartnerConfirmation: true,
  };

  let createdRoom: RoomRow | null = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = generateRoomCode();
    const { data, error } = await admin
      .from("rooms")
      .insert({
        code,
        status: "lobby",
        settings,
        expires_at: getExpiryIso(),
      })
      .select("*")
      .single<RoomRow>();

    if (!error && data) {
      createdRoom = data;
      break;
    }
    if (error && error.code !== "23505") {
      throw new RoomServiceError("Failed to create room.", 500);
    }
  }

  if (!createdRoom) {
    throw new RoomServiceError(
      "Could not generate a unique room code. Please try again.",
      500,
    );
  }

  const sessionId = crypto.randomUUID();
  const { data: hostPlayer, error: playerErr } = await admin
    .from("players")
    .insert({
      room_id: createdRoom.id,
      session_id: sessionId,
      nickname,
      avatar_key: input.avatarKey,
      ready: false,
    })
    .select("*")
    .single<PlayerRow>();

  if (playerErr || !hostPlayer) {
    await admin.from("rooms").delete().eq("id", createdRoom.id);
    throw new RoomServiceError("Failed to create host player.", 500);
  }

  const { data: updatedRoom, error: hostLinkErr } = await admin
    .from("rooms")
    .update({ host_player_id: hostPlayer.id })
    .eq("id", createdRoom.id)
    .select("*")
    .single<RoomRow>();

  if (hostLinkErr || !updatedRoom) {
    throw new RoomServiceError("Failed to finalize room host.", 500);
  }

  const session: PlayerSession = {
    room_id: updatedRoom.id,
    player_id: hostPlayer.id,
    session_id: sessionId,
  };

  const { state, sharedState } = await buildPlayerAndSharedState(
    updatedRoom,
    [hostPlayer],
    hostPlayer.id,
  );
  return { state, sharedState, session };
}

export async function joinRoom(input: {
  code: string;
  nickname: string;
  avatarKey: string;
}): Promise<{
  state: SanitizedRoomState;
  sharedState: SharedSanitizedRoomState;
  session: PlayerSession;
}> {
  const code = normalizeRoomCode(input.code);
  const nickname = input.nickname.trim();

  if (code.length !== 6) {
    throw new RoomServiceError("Enter the 6-character room code.");
  }
  if (!nickname || nickname.length > 20) {
    throw new RoomServiceError("Nickname must be between 1 and 20 characters.");
  }
  if (!input.avatarKey) {
    throw new RoomServiceError("Please select an avatar.");
  }

  const admin = getSupabaseAdminClient();
  const { data: room, error: roomErr } = await admin
    .from("rooms")
    .select("*")
    .eq("code", code)
    .neq("status", "closed")
    .maybeSingle<RoomRow>();

  if (roomErr) {
    throw new RoomServiceError("Unable to look up room.", 500);
  }
  if (!room) {
    throw new RoomServiceError("Room not found or expired.", 404);
  }

  if (new Date(room.expires_at).getTime() <= Date.now()) {
    await admin.from("rooms").update({ status: "closed" }).eq("id", room.id);
    throw new RoomServiceError("Room not found or expired.", 404);
  }

  if (room.status !== "lobby") {
    throw new RoomServiceError("This match has already started.", 409);
  }

  const { data: existingPlayers, error: playersErr } = await admin
    .from("players")
    .select("*")
    .eq("room_id", room.id)
    .returns<PlayerRow[]>();

  if (playersErr || !existingPlayers) {
    throw new RoomServiceError("Unable to verify room capacity.", 500);
  }

  if (existingPlayers.length >= 2) {
    throw new RoomServiceError("This room is already full (2/2 players).", 409);
  }

  const sessionId = crypto.randomUUID();
  const [insertRes, refreshedRoomRes] = await Promise.all([
    admin
      .from("players")
      .insert({
        room_id: room.id,
        session_id: sessionId,
        nickname,
        avatar_key: input.avatarKey,
        ready: false,
      })
      .select("*")
      .single<PlayerRow>(),
    admin
      .from("rooms")
      .update({ expires_at: getExpiryIso() })
      .eq("id", room.id)
      .select("*")
      .single<RoomRow>(),
  ]);

  if (insertRes.error || !insertRes.data) {
    throw new RoomServiceError("Failed to join room.", 500);
  }

  const joinedPlayer = insertRes.data;
  const finalRoom = refreshedRoomRes.data ?? room;
  const allPlayers = [...existingPlayers, joinedPlayer];

  const session: PlayerSession = {
    room_id: finalRoom.id,
    player_id: joinedPlayer.id,
    session_id: sessionId,
  };

  const { state, sharedState } = await buildPlayerAndSharedState(
    finalRoom,
    allPlayers,
    joinedPlayer.id,
  );
  return { state, sharedState, session };
}

export async function verifyRoomMembership(session: PlayerSession): Promise<{
  room: RoomRow;
  players: PlayerRow[];
  me: PlayerRow;
}> {
  const admin = getSupabaseAdminClient();

  const [roomRes, playersRes] = await Promise.all([
    admin
      .from("rooms")
      .select("*")
      .eq("id", session.room_id)
      .neq("status", "closed")
      .maybeSingle<RoomRow>(),
    admin
      .from("players")
      .select("*")
      .eq("room_id", session.room_id)
      .order("connected_at", { ascending: true })
      .returns<PlayerRow[]>(),
  ]);

  if (roomRes.error || !roomRes.data) {
    throw new RoomServiceError("Room not found or expired.", 404);
  }
  const room = roomRes.data;

  if (new Date(room.expires_at).getTime() <= Date.now()) {
    await admin.from("rooms").update({ status: "closed" }).eq("id", room.id);
    throw new RoomServiceError("Room expired.", 404);
  }

  if (playersRes.error || !playersRes.data) {
    throw new RoomServiceError("Failed to load room players.", 500);
  }
  const players = playersRes.data;

  const me = players.find(
    (p) => p.id === session.player_id && p.session_id === session.session_id,
  );
  if (!me) {
    throw new RoomServiceError("Unauthorized room session.", 401);
  }

  return { room, players, me };
}

export async function getAuthorizedRoomWithShared(
  session: PlayerSession,
): Promise<{
  state: SanitizedRoomState;
  sharedState: SharedSanitizedRoomState;
}> {
  const admin = getSupabaseAdminClient();
  const { room, players, me } = await verifyRoomMembership(session);
  const nowIso = new Date().toISOString();

  const [result] = await Promise.all([
    buildPlayerAndSharedState(room, players, me.id),
    admin.from("players").update({ last_seen_at: nowIso }).eq("id", me.id),
    admin.from("rooms").update({ expires_at: getExpiryIso() }).eq("id", room.id),
  ]);

  return result;
}

export async function getAuthorizedRoomState(
  session: PlayerSession,
): Promise<SanitizedRoomState> {
  const { state } = await getAuthorizedRoomWithShared(session);
  return state;
}

export async function setPlayerReady(
  session: PlayerSession,
  ready: boolean,
): Promise<{
  state: SanitizedRoomState;
  sharedState: SharedSanitizedRoomState;
}> {
  const admin = getSupabaseAdminClient();
  const { room, players, me } = await verifyRoomMembership(session);

  if (room.status !== "lobby") {
    throw new RoomServiceError(
      "Ready state can only be changed in the lobby.",
      409,
    );
  }

  const nowIso = new Date().toISOString();
  const [playerUpdateRes] = await Promise.all([
    admin
      .from("players")
      .update({ ready, last_seen_at: nowIso })
      .eq("id", me.id),
    admin.from("rooms").update({ expires_at: getExpiryIso() }).eq("id", room.id),
  ]);

  if (playerUpdateRes.error) {
    throw new RoomServiceError("Failed to update ready state.", 500);
  }

  const updatedPlayers = players.map((p) =>
    p.id === me.id ? { ...p, ready, last_seen_at: nowIso } : p,
  );
  return buildPlayerAndSharedState(room, updatedPlayers, me.id);
}

export async function updateRoomSettings(
  session: PlayerSession,
  patch: { rounds?: RoundCount; play_style?: PlayStyle },
): Promise<{
  state: SanitizedRoomState;
  sharedState: SharedSanitizedRoomState;
}> {
  const admin = getSupabaseAdminClient();
  const { room, players, me } = await verifyRoomMembership(session);

  if (room.host_player_id !== me.id) {
    throw new RoomServiceError("Only the host can update room settings.", 403);
  }

  const nextSettings: RoomSettings = { ...room.settings };
  if (patch.rounds !== undefined) {
    if (patch.rounds !== 5 && patch.rounds !== 10 && patch.rounds !== 15) {
      throw new RoomServiceError("Rounds must be 5, 10, or 15.");
    }
    nextSettings.rounds = patch.rounds;
  }
  if (patch.play_style !== undefined) {
    if (
      patch.play_style !== "same_room" &&
      patch.play_style !== "long_distance"
    ) {
      throw new RoomServiceError("Invalid play style.");
    }
    nextSettings.play_style = patch.play_style;
  }

  const { data: updatedRoom, error: updateErr } = await admin
    .from("rooms")
    .update({ settings: nextSettings, expires_at: getExpiryIso() })
    .eq("id", room.id)
    .select("*")
    .single<RoomRow>();

  if (updateErr || !updatedRoom) {
    throw new RoomServiceError("Failed to update room settings.", 500);
  }

  return buildPlayerAndSharedState(updatedRoom, players, me.id);
}

export async function leaveRoom(session: PlayerSession): Promise<{
  roomId: string;
  remainingPlayerId: string | null;
  sharedState: SharedSanitizedRoomState | null;
}> {
  const admin = getSupabaseAdminClient();
  const { room, players, me } = await verifyRoomMembership(session);

  await admin.from("players").delete().eq("id", me.id);

  const remaining = players.filter((p) => p.id !== me.id);
  if (remaining.length === 0) {
    await admin.from("rooms").update({ status: "closed" }).eq("id", room.id);
    return { roomId: room.id, remainingPlayerId: null, sharedState: null };
  }

  const nextHost = remaining[0];
  let updatedRoom = room;
  if (room.host_player_id === me.id && nextHost) {
    const { data } = await admin
      .from("rooms")
      .update({ host_player_id: nextHost.id })
      .eq("id", room.id)
      .select("*")
      .single<RoomRow>();
    if (data) updatedRoom = data;
  }

  const { sharedState } = await buildSharedSanitizedState(
    updatedRoom,
    remaining,
  );
  return {
    roomId: room.id,
    remainingPlayerId: nextHost?.id ?? null,
    sharedState,
  };
}
