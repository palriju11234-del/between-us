import type {
  SanitizedActiveRound,
  SanitizedRoomState,
  SharedSanitizedRoomState,
} from "@/lib/supabase/types";

/**
 * Projects a Broadcast-safe SharedSanitizedRoomState into a player-specific SanitizedRoomState.
 * Preserves the caller's own locked-in choiceIndex when receiving a partner's broadcast.
 */
export function projectSharedStateForPlayer(
  shared: SharedSanitizedRoomState,
  myPlayerId: string,
  prevMyChoiceIndex: number | null = null,
  prevRoundId: string | null = null,
): SanitizedRoomState | null {
  const me = shared.players.find((p) => p.id === myPlayerId);
  if (!me) return null;

  const partner = shared.players.find((p) => p.id !== myPlayerId) ?? null;

  let activeRound: SanitizedActiveRound | null = null;
  if (shared.activeRound) {
    const r = shared.activeRound;
    const mySubmitted = r.submittedPlayerIds.includes(myPlayerId);
    const partnerSubmitted = partner
      ? r.submittedPlayerIds.includes(partner.id)
      : false;

    const revealedMyChoice = r.reveal?.choices[myPlayerId];
    const myChoiceIndex =
      revealedMyChoice !== undefined
        ? revealedMyChoice
        : prevRoundId === r.id && mySubmitted
          ? prevMyChoiceIndex
          : null;

    activeRound = {
      id: r.id,
      round_number: r.round_number,
      mode: r.mode,
      status: r.status,
      active_player_id: r.active_player_id,
      prompt: r.prompt,
      active_submission_status: r.active_submission_status,
      mySubmission: {
        hasSubmitted: mySubmitted,
        choiceIndex: myChoiceIndex,
      },
      partnerSubmission: {
        hasSubmitted: partnerSubmitted,
      },
      reveal: r.reveal
        ? {
            choices: r.reveal.choices,
            isMatch: r.reveal.isMatch,
            pointsAwardedToMe: r.reveal.pointsAwardedByPlayer[myPlayerId] ?? 0,
            pointsAwardedToPartner: partner
              ? (r.reveal.pointsAwardedByPlayer[partner.id] ?? 0)
              : 0,
          }
        : null,
    };
  }

  return {
    room: shared.room,
    me,
    partner,
    scores: shared.scores,
    activeRound,
    matchSummary: shared.matchSummary,
    afterDark: shared.afterDark
      ? {
          meConsented: shared.afterDark.consentedPlayerIds.includes(myPlayerId),
          partnerConsented: partner
            ? shared.afterDark.consentedPlayerIds.includes(partner.id)
            : false,
          agreedTier: shared.afterDark.agreedTier,
        }
      : null,
  };
}
