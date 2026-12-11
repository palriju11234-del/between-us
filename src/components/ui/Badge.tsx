import type { ReactNode } from "react";

type BadgeVariant = "eyebrow" | "ready" | "waiting" | "adult" | "champagne";

interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const badgeStyles: Record<BadgeVariant, string> = {
  eyebrow:
    "font-sans font-medium text-[11px] uppercase tracking-[0.22em] text-[#FFF0DC]/60",
  ready:
    "inline-flex items-center gap-1.5 rounded-full border border-[#E8C594]/45 bg-[#E8C594]/10 px-3 py-1 font-sans text-[10px] font-medium uppercase tracking-[0.18em] text-[#E8C594]",
  waiting:
    "inline-flex items-center gap-1.5 rounded-full border border-[#FFF0DC]/20 bg-[#160305]/50 px-3 py-1 font-sans text-[10px] font-medium uppercase tracking-[0.18em] text-[#FFF0DC]/60",
  adult:
    "inline-flex items-center gap-1.5 rounded-full border border-[#FFF0DC]/30 bg-[#790B13]/65 px-3 py-1 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-[#FFF0DC]",
  champagne:
    "inline-flex items-center gap-2 rounded-full border border-[#E8C594]/35 bg-[#260509]/80 px-3.5 py-1.5 font-sans text-[11px] font-medium text-[#E8C594]",
};

/**
 * Editorial micro-label and status pill badge.
 */
export function Badge({
  children,
  variant = "eyebrow",
  className = "",
}: BadgeProps) {
  return (
    <span className={`${badgeStyles[variant]} ${className}`.trim()}>
      {variant === "ready" ? (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-[#E8C594]"
        />
      ) : null}
      {children}
    </span>
  );
}
