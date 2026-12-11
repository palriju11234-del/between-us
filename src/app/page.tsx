"use client";

import { useState } from "react";
import {
  AppShell,
  Badge,
  CircularGlassButton,
  GlassCard,
  PillButton,
} from "@/components/ui";

export default function HomePage() {
  const [showHowToPlay, setShowHowToPlay] = useState(false);

  return (
    <AppShell>
      {/* Top Bar */}
      <header className="flex items-center justify-between">
        <div className="w-11" aria-hidden="true" />
        <span className="font-sans text-[11px] font-medium uppercase tracking-[0.28em] text-[#FFF0DC]/85">
          BETWEEN US
        </span>
        <CircularGlassButton
          label="How to Play"
          onClick={() => setShowHowToPlay(true)}
        >
          ?
        </CircularGlassButton>
      </header>

      {/* Hero Centerpiece */}
      <section className="relative my-auto flex flex-col items-center py-10 text-center">
        {/* Soft glowing #790B13 radial halo behind the headline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#790B13]/45 blur-3xl"
        />

        <Badge variant="eyebrow" className="mb-5">
          TWO PHONES · ONE CONNECTION
        </Badge>

        <h1 className="font-serif text-5xl font-light leading-[0.98] tracking-[-0.02em] text-[#FFF0DC] sm:text-6xl">
          <span className="block">Between</span>
          <span className="block italic">Us.</span>
        </h1>

        <p className="mt-5 max-w-[260px] font-sans text-sm font-light leading-relaxed text-[#FFF0DC]/75 sm:text-base">
          Play together. Laugh a little. Get closer.
        </p>
      </section>

      {/* Bottom Action Stack */}
      <footer className="flex flex-col gap-3 pb-2">
        <PillButton href="/create" variant="primary">
          CREATE A ROOM
        </PillButton>
        <PillButton href="/join" variant="glass">
          JOIN A ROOM
        </PillButton>
        <p className="mt-2 text-center font-sans text-[11px] tracking-[0.06em] text-[#FFF0DC]/48">
          Private invite-only rooms · No account needed
        </p>
      </footer>

      {/* How to Play Modal */}
      {showHowToPlay ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="how-to-play-title"
          className="fixed inset-0 z-40 flex items-end justify-center bg-[#0E0204]/80 p-4 backdrop-blur-sm sm:items-center"
        >
          <GlassCard className="w-full max-w-md space-y-5 p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Badge variant="eyebrow">HOW TO PLAY</Badge>
                <h2
                  id="how-to-play-title"
                  className="mt-1 font-serif text-3xl font-normal leading-[1.08] text-[#FFF0DC]"
                >
                  Two phones, one room.
                </h2>
              </div>
              <CircularGlassButton
                label="Close How to Play"
                onClick={() => setShowHowToPlay(false)}
              >
                ✕
              </CircularGlassButton>
            </div>

            <ol className="space-y-3 font-sans text-sm font-light leading-relaxed text-[#FFF0DC]/80">
              <li className="flex gap-3">
                <span className="font-sans text-xs font-medium tracking-[0.2em] text-[#E8C594]">
                  01
                </span>
                <span>One partner creates a private room and shares the 6-character code.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-sans text-xs font-medium tracking-[0.2em] text-[#E8C594]">
                  02
                </span>
                <span>Both join on their own phone, tap Ready, and pick a game mode.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-sans text-xs font-medium tracking-[0.2em] text-[#E8C594]">
                  03
                </span>
                <span>Answers stay hidden until both submit—skip anytime with zero penalty.</span>
              </li>
            </ol>

            <PillButton
              variant="primary"
              onClick={() => setShowHowToPlay(false)}
            >
              GOT IT
            </PillButton>
          </GlassCard>
        </div>
      ) : null}
    </AppShell>
  );
}
