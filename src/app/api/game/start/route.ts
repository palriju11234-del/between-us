import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/modules/players/session";
import { handleRoomRouteError } from "@/lib/modules/rooms/http";
import { startMatch, type PlayableMode } from "@/lib/modules/game-engine/match";

const ALLOWED_MODES = new Set<PlayableMode>([
  "truth_or_dare",
  "know_me",
  "this_or_that",
]);

export async function POST(request: Request) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json(
        { error: "No active room session." },
        { status: 401 },
      );
    }

    const body = (await request.json()) as { mode?: unknown };
    if (
      typeof body.mode !== "string" ||
      !ALLOWED_MODES.has(body.mode as PlayableMode)
    ) {
      return NextResponse.json(
        { error: "Selected mode is not available yet." },
        { status: 400 },
      );
    }

    const { state, sharedState } = await startMatch(
      session,
      body.mode as PlayableMode,
    );
    return NextResponse.json({ state, sharedState }, { status: 200 });
  } catch (err) {
    return handleRoomRouteError(err);
  }
}
