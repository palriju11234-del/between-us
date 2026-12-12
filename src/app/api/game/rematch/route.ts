import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/modules/players/session";
import { handleRoomRouteError } from "@/lib/modules/rooms/http";
import { handleMatchPostAction } from "@/lib/modules/game-engine/match";

export async function POST(request: Request) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json(
        { error: "No active room session." },
        { status: 401 },
      );
    }

    const body = (await request.json()) as { action?: unknown };
    if (body.action !== "rematch" && body.action !== "change_mode") {
      return NextResponse.json(
        { error: "Action must be 'rematch' or 'change_mode'." },
        { status: 400 },
      );
    }

    const { state, sharedState } = await handleMatchPostAction(
      session,
      body.action,
    );
    return NextResponse.json({ state, sharedState }, { status: 200 });
  } catch (err) {
    return handleRoomRouteError(err);
  }
}
