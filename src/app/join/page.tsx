"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AppShell,
  AvatarPicker,
  Badge,
  CircularGlassButton,
  GlassCard,
  PillButton,
  TextInput,
} from "@/components/ui";
import { broadcastRoomUpdatedOnce } from "@/lib/modules/realtime/lobby";
import type {
  SanitizedRoomState,
  SharedSanitizedRoomState,
} from "@/lib/supabase/types";

function JoinRoomForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCode = (searchParams.get("code") ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);

  const [roomCode, setRoomCode] = useState(initialCode);
  const [nickname, setNickname] = useState("");
  const [avatarId, setAvatarId] = useState("compass");
  const [codeError, setCodeError] = useState<string | undefined>();
  const [nameError, setNameError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    let hasError = false;
    const cleanCode = roomCode.trim().toUpperCase();
    const cleanName = nickname.trim();

    if (cleanCode.length !== 6) {
      setCodeError("Enter the 6-character room code.");
      hasError = true;
    } else {
      setCodeError(undefined);
    }

    if (!cleanName) {
      setNameError("Please enter your nickname.");
      hasError = true;
    } else if (cleanName.length > 20) {
      setNameError("Nickname must be 20 characters or fewer.");
      hasError = true;
    } else {
      setNameError(undefined);
    }

    if (hasError) return;

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/rooms/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: cleanCode,
          nickname: cleanName,
          avatarKey: avatarId,
        }),
      });

      const data = (await res.json()) as {
        state?: SanitizedRoomState;
        sharedState?: SharedSanitizedRoomState;
        error?: string;
      };

      if (!res.ok || !data.state) {
        setCodeError(data.error ?? "Unable to join room.");
        return;
      }

      await broadcastRoomUpdatedOnce(
        data.state.room.id,
        data.state.me.id,
        data.sharedState,
      );
      router.push("/lobby");
    } catch {
      setCodeError("Network error. Please check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <GlassCard className="my-auto space-y-6 p-6">
      <div>
        <h1 className="font-serif text-3xl font-normal leading-[1.08] text-[#FFF0DC] sm:text-4xl">
          Enter the room.
        </h1>
        <p className="mt-2 font-sans text-sm font-light text-[#FFF0DC]/70">
          Paste the 6-character code your partner shared with you.
        </p>
      </div>

      <form onSubmit={handleJoin} className="space-y-5" noValidate>
        <TextInput
          label="Room Code"
          placeholder="A7K9P2"
          maxLength={6}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          className="text-center font-semibold uppercase tracking-[0.35em]"
          value={roomCode}
          onChange={(e) => {
            const next = e.target.value
              .toUpperCase()
              .replace(/[^A-Z0-9]/g, "")
              .slice(0, 6);
            setRoomCode(next);
            if (codeError) setCodeError(undefined);
          }}
          error={codeError}
        />

        <TextInput
          label="Your Nickname"
          placeholder="e.g. Julian"
          maxLength={20}
          value={nickname}
          onChange={(e) => {
            setNickname(e.target.value);
            if (nameError) setNameError(undefined);
          }}
          error={nameError}
        />

        <AvatarPicker selectedId={avatarId} onSelect={setAvatarId} />

        <div className="pt-2">
          <PillButton type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting ? "JOINING ROOM…" : "JOIN ROOM"}
          </PillButton>
        </div>
      </form>
    </GlassCard>
  );
}

export default function JoinRoomPage() {
  return (
    <AppShell className="justify-start gap-6">
      {/* Top Bar */}
      <header className="flex items-center justify-between">
        <CircularGlassButton label="Back to Home" href="/">
          ←
        </CircularGlassButton>
        <Badge variant="eyebrow">JOIN A ROOM</Badge>
        <div className="w-11" aria-hidden="true" />
      </header>

      <Suspense
        fallback={
          <GlassCard className="my-auto p-6 text-center">
            <p className="font-sans text-sm text-[#FFF0DC]/60">Loading…</p>
          </GlassCard>
        }
      >
        <JoinRoomForm />
      </Suspense>
    </AppShell>
  );
}
