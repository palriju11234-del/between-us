"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Badge,
  CircularGlassButton,
  GlassCard,
  PillButton,
} from "@/components/ui";
import { PoemAnimation } from "@/components/ui/3d-animation";

const BETWEEN_US_POEM_HTML = `<p>Two phones, one <span>connection</span>, and zero boredom. Late-night <span>truths</span>, playful <span>dares</span>, and the quiet <span>sparks</span> that bring you closer. Laugh a little, predict each other's <span>mind</span>, and turn ordinary nights into <span>unforgettable</span> moments—just <span>between us</span>.</p>`;

const PREVIEW_MODES = [
  {
    number: "01",
    title: "Truth or Dare",
    tagline: "Bold. Playful. Spontaneous.",
  },
  {
    number: "02",
    title: "Know Me",
    tagline: "Predict. Reveal. Laugh.",
  },
  {
    number: "03",
    title: "This or That",
    tagline: "Quick. Synced. Unfiltered.",
  },
] as const;

export default function HomePage() {
  const [showHowToPlay, setShowHowToPlay] = useState(false);

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden bg-[#160305]">
      {/* Above-the-Fold 3D Gallery Room Hero */}
      <section className="relative flex min-h-[100dvh] w-full flex-col justify-between overflow-hidden">
        {/* Full-Viewport 3D Perspective Gallery Room + Centered Couple */}
        <div className="absolute inset-0 z-0">
          <PoemAnimation
            poemHTML={BETWEEN_US_POEM_HTML}
            boyImageUrl="/illustration/between-us-hero-couple.svg"
          />
        </div>

        {/* Smooth Bottom Dark-Crimson Scrim for crisp UI legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 top-[36%] z-20 md:top-[48%]"
          style={{
            background:
              "linear-gradient(to top, #160305 0%, rgba(22, 3, 5, 0.94) 48%, rgba(22, 3, 5, 0.65) 75%, transparent 100%)",
          }}
        />

        {/* Floating Minimal Top Bar */}
        <header className="relative z-30 mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5 md:px-10 md:py-7">
          <span className="font-sans text-[11px] font-medium uppercase tracking-[0.28em] text-[#FFF0DC]/90 drop-shadow-[0_2px_10px_rgba(22,3,5,0.95)]">
            BETWEEN US
          </span>
          <CircularGlassButton
            label="How to Play"
            onClick={() => setShowHowToPlay(true)}
          >
            ?
          </CircularGlassButton>
        </header>

        {/* Bottom Editorial Title + Thumb-Friendly CTA Overlay */}
        <div className="relative z-30 mx-auto flex w-full max-w-5xl flex-col items-center px-5 pb-6 pt-2 text-center sm:pb-8 md:flex-row md:items-end md:justify-between md:px-10 md:pb-10 md:text-left">
          <div className="animate-hero-rise max-w-md">
            <p className="mb-1.5 font-sans text-[10px] font-medium uppercase tracking-[0.22em] text-[#E8C594] drop-shadow-[0_2px_14px_rgba(22,3,5,0.95)] sm:text-[11px]">
              TWO PHONES · ONE CONNECTION
            </p>
            <h1 className="font-serif text-5xl font-light leading-[0.95] tracking-[-0.02em] text-[#FFF0DC] drop-shadow-[0_2px_14px_rgba(22,3,5,0.95)] sm:text-6xl">
              Between <span className="italic">Us.</span>
            </h1>
            <p className="mt-2 font-sans text-xs font-light leading-relaxed text-[#FFF0DC]/85 drop-shadow-[0_2px_14px_rgba(22,3,5,0.95)] sm:text-sm">
              Private real-time games for two. Laugh a little. Get closer.
            </p>
          </div>

          <div className="animate-hero-rise-delay mt-4 flex w-full max-w-sm flex-col gap-2.5 md:mt-0 md:w-[340px]">
            <PillButton href="/create" variant="primary">
              CREATE A ROOM
            </PillButton>
            <PillButton href="/join" variant="glass">
              JOIN A ROOM
            </PillButton>
            <p className="mt-0.5 text-center font-sans text-[11px] tracking-[0.06em] text-[#FFF0DC]/50 md:text-right">
              Private invite-only rooms · No account needed
            </p>
          </div>
        </div>
      </section>

      {/* Editorial Preview Strip */}
      <section
        aria-label="Game modes preview"
        className="relative z-10 mx-auto w-full max-w-5xl px-5 pb-10 pt-4 md:px-10 md:pb-12"
      >
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3 md:gap-4">
          {PREVIEW_MODES.map((mode) => (
            <Link
              key={mode.number}
              href="/create"
              className="card-editorial-glass group block rounded-2xl p-5 transition hover:border-[#FFF0DC]/42 active:scale-[0.99]"
            >
              <div className="flex items-center justify-between">
                <span className="font-sans text-xs tracking-[0.2em] text-[#FFF0DC]/55">
                  {mode.number}
                </span>
                <span
                  aria-hidden="true"
                  className="text-sm text-[#FFF0DC]/70 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#FFF0DC]"
                >
                  ↗
                </span>
              </div>
              <h2 className="mt-2 font-serif text-xl font-normal text-[#FFF0DC]">
                {mode.title}
              </h2>
              <p className="mt-2 font-sans text-xs font-light italic tracking-[0.04em] text-[#FFF0DC]/60">
                {mode.tagline}
              </p>
            </Link>
          ))}
        </div>
      </section>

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
                <span>
                  One partner creates a private room and shares the 6-character
                  code.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="font-sans text-xs font-medium tracking-[0.2em] text-[#E8C594]">
                  02
                </span>
                <span>
                  Both join on their own phone, tap Ready, and pick a game mode.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="font-sans text-xs font-medium tracking-[0.2em] text-[#E8C594]">
                  03
                </span>
                <span>
                  Answers stay hidden until both submit—skip anytime with zero
                  penalty.
                </span>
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
    </div>
  );
}
