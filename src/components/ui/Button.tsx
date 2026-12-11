import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "glass" | "ghost";

interface BaseProps {
  variant?: ButtonVariant;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
}

type ButtonAsButton = BaseProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: undefined;
  };

type ButtonAsLink = BaseProps &
  AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
  };

export type PillButtonProps = ButtonAsButton | ButtonAsLink;

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "h-12 w-full px-6 rounded-full bg-[#FFF0DC] text-[#790B13] font-sans font-semibold text-xs uppercase tracking-[0.18em] flex items-center justify-center gap-3 shadow-[0_8px_24px_rgba(121,11,19,0.5)] hover:bg-[#FFF0DC]/95 active:scale-[0.98] transition disabled:opacity-45 disabled:pointer-events-none",
  glass:
    "btn-liquid-glass h-12 w-full px-6 rounded-full text-[#FFF0DC] font-sans font-medium text-xs uppercase tracking-[0.18em] flex items-center justify-center gap-3 hover:border-[#FFF0DC]/60 active:scale-[0.98] transition disabled:opacity-45 disabled:pointer-events-none",
  ghost:
    "min-h-[44px] px-4 py-3 text-xs font-sans font-medium uppercase tracking-[0.18em] text-[#FFF0DC]/60 hover:text-[#FFF0DC] inline-flex items-center justify-center gap-2 transition disabled:opacity-45 disabled:pointer-events-none",
};

/**
 * Editorial pill button supporting primary ivory, liquid-glass, and calm ghost variants.
 */
export function PillButton({
  variant = "primary",
  children,
  className = "",
  icon,
  ...props
}: PillButtonProps) {
  const classes = `${variantStyles[variant]} ${className}`.trim();

  const content = (
    <>
      <span>{children}</span>
      {icon !== undefined ? (
        icon
      ) : variant === "primary" ? (
        <span
          aria-hidden="true"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#790B13] text-[11px] leading-none text-[#FFF0DC]"
        >
          →
        </span>
      ) : variant === "glass" ? (
        <span aria-hidden="true" className="text-sm leading-none text-[#FFF0DC]/85">
          ↗
        </span>
      ) : null}
    </>
  );

  if ("href" in props && props.href !== undefined) {
    const { href, ...linkProps } = props;
    return (
      <Link href={href} className={classes} {...linkProps}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type={(props as ButtonAsButton).type ?? "button"}
      className={classes}
      {...(props as ButtonAsButton)}
    >
      {content}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  children: ReactNode;
  href?: string;
}

/**
 * 44px+ circular glass icon button for Back, Help, and secondary icon actions.
 */
export function CircularGlassButton({
  label,
  children,
  href,
  className = "",
  ...props
}: IconButtonProps) {
  const classes =
    `card-editorial-glass flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm text-[#FFF0DC]/85 hover:border-[#FFF0DC]/50 active:scale-[0.97] transition ${className}`.trim();

  if (href) {
    return (
      <Link href={href} aria-label={label} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type={props.type ?? "button"}
      aria-label={label}
      className={classes}
      {...props}
    >
      {children}
    </button>
  );
}
