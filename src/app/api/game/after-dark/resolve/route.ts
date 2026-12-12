import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/modules/players/session";
import { handleRoomRouteError } from "@/lib/modules/rooms/http";
import { resolveAfterDarkRound } from "@/lib/modules/safety/after-dark";

const ALLOWED_ACTIONS = new Set([
  "complete_challenge",
  "confirm_challenge",
  "complete_discussion",
  "skip",
]);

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
    if (typeof body.action !== "string" || !ALLOWED_ACTIONS.has(body.action)) {
      return NextResponse.json({ error: "Invalid action." }, { status: 400 });
    }

    const { state, sharedState } = await resolveAfterDarkRound(
      session,
      body.action as
        | "complete_challenge"
        | "confirm_challenge"
        | "complete_discussion"
        | "skip",
    );
    return NextResponse.json({ state, sharedState }, { status: 200 });
  } catch (err) {
    return handleRoomRouteError(err);
  }
}
