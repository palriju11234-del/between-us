"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AppShell,
  Badge,
  CircularGlassButton,
  GlassCard,
  PillButton,
} from "@/components/ui";
import {
  AFTER_DARK_MODE,
  CORE_MODES,
  type GameModeSpec,
} from "@/lib/mock-data";
import { projectSharedStateForPlayer } from "@/lib/modules/rooms/projection";
import {
  subscribeToRoomLobby,
  type LobbyRealtimeHandle,
} from "@/lib/modules/realtime/lobby";
import type {
  SanitizedRoomState,
  SharedSanitizedRoomState,
} from "@/lib/supabase/types";

const MODE_ID_MAP: Record<string, "truth_or_dare" | "know_me" | "this_or_that"> = {
  "truth-or-dare": "truth_or_dare",
  "know-me": "know_me",
  "this-or-that": "this_or_that",
};

function ModesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const exitedNotice = searchParams.get("notice") === "exited";

  const [roomState, setRoomState] = useState<SanitizedRoomState | null>(null);
  const [selectedMode, setSelectedMode] = useState<GameModeSpec | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const realtimeRef = useRef<LobbyRealtimeHandle | null>(null);

  const fetchRoomState = useCallback(async () => {
    try {
      const res = await fetch("/api/rooms/state", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { state?: SanitizedRoomState };
      if (data.state) {
        setRoomState(data.state);
        if (
          data.state.room.status === "playing" ||
          data.state.room.status === "completed"
        ) {
          router.push("/play");
        }
      }
    } catch {
      // Ignore transient network errors
    }
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/rooms/state", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { state?: SanitizedRoomState };
        if (data.state && !cancelled) {
          setRoomState(data.state);
          if (
            data.state.room.status === "playing" ||
            data.state.room.status === "completed"
          ) {
            router.push("/play");
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [router]);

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
            const projected = projectSharedStateForPlayer(sharedState, prev.me.id);
            if (
              projected &&
              (projected.room.status === "playing" ||
                projected.room.status === "completed")
            ) {
              router.push("/play");
            }
            return projected ?? prev;
          });
        } else {
          void fetchRoomState();
        }
      },
      onPresenceChange: () => {},
    });
    realtimeRef.current = handle;
    return () => {
      realtimeRef.current = null;
      handle.unsubscribe();
    };
  }, [roomId, myId, fetchRoomState, router]);

  function openModeSheet(mode: GameModeSpec) {
    setErrorMsg(null);
    setSelectedMode(mode);
  }

  async function handleStartMatch() {
    if (!selectedMode || actionBusy) {
      return;
    }

    setErrorMsg(null);
    setActionBusy(true);
    try {
      const endpoint = selectedMode.isAdult
        ? "/api/game/after-dark/enter"
        : "/api/game/start";
      const payload = selectedMode.isAdult
        ? undefined
        : { mode: MODE_ID_MAP[selectedMode.id] };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload ? JSON.stringify(payload) : undefined,
      });

      const data = (await res.json()) as {
        state?: SanitizedRoomState;
        sharedState?: SharedSanitizedRoomState;
        error?: string;
      };

      if (!res.ok || !data.state) {
        setErrorMsg(data.error ?? "Could not start match.");
        return;
      }

      await realtimeRef.current?.notifyRoomUpdated(data.sharedState);
      router.push("/play");
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setActionBusy(false);
    }
  }

  const isHost = roomState?.me.is_host ?? true;

  return (
    <AppShell className="justify-start gap-6 pb-10">
      {/* Header */}
      <header className="space-y-4">
        <div className="flex items-center justify-between">
          <CircularGlassButton label="Back to Lobby" href="/lobby">
            ←
          </CircularGlassButton>
          <Badge variant="eyebrow">SELECT YOUR EXPERIENCE</Badge>
          <div className="w-11" aria-hidden="true" />
        </div>

        <h1 className="font-serif text-3xl font-normal leading-[1.08] text-[#FFF0DC] sm:text-4xl">
          How are we playing tonight?
        </h1>

        {exitedNotice ? (
          <div className="rounded-xl border border-[#FFF0DC]/20 bg-[#260509]/70 px-4 py-2.5 text-center font-sans text-xs text-[#FFF0DC]/80">
            Returned to mode selection
          </div>
        ) : null}
      </header>

      {/* Numbered Core Mode Cards (01 - 03) */}
      <section aria-label="Core game modes" className="grid grid-cols-1 gap-4">
        {CORE_MODES.map((mode) => (
          <button
            key={mode.id}
            type="button"
            onClick={() => openModeSheet(mode)}
            className="card-editorial-glass group w-full rounded-2xl p-5 text-left transition hover:border-[#FFF0DC]/42 active:scale-[0.99]"
          >
            <div className="flex items-center justify-between">
              <span className="font-sans text-xs tracking-[0.2em] text-[#FFF0DC]/55">
                {mode.number}
              </span>
              <span
                aria-hidden="true"
                className="text-sm text-[#FFF0DC]/70 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#FFF0DC]"
              >
                ↗
              </span>
            </div>

            <h2 className="mt-2 font-serif text-2xl font-normal text-[#FFF0DC]">
              {mode.title}
            </h2>

            <div
              aria-hidden="true"
              className="my-3 h-px w-full bg-gradient-to-r from-[#790B13]/80 via-[#FFF0DC]/20 to-transparent"
            />

            <p className="font-sans text-xs font-light tracking-[0.04em] text-[#FFF0DC]/65">
              <span className="text-[#E8C594]/90">{mode.turnType}</span>
              {" · "}
              <span className="italic">{mode.tagline}</span>
            </p>
          </button>
        ))}
      </section>

      {/* Separated Divider + 18+ Card */}
      <section aria-label="Adults only mode" className="space-y-4 pt-1">
        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-[#FFF0DC]/16" />
          <span className="font-sans text-[10px] font-medium uppercase tracking-[0.24em] text-[#FFF0DC]/50">
            ADULTS ONLY · 18+
          </span>
          <div className="h-px flex-1 bg-[#FFF0DC]/16" />
        </div>

        <button
          type="button"
          onClick={() => openModeSheet(AFTER_DARK_MODE)}
          className="card-after-dark group w-full rounded-2xl p-5 text-left transition hover:border-[#FFF0DC]/40 active:scale-[0.99]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-sans text-xs tracking-[0.2em] text-[#FFF0DC]/50">
              {AFTER_DARK_MODE.number}
            </span>
            <div className="flex items-center gap-2.5">
              <Badge variant="adult">18+ OPT-IN</Badge>
              <span
                aria-hidden="true"
                className="text-sm text-[#FFF0DC]/65 transition group-hover:text-[#FFF0DC]"
              >
                ↗
              </span>
            </div>
          </div>

          <h2 className="mt-2 font-serif text-2xl font-normal text-[#FFF0DC]">
            {AFTER_DARK_MODE.title}
          </h2>

          <div
            aria-hidden="true"
            className="my-3 h-px w-full bg-gradient-to-r from-[#96111B]/70 via-[#FFF0DC]/15 to-transparent"
          />

          <p className="font-sans text-xs font-light italic tracking-[0.04em] text-[#FFF0DC]/60">
            {AFTER_DARK_MODE.tagline}
          </p>
        </button>
      </section>

      {/* Screen 6: Mode Rules Pre-Match Sheet */}
      {selectedMode ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="mode-rules-title"
          className="fixed inset-0 z-40 flex items-end justify-center bg-[#0E0204]/80 p-4 backdrop-blur-sm sm:items-center"
        >
          <GlassCard
            variant={selectedMode.isAdult ? "after-dark" : "default"}
            className="w-full max-w-md space-y-5 p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <Badge variant="eyebrow">MODE {selectedMode.number}</Badge>
                  {selectedMode.isAdult ? (
                    <Badge variant="adult">18+ OPT-IN</Badge>
                  ) : null}
                </div>
                <h2
                  id="mode-rules-title"
                  className="mt-2 font-serif text-3xl font-normal leading-[1.08] text-[#FFF0DC]"
                >
                  {selectedMode.title}
                </h2>
              </div>
              <CircularGlassButton
                label="Close Mode Rules"
                onClick={() => setSelectedMode(null)}
              >
                ✕
              </CircularGlassButton>
            </div>

            <ul className="space-y-2.5 font-sans text-sm font-light leading-relaxed text-[#FFF0DC]/80">
              {selectedMode.rules.map((rule, idx) => (
                <li key={rule} className="flex items-start gap-3">
                  <span className="mt-0.5 font-sans text-xs font-medium tracking-[0.18em] text-[#E8C594]">
                    0{idx + 1}
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>

            <div className="pt-1">
              <Badge
                variant="champagne"
                className="w-full justify-center py-2 text-center"
              >
                {selectedMode.isAdult
                  ? "+10 pts only for mutually agreed challenges · Exit anytime"
                  : selectedMode.scoringBadge}
              </Badge>
            </div>

            {errorMsg ? (
              <p className="rounded-xl border border-[#F4A6A6]/40 bg-[#160305]/70 px-4 py-3 text-center font-sans text-xs text-[#F4A6A6]">
                {errorMsg}
              </p>
            ) : null}

            {isHost ? (
              <PillButton
                variant="primary"
                onClick={handleStartMatch}
                disabled={actionBusy}
              >
                {actionBusy
                  ? "OPENING…"
                  : selectedMode.isAdult
                    ? "CONTINUE TO CONSENT GATE"
                    : "START MATCH"}
              </PillButton>
            ) : (
              <p className="rounded-xl border border-[#FFF0DC]/20 bg-[#160305]/70 px-4 py-3 text-center font-sans text-xs text-[#FFF0DC]/75">
                Only the host can start the match.
              </p>
            )}
          </GlassCard>
        </div>
      ) : null}
    </AppShell>
  );
}

export default function ModesPage() {
  return (
    <Suspense
      fallback={
        <AppShell className="justify-center">
          <GlassCard className="p-6 text-center">
            <p className="font-sans text-sm text-[#FFF0DC]/60">Loading…</p>
          </GlassCard>
        </AppShell>
      }
    >
      <ModesContent />
    </Suspense>
  );
}
