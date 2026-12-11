import crypto from "node:crypto";

// Unambiguous uppercase alphabet (excludes 0, O, 1, I, L per 03-ARCHITECTURE-AND-DATA-MODEL.md)
const ROOM_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generateRoomCode(length = 6): string {
  let code = "";
  for (let i = 0; i < length; i += 1) {
    const idx = crypto.randomInt(0, ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

export function normalizeRoomCode(input: string): string {
  return input.replace(/\s+/g, "").toUpperCase();
}
