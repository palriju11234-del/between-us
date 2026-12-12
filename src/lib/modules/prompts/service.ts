import crypto from "node:crypto";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import type { GameModeId, QuestionRow } from "@/lib/supabase/types";

/**
 * Computes the gentle warmth curve intensity (1 -> 2 -> 3) across a match.
 */
export function getTargetIntensityForRound(
  roundNumber: number,
  totalRounds: number,
): 1 | 2 | 3 {
  if (totalRounds <= 1) return 1;
  const progress = roundNumber / totalRounds;
  if (progress <= 0.34) return 1;
  if (progress <= 0.68) return 2;
  return 3;
}

/**
 * Picks a random unused active prompt for the given room, mode, category, and filters.
 * Falls back gracefully to any unused prompt in the category, then any matching prompt.
 */
export async function pickRandomUnusedPrompt(params: {
  roomId: string;
  mode: GameModeId;
  category?: string;
  targetIntensity?: 1 | 2 | 3;
  maxIntensity?: 1 | 2 | 3;
  distanceFriendlyOnly?: boolean;
}): Promise<QuestionRow | null> {
  const admin = getSupabaseAdminClient();

  let query = admin
    .from("questions")
    .select("*")
    .eq("mode", params.mode)
    .eq("active", true);

  if (params.category) {
    query = query.eq("category", params.category);
  }
  if (params.maxIntensity !== undefined) {
    query = query.lte("intensity", params.maxIntensity);
  }
  if (params.distanceFriendlyOnly) {
    query = query.eq("distance_friendly", true);
  }

  const [usedRoundsRes, questionsRes] = await Promise.all([
    admin
      .from("rounds")
      .select("prompt_id")
      .eq("room_id", params.roomId)
      .not("prompt_id", "is", null),
    query.returns<QuestionRow[]>(),
  ]);

  const usedIds = new Set(
    (usedRoundsRes.data ?? [])
      .map((r) => r.prompt_id as string | null)
      .filter((id): id is string => Boolean(id)),
  );

  const { data: allMatching, error } = questionsRes;
  if (error || !allMatching || allMatching.length === 0) {
    return null;
  }

  const unused = allMatching.filter((q) => !usedIds.has(q.id));
  const pool = unused.length > 0 ? unused : allMatching;

  if (params.targetIntensity !== undefined) {
    const atIntensity = pool.filter(
      (q) => q.intensity === params.targetIntensity,
    );
    if (atIntensity.length > 0) {
      return atIntensity[crypto.randomInt(0, atIntensity.length)] ?? null;
    }
  }

  return pool[crypto.randomInt(0, pool.length)] ?? null;
}
