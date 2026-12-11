"use client";

import { useState } from "react";
import {
  AppShell,
  AvatarPicker,
  Badge,
  CircularGlassButton,
  GlassCard,
  PillButton,
  TextInput,
} from "@/components/ui";
import { formatRoomCode } from "@/lib/mock-data";
import type { PlayStyle, SanitizedRoomState } from "@/lib/supabase/types";

export default function CreateRoomPage() {
  const [nickname, setNickname] = useState("");
  const [avatarId, setAvatarId] = useState("crescent");
  const [playStyle, setPlayStyle] = useState<PlayStyle>("same_room");
  const [error, setError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [copiedState, setCopiedState] = useState<"idle" | "code" | "link">(
    "idle",
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed) {
      setError("Please enter a nickname to host the room.");
      return;
    }
    if (trimmed.length > 20) {
      setError("Nickname must be 20 characters or fewer.");
      return;
    }

    setError(undefined);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/rooms/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname: trimmed,
          avatarKey: avatarId,
          playStyle,
        }),
      });

      const data = (await res.json()) as {
        state?: SanitizedRoomState;
        error?: string;
      };

      if (!res.ok || !data.state) {
        setError(data.error ?? "Unable to create room.");
        return;
      }

      setCreatedCode(data.state.room.code);
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCopyCode() {
    if (!createdCode) return;
    try {
      await navigator.clipboard.writeText(createdCode);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
    setCopiedState("code");
    setTimeout(() => setCopiedState("idle"), 2000);
  }

  async function handleShareLink() {
    if (!createdCode) return;
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/join?code=${createdCode}`
        : `/join?code=${createdCode}`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: "Join my Between Us room",
          text: `Use room code ${formatRoomCode(createdCode)} to join me on Between Us.`,
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or share failed; fall back to clipboard copy
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Fallback for restricted environments
    }
    setCopiedState("link");
    setTimeout(() => setCopiedState("idle"), 2000);
  }

  return (
    <AppShell className="justify-start gap-6">
      {/* Top Bar */}
      <header className="flex items-center justify-between">
        <CircularGlassButton label="Back to Home" href="/">
          ←
        </CircularGlassButton>
        <Badge variant="eyebrow">HOST A ROOM</Badge>
        <div className="w-11" aria-hidden="true" />
      </header>

      {!createdCode ? (
        <GlassCard className="my-auto space-y-6 p-6">
          <div>
            <h1 className="font-serif text-3xl font-normal leading-[1.08] text-[#FFF0DC] sm:text-4xl">
              Set your stage.
            </h1>
            <p className="mt-2 font-sans text-sm font-light text-[#FFF0DC]/70">
              Choose how your partner sees you before generating your invite code.
            </p>
          </div>

          <form onSubmit={handleCreate} className="space-y-5" noValidate>
            <TextInput
              label="Your Nickname"
              placeholder="e.g. Maya"
              maxLength={20}
              value={nickname}
              onChange={(e) => {
                setNickname(e.target.value);
                if (error) setError(undefined);
              }}
              error={error}
            />

            <AvatarPicker selectedId={avatarId} onSelect={setAvatarId} />

            {/* Same Room / Long Distance Segmented Pill */}
            <div className="flex flex-col gap-2">
              <span className="font-sans text-[11px] font-medium uppercase tracking-[0.22em] text-[#FFF0DC]/65">
                Where Are You Playing?
              </span>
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
                  const active = playStyle === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setPlayStyle(option.id)}
                      className={`h-10 rounded-full font-sans text-[11px] font-medium uppercase tracking-[0.14em] transition ${
                        active
                          ? "bg-[#790B13] text-[#FFF0DC] shadow-[inset_0_1px_0_rgba(255,240,220,0.3)]"
                          : "text-[#FFF0DC]/60 hover:text-[#FFF0DC]"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2">
              <PillButton
                type="submit"
                variant="primary"
                disabled={isSubmitting}
              >
                {isSubmitting ? "CREATING ROOM…" : "GENERATE ROOM CODE"}
              </PillButton>
            </div>
          </form>
        </GlassCard>
      ) : (
        <GlassCard className="my-auto space-y-6 p-6 text-center">
          <div>
            <Badge variant="champagne">ROOM READY</Badge>
            <h1 className="mt-3 font-serif text-3xl font-normal leading-[1.08] text-[#FFF0DC]">
              Share your code.
            </h1>
            <p className="mt-2 font-sans text-sm font-light text-[#FFF0DC]/70">
              Send this private code to your partner to unlock the lobby.
            </p>
          </div>

          {/* Luminous Hairline Room Code Panel */}
          <div className="rounded-2xl border border-[#FFF0DC]/40 bg-[#160305]/75 px-4 py-6 shadow-[inset_0_1px_0_rgba(255,240,220,0.22)]">
            <p className="font-sans text-[10px] uppercase tracking-[0.24em] text-[#FFF0DC]/50">
              INVITE CODE
            </p>
            <p className="mt-2 pl-[0.35em] font-sans text-3xl font-semibold tracking-[0.35em] text-[#FFF0DC]">
              {formatRoomCode(createdCode)}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <PillButton variant="glass" onClick={handleCopyCode} icon={null}>
              {copiedState === "code" ? "COPIED ✓" : "COPY CODE"}
            </PillButton>
            <PillButton variant="primary" onClick={handleShareLink} icon={null}>
              {copiedState === "link" ? "LINK COPIED ✓" : "SHARE LINK"}
            </PillButton>
          </div>

          <div className="border-t border-[#FFF0DC]/12 pt-4">
            <PillButton href="/lobby" variant="primary">
              ENTER LOBBY
            </PillButton>
          </div>
        </GlassCard>
      )}
    </AppShell>
  );
}
