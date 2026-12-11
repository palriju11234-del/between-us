import { getSupabaseAdminClient } from "@/lib/supabase/server";
import type { PlayerSession } from "@/lib/modules/players/session";
import { pickRandomUnusedPrompt } from "@/lib/modules/prompts/service";
import {
  getAuthorizedRoomState,
  RoomServiceError,
  verifyRoomMembership,
} from "@/lib/modules/rooms/service";
import { awardPoints, POINTS_PER_COMPLETION } from "@/lib/modules/scoring/service";
import type {
  AfterDarkTier,
  RoundRow,
  SanitizedRoomState,
  SubmissionRow,
} from "@/lib/supabase/types";

const TIER_TO_NUM: Record<AfterDarkTier, 1 | 2 | 3> = {
  temptation: 1,
  desire: 2,
  unfiltered: 3,
};

const NUM_TO_TIER: Record<1 | 2 | 3, AfterDarkTier> = {
  1: "temptation",
  2: "desire",
  3: "unfiltered",
};

export function parseTierNumber(val: unknown): 1 | 2 | 3 | null {
  if (val === 1 || val === "temptation") return 1;
  if (val === 2 || val === "desire") return 2;
  if (val === 3 || val === "unfiltered") return 3;
  return null;
}

function getExpiryIso(): string {
  const hours = Number(process.env.ROOM_EXPIRY_HOURS ?? "2");
  const ms = (Number.isFinite(hours) && hours > 0 ? hours : 2) * 3600 * 1000;
  return new Date(Date.now() + ms).toISOString();
}

async function createAfterDarkRound(params: {
  roomId: string;
  roundNumber: number;
  maxIntensity: 1 | 2 | 3;
  activePlayerId: string | null;
  distanceFriendlyOnly: boolean;
}): Promise<void> {
  const admin = getSupabaseAdminClient();
  const prompt = await pickRandomUnusedPrompt({
    roomId: params.roomId,
    mode: "after_dark",
    maxIntensity: params.maxIntensity,
    distanceFriendlyOnly: params.distanceFriendlyOnly,
  });

  if (!prompt) {
    throw new RoomServiceError(
      "No After Dark prompts available for this tier. Run npm run seed:prompts.",
      500,
    );
  }

  const { error } = await admin.from("rounds").upsert(
    {
      room_id: params.roomId,
      round_number: params.roundNumber,
      mode: "after_dark",
      prompt_id: prompt.id,
      status: "active",
      active_player_id: params.activePlayerId,
    },
    { onConflict: "room_id,round_number", ignoreDuplicates: true },
  );

  if (error) {
    throw new RoomServiceError("Failed to create After Dark round.", 500);
  }
}

/**
 * Host-only: enters the After Dark 18+ Consent Gate (current_round = 0).
 * Resets both players' consent flags so each must opt in independently.
 */
export async function enterAfterDarkGate(
  session: PlayerSession,
): Promise<SanitizedRoomState> {
  const admin = getSupabaseAdminClient();
  const { room, players, me } = await verifyRoomMembership(session);

  if (room.host_player_id !== me.id) {
    throw new RoomServiceError("Only the host can select a mode.", 403);
  }
  if (players.length < 2) {
    throw new RoomServiceError("Both players must join first.", 409);
  }
  if (!players.every((p) => p.ready)) {
    throw new RoomServiceError("Both players must be Ready first.", 409);
  }

  await admin.from("rounds").delete().eq("room_id", room.id);

  await admin
    .from("players")
    .update({
      age_confirmed: false,
      after_dark_opt_in: false,
      after_dark_tier: null,
    })
    .eq("room_id", room.id);

  await admin
    .from("rooms")
    .update({
      status: "playing",
      selected_mode: "after_dark",
      current_round: 0,
      settings: { ...room.settings, after_dark_tier: null },
      expires_at: getExpiryIso(),
    })
    .eq("id", room.id);

  return getAuthorizedRoomState(session);
}

/**
 * Independent 18+ consent & tier selection.
 * A player can only update their own consent row.
 * Once both opt in, server resolves agreedTier = min(p1Tier, p2Tier) anonymously.
 */
