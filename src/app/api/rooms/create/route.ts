import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/modules/players/session";
import { handleRoomRouteError } from "@/lib/modules/rooms/http";
import { createRoom } from "@/lib/modules/rooms/service";
import type { PlayStyle } from "@/lib/supabase/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      nickname?: unknown;
      avatarKey?: unknown;
      playStyle?: unknown;
    };

    const nickname = typeof body.nickname === "string" ? body.nickname : "";
    const avatarKey =
      typeof body.avatarKey === "string" ? body.avatarKey : "crescent";
    const playStyle: PlayStyle =
      body.playStyle === "long_distance" ? "long_distance" : "same_room";

    const { state, sharedState, session } = await createRoom({
      nickname,
      avatarKey,
      playStyle,
    });

    await setSessionCookie(session);
    return NextResponse.json({ state, sharedState }, { status: 201 });
  } catch (err) {
    return handleRoomRouteError(err);
  }
}
