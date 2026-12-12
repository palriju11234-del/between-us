import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/modules/players/session";
import { handleRoomRouteError } from "@/lib/modules/rooms/http";
import { resolveTruthOrDareTurn } from "@/lib/modules/game-engine/truth-or-dare";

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
    if (
      body.action !== "complete" &&
      body.action !== "confirm" &&
      body.action !== "skip"
    ) {
      return NextResponse.json(
        { error: "Action must be 'complete', 'confirm', or 'skip'." },
        { status: 400 },
      );
    }

    const { state, sharedState } = await resolveTruthOrDareTurn(
      session,
      body.action,
    );
    return NextResponse.json({ state, sharedState }, { status: 200 });
  } catch (err) {
    return handleRoomRouteError(err);
  }
}
