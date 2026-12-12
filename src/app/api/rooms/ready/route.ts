import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/modules/players/session";
import { handleRoomRouteError } from "@/lib/modules/rooms/http";
import { setPlayerReady } from "@/lib/modules/rooms/service";

export async function POST(request: Request) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json(
        { error: "No active room session." },
        { status: 401 },
      );
    }

    const body = (await request.json()) as { ready?: unknown };
    if (typeof body.ready !== "boolean") {
      return NextResponse.json(
        { error: "Invalid ready state." },
        { status: 400 },
      );
    }

    const { state, sharedState } = await setPlayerReady(session, body.ready);
    return NextResponse.json({ state, sharedState }, { status: 200 });
  } catch (err) {
    return handleRoomRouteError(err);
  }
}