export async function submitAfterDarkConsent(
  session: PlayerSession,
  input: { ageConfirmed: boolean; optIn: boolean; preferredTier: 1 | 2 | 3 },
): Promise<SanitizedRoomState> {
  const admin = getSupabaseAdminClient();
  const { room, me } = await verifyRoomMembership(session);

  if (room.selected_mode !== "after_dark" || room.status !== "playing") {
    throw new RoomServiceError("Room is not in After Dark mode.", 409);
  }
  if (!input.ageConfirmed || !input.optIn) {
    throw new RoomServiceError(
      "You must independently confirm you are 18+ and opt in.",
      400,
    );
  }

  const tierName = NUM_TO_TIER[input.preferredTier];

  await admin
    .from("players")
    .update({
      age_confirmed: true,
      after_dark_opt_in: true,
      after_dark_tier: tierName,
    })
    .eq("id", me.id);

  // Re-fetch both players to check mutual consent
  const { players: refreshedPlayers } = await verifyRoomMembership(session);
  const bothConsented =
    refreshedPlayers.length === 2 &&
    refreshedPlayers.every(
      (p) =>
        p.age_confirmed &&
        p.after_dark_opt_in &&
        p.after_dark_tier !== null &&
        p.after_dark_tier in TIER_TO_NUM,
    );

  if (bothConsented && room.current_round === 0) {
    const t1 = TIER_TO_NUM[refreshedPlayers[0]!.after_dark_tier as AfterDarkTier];
    const t2 = TIER_TO_NUM[refreshedPlayers[1]!.after_dark_tier as AfterDarkTier];
    const agreedNum = Math.min(t1, t2) as 1 | 2 | 3;
    const agreedTier = NUM_TO_TIER[agreedNum];

    await admin
      .from("rooms")
      .update({
        current_round: 1,
        settings: { ...room.settings, after_dark_tier: agreedTier },
        expires_at: getExpiryIso(),
      })
      .eq("id", room.id);

    await createAfterDarkRound({
      roomId: room.id,
      roundNumber: 1,
      maxIntensity: agreedNum,
      activePlayerId: room.host_player_id ?? refreshedPlayers[0]!.id,
      distanceFriendlyOnly: room.settings.play_style === "long_distance",
    });
  }

  return getAuthorizedRoomState(session);
}

/**
 * Allows either player at any time to adjust/lower the comfort tier with zero penalty.
 */
export async function changeAfterDarkLevel(
  session: PlayerSession,
  preferredTier: 1 | 2 | 3,
): Promise<SanitizedRoomState> {
  const admin = getSupabaseAdminClient();
  const { room, me } = await verifyRoomMembership(session);

  if (room.selected_mode !== "after_dark" || room.status !== "playing") {
    throw new RoomServiceError("Room is not in After Dark mode.", 409);
  }

  const tierName = NUM_TO_TIER[preferredTier];
  await admin
    .from("players")
    .update({ after_dark_tier: tierName })
    .eq("id", me.id);

  const { players: refreshedPlayers } = await verifyRoomMembership(session);
  const validTiers = refreshedPlayers
    .map((p) => p.after_dark_tier as AfterDarkTier | null)
    .filter((t): t is AfterDarkTier => Boolean(t && t in TIER_TO_NUM));

  if (validTiers.length > 0) {
    const agreedNum = Math.min(
      ...validTiers.map((t) => TIER_TO_NUM[t]),
    ) as 1 | 2 | 3;
    const agreedTier = NUM_TO_TIER[agreedNum];

    await admin
      .from("rooms")
      .update({
        settings: { ...room.settings, after_dark_tier: agreedTier },
        expires_at: getExpiryIso(),
      })
      .eq("id", room.id);
  }

  return getAuthorizedRoomState(session);
}

/**
 * Allows either player to immediately exit After Dark mode.
 * Resets consent flags, clears intimate round history, and returns to mode selection neutrally.
 */
export async function exitAfterDarkMode(
  session: PlayerSession,
): Promise<SanitizedRoomState> {
  const admin = getSupabaseAdminClient();
  const { room } = await verifyRoomMembership(session);

  await admin.from("rounds").delete().eq("room_id", room.id);

  await admin
    .from("players")
    .update({
      age_confirmed: false,
      after_dark_opt_in: false,
      after_dark_tier: null,
    })
    .eq("room_id", room.id);

  await admin
    .from("rooms")
    .update({
      status: "lobby",
      selected_mode: null,
      current_round: 0,
      settings: { ...room.settings, after_dark_tier: null },
      expires_at: getExpiryIso(),
    })
    .eq("id", room.id);

  return getAuthorizedRoomState(session);
}

