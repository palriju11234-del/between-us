import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/modules/players/session";
import { handleRoomRouteError } from "@/lib/modules/rooms/http";
import {
  parseTierNumber,
  submitAfterDarkConsent,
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

    const body = (await request.json()) as {
      ageConfirmed?: unknown;
      optIn?: unknown;
      preferredTier?: unknown;
    };

    const tier = parseTierNumber(body.preferredTier);
    if (body.ageConfirmed !== true || body.optIn !== true || tier === null) {
      return NextResponse.json(
        {
          error:
            "Independent 18+ confirmation, opt-in, and comfort tier are required.",
        },
        { status: 400 },
      );
    }

    const { state, sharedState } = await submitAfterDarkConsent(session, {
      ageConfirmed: true,
      optIn: true,
      preferredTier: tier,
    });
    return NextResponse.json({ state, sharedState }, { status: 200 });
  } catch (err) {
    return handleRoomRouteError(err);
  }
}
