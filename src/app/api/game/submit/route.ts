import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/modules/players/session";
import { handleRoomRouteError } from "@/lib/modules/rooms/http";
import { submitSimultaneousChoice } from "@/lib/modules/game-engine/match";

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
      choiceIndex?: unknown;
      skip?: unknown;
    };

    const skip = body.skip === true;
    const choiceIndex =
      typeof body.choiceIndex === "number" ? body.choiceIndex : undefined;

    const { state, sharedState } = await submitSimultaneousChoice(session, {
      choiceIndex,
      skip,
    });
    return NextResponse.json({ state, sharedState }, { status: 200 });
  } catch (err) {
    return handleRoomRouteError(err);
  }
}
