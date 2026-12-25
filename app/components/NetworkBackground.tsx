"use client";
import React, { useEffect, useState } from "react";
import Particles, { initParticlesEngine } from "@tsparticles/react";
import { loadSlim } from "@tsparticles/slim";
import { useSeason } from "./SeasonalThemeProvider";
import { SEASON_PALETTES } from "@/lib/season";

export default function NetworkBackground() {
  const { season, prefersReducedMotion, fxMode } = useSeason();
  const [init, setInit] = useState(false);

  useEffect(() => {
    initParticlesEngine(async (engine) => {
      await loadSlim(engine);
    }).then(() => {
      setInit(true);
    });
  }, []);

  if (!init) return <div className="absolute inset-0 z-0 pointer-events-none bg-deep-sea"></div>;

  const palette = SEASON_PALETTES[season];
  const shouldMove = !prefersReducedMotion && (season === "none" || fxMode === "on");

  return (
    <Particles
      key={season}
      id="tsparticles"
      className="absolute inset-0 z-0 pointer-events-auto"
      options={{
        fpsLimit: 60,
        interactivity: {
          events: {
            onHover: {
              enable: true,
              mode: "grab",
            },
          },
          modes: {
            grab: {
              distance: 160,
              links: {
                opacity: 0.9,
                color: palette.grabLinkColor,
              },
            },
          },
        },
        particles: {
          color: {
            value: palette.particleColors,
          },
          links: {
            color: palette.linkColor,
            distance: 150,
            enable: true,
            opacity: 0.3,
            width: 1.5,
          },
          move: {
            direction: "none",
            enable: shouldMove,
            outModes: {
              default: "bounce",
            },
            random: true,
            speed: 1,
            straight: false,
          },
          number: {
            density: {
              enable: true,
            },
            value: 90,
          },
          opacity: {
            value: 0.5,
          },
          shape: {
            type: "circle",
          },
          size: {
            value: { min: 1, max: 3 },
          },
        },
        detectRetina: true,
      }}
    />
  );
}
