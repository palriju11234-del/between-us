export type PlayStyle = "same-room" | "long-distance";
export type RoundCount = 5 | 10 | 15;

export interface PresetAvatar {
  id: string;
  label: string;
  symbol: string;
}

export interface MockPlayer {
  id: string;
  nickname: string;
  avatarId: string;
  isHost: boolean;
  isReady: boolean;
}

export interface GameModeSpec {
  id: "truth-or-dare" | "know-me" | "this-or-that" | "after-dark";
  number: string;
  title: string;
  turnType: string;
  tagline: string;
  rules: [string, string, string];
  scoringBadge: string;
  isAdult?: boolean;
}

export const PRESET_AVATARS: PresetAvatar[] = [
  { id: "crescent", label: "Crescent", symbol: "☾" },
  { id: "compass", label: "North Star", symbol: "✦" },
  { id: "diamond", label: "Facet", symbol: "◈" },
  { id: "eclipse", label: "Eclipse", symbol: "◐" },
  { id: "infinity", label: "Loop", symbol: "∞" },
  { id: "crown", label: "Crest", symbol: "♛" },
  { id: "flame", label: "Ember", symbol: "✧" },
  { id: "chalice", label: "Velvet", symbol: "❖" },
];

export const MOCK_ROOM = {
  code: "A7K9P2",
  playStyle: "same-room" as PlayStyle,
  roundCount: 10 as RoundCount,
  player1: {
    id: "player-1",
    nickname: "Maya",
    avatarId: "crescent",
    isHost: true,
    isReady: true,
  } satisfies MockPlayer,
  player2: {
    id: "player-2",
    nickname: "Julian",
    avatarId: "compass",
    isHost: false,
    isReady: false,
  } satisfies MockPlayer,
};

export const CORE_MODES: GameModeSpec[] = [
  {
    id: "truth-or-dare",
    number: "01",
    title: "Truth or Dare",
    turnType: "Alternating turns",
    tagline: "Bold. Playful. Spontaneous.",
    rules: [
      "Take turns choosing Truth or Dare on your phone.",
      "Answer honestly or complete the challenge together.",
      "Tap Completed or Skip anytime with zero penalty.",
    ],
    scoringBadge: "+10 pts per completion · Zero penalty for skipping",
  },
  {
    id: "know-me",
    number: "02",
    title: "How Well Do You Know Me?",
    turnType: "Simultaneous",
    tagline: "Predict each other's mind.",
    rules: [
      "One partner is the Subject; both see the same question.",
      "Subject picks their real answer; Guesser predicts it.",
      "Answers stay hidden until both phones lock in.",
    ],
    scoringBadge: "+10 pts per match · Zero penalty for skipping",
  },
  {
    id: "this-or-that",
    number: "03",
    title: "This or That",
    turnType: "Simultaneous",
    tagline: "Quick choices. Instant sparks.",
    rules: [
      "Both partners choose between two options at once.",
      "Selections stay private until both phones submit.",
      "Reveal together to see where you align or surprise.",
    ],
    scoringBadge: "+10 pts per match · Zero penalty for skipping",
  },
];

export const AFTER_DARK_MODE: GameModeSpec = {
  id: "after-dark",
  number: "04",
  title: "After Dark",
  turnType: "18+ Opt-In",
  tagline: "Intimate. Unfiltered. Consensual.",
  rules: [
    "Both partners must independently confirm 18+ opt-in.",
    "Each selects a comfort tier; the lower tier applies.",
    "Skip, lower intensity, or exit anytime in one tap.",
  ],
  scoringBadge: "Separate 18+ consent gate · Built in Milestone 5",
  isAdult: true,
};

export function formatRoomCode(code: string): string {
  const clean = code.replace(/\s+/g, "").toUpperCase().slice(0, 6);
  if (clean.length <= 3) return clean;
  return `${clean.slice(0, 3)} ${clean.slice(3)}`;
}

export function getAvatarSymbol(avatarId: string): string {
  return (
    PRESET_AVATARS.find((avatar) => avatar.id === avatarId)?.symbol ?? "✦"
  );
}
