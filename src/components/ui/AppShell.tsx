import type { ReactNode } from "react";

interface AppShellProps {
  children: ReactNode;
  className?: string;
}

/**
 * Mobile-first 100dvh viewport shell constrained to max-w-md with safe horizontal padding.
 */
export function AppShell({ children, className = "" }: AppShellProps) {
  return (
    <main
      className={`relative mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-between px-5 py-6 ${className}`}
    >
      {children}
    </main>
  );
}
