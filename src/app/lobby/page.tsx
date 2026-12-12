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
import { formatRoomCode, getAvatarSymbol } from "@/lib/mock-data";
import { projectSharedStateForPlayer } from "@/lib/modules/rooms/projection";
import {
  subscribeToRoomLobby,
  type LobbyRealtimeHandle,
} from "@/lib/modules/realtime/lobby";
import type {
  PlayStyle,
  RoundCount,
  SanitizedRoomState,
  SharedSanitizedRoomState,
} from "@/lib/supabase/types";

export default function LobbyPage() {
  const router = useRouter();
  const [roomState, setRoomState] = useState<SanitizedRoomState | null>(null);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const realtimeRef = useRef<LobbyRealtimeHandle | null>(null);

  const fetchRoomState = useCallback(async () => {
    try {
      const res = await fetch("/api/rooms/state", { cache: "no-store" });
      const data = (await res.json()) as {
        state?: SanitizedRoomState;
        error?: string;
      };

      if (!res.ok || !data.state) {
        setRoomState(null);
        setErrorMessage(data.error ?? "Your room session has ended.");
        return;
      }

      setErrorMessage(null);
      setRoomState(data.state);
    } catch {
      setErrorMessage("Could not refresh room state.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initial authoritative fetch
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
          setErrorMessage(data.error ?? "Your room session has ended.");
        } else {
          setErrorMessage(null);
          setRoomState(data.state);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMessage("Could not refresh room state.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Redirect to /play if match has started
  useEffect(() => {
    if (roomState?.room.status === "playing" || roomState?.room.status === "completed") {
      router.push("/play");
    }
  }, [roomState?.room.status, router]);

  // Mobile background/foreground reconnect check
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

  // Supabase Realtime Presence + Broadcast subscription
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
            return (
              projectSharedStateForPlayer(
                sharedState,
                prev.me.id,
                prev.activeRound?.mySubmission.choiceIndex ?? null,
                prev.activeRound?.id ?? null,
              ) ?? prev
            );
          });
        } else {
          void fetchRoomState();
        }
      },
      onPresenceChange: (ids) => {
        setOnlineIds(ids);
      },
    });
    realtimeRef.current = handle;

    return () => {
      realtimeRef.current = null;
      void handle.unsubscribe();
    };
  }, [roomId, myId, fetchRoomState]);

  async function handleCopyRoomCode() {
    if (!roomState) return;
    try {
      await navigator.clipboard.writeText(roomState.room.code);
    } catch {
      // Clipboard fallback
    }
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  async function handleToggleReady() {
    if (!roomState || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await fetch("/api/rooms/ready", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ready: !roomState.me.ready }),
      });
      const data = (await res.json()) as {
        state?: SanitizedRoomState;
        sharedState?: SharedSanitizedRoomState;
        error?: string;
      };
      if (res.ok && data.state) {
        setRoomState(data.state);
        await realtimeRef.current?.notifyRoomUpdated(data.sharedState);
      }
    } finally {
      setActionBusy(false);
    }
  }

  async function handleUpdateSettings(patch: {
    rounds?: RoundCount;
    play_style?: PlayStyle;
  }) {
    if (!roomState?.me.is_host || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await fetch("/api/rooms/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as {
        state?: SanitizedRoomState;
        sharedState?: SharedSanitizedRoomState;
        error?: string;
      };
      if (res.ok && data.state) {
        setRoomState(data.state);
        await realtimeRef.current?.notifyRoomUpdated(data.sharedState);
      }
    } finally {
      setActionBusy(false);
    }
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
          <Badge variant="eyebrow">CONNECTING</Badge>
          <p className="mt-2 font-serif text-2xl text-[#FFF0DC]">
            Entering the lobby…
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
            {errorMessage ?? "Create a new room or join with a partner's code."}
          </p>
          <div className="space-y-3 pt-2">
            <PillButton href="/create" variant="primary">
              CREATE A ROOM
            </PillButton>
            <PillButton href="/join" variant="glass">
              JOIN A ROOM
            </PillButton>
          </div>
        </GlassCard>
      </AppShell>
    );
  }

  const { room, me, partner } = roomState;
  const bothReady = Boolean(partner && me.ready && partner.ready);
  const partnerOnline = partner ? onlineIds.has(partner.id) : false;

  return (
    <AppShell className="gap-5">
      {/* Header */}
      <header className="space-y-4">
        <div className="flex items-center justify-between">
          <CircularGlassButton
            label="Leave Room"
            onClick={handleLeaveRoom}
            disabled={actionBusy}
          >
            ←
          </CircularGlassButton>
          <button
            type="button"
            onClick={handleCopyRoomCode}
            className="card-editorial-glass inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 py-1.5 font-sans text-xs font-medium tracking-[0.22em] text-[#FFF0DC] transition hover:border-[#FFF0DC]/50"
          >
            <span>{formatRoomCode(room.code)}</span>
            <span className="text-[10px] tracking-[0.14em] text-[#E8C594]">
              {copiedCode ? "COPIED" : "COPY"}
            </span>
          </button>
          <div className="w-11" aria-hidden="true" />
        </div>

        <div className="text-center">
          <Badge variant="eyebrow">
            {bothReady ? "BOTH PLAYERS READY" : "WAITING FOR BOTH PLAYERS"}
          </Badge>
          <h1 className="mt-1 font-serif text-3xl font-normal leading-[1.08] text-[#FFF0DC]">
            The Lobby
          </h1>
        </div>
      </header>

      {/* Two-Player Split Showcase */}
      <section className="grid grid-cols-2 gap-3">
        {/* You */}
        <GlassCard
          className={`flex min-w-0 flex-col items-center gap-3 p-4 text-center transition ${
            me.ready ? "border-[#FFF0DC]/40" : ""
          }`}
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#FFF0DC]/35 bg-[#790B13]/80 font-serif text-2xl text-[#FFF0DC]">
            {getAvatarSymbol(me.avatar_key)}
          </div>
          <div className="w-full min-w-0">
            <p className="truncate font-serif text-xl text-[#FFF0DC]">
              {me.nickname}
            </p>
            <p className="font-sans text-[10px] uppercase tracking-[0.2em] text-[#FFF0DC]/50">
              {me.is_host ? "YOU · HOST" : "YOU · PARTNER"}
            </p>
          </div>
          <Badge variant={me.ready ? "ready" : "waiting"}>
            {me.ready ? "READY" : "NOT READY"}
          </Badge>
        </GlassCard>

        {/* Partner */}
        {partner ? (
          <GlassCard
            className={`flex min-w-0 flex-col items-center gap-3 p-4 text-center transition ${
              partner.ready ? "border-[#FFF0DC]/40" : ""
            }`}
          >
            <div className="relative flex h-14 w-14 items-center justify-center rounded-full border border-[#FFF0DC]/35 bg-[#260509] font-serif text-2xl text-[#FFF0DC]">
              {getAvatarSymbol(partner.avatar_key)}
              <span
                title={partnerOnline ? "Connected" : "Reconnecting"}
                className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#160305] ${
                  partnerOnline ? "bg-[#E8C594]" : "bg-[#FFF0DC]/30"
                }`}
              />
            </div>
            <div className="w-full min-w-0">
              <p className="truncate font-serif text-xl text-[#FFF0DC]">
                {partner.nickname}
              </p>
              <p className="font-sans text-[10px] uppercase tracking-[0.2em] text-[#FFF0DC]/50">
                {partner.is_host ? "HOST" : "PARTNER"} ·{" "}
                {partnerOnline ? "LIVE" : "AWAY"}
              </p>
            </div>
            <Badge variant={partner.ready ? "ready" : "waiting"}>
              {partner.ready ? "READY" : "NOT READY"}
            </Badge>
          </GlassCard>
        ) : (
          <GlassCard
            variant="dashed"
            className="flex min-w-0 flex-col items-center justify-center gap-2 p-4 text-center"
          >
            <div className="flex h-14 w-14 animate-pulse items-center justify-center rounded-full border border-dashed border-[#FFF0DC]/25 text-lg text-[#FFF0DC]/35">
              ···
            </div>
            <p className="font-sans text-xs font-light leading-snug text-[#FFF0DC]/55">
              Waiting for partner to join…
            </p>
          </GlassCard>
        )}
      </section>

      {/* Host Controls + Bottom CTA */}
      <footer className="space-y-4">
        <GlassCard className="space-y-3.5 p-4">
          <div className="flex items-center justify-between">
            <Badge variant="eyebrow">MATCH LENGTH</Badge>
            <span className="font-sans text-xs text-[#FFF0DC]/60">
              {room.settings.rounds} Rounds ·{" "}
              {room.settings.play_style === "long_distance"
                ? "Long Distance"
                : "Same Room"}
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label="Round count"
            className="grid grid-cols-3 gap-2"
          >
            {([5, 10, 15] as const).map((count) => {
              const selected = room.settings.rounds === count;
              return (
                <button
                  key={count}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={!me.is_host || actionBusy}
                  onClick={() => handleUpdateSettings({ rounds: count })}
                  className={`h-11 rounded-full border font-sans text-xs font-medium uppercase tracking-[0.16em] transition disabled:cursor-default ${
                    selected
                      ? "border-[#FFF0DC]/70 bg-[#790B13]/85 text-[#FFF0DC] shadow-[0_0_18px_rgba(121,11,19,0.55)]"
                      : "border-[#FFF0DC]/18 bg-[#160305]/50 text-[#FFF0DC]/65 hover:border-[#FFF0DC]/40 hover:text-[#FFF0DC] disabled:opacity-55"
                  }`}
                >
                  {count} Rounds
                </button>
              );
            })}
          </div>

          {me.is_host ? (
            <div
              role="radiogroup"
              aria-label="Play style"
              className="grid grid-cols-2 gap-1.5 rounded-full border border-[#FFF0DC]/16 bg-[#160305]/70 p-1"
            >
              {(
                [
                  { id: "same_room", label: "Same Room" },
                  { id: "long_distance", label: "Long Distance" },
                ] as const
              ).map((option) => {
                const active = room.settings.play_style === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={actionBusy}
                    onClick={() =>
                      handleUpdateSettings({ play_style: option.id })
                    }
                    className={`h-9 rounded-full font-sans text-[10px] font-medium uppercase tracking-[0.14em] transition ${
                      active
                        ? "bg-[#790B13] text-[#FFF0DC]"
                        : "text-[#FFF0DC]/55 hover:text-[#FFF0DC]"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          ) : null}
        </GlassCard>

        <div className="space-y-2.5">
          {bothReady && me.is_host ? (
            <PillButton href="/modes" variant="primary">
              CHOOSE A MODE
            </PillButton>
          ) : bothReady && !me.is_host ? (
            <p className="py-2 text-center font-sans text-xs text-[#E8C594]">
              Both ready · Waiting for {partner?.nickname ?? "host"} to choose a
              mode…
            </p>
          ) : null}

          <PillButton
            variant={bothReady && me.is_host ? "glass" : "primary"}
            onClick={handleToggleReady}
            disabled={actionBusy}
            icon={null}
          >
            {me.ready ? "READY ✓" : "I'M READY →"}
          </PillButton>

          <div className="text-center">
            <PillButton
              variant="ghost"
              onClick={handleLeaveRoom}
              disabled={actionBusy}
            >
              Leave Room
            </PillButton>
          </div>
        </div>
      </footer>
    </AppShell>
  );
}
