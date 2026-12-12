"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AppShell,
  Badge,
  CircularGlassButton,
  GlassCard,
  PillButton,
} from "@/components/ui";
import { getAvatarSymbol } from "@/lib/mock-data";
import { projectSharedStateForPlayer } from "@/lib/modules/rooms/projection";
import {
  subscribeToRoomLobby,
  type EphemeralReaction,
  type LobbyRealtimeHandle,
  type ReactionEmoji,
} from "@/lib/modules/realtime/lobby";
import type {
  AfterDarkTier,
  GameModeId,
  SanitizedRoomState,
  SharedSanitizedRoomState,
} from "@/lib/supabase/types";

const MODE_LABELS: Record<GameModeId, string> = {
  truth_or_dare: "TRUTH OR DARE",
  know_me: "KNOW ME",
  this_or_that: "THIS OR THAT",
  after_dark: "AFTER DARK",
};

const TIER_OPTIONS: {
  id: 1 | 2 | 3;
  key: AfterDarkTier;
  number: string;
  label: string;
  desc: string;
}[] = [
  {
    id: 1,
    key: "temptation",
    number: "01",
    label: "Temptation",
    desc: "Flirty questions, attraction & romantic tension.",
  },
  {
    id: 2,
    key: "desire",
    number: "02",
    label: "Desire",
    desc: "Intimate conversation & sensual, optional challenges.",
  },
  {
    id: 3,
    key: "unfiltered",
    number: "03",
    label: "Unfiltered",
    desc: "Bold adult prompts with full boundaries & skip control.",
  },
];

const TIER_LABEL_MAP: Record<AfterDarkTier, string> = {
  temptation: "01 Temptation",
  desire: "02 Desire",
  unfiltered: "03 Unfiltered",
};

const REACTION_EMOJIS: ReactionEmoji[] = ["😂", "😳", "🔥", "❤️"];

