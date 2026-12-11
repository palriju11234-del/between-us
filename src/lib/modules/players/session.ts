import crypto from "node:crypto";
import { cookies } from "next/headers";

export interface PlayerSession {
  room_id: string;
  player_id: string;
  session_id: string;
}

const COOKIE_NAME = "between_us_session";

function getSigningSecret(): string {
  const secret =
    process.env.SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) {
    throw new Error(
      "Missing SESSION_SECRET or SUPABASE_SERVICE_ROLE_KEY for session signing.",
    );
  }
  return secret;
}

function getExpirySeconds(): number {
  const hours = Number(process.env.ROOM_EXPIRY_HOURS ?? "2");
  if (!Number.isFinite(hours) || hours <= 0) return 7200;
  return Math.round(hours * 3600);
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function encodeSignedSession(session: PlayerSession): string {
  const encoded = Buffer.from(JSON.stringify(session), "utf8").toString(
    "base64url",
  );
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function decodeSignedSession(token: string): PlayerSession | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = signPayload(encoded);
  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as Partial<PlayerSession>;
    if (
      typeof parsed.room_id === "string" &&
      typeof parsed.player_id === "string" &&
      typeof parsed.session_id === "string"
    ) {
      return {
        room_id: parsed.room_id,
        player_id: parsed.player_id,
        session_id: parsed.session_id,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function setSessionCookie(session: PlayerSession): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, encodeSignedSession(session), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: getExpirySeconds(),
  });
}

export async function getSessionFromCookies(): Promise<PlayerSession | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(COOKIE_NAME)?.value;
  if (!raw) return null;
  return decodeSignedSession(raw);
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}
