"use client";

import React from "react";
import { PartyPopper, Snowflake } from "lucide-react";
import { useSeason } from "./SeasonalThemeProvider";

export default function SeasonalToggle() {
  const { season, fxMode, mounted, toggleFx } = useSeason();

  if (!mounted || season === "none") return null;

  const isActive = fxMode === "on";
  const Icon = season === "christmas" ? Snowflake : PartyPopper;
  const label = isActive
    ? `Turn off ${season === "christmas" ? "holiday snow" : "New Year effects"}`
    : `Turn on ${season === "christmas" ? "holiday snow" : "New Year effects"}`;

  return (
    <button
      type="button"
      onClick={toggleFx}
      aria-pressed={isActive}
      aria-label={label}
      title={label}
      className={`relative w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center transition-all focus:ring-2 focus:ring-brand outline-none border ${
        isActive
          ? season === "christmas"
            ? "bg-red-950/60 border-amber-300/40 text-amber-200 hover:text-white"
            : "bg-amber-950/60 border-amber-300/50 text-amber-300 hover:text-amber-100"
          : "bg-slate-800 border-slate-700/50 text-slate-500 hover:text-slate-300"
      }`}
    >
      <Icon className={`h-[1.05rem] w-[1.05rem] transition-transform ${isActive ? "scale-100" : "scale-90 opacity-60"}`} />
      {!isActive && (
        <span
          aria-hidden="true"
          className="absolute w-5 h-[1.5px] bg-slate-400 rotate-45 rounded-full"
        />
      )}
    </button>
  );
}