export default function PlayPage() {
  const router = useRouter();
  const [roomState, setRoomState] = useState<SanitizedRoomState | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reactions, setReactions] = useState<EphemeralReaction[]>([]);

  // After Dark Consent & Level UI state
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [selectedTier, setSelectedTier] = useState<1 | 2 | 3>(1);
  const [showLevelModal, setShowLevelModal] = useState(false);

  const wasAfterDarkRef = useRef(false);
  const realtimeRef = useRef<LobbyRealtimeHandle | null>(null);
  const reactionSeqRef = useRef(0);

  const pushReaction = useCallback((reaction: EphemeralReaction) => {
    setReactions((prev) => [...prev.slice(-6), reaction]);
    setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== reaction.id));
    }, 1700);
  }, []);

  const redirectOnLobby = useCallback(
    (state: SanitizedRoomState) => {
      if (state.room.status !== "lobby") return;
      if (wasAfterDarkRef.current) {
        wasAfterDarkRef.current = false;
        router.push("/modes?notice=exited");
      } else {
        router.push(state.me.is_host ? "/modes" : "/lobby");
      }
    },
    [router],
  );

  const fetchRoomState = useCallback(async () => {
    try {
      const res = await fetch("/api/rooms/state", { cache: "no-store" });
      const data = (await res.json()) as {
        state?: SanitizedRoomState;
        error?: string;
      };
      if (!res.ok || !data.state) {
        setRoomState(null);
        setErrorMsg(data.error ?? "Session ended.");
        return;
      }
      if (data.state.room.selected_mode === "after_dark") {
        wasAfterDarkRef.current = true;
      }
      setErrorMsg(null);
      setRoomState(data.state);
      redirectOnLobby(data.state);
    } catch {
      setErrorMsg("Could not refresh match state.");
    } finally {
      setIsLoading(false);
    }
  }, [redirectOnLobby]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/rooms/state", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json()) as {
          state?: SanitizedRoomState;
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok || !data.state) {
          setRoomState(null);
          setErrorMsg(data.error ?? "Session ended.");
        } else {
          if (data.state.room.selected_mode === "after_dark") {
            wasAfterDarkRef.current = true;
          }
          setRoomState(data.state);
          redirectOnLobby(data.state);
        }
      })
      .catch(() => {
        if (!cancelled) setErrorMsg("Could not load match.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [redirectOnLobby]);

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void fetchRoomState();
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [fetchRoomState]);

  const roomId = roomState?.room.id;
  const myId = roomState?.me.id;

  useEffect(() => {
    if (!roomId || !myId) return;
    const handle = subscribeToRoomLobby({
      roomId,
      playerId: myId,
      onRoomUpdate: (sharedState) => {
        if (sharedState) {
          setRoomState((prev) => {
            if (!prev) return prev;
            const projected = projectSharedStateForPlayer(
              sharedState,
              prev.me.id,
              prev.activeRound?.mySubmission.choiceIndex ?? null,
              prev.activeRound?.id ?? null,
            );
            if (!projected) return prev;
            if (projected.room.selected_mode === "after_dark") {
              wasAfterDarkRef.current = true;
            }
            redirectOnLobby(projected);
            return projected;
          });
        } else {
          void fetchRoomState();
        }
      },
      onPresenceChange: () => {},
      onReaction: (reaction) => {
        pushReaction(reaction);
      },
    });
    realtimeRef.current = handle;
    return () => {
      realtimeRef.current = null;
      handle.unsubscribe();
    };
  }, [roomId, myId, fetchRoomState, pushReaction, redirectOnLobby]);

  async function postGameAction(url: string, body?: Record<string, unknown>) {
    if (actionBusy) return;
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = (await res.json()) as {
        state?: SanitizedRoomState;
        sharedState?: SharedSanitizedRoomState;
        error?: string;
      };
      if (!res.ok || !data.state) {
        setErrorMsg(data.error ?? "Action failed.");
        return;
      }
      if (data.state.room.selected_mode === "after_dark") {
        wasAfterDarkRef.current = true;
      }
      setRoomState(data.state);
      await realtimeRef.current?.notifyRoomUpdated(data.sharedState);
      redirectOnLobby(data.state);
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleSendReaction(emoji: ReactionEmoji) {
    if (!roomState) return;
    reactionSeqRef.current += 1;
    pushReaction({
      id: `local-${reactionSeqRef.current}`,
      emoji,
      fromPlayerId: roomState.me.id,
    });
    await realtimeRef.current?.sendReaction?.(emoji);
  }

  async function handleLeaveRoom() {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await fetch("/api/rooms/leave", { method: "POST" });
      const data = (await res.json()) as {
        sharedState?: SharedSanitizedRoomState | null;
      };
      if (data.sharedState) {
        await realtimeRef.current?.notifyRoomUpdated(data.sharedState);
      }
    } finally {
      router.push("/");
    }
  }

  if (isLoading) {
    return (
      <AppShell className="justify-center">
        <GlassCard className="p-6 text-center">
          <Badge variant="eyebrow">LOADING MATCH</Badge>
          <p className="mt-2 font-serif text-2xl text-[#FFF0DC]">
            Setting the stage…
          </p>
        </GlassCard>
      </AppShell>
    );
  }

  if (!roomState) {
    return (
      <AppShell className="justify-center">
        <GlassCard className="space-y-5 p-6 text-center">
          <Badge variant="eyebrow">ROOM UNAVAILABLE</Badge>
          <h1 className="font-serif text-3xl font-normal text-[#FFF0DC]">
            Session ended.
          </h1>
          <p className="font-sans text-sm font-light text-[#FFF0DC]/70">
            {errorMsg ?? "Return home to start or join a new room."}
          </p>
          <PillButton href="/" variant="primary">
            BACK TO HOME
          </PillButton>
        </GlassCard>
      </AppShell>
    );
  }

  const { room, me, partner, scores, activeRound, matchSummary, afterDark } =
    roomState;
  const isAfterDark = room.selected_mode === "after_dark";

  // Partner left mid-match recovery card
  if (!partner) {
    return (
      <AppShell className="justify-center">
        <GlassCard className="space-y-5 p-6 text-center">
          <Badge variant="eyebrow">PARTNER DISCONNECTED</Badge>
          <h1 className="font-serif text-3xl font-normal text-[#FFF0DC]">
            Your partner left the room.
          </h1>
          <p className="font-sans text-sm font-light text-[#FFF0DC]/70">
            You can return to the lobby to invite someone new or leave the room.
          </p>
          <div className="space-y-3 pt-2">
            <PillButton href="/lobby" variant="primary">
              RETURN TO LOBBY
            </PillButton>
            <PillButton
              variant="glass"
              disabled={actionBusy}
              onClick={handleLeaveRoom}
            >
              LEAVE ROOM
            </PillButton>
          </div>
        </GlassCard>
      </AppShell>
    );
  }

  const myScore = scores[me.id] ?? 0;
  const partnerScore = scores[partner.id] ?? 0;
  const modeLabel = room.selected_mode
    ? MODE_LABELS[room.selected_mode]
    : "MATCH";

  // After Dark Consent Gate (Screen 6b)
  if (isAfterDark && room.status === "playing" && room.current_round === 0) {
    const meConsented = afterDark?.meConsented ?? false;
    return (
      <div data-theme="after-dark" className="min-h-[100dvh]">
        <AppShell className="gap-5">
          <header className="flex items-center justify-between">
            <Badge variant="adult">18+ OPT-IN</Badge>
            <Badge variant="eyebrow">AFTER DARK</Badge>
            <PillButton
              variant="ghost"
              className="px-2 py-1 text-[10px]"
              disabled={actionBusy}
              onClick={() => void postGameAction("/api/game/after-dark/exit")}
            >
              Exit Mode
            </PillButton>
          </header>

          {!meConsented ? (
            <GlassCard variant="after-dark" className="my-auto space-y-5 p-6">
              <div>
                <h1 className="font-serif text-3xl font-normal leading-[1.08] text-[#FFF0DC]">
                  Consent &amp; Comfort.
                </h1>
                <p className="mt-2 font-sans text-xs font-light leading-relaxed text-[#FFF0DC]/70">
                  Both partners must independently confirm 18+ and pick a comfort
                  tier. If your choices differ, the lower tier is used
                  anonymously.
                </p>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#FFF0DC]/20 bg-[#0E0204]/70 p-3.5">
                <input
                  type="checkbox"
                  checked={ageConfirmed}
                  onChange={(e) => setAgeConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#790B13]"
                />
                <span className="font-sans text-xs leading-relaxed text-[#FFF0DC]/85">
                  I confirm I am 18 years of age or older and willingly opt into
                  After Dark mode.
                </span>
              </label>

              <div className="space-y-2.5">
                <span className="font-sans text-[10px] font-medium uppercase tracking-[0.22em] text-[#FFF0DC]/60">
                  SELECT YOUR COMFORT TIER
                </span>
                {TIER_OPTIONS.map((tier) => {
                  const active = selectedTier === tier.id;
                  return (
                    <button
                      key={tier.key}
                      type="button"
                      onClick={() => setSelectedTier(tier.id)}
                      className={`w-full rounded-xl border p-3.5 text-left transition ${
                        active
                          ? "border-[#FFF0DC]/70 bg-[#790B13]/80 shadow-[0_0_20px_rgba(121,11,19,0.55)]"
                          : "border-[#FFF0DC]/16 bg-[#0E0204]/60 hover:border-[#FFF0DC]/35"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-serif text-xl text-[#FFF0DC]">
                          {tier.number} {tier.label}
                        </span>
                        {active ? (
                          <span className="h-2 w-2 rounded-full bg-[#E8C594]" />
                        ) : null}
                      </div>
                      <p className="mt-1 font-sans text-xs font-light text-[#FFF0DC]/65">
                        {tier.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              {errorMsg ? (
                <p className="text-center font-sans text-xs text-[#F4A6A6]">
                  {errorMsg}
                </p>
              ) : null}

              <PillButton
                variant="primary"
                disabled={!ageConfirmed || actionBusy}
                onClick={() =>
                  void postGameAction("/api/game/after-dark/consent", {
                    ageConfirmed: true,
                    optIn: true,
                    preferredTier: selectedTier,
                  })
                }
              >
                {actionBusy ? "CONFIRMING…" : "OPT IN TO AFTER DARK"}
              </PillButton>
            </GlassCard>
          ) : (
            <GlassCard
              variant="after-dark"
              className="my-auto space-y-5 p-6 text-center"
            >
              <Badge variant="champagne">CONSENT RECORDED</Badge>
              <h1 className="font-serif text-3xl font-normal text-[#FFF0DC]">
                Waiting for {partner.nickname}…
              </h1>
              <p className="font-sans text-sm font-light text-[#FFF0DC]/70">
                Each partner opts in independently on their own phone.
              </p>
              <PillButton
                variant="glass"
                disabled={actionBusy}
                onClick={() => void postGameAction("/api/game/after-dark/exit")}
              >
                EXIT MODE
              </PillButton>
            </GlassCard>
          )}
        </AppShell>
      </div>
    );
  }

  // Screen 9: Results Screen
  if (room.status === "completed") {
    const isTie = myScore === partnerScore;
    return (
      <div
        data-theme={isAfterDark ? "after-dark" : undefined}
        className="min-h-[100dvh]"
      >
        <AppShell className="gap-6">
          <header className="pt-4 text-center">
            <Badge variant="eyebrow">MATCH COMPLETE</Badge>
            <h1 className="mt-2 font-serif text-4xl font-normal leading-[1.08] text-[#FFF0DC]">
              {isTie ? "Tied to Perfection." : "What a Round."}
            </h1>
          </header>

          <GlassCard
            variant={isAfterDark ? "after-dark" : "default"}
            className="space-y-6 p-6"
          >
            <div className="grid grid-cols-2 gap-3">
              {[
                { player: me, score: myScore, label: "YOU" },
                { player: partner, score: partnerScore, label: "PARTNER" },
              ].map(({ player, score, label }) => (
                <div
                  key={player.id}
                  className="flex min-w-0 flex-col items-center gap-2 rounded-2xl border border-[#FFF0DC]/20 bg-[#160305]/60 p-4 text-center"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#FFF0DC]/35 bg-[#790B13]/80 font-serif text-xl text-[#FFF0DC]">
                    {getAvatarSymbol(player.avatar_key)}
                  </div>
                  <p className="w-full truncate font-serif text-xl text-[#FFF0DC]">
                    {player.nickname}
                  </p>
                  <span className="font-sans text-[10px] uppercase tracking-[0.2em] text-[#FFF0DC]/50">
                    {label}
                  </span>
                  <p className="font-sans text-2xl font-semibold text-[#E8C594]">
                    {score} <span className="text-xs font-normal">pts</span>
                  </p>
                </div>
              ))}
            </div>

            {matchSummary ? (
              <div className="flex flex-wrap items-center justify-center gap-2 border-t border-[#FFF0DC]/14 pt-4">
                {room.selected_mode === "truth_or_dare" || isAfterDark ? (
                  <>
                    <Badge variant="champagne">
                      Rounds: {matchSummary.roundsPlayed}
                    </Badge>
                    <Badge variant="champagne">
                      Completed: {matchSummary.completedCount}
                    </Badge>
                    <Badge variant="champagne">
                      Skipped: {matchSummary.skippedCount}
                    </Badge>
                  </>
                ) : (
                  <>
                    <Badge variant="champagne">
                      Matches synced: {matchSummary.matchedCount}/
                      {matchSummary.roundsPlayed}
                    </Badge>
                    {matchSummary.skippedCount > 0 ? (
                      <Badge variant="champagne">
                        Skipped: {matchSummary.skippedCount}
                      </Badge>
                    ) : null}
                  </>
                )}
              </div>
            ) : null}
          </GlassCard>

          {errorMsg ? (
            <p className="text-center font-sans text-xs text-[#F4A6A6]">
              {errorMsg}
            </p>
          ) : null}

          <footer className="space-y-3 pb-2">
            <PillButton
              variant="primary"
              disabled={actionBusy}
              onClick={() =>
                void postGameAction("/api/game/rematch", { action: "rematch" })
              }
            >
              REMATCH
            </PillButton>
            <PillButton
              variant="glass"
              disabled={actionBusy}
              onClick={() =>
                void postGameAction("/api/game/rematch", {
                  action: "change_mode",
                })
              }
            >
              CHANGE MODE
            </PillButton>
            <div className="text-center">
              <PillButton
                variant="ghost"
                disabled={actionBusy}
                onClick={handleLeaveRoom}
              >
                Leave Room
              </PillButton>
            </div>
          </footer>
        </AppShell>
      </div>
    );
  }

  const totalRounds = room.settings.rounds;
  const currentRoundNum = activeRound?.round_number ?? room.current_round;
  const progressPct = Math.min(
    100,
    Math.max(0, (currentRoundNum / totalRounds) * 100),
  );
  const isFinalRound = currentRoundNum >= totalRounds;
  const isSimultaneous =
    activeRound?.mode === "know_me" || activeRound?.mode === "this_or_that";

  // Screen 8: Simultaneous Reveal Screen
  if (
    isSimultaneous &&
    activeRound?.status === "revealed" &&
    activeRound.reveal
  ) {
    const options = activeRound.prompt?.options ?? [];
    const myChoiceIdx = activeRound.reveal.choices[me.id];
    const partnerChoiceIdx = activeRound.reveal.choices[partner.id];
    const isMatch = activeRound.reveal.isMatch;
    const myAward = activeRound.reveal.pointsAwardedToMe;
    const partnerAward = activeRound.reveal.pointsAwardedToPartner;

    return (
      <AppShell className="gap-5">
        <header className="space-y-3">
          <div className="h-[2px] w-full overflow-hidden rounded-full bg-[#FFF0DC]/15">
            <div
              className="h-full bg-[#FFF0DC] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-sans text-[11px] font-medium uppercase tracking-[0.2em] text-[#FFF0DC]/65">
              ROUND {String(currentRoundNum).padStart(2, "0")} /{" "}
              {String(totalRounds).padStart(2, "0")}
            </span>
            <span className="font-sans text-[10px] uppercase tracking-[0.22em] text-[#FFF0DC]/50">
              {modeLabel}
            </span>
            <span className="rounded-full border border-[#FFF0DC]/20 bg-[#260509]/80 px-3 py-1 font-sans text-[11px] text-[#E8C594]">
              You {myScore} · {partner.nickname} {partnerScore}
            </span>
          </div>
        </header>

        <section className="animate-reveal-in relative my-auto space-y-5">
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 bottom-28 z-30 flex justify-center gap-3"
          >
            {reactions.map((r) => (
              <span
                key={r.id}
                className="animate-float-reaction text-3xl drop-shadow-lg"
              >
                {r.emoji}
              </span>
            ))}
          </div>

          <div className="text-center">
            <Badge variant={isMatch ? "champagne" : "eyebrow"}>
              {isMatch
                ? myAward > 0 || partnerAward > 0
                  ? "SPOT ON · +10 PTS"
                  : "A PERFECT MATCH"
                : "NO PENALTY · CONVERSATION STARTER"}
            </Badge>
            <h1 className="mt-2 font-serif text-3xl font-normal text-[#FFF0DC] sm:text-4xl">
              {isMatch ? "A Perfect Match." : "Different Wavelengths."}
            </h1>
            {activeRound.prompt ? (
              <p className="mt-2 font-sans text-xs font-light text-[#FFF0DC]/65">
                {activeRound.prompt.prompt_text}
              </p>
            ) : null}
          </div>

          <div className="space-y-3">
            <GlassCard
              className={`space-y-1.5 p-4 ${
                isMatch
                  ? "border-[#E8C594]/65 shadow-[0_0_26px_rgba(232,197,148,0.18)]"
                  : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-sans text-[10px] uppercase tracking-[0.2em] text-[#FFF0DC]/55">
                  {activeRound.mode === "know_me" &&
                  activeRound.active_player_id === me.id
                    ? `${me.nickname} (SUBJECT)`
                    : `${me.nickname} (YOU)`}
                </span>
                {myAward > 0 ? (
                  <Badge variant="ready">+{myAward} PTS</Badge>
                ) : null}
              </div>
              <p className="font-serif text-xl text-[#FFF0DC]">
                {myChoiceIdx !== undefined ? options[myChoiceIdx] : "—"}
              </p>
            </GlassCard>

            <GlassCard
              className={`space-y-1.5 p-4 ${
                isMatch
                  ? "border-[#E8C594]/65 shadow-[0_0_26px_rgba(232,197,148,0.18)]"
                  : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-sans text-[10px] uppercase tracking-[0.2em] text-[#FFF0DC]/55">
                  {activeRound.mode === "know_me" &&
                  activeRound.active_player_id === partner.id
                    ? `${partner.nickname} (SUBJECT)`
                    : partner.nickname}
                </span>
                {partnerAward > 0 ? (
                  <Badge variant="ready">+{partnerAward} PTS</Badge>
                ) : null}
              </div>
              <p className="font-serif text-xl text-[#FFF0DC]">
                {partnerChoiceIdx !== undefined
                  ? options[partnerChoiceIdx]
                  : "—"}
              </p>
            </GlassCard>
          </div>

          <div className="flex items-center justify-center gap-3 pt-1">
            {REACTION_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-label={`React with ${emoji}`}
                onClick={() => void handleSendReaction(emoji)}
                className="card-editorial-glass flex h-11 w-11 items-center justify-center rounded-full text-lg transition hover:border-[#FFF0DC]/55 active:scale-90"
              >
                {emoji}
              </button>
            ))}
          </div>
        </section>

        <footer className="space-y-2 pb-2">
          <PillButton
            variant="primary"
            disabled={actionBusy}
            onClick={() => void postGameAction("/api/game/next-round")}
          >
            {isFinalRound ? "VIEW RESULTS" : "NEXT ROUND"}
          </PillButton>
        </footer>
      </AppShell>
    );
  }

  // Screen 7: Gameplay (After Dark, Simultaneous, or Truth or Dare)
  const isMyTurn = activeRound?.active_player_id === me.id;
  const activePlayerName = isMyTurn ? me.nickname : partner.nickname;

  const promptEyebrow = isAfterDark
    ? activeRound?.prompt?.answer_type === "action"
      ? "OPTIONAL CHALLENGE · +10 PTS"
      : "INTIMATE DISCUSSION · UNSCORED"
    : activeRound?.mode === "know_me"
      ? activeRound.active_player_id === me.id
        ? "ABOUT YOU · PICK YOUR REAL ANSWER"
        : `PREDICT ${partner.nickname.toUpperCase()}`
      : activeRound?.mode === "this_or_that"
        ? "CHOOSE PRIVATELY"
        : activeRound?.prompt
          ? activeRound.prompt.category.toUpperCase()
          : isMyTurn
            ? "YOUR TURN"
            : `${activePlayerName.toUpperCase()}'S TURN`;

  const agreedTierLabel = afterDark?.agreedTier
    ? TIER_LABEL_MAP[afterDark.agreedTier]
    : "01 Temptation";

  return (
    <div
      data-theme={isAfterDark ? "after-dark" : undefined}
      className="min-h-[100dvh]"
    >
      <AppShell className="gap-4">
        {/* Top HUD */}
        <header className="space-y-3">
          <div className="h-[2px] w-full overflow-hidden rounded-full bg-[#FFF0DC]/15">
            <div
              className="h-full bg-[#FFF0DC] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="font-sans text-[11px] font-medium uppercase tracking-[0.2em] text-[#FFF0DC]/65">
              ROUND {String(currentRoundNum).padStart(2, "0")} /{" "}
              {String(totalRounds).padStart(2, "0")}
            </span>
            <span className="font-sans text-[10px] uppercase tracking-[0.22em] text-[#FFF0DC]/50">
              {modeLabel}
            </span>
            <span className="rounded-full border border-[#FFF0DC]/20 bg-[#260509]/80 px-3 py-1 font-sans text-[11px] text-[#E8C594]">
              You {myScore} · {partner.nickname} {partnerScore}
            </span>
          </div>

          {isAfterDark ? (
            <div className="text-center">
              <Badge variant="champagne">
                Intensity set to: {agreedTierLabel}
              </Badge>
            </div>
          ) : null}
        </header>

        {/* Center Prompt Card */}
        <section className="my-auto space-y-5">
          <div
            className={`${
              isAfterDark ? "card-after-dark" : "card-editorial-glass"
            } flex min-h-[200px] flex-col items-center justify-center rounded-3xl p-6 text-center`}
          >
            <Badge variant="eyebrow" className="mb-4">
              {promptEyebrow}
            </Badge>

            {activeRound?.prompt ? (
              <p className="font-serif text-2xl font-normal leading-[1.22] text-[#FFF0DC] sm:text-3xl">
                &ldquo;{activeRound.prompt.prompt_text}&rdquo;
              </p>
            ) : (
              <p className="font-serif text-2xl font-normal leading-[1.22] text-[#FFF0DC]/85 sm:text-3xl">
                {isMyTurn
                  ? "Choose Truth or Dare."
                  : `Waiting for ${activePlayerName} to choose…`}
              </p>
            )}
          </div>

          {/* After Dark Gameplay Controls */}
          {isAfterDark && activeRound?.status === "active" ? (
            activeRound.prompt?.answer_type === "action" ? (
              activeRound.active_submission_status === "submitted" ? (
                isMyTurn ? (
                  <p className="text-center font-sans text-xs text-[#E8C594]">
                    Waiting for {partner.nickname} to confirm mutual
                    completion…
                  </p>
                ) : (
                  <PillButton
                    variant="primary"
                    disabled={actionBusy}
                    onClick={() =>
                      void postGameAction("/api/game/after-dark/resolve", {
                        action: "confirm_challenge",
                      })
                    }
                  >
                    CONFIRM MUTUAL COMPLETION (+10) ✓
                  </PillButton>
                )
              ) : isMyTurn ? (
                <PillButton
                  variant="primary"
                  disabled={actionBusy}
                  onClick={() =>
                    void postGameAction("/api/game/after-dark/resolve", {
                      action: "complete_challenge",
                    })
                  }
                >
                  COMPLETED CHALLENGE ✓
                </PillButton>
              ) : (
                <p className="text-center font-sans text-xs text-[#FFF0DC]/65">
                  {activePlayerName} is up—optional challenge, skip anytime.
                </p>
              )
            ) : (
              <PillButton
                variant="primary"
                disabled={actionBusy}
                onClick={() =>
                  void postGameAction("/api/game/after-dark/resolve", {
                    action: "complete_discussion",
                  })
                }
              >
                CONTINUE ✓
              </PillButton>
            )
          ) : isAfterDark &&
            (activeRound?.status === "completed" ||
              activeRound?.status === "skipped") ? (
            <div className="space-y-4 text-center">
              <Badge variant="champagne">
                {activeRound.status === "skipped"
                  ? "Skipped · Zero penalty"
                  : activeRound.prompt?.answer_type === "action"
                    ? `${activePlayerName} +10 pts · Confirmed`
                    : "Ready for next prompt"}
              </Badge>
              <PillButton
                variant="primary"
                disabled={actionBusy}
                onClick={() => void postGameAction("/api/game/next-round")}
              >
                {isFinalRound ? "VIEW RESULTS" : "NEXT ROUND"}
              </PillButton>
            </div>
          ) : null}

          {/* Simultaneous Options (Know Me / This or That) */}
          {isSimultaneous && activeRound?.status === "active" ? (
            <div className="space-y-3">
              <div
                className={
                  activeRound.mode === "this_or_that"
                    ? "grid grid-cols-1 gap-3 sm:grid-cols-2"
                    : "grid grid-cols-1 gap-2.5"
                }
              >
                {(activeRound.prompt?.options ?? []).map((option, idx) => {
                  const isSelected =
                    activeRound.mySubmission.hasSubmitted &&
                    activeRound.mySubmission.choiceIndex === idx;
                  const locked = activeRound.mySubmission.hasSubmitted;
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={locked || actionBusy}
                      onClick={() =>
                        void postGameAction("/api/game/submit", {
                          choiceIndex: idx,
                        })
                      }
                      className={`rounded-2xl p-4 text-left font-sans text-sm transition sm:text-base ${
                        isSelected
                          ? "border border-[#FFF0DC]/75 bg-[#790B13]/85 text-[#FFF0DC] shadow-[0_0_24px_rgba(121,11,19,0.65)]"
                          : locked
                            ? "card-editorial-glass text-[#FFF0DC]/45 opacity-60"
                            : "card-editorial-glass text-[#FFF0DC]/90 hover:border-[#FFF0DC]/45 active:scale-[0.99]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span>{option}</span>
                        {isSelected ? (
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#FFF0DC]"
                          />
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeRound.mySubmission.hasSubmitted ? (
                <p className="pt-1 text-center font-sans text-xs text-[#E8C594]">
                  Answer locked. Waiting for {partner.nickname}…
                </p>
              ) : (
                <div className="text-center">
                  <PillButton
                    variant="ghost"
                    disabled={actionBusy}
                    onClick={() =>
                      void postGameAction("/api/game/submit", { skip: true })
                    }
                  >
                    Skip (Zero Penalty)
                  </PillButton>
                </div>
              )}
            </div>
          ) : isSimultaneous && activeRound?.status === "skipped" ? (
            <div className="space-y-4 text-center">
              <Badge variant="champagne">Skipped · Zero penalty</Badge>
              <PillButton
                variant="primary"
                disabled={actionBusy}
                onClick={() => void postGameAction("/api/game/next-round")}
              >
                {isFinalRound ? "VIEW RESULTS" : "NEXT ROUND"}
              </PillButton>
            </div>
          ) : null}

          {/* Truth or Dare Interactive Area */}
          {!isSimultaneous && !isAfterDark && activeRound?.status === "pending" ? (
            isMyTurn ? (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() =>
                    void postGameAction("/api/game/truth-or-dare/choose", {
                      choice: "truth",
                    })
                  }
                  className="card-editorial-glass flex min-h-[96px] flex-col items-center justify-center gap-1.5 rounded-2xl p-4 text-center transition hover:border-[#FFF0DC]/50 active:scale-[0.98] disabled:opacity-50"
                >
                  <span className="font-sans text-[10px] tracking-[0.2em] text-[#FFF0DC]/55">
                    01
                  </span>
                  <span className="font-serif text-2xl text-[#FFF0DC]">
                    Truth
                  </span>
                </button>

                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() =>
                    void postGameAction("/api/game/truth-or-dare/choose", {
                      choice: "dare",
                    })
                  }
                  className="card-editorial-glass flex min-h-[96px] flex-col items-center justify-center gap-1.5 rounded-2xl p-4 text-center transition hover:border-[#FFF0DC]/50 active:scale-[0.98] disabled:opacity-50"
                >
                  <span className="font-sans text-[10px] tracking-[0.2em] text-[#FFF0DC]/55">
                    02
                  </span>
                  <span className="font-serif text-2xl text-[#FFF0DC]">
                    Dare
                  </span>
                </button>
              </div>
            ) : null
          ) : !isSimultaneous &&
            !isAfterDark &&
            activeRound?.status === "active" ? (
            activeRound.active_submission_status === "submitted" ? (
              isMyTurn ? (
                <p className="text-center font-sans text-xs text-[#E8C594]">
                  Waiting for {partner.nickname} to confirm…
                </p>
              ) : (
                <div className="space-y-2.5">
                  <PillButton
                    variant="primary"
                    disabled={actionBusy}
                    onClick={() =>
                      void postGameAction("/api/game/truth-or-dare/resolve", {
                        action: "confirm",
                      })
                    }
                  >
                    CONFIRM COMPLETION ✓
                  </PillButton>
                  <div className="text-center">
                    <PillButton
                      variant="ghost"
                      disabled={actionBusy}
                      onClick={() =>
                        void postGameAction("/api/game/truth-or-dare/resolve", {
                          action: "skip",
                        })
                      }
                    >
                      Skip Round
                    </PillButton>
                  </div>
                </div>
              )
            ) : isMyTurn ? (
              <div className="space-y-2.5">
                <PillButton
                  variant="primary"
                  disabled={actionBusy}
                  onClick={() =>
                    void postGameAction("/api/game/truth-or-dare/resolve", {
                      action: "complete",
                    })
                  }
                >
                  COMPLETED ✓
                </PillButton>
                <div className="text-center">
                  <PillButton
                    variant="ghost"
                    disabled={actionBusy}
                    onClick={() =>
                      void postGameAction("/api/game/truth-or-dare/resolve", {
                        action: "skip",
                      })
                    }
                  >
                    Skip (Zero Penalty)
                  </PillButton>
                </div>
              </div>
            ) : (
              <p className="text-center font-sans text-xs text-[#FFF0DC]/65">
                {activePlayerName} is up—confirm once they finish.
              </p>
            )
          ) : !isSimultaneous &&
            !isAfterDark &&
            (activeRound?.status === "completed" ||
              activeRound?.status === "skipped") ? (
            <div className="space-y-4 text-center">
              <Badge variant="champagne">
                {activeRound.status === "completed"
                  ? `${activePlayerName} +10 pts · Confirmed`
                  : "Skipped · Zero penalty"}
              </Badge>
              <PillButton
                variant="primary"
                disabled={actionBusy}
                onClick={() => void postGameAction("/api/game/next-round")}
              >
                {isFinalRound ? "VIEW RESULTS" : "NEXT ROUND"}
              </PillButton>
            </div>
          ) : null}

          {errorMsg ? (
            <p className="text-center font-sans text-xs text-[#F4A6A6]">
              {errorMsg}
            </p>
          ) : null}
        </section>

        {/* Persistent Safety Bar (After Dark) or Partner Presence Footer */}
        {isAfterDark ? (
          <footer
            aria-label="After Dark safety controls"
            className="grid grid-cols-3 gap-2 border-t border-[#FFF0DC]/14 pt-3"
          >
            <button
              type="button"
              disabled={actionBusy || activeRound?.status !== "active"}
              onClick={() =>
                void postGameAction("/api/game/after-dark/resolve", {
                  action: "skip",
                })
              }
              className="btn-liquid-glass min-h-[44px] rounded-full px-3 font-sans text-[10px] font-medium uppercase tracking-[0.14em] text-[#FFF0DC] disabled:opacity-45"
            >
              Skip
            </button>
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => setShowLevelModal(true)}
              className="btn-liquid-glass min-h-[44px] rounded-full px-3 font-sans text-[10px] font-medium uppercase tracking-[0.14em] text-[#FFF0DC] disabled:opacity-45"
            >
              Change Level
            </button>
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => void postGameAction("/api/game/after-dark/exit")}
              className="btn-liquid-glass min-h-[44px] rounded-full px-3 font-sans text-[10px] font-medium uppercase tracking-[0.14em] text-[#FFF0DC] disabled:opacity-45"
            >
              Exit Mode
            </button>
          </footer>
        ) : (
          <footer className="flex items-center justify-between border-t border-[#FFF0DC]/12 pt-3">
            <span className="font-sans text-xs text-[#FFF0DC]/55">
              {isSimultaneous
                ? activeRound?.partnerSubmission.hasSubmitted
                  ? `${partner.nickname} locked in ✓`
                  : `${partner.nickname} is choosing…`
                : isMyTurn
                  ? `${partner.nickname} is watching`
                  : `${activePlayerName}'s turn`}
            </span>
            <PillButton
              variant="ghost"
              className="px-2 py-1 text-[10px]"
              disabled={actionBusy}
              onClick={handleLeaveRoom}
            >
              Leave Room
            </PillButton>
          </footer>
        )}

        {/* Change Level Modal (After Dark) */}
        {showLevelModal ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="change-level-title"
            className="fixed inset-0 z-40 flex items-end justify-center bg-[#0E0204]/85 p-4 backdrop-blur-sm sm:items-center"
          >
            <GlassCard variant="after-dark" className="w-full max-w-md space-y-4 p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <Badge variant="eyebrow">ADJUST COMFORT</Badge>
                  <h2
                    id="change-level-title"
                    className="mt-1 font-serif text-2xl text-[#FFF0DC]"
                  >
                    Change Level
                  </h2>
                </div>
                <CircularGlassButton
                  label="Close Change Level"
                  onClick={() => setShowLevelModal(false)}
                >
                  ✕
                </CircularGlassButton>
              </div>

              <div className="space-y-2.5">
                {TIER_OPTIONS.map((tier) => (
                  <button
                    key={tier.key}
                    type="button"
                    disabled={actionBusy}
                    onClick={async () => {
                      await postGameAction("/api/game/after-dark/change-level", {
                        preferredTier: tier.id,
                      });
                      setShowLevelModal(false);
                    }}
                    className="w-full rounded-xl border border-[#FFF0DC]/20 bg-[#0E0204]/70 p-3.5 text-left transition hover:border-[#FFF0DC]/50"
                  >
                    <p className="font-serif text-xl text-[#FFF0DC]">
                      {tier.number} {tier.label}
                    </p>
                    <p className="mt-0.5 font-sans text-xs font-light text-[#FFF0DC]/65">
                      {tier.desc}
                    </p>
                  </button>
                ))}
              </div>
            </GlassCard>
          </div>
        ) : null}
      </AppShell>
    </div>
  );
}
