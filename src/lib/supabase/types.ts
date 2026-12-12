export type PlayStyle = "same_room" | "long_distance";
export type RoundCount = 5 | 10 | 15;
export type RoomStatus = "lobby" | "playing" | "completed" | "closed";
export type GameModeId =
  | "truth_or_dare"
  | "know_me"
  | "this_or_that"
  | "after_dark";

export type RoundStatus =
  | "pending"
  | "active"
  | "revealed"
  | "skipped"
  | "completed";

export type SubmissionStatus =
  | "submitted"
  | "completed"
  | "skipped"
  | "confirmed";

export interface RoomSettings {
  rounds: RoundCount;
  play_style: PlayStyle;
  requirePartnerConfirmation: boolean;
  after_dark_tier?: "temptation" | "desire" | "unfiltered" | null;
}

export interface RoomRow {
  id: string;
  code: string;
  status: RoomStatus;
  host_player_id: string | null;
  selected_mode: GameModeId | null;
  current_round: number;
  settings: RoomSettings;
  created_at: string;
  expires_at: string;
}

export interface PlayerRow {
  id: string;
  room_id: string;
  session_id: string;
  nickname: string;
  avatar_key: string;
  ready: boolean;
  connected_at: string;
  last_seen_at: string;
  age_confirmed: boolean;
  after_dark_opt_in: boolean;
  after_dark_tier: string | null;
}

export interface QuestionRow {
  id: string;
  mode: GameModeId;
  prompt_text: string;
  answer_type: string;
  options: string[] | null;
  category: string;
  intensity: number;
  distance_friendly: boolean;
  active: boolean;
}

export interface RoundRow {
  id: string;
  room_id: string;
  round_number: number;
  mode: GameModeId;
  prompt_id: string | null;
  status: RoundStatus;
  active_player_id: string | null;
  started_at: string;
  revealed_at: string | null;
}

export interface SubmissionRow {
  id: string;
  round_id: string;
  player_id: string;
  answer_payload: Record<string, unknown> | null;
  submitted_at: string;
  status: SubmissionStatus;
}

export interface ScoreEventRow {
  id: string;
  room_id: string;
  round_id: string;
  player_id: string;
  points: number;
  reason: string;
  created_at: string;
}

/**
 * Client-visible sanitized room state (allow-listed per 03-ARCHITECTURE-AND-DATA-MODEL.md §7).
 * Never includes other players' session_id or unrevealed submission payloads.
 */
export interface PublicPlayer {
  id: string;
  nickname: string;
  avatar_key: string;
  ready: boolean;
  is_host: boolean;
  connected_at: string;
  last_seen_at: string;
}

export interface SanitizedRevealData {
  choices: Record<string, number>;
  isMatch: boolean;
  pointsAwardedToMe: number;
  pointsAwardedToPartner: number;
}

export interface SanitizedActiveRound {
  id: string;
  round_number: number;
  mode: GameModeId;
  status: RoundStatus;
  active_player_id: string | null;
  prompt: {
    id: string;
    category: string;
    prompt_text: string;
    answer_type: string;
    options: string[] | null;
    intensity: number;
  } | null;
  active_submission_status: "none" | "submitted" | "confirmed" | "skipped";
  mySubmission: {
    hasSubmitted: boolean;
    choiceIndex: number | null;
  };
  partnerSubmission: {
    hasSubmitted: boolean;
  };
  reveal: SanitizedRevealData | null;
}

export interface MatchSummary {
  roundsPlayed: number;
  completedCount: number;
  skippedCount: number;
  matchedCount: number;
}

export type AfterDarkTier = "temptation" | "desire" | "unfiltered";

export interface SanitizedAfterDarkState {
  meConsented: boolean;
  partnerConsented: boolean;
  agreedTier: AfterDarkTier | null;
}

export interface SharedSanitizedRoomState {
  room: {
    id: string;
    code: string;
    status: RoomStatus;
    host_player_id: string | null;
    selected_mode: GameModeId | null;
    current_round: number;
    settings: RoomSettings;
    expires_at: string;
  };
  players: PublicPlayer[];
  scores: Record<string, number>;
  activeRound: {
    id: string;
    round_number: number;
    mode: GameModeId;
    status: RoundStatus;
    active_player_id: string | null;
    prompt: SanitizedActiveRound["prompt"];
    active_submission_status: SanitizedActiveRound["active_submission_status"];
    submittedPlayerIds: string[];
    reveal: {
      choices: Record<string, number>;
      isMatch: boolean;
      pointsAwardedByPlayer: Record<string, number>;
    } | null;
  } | null;
  matchSummary: MatchSummary | null;
  afterDark: {
    consentedPlayerIds: string[];
    agreedTier: AfterDarkTier | null;
  } | null;
}

export interface SanitizedRoomState {
  room: {
    id: string;
    code: string;
    status: RoomStatus;
    host_player_id: string | null;
    selected_mode: GameModeId | null;
    current_round: number;
    settings: RoomSettings;
    expires_at: string;
  };
  me: PublicPlayer;
  partner: PublicPlayer | null;
  scores: Record<string, number>;
  activeRound: SanitizedActiveRound | null;
  matchSummary: MatchSummary | null;
  afterDark: SanitizedAfterDarkState | null;
}
