import { getSupabaseAdminClient } from "@/lib/supabase/server";
import type { ScoreEventRow } from "@/lib/supabase/types";

export const POINTS_PER_COMPLETION = 10;

/**
 * Idempotently awards non-negative points for a (room, round, player, reason) tuple.
 */
export async function awardPoints(params: {
  roomId: string;
  roundId: string;
  playerId: string;
  points: number;
  reason:
    | "truth_dare_completed"
    | "know_me_correct"
    | "this_or_that_match"
    | "after_dark_completed";
}): Promise<void> {
  if (params.points <= 0) return;

  const admin = getSupabaseAdminClient();
  const { error } = await admin.from("score_events").upsert(
    {
      room_id: params.roomId,
      round_id: params.roundId,
      player_id: params.playerId,
      points: params.points,
      reason: params.reason,
    },
    {
      onConflict: "room_id,round_id,player_id,reason",
      ignoreDuplicates: true,
    },
  );

  if (error) {
    throw new Error(`Failed to record score event: ${error.message}`);
  }
}

/**
 * Aggregates total scores per player for a room from server-side score_events.
 */
export async function getRoomScores(
  roomId: string,
  playerIds: string[],
): Promise<Record<string, number>> {
  const totals: Record<string, number> = {};
  for (const id of playerIds) {
    totals[id] = 0;
  }

  const admin = getSupabaseAdminClient();
  const { data: events, error } = await admin
    .from("score_events")
    .select("player_id, points")
    .eq("room_id", roomId)
    .returns<Pick<ScoreEventRow, "player_id" | "points">[]>();

  if (error || !events) {
    return totals;
  }

  for (const ev of events) {
    totals[ev.player_id] = (totals[ev.player_id] ?? 0) + ev.points;
  }

  return totals;
}
