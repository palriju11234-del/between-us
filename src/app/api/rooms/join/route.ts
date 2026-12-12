import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/modules/players/session";
import { getClientIp, handleRoomRouteError } from "@/lib/modules/rooms/http";
import { checkJoinRateLimit } from "@/lib/modules/rooms/rate-limit";
import { joinRoom } from "@/lib/modules/rooms/service";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkJoinRateLimit(ip);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Too many join attempts. Try again in ${limit.retryAfterSeconds}s.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        },
      );
    }

    const body = (await request.json()) as {
      code?: unknown;
      nickname?: unknown;
      avatarKey?: unknown;
    };

    const code = typeof body.code === "string" ? body.code : "";
    const nickname = typeof body.nickname === "string" ? body.nickname : "";
    const avatarKey =
      typeof body.avatarKey === "string" ? body.avatarKey : "compass";

    const { state, sharedState, session } = await joinRoom({
      code,
      nickname,
      avatarKey,
    });

    await setSessionCookie(session);
    return NextResponse.json({ state, sharedState }, { status: 200 });
  } catch (err) {
    return handleRoomRouteError(err);
  }
}
