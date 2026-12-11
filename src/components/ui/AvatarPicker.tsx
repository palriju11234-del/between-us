"use client";

import { PRESET_AVATARS } from "@/lib/mock-data";

interface AvatarPickerProps {
  selectedId: string;
  onSelect: (id: string) => void;
}

/**
 * Minimal monogram/symbol circular avatar chips in #FFF0DC / #790B13.
 */
export function AvatarPicker({ selectedId, onSelect }: AvatarPickerProps) {
  return (
    <div className="flex flex-col gap-2.5">
      <span className="font-sans text-[11px] font-medium uppercase tracking-[0.22em] text-[#FFF0DC]/65">
        Choose Avatar
      </span>
      <div
        role="radiogroup"
        aria-label="Preset avatars"
        className="grid grid-cols-4 gap-2.5"
      >
        {PRESET_AVATARS.map((avatar) => {
          const isSelected = avatar.id === selectedId;
          return (
            <button
              key={avatar.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={avatar.label}
              onClick={() => onSelect(avatar.id)}
              className={`flex h-12 items-center justify-center rounded-xl border font-serif text-xl transition active:scale-[0.96] ${
                isSelected
                  ? "border-[#FFF0DC]/75 bg-[#790B13]/85 text-[#FFF0DC] shadow-[0_0_20px_rgba(121,11,19,0.65)]"
                  : "border-[#FFF0DC]/16 bg-[#160305]/55 text-[#FFF0DC]/75 hover:border-[#FFF0DC]/40 hover:text-[#FFF0DC]"
              }`}
            >
              <span aria-hidden="true">{avatar.symbol}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
