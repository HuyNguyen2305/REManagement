"use client";

import { useState, useTransition } from "react";
import { setBackgroundHue } from "@/server/users/preferences";

// Horizontal hue scroll for the page background glow: previews live while you drag, saves when you let go.
export function HueSlider({ initial }: { initial: number }) {
  const [hue, setHue] = useState(initial);
  const [, startSaving] = useTransition();

  function preview(value: number) {
    setHue(value);
    document
      .getElementById("app-ground")
      ?.style.setProperty("--hue", String(value));
  }
  function save(value: number) {
    startSaving(() => setBackgroundHue(value));
  }

  return (
    <input
      type="range"
      min={0}
      max={360}
      step={1}
      value={hue}
      aria-label="Background colour"
      onChange={(e) => preview(Number(e.target.value))}
      onPointerUp={(e) => save(Number(e.currentTarget.value))}
      onKeyUp={(e) => save(Number(e.currentTarget.value))}
      className="hue-slider h-10 min-w-0 flex-1 cursor-pointer"
    />
  );
}
