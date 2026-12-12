import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/modules/players/session";
import { handleRoomRouteError } from "@/lib/modules/rooms/http";
import { chooseTruthOrDare } from "@/lib/modules/game-engine/truth-or-dare";

export async function POST(request: Request) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json(
        { error: "No active room session." },
        { status: 401 },
      );
    }

    const body = (await request.json()) as { choice?: unknown };
    if (body.choice !== "truth" && body.choice !== "dare") {
      return NextResponse.json(
        { error: "Choice must be 'truth' or 'dare'." },
        { status: 400 },
      );
    }

    const { state, sharedState } = await chooseTruthOrDare(session, body.choice);
    return NextResponse.json({ state, sharedState }, { status: 200 });
  } catch (err) {
    return handleRoomRouteError(err);
  }
}
