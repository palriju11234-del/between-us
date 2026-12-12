import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/modules/players/session";
import { handleRoomRouteError } from "@/lib/modules/rooms/http";
import { updateRoomSettings } from "@/lib/modules/rooms/service";
import type { PlayStyle, RoundCount } from "@/lib/supabase/types";

export async function POST(request: Request) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json(
        { error: "No active room session." },
        { status: 401 },
      );
    }

    const body = (await request.json()) as {
      rounds?: unknown;
      play_style?: unknown;
    };

    const patch: { rounds?: RoundCount; play_style?: PlayStyle } = {};
    if (body.rounds !== undefined) {
      patch.rounds = body.rounds as RoundCount;
    }
    if (body.play_style !== undefined) {
      patch.play_style = body.play_style as PlayStyle;
    }

    const { state, sharedState } = await updateRoomSettings(session, patch);
    return NextResponse.json({ state, sharedState }, { status: 200 });
  } catch (err) {
    return handleRoomRouteError(err);
  }
}
