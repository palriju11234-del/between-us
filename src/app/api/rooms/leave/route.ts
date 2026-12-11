import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  getSessionFromCookies,
} from "@/lib/modules/players/session";
import { handleRoomRouteError } from "@/lib/modules/rooms/http";
import { leaveRoom } from "@/lib/modules/rooms/service";

export async function POST() {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      await clearSessionCookie();
      return NextResponse.json({ left: true, roomId: null }, { status: 200 });
    }

    const result = await leaveRoom(session);
    await clearSessionCookie();
    return NextResponse.json({ left: true, ...result }, { status: 200 });
  } catch (err) {
    await clearSessionCookie();
    return handleRoomRouteError(err);
  }
}