/**
 * Resolves an After Dark round:
 * - 'complete_challenge': active player marks optional challenge done (awaits partner confirm)
 * - 'confirm_challenge': partner confirms mutual agreement & awards +10 pts
 * - 'complete_discussion': marks discussion prompt completed (0 pts)
 * - 'skip': zero-penalty skip (always allowed)
 */
export async function resolveAfterDarkRound(
  session: PlayerSession,
  action:
    | "complete_challenge"
    | "confirm_challenge"
    | "complete_discussion"
    | "skip",
): Promise<SanitizedRoomState> {
  const admin = getSupabaseAdminClient();
  const { room, me } = await verifyRoomMembership(session);

  if (room.status !== "playing" || room.selected_mode !== "after_dark") {
    throw new RoomServiceError("Room is not in After Dark mode.", 409);
  }

  const { data: round } = await admin
    .from("rounds")
    .select("*")
    .eq("room_id", room.id)
    .eq("round_number", room.current_round)
    .single<RoundRow>();

  if (!round) {
    throw new RoomServiceError("Current round not found.", 404);
  }
  if (round.status === "completed" || round.status === "skipped") {
    return getAuthorizedRoomState(session);
  }

  const activePlayerId = round.active_player_id ?? me.id;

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
    return getAuthorizedRoomState(session);
  }

  if (action === "complete_discussion") {
    await admin
      .from("rounds")
      .update({ status: "completed", revealed_at: new Date().toISOString() })
      .eq("id", round.id);
    return getAuthorizedRoomState(session);
  }

  if (action === "complete_challenge") {
    if (me.id !== activePlayerId) {
      throw new RoomServiceError("Only the active player can mark complete.", 403);
    }
    await admin.from("submissions").upsert(
      {
        round_id: round.id,
        player_id: activePlayerId,
        status: "submitted",
      },
      { onConflict: "round_id,player_id" },
    );
    return getAuthorizedRoomState(session);
  }

  // confirm_challenge
  if (me.id === activePlayerId) {
    throw new RoomServiceError("Partner must confirm completion.", 403);
  }

  const { data: sub } = await admin
    .from("submissions")
    .select("*")
    .eq("round_id", round.id)
    .eq("player_id", activePlayerId)
    .maybeSingle<SubmissionRow>();

  if (!sub || sub.status !== "submitted") {
    throw new RoomServiceError("Waiting for partner to complete first.", 409);
  }

  await admin
    .from("submissions")
    .update({ status: "confirmed" })
    .eq("id", sub.id);

  await awardPoints({
    roomId: room.id,
    roundId: round.id,
    playerId: activePlayerId,
    points: POINTS_PER_COMPLETION,
    reason: "after_dark_completed",
  });

  await admin
    .from("rounds")
    .update({ status: "completed", revealed_at: new Date().toISOString() })
    .eq("id", round.id);

  return getAuthorizedRoomState(session);
}

export async function advanceAfterDarkRound(
  session: PlayerSession,
): Promise<SanitizedRoomState> {
  const admin = getSupabaseAdminClient();
  const { room, players } = await verifyRoomMembership(session);

  if (room.status !== "playing" || room.selected_mode !== "after_dark") {
    throw new RoomServiceError("Room is not in After Dark mode.", 409);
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
    throw new RoomServiceError("Current round is not resolved yet.", 409);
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
  const nextActivePlayerId =
    otherPlayer?.id ?? currentRound.active_player_id ?? players[0]?.id ?? null;

  const agreedTier = room.settings.after_dark_tier ?? "temptation";
  const maxIntensity = TIER_TO_NUM[agreedTier];

  await admin
    .from("rooms")
    .update({ current_round: nextRoundNumber, expires_at: getExpiryIso() })
    .eq("id", room.id);

  await createAfterDarkRound({
    roomId: room.id,
    roundNumber: nextRoundNumber,
    maxIntensity,
    activePlayerId: nextActivePlayerId,
    distanceFriendlyOnly: room.settings.play_style === "long_distance",
  });

  return getAuthorizedRoomState(session);
}
