import type { ReactNode } from "react";

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  variant?: "default" | "after-dark" | "dashed";
}

/**
 * Editorial glassmorphic container with 1px luminous hairline border.
 */
export function GlassCard({
  children,
  className = "",
  variant = "default",
}: GlassCardProps) {
  const variantClass =
    variant === "after-dark"
      ? "card-after-dark"
      : variant === "dashed"
        ? "border border-dashed border-[#FFF0DC]/20 bg-[#160305]/40 backdrop-blur-md"
        : "card-editorial-glass";

  return (
    <div className={`${variantClass} rounded-2xl p-5 ${className}`.trim()}>
      {children}
    </div>
  );
}
