import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  getSessionFromCookies,
} from "@/lib/modules/players/session";
import { handleRoomRouteError } from "@/lib/modules/rooms/http";
import {
  getAuthorizedRoomState,
  RoomServiceError,
} from "@/lib/modules/rooms/service";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json(
      { error: "No active room session." },
      { status: 401 },
    );
  }

  try {
    const state = await getAuthorizedRoomState(session);
    return NextResponse.json({ state }, { status: 200 });
  } catch (err) {
    if (
      err instanceof RoomServiceError &&
      (err.status === 401 || err.status === 404)
    ) {
      await clearSessionCookie();
    }
    return handleRoomRouteError(err);
  }
}
