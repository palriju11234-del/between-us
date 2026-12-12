import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/modules/players/session";
import { handleRoomRouteError } from "@/lib/modules/rooms/http";
import { advanceMatchRound } from "@/lib/modules/game-engine/match";

export async function POST() {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json(
        { error: "No active room session." },
        { status: 401 },
      );
    }

    const { state, sharedState } = await advanceMatchRound(session);
    return NextResponse.json({ state, sharedState }, { status: 200 });
  } catch (err) {
    return handleRoomRouteError(err);
  }
}
