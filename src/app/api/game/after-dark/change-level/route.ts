import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/modules/players/session";
import { handleRoomRouteError } from "@/lib/modules/rooms/http";
import {
  changeAfterDarkLevel,
  parseTierNumber,
} from "@/lib/modules/safety/after-dark";

export async function POST(request: Request) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json(
        { error: "No active room session." },
        { status: 401 },
      );
    }

    const body = (await request.json()) as { preferredTier?: unknown };
    const tier = parseTierNumber(body.preferredTier);
    if (tier === null) {
      return NextResponse.json(
        { error: "Invalid comfort tier." },
        { status: 400 },
      );
    }

    const { state, sharedState } = await changeAfterDarkLevel(session, tier);
    return NextResponse.json({ state, sharedState }, { status: 200 });
  } catch (err) {
    return handleRoomRouteError(err);
  }
}
