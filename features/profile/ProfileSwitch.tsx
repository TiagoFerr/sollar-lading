"use client";

import { useRef, type KeyboardEvent } from "react";
import { PROFILE_CONTENT } from "./content";
import { useProfile } from "./ProfileProvider";
import { PROFILES } from "./types";

export function ProfileSwitch() {
  const { profile, setProfile } = useProfile();
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = PROFILES[(index + step + PROFILES.length) % PROFILES.length];
    setProfile(next);
    refs.current[next]?.focus();
  }

  return (
    <div role="radiogroup" aria-label="Para quem é a solução" className="flex flex-wrap gap-2">
      {PROFILES.map((p, i) => {
        const checked = p === profile;
        return (
          <button
            key={p}
            ref={(el) => {
              refs.current[p] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => setProfile(p)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`min-h-11 rounded-full border-2 px-5 text-[15px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petrol ${
              checked
                ? "border-petrol bg-petrol text-ice"
                : "border-petrol/25 text-petrol hover:border-petrol"
            }`}
          >
            {PROFILE_CONTENT[p].label}
          </button>
        );
      })}
    </div>
  );
}
