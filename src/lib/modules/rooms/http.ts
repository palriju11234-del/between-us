import { NextResponse } from "next/server";
import { RoomServiceError } from "./service";

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export function handleRoomRouteError(err: unknown): NextResponse {
  if (err instanceof RoomServiceError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error("Unexpected room route error:", err);
  return NextResponse.json(
    { error: "Something went wrong. Please try again." },
    { status: 500 },
  );
}
