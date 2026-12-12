"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Badge,
  CircularGlassButton,
  GlassCard,
  PillButton,
} from "@/components/ui";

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
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden">
      {/* Above-the-Fold Cinematic Hero */}
      <section className="relative mx-auto flex min-h-[100dvh] w-full max-w-5xl flex-col justify-between px-5 py-6 md:px-10 md:py-8">
        {/* Mobile Backlit Couple Illustration Layer */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-10 z-0 flex justify-end overflow-hidden pr-2 md:hidden"
        >
          <div className="relative flex w-[84%] max-w-[340px] items-center justify-center">
            <div className="absolute h-64 w-64 rounded-full bg-[#790B13]/65 blur-3xl" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/illustration/between-us-hero-couple.svg"
              alt=""
              className="animate-hero-rise-delay relative h-auto w-full opacity-90 drop-shadow-[0_20px_40px_rgba(0,0,0,0.6)]"
            />
          </div>
        </div>

        {/* Mobile Bottom Dark-Crimson Scrim for effortless headline & CTA legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 top-36 z-0 bg-gradient-to-t from-[#160305] via-[#160305]/85 to-transparent md:hidden"
        />

        {/* Minimal Top Bar */}
        <header className="relative z-10 flex items-center justify-between">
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

        {/* Asymmetric Split Hero (Mobile Stacked / Desktop 2-Col) */}
        <div className="relative z-10 my-auto grid grid-cols-1 items-center gap-8 pt-28 sm:pt-36 md:grid-cols-12 md:gap-12 md:pt-0">
          {/* Left Editorial Lockup & CTA Stack */}
          <div className="animate-hero-rise flex flex-col items-start text-left md:col-span-6">
            <p className="mb-4 font-sans text-[11px] font-medium uppercase tracking-[0.22em] text-[#E8C594]/80">
              TWO PHONES · ONE CONNECTION
            </p>

            <h1 className="font-serif text-6xl font-light leading-[0.95] tracking-[-0.02em] text-[#FFF0DC] sm:text-7xl">
              <span className="block">Between</span>
              <span className="block italic">Us.</span>
            </h1>

            <p className="mt-5 max-w-sm font-sans text-sm font-light leading-relaxed text-[#FFF0DC]/75 sm:text-base">
              Private real-time games for two. Laugh a little. Get closer.
            </p>

            {/* Elevated CTA Stack */}
            <div className="mt-8 flex w-full max-w-sm flex-col gap-3">
              <PillButton href="/create" variant="primary">
                CREATE A ROOM
              </PillButton>
              <PillButton href="/join" variant="glass">
                JOIN A ROOM
              </PillButton>
              <p className="mt-1 font-sans text-[11px] tracking-[0.06em] text-[#FFF0DC]/48">
                Private invite-only rooms · No account needed
              </p>
            </div>
          </div>

          {/* Desktop Backlit Couple Illustration */}
          <div className="animate-hero-rise-delay relative hidden items-center justify-center md:col-span-6 md:flex">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute h-[380px] w-[380px] rounded-full bg-[#790B13]/65 blur-3xl"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/illustration/between-us-hero-couple.svg"
              alt="Couple silhouette in warm candlelight"
              className="relative h-auto w-full max-w-[430px] drop-shadow-[0_28px_56px_rgba(0,0,0,0.58)]"
            />
          </div>
        </div>

        {/* Subtle Spacer for Desktop Vertical Balance */}
        <div className="hidden h-2 md:block" aria-hidden="true" />
      </section>

      {/* Editorial Preview Strip */}
      <section
        aria-label="Game modes preview"
        className="relative z-10 mx-auto w-full max-w-5xl px-5 pb-10 pt-2 md:px-10 md:pb-12"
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
