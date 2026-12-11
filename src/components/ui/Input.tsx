import type { InputHTMLAttributes } from "react";

interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

/**
 * Dark-glass editorial input with uppercase micro-label and warm soft rose (#F4A6A6) error state.
 */
export function TextInput({
  label,
  error,
  hint,
  id,
  className = "",
  ...props
}: TextInputProps) {
  const inputId = id ?? label.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={inputId}
        className="font-sans text-[11px] font-medium uppercase tracking-[0.22em] text-[#FFF0DC]/65"
      >
        {label}
      </label>
      <input
        id={inputId}
        className={`h-12 w-full rounded-xl border bg-[#160305]/65 px-4 font-sans text-sm text-[#FFF0DC] placeholder:text-[#FFF0DC]/35 transition focus:border-[#FFF0DC]/55 focus:outline-none ${
          error ? "border-[#F4A6A6]/70" : "border-[#FFF0DC]/20"
        } ${className}`.trim()}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${inputId}-error` : undefined}
        {...props}
      />
      {error ? (
        <p
          id={`${inputId}-error`}
          role="alert"
          className="font-sans text-xs text-[#F4A6A6]"
        >
          {error}
        </p>
      ) : hint ? (
        <p className="font-sans text-xs text-[#FFF0DC]/48">{hint}</p>
      ) : null}
    </div>
  );
}
