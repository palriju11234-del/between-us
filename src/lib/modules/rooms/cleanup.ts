import { getSupabaseAdminClient } from "@/lib/supabase/server";

/**
 * Purges expired or closed rooms from Postgres (cascading players, rounds, submissions, score_events).
 * Safe to call opportunistically from server routes; errors are logged without breaking the caller.
 */
export async function purgeExpiredRooms(): Promise<number> {
  try {
    const admin = getSupabaseAdminClient();
    const { data, error } = await admin.rpc("purge_expired_rooms");
    if (error) {
      return 0;
    }
    return typeof data === "number" ? data : 0;
  } catch {
    return 0;
  }
}
