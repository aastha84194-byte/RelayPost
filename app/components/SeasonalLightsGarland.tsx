"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSeason } from "./SeasonalThemeProvider";

// Warm real tea-light palette with occasional soft festive jewel accents
const TEALIGHT_PALETTE = [
  { core: "#fff7d6", bulb: "#fbbf24", glow: "rgba(251, 191, 36, 0.85)" }, // golden candle
  { core: "#fffbeb", bulb: "#fcd34d", glow: "rgba(252, 211, 77, 0.8)" },  // warm ivory amber
  { core: "#ffe4e6", bulb: "#f87171", glow: "rgba(239, 68, 68, 0.72)" },  // soft cranberry accent
  { core: "#fff3c4", bulb: "#f59e0b", glow: "rgba(245, 158, 11, 0.85)" }, // honey tea light
  { core: "#dcfce7", bulb: "#4ade80", glow: "rgba(34, 197, 94, 0.65)" },  // evergreen accent
];

interface BulbPoint {
  x: number;
  y: number;
  angle: number;
  delay: number;
  paletteIndex: number;
}

/** Smooth bottom rim hugging rounded pill corners (used by New Year comet trail). */
function buildBottomRimPath(width: number, height: number, isPill: boolean) {
  const safeW = Math.max(width, 160);
  const r = isPill ? Math.min(height / 2, 34) : 0;
  const y = height + 0.5;

  if (!isPill) {
    return `M 4 ${y.toFixed(1)} L ${(safeW - 4).toFixed(1)} ${y.toFixed(1)}`;
  }

  const startX = Math.max(3, r * 0.22);
  const endX = safeW - startX;
  const startY = height - r * 0.5;
  return [
    `M ${startX.toFixed(1)} ${startY.toFixed(1)}`,
    `Q ${(r * 0.42).toFixed(1)} ${(y + 0.8).toFixed(1)} ${r.toFixed(1)} ${y.toFixed(1)}`,
    `L ${(safeW - r).toFixed(1)} ${y.toFixed(1)}`,
    `Q ${(safeW - r * 0.42).toFixed(1)} ${(y + 0.8).toFixed(1)} ${endX.toFixed(1)} ${startY.toFixed(1)}`,
  ].join(" ");
}

/** Draped fairy/tea-light wire hugging the navbar's bottom rounded edge with scalloped swags. */
function buildBottomGarland(width: number, height: number, isPill: boolean) {
  const safeW = Math.max(width, 160);
  const r = isPill ? Math.min(height / 2, 34) : 0;
  const padOut = 1.5;
  const wireY = height + padOut;

  const leftStartX = isPill ? Math.max(4, r * 0.28) : 6;
  const rightEndX = safeW - leftStartX;
  const flatStartX = isPill ? r : 12;
  const flatEndX = safeW - flatStartX;
  const cornerStartY = isPill ? height - r * 0.42 : wireY;

  const span = Math.max(flatEndX - flatStartX, 60);
  const swagCount = Math.max(4, Math.min(10, Math.round(span / 120)));
  const swagW = span / swagCount;
  const swagDip = 5.5;

  let d = isPill
    ? `M ${leftStartX.toFixed(1)} ${cornerStartY.toFixed(1)} Q ${(r * 0.48).toFixed(1)} ${(wireY + 1).toFixed(1)} ${flatStartX.toFixed(1)} ${wireY.toFixed(1)}`
    : `M ${leftStartX.toFixed(1)} ${wireY.toFixed(1)} L ${flatStartX.toFixed(1)} ${wireY.toFixed(1)}`;

  const bulbs: BulbPoint[] = [];

  if (isPill) {
    bulbs.push({
      x: r * 0.44,
      y: height - r * 0.16 + 1,
      angle: 28,
      delay: 0,
      paletteIndex: 0,
    });
  }

  const qPoint = (
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number,
    t: number
  ) => {
    const mt = 1 - t;
    const x = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
    const y = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
    const dx = 2 * mt * (cx - x0) + 2 * t * (x1 - cx);
    const dy = 2 * mt * (cy - y0) + 2 * t * (y1 - cy);
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    return { x, y, angle };
  };

  let idx = bulbs.length;
  for (let s = 0; s < swagCount; s++) {
    const x0 = flatStartX + s * swagW;
    const x1 = x0 + swagW;
    const cx = (x0 + x1) / 2;
    const cy = wireY + swagDip * 2;
    d += ` Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x1.toFixed(1)} ${wireY.toFixed(1)}`;

    for (const t of [0.25, 0.72]) {
      const p = qPoint(x0, wireY, cx, cy, x1, wireY, t);
      bulbs.push({
        x: p.x,
        y: p.y,
        angle: Math.max(-18, Math.min(18, p.angle * 0.65)),
        delay: idx * 0.16,
        paletteIndex: idx % TEALIGHT_PALETTE.length,
      });
      idx++;
    }
  }

  if (isPill) {
    d += ` Q ${(safeW - r * 0.48).toFixed(1)} ${(wireY + 1).toFixed(1)} ${rightEndX.toFixed(1)} ${cornerStartY.toFixed(1)}`;
    bulbs.push({
      x: safeW - r * 0.44,
      y: height - r * 0.16 + 1,
      angle: -28,
      delay: idx * 0.16,
      paletteIndex: idx % TEALIGHT_PALETTE.length,
    });
  } else {
    d += ` L ${rightEndX.toFixed(1)} ${wireY.toFixed(1)}`;
  }

  return { d, bulbs };
}

const TAIL_SEGMENTS = 22;
const COMET_DURATION_MS = 4200;

function NewYearComet({
  rimPath,
  width,
  height,
  animate,
}: {
  rimPath: string;
  width: number;
  height: number;
  animate: boolean;
}) {
  const pathRef = useRef<SVGPathElement>(null);
  const headRef = useRef<SVGGElement>(null);
  const tailRefs = useRef<(SVGLineElement | null)[]>([]);
  const sparkRefs = useRef<(SVGCircleElement | null)[]>([]);

  useEffect(() => {
    if (!animate) return;
    const pathEl = pathRef.current;
    if (!pathEl) return;

    const totalLen = pathEl.getTotalLength();
    if (totalLen <= 0) return;

    const trailLen = Math.min(220, Math.max(110, totalLen * 0.22));
    let rafId = 0;
    let startTime = performance.now();

    const frame = (now: number) => {
      const elapsed = (now - startTime) % (COMET_DURATION_MS + 900);
      const rawT = Math.min(1, elapsed / COMET_DURATION_MS);
      // Gentle ease-in-out sweep across the curved bottom edge
      const eased = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
      const headDist = eased * (totalLen + trailLen);

      // Soft fade-in at left curve, fade-out past right curve
      const edgeFade =
        rawT >= 1
          ? 0
          : rawT < 0.08
          ? rawT / 0.08
          : rawT > 0.9
          ? (1 - rawT) / 0.1
          : 1;

      // Update tapered glowing trail segments directly via DOM refs (0 React re-renders)
      for (let i = 0; i < TAIL_SEGMENTS; i++) {
        const line = tailRefs.current[i];
        if (!line) continue;
        const f0 = i / TAIL_SEGMENTS;
        const f1 = (i + 1) / TAIL_SEGMENTS;
        const d0 = headDist - f0 * trailLen;
        const d1 = headDist - f1 * trailLen;
        if (d0 <= 0 || d1 >= totalLen || edgeFade <= 0.01) {
          line.setAttribute("opacity", "0");
          continue;
        }
        const p0 = pathEl.getPointAtLength(Math.max(0, Math.min(totalLen, d0)));
        const p1 = pathEl.getPointAtLength(Math.max(0, Math.min(totalLen, d1)));
        const fade = Math.pow(1 - f0, 1.85) * edgeFade;
        line.setAttribute("x1", p0.x.toFixed(1));
        line.setAttribute("y1", p0.y.toFixed(1));
        line.setAttribute("x2", p1.x.toFixed(1));
        line.setAttribute("y2", p1.y.toFixed(1));
        line.setAttribute("stroke-width", (2.8 * (1 - f0 * 0.72) + 0.5).toFixed(2));
        line.setAttribute("opacity", (fade * 0.92).toFixed(3));
      }

      // Update bright glowing comet head + sparkle cross
      const headEl = headRef.current;
      if (headEl) {
        if (headDist <= 0 || headDist >= totalLen || edgeFade <= 0.01) {
          headEl.setAttribute("opacity", "0");
        } else {
          const hp = pathEl.getPointAtLength(headDist);
          const rot = ((now - startTime) * 0.12) % 360;
          headEl.setAttribute(
            "transform",
            `translate(${hp.x.toFixed(1)}, ${hp.y.toFixed(1)}) rotate(${rot.toFixed(1)})`
          );
          headEl.setAttribute("opacity", edgeFade.toFixed(3));
        }
      }

      // Subtle trailing stardust motes drifting slightly down behind the comet
      for (let s = 0; s < 5; s++) {
        const dot = sparkRefs.current[s];
        if (!dot) continue;
        const lag = (s + 1) * 0.13 + 0.03;
        const sd = headDist - lag * trailLen;
        if (sd <= 0 || sd >= totalLen || edgeFade <= 0.01) {
          dot.setAttribute("opacity", "0");
          continue;
        }
        const sp = pathEl.getPointAtLength(sd);
        const wobble = Math.sin(now * 0.008 + s * 2.1) * 2.2;
        const drift = (s % 2 === 0 ? 1 : -1) * (1.8 + (s * 0.7)) + wobble * 0.4;
        dot.setAttribute("cx", sp.x.toFixed(1));
        dot.setAttribute("cy", (sp.y + drift).toFixed(1));
        dot.setAttribute("r", (1.25 - s * 0.14).toFixed(2));
        dot.setAttribute("opacity", ((1 - lag) * 0.65 * edgeFade).toFixed(3));
      }

      if (elapsed < 0) startTime = now;
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [animate, rimPath]);

  return (
    <svg
      width={width}
      height={height + 16}
      viewBox={`0 0 ${width} ${height + 16}`}
      className="absolute top-0 left-0 overflow-visible pointer-events-none"
    >
      <defs>
        <radialGradient id="rpCometHeadGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fffbeb" stopOpacity="1" />
          <stop offset="30%" stopColor="#fde047" stopOpacity="0.85" />
          <stop offset="65%" stopColor="#f59e0b" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Subtle brushed-gold hairline track wrapping the rounded bottom rim */}
      <path
        ref={pathRef}
        d={rimPath}
        fill="none"
        stroke="rgba(250, 204, 21, 0.2)"
        strokeWidth="1.1"
        strokeLinecap="round"
      />

      {animate && (
        <>
          {/* Smoothly tapered champagne tail */}
          {Array.from({ length: TAIL_SEGMENTS }, (_, i) => (
            <line
              key={i}
              ref={(el) => {
                tailRefs.current[i] = el;
              }}
              stroke={i < 4 ? "#fffbeb" : i < 10 ? "#fde047" : "#f59e0b"}
              strokeLinecap="round"
              opacity="0"
            />
          ))}

          {/* Tiny trailing stardust motes */}
          {Array.from({ length: 5 }, (_, s) => (
            <circle
              key={`s-${s}`}
              ref={(el) => {
                sparkRefs.current[s] = el;
              }}
              fill={s % 2 === 0 ? "#fef08a" : "#e2e8f0"}
              opacity="0"
            />
          ))}

          {/* Glowing ivory-gold comet head with subtle rotating 4-point glint */}
          <g ref={headRef} opacity="0">
            <circle cx="0" cy="0" r="10" fill="url(#rpCometHeadGlow)" />
            <circle cx="0" cy="0" r="2.1" fill="#fffbeb" />
            <path
              d="M0 -5.2 L0.9 -0.9 L5.2 0 L0.9 0.9 L0 5.2 L-0.9 0.9 L-5.2 0 L-0.9 -0.9 Z"
              fill="#fffbeb"
              opacity="0.9"
            />
          </g>
        </>
      )}
    </svg>
  );
}

export default function SeasonalLightsGarland() {
  const { season, mounted, fxMode, prefersReducedMotion } = useSeason();
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0, isPill: true });

  useEffect(() => {
    if (!mounted || season === "none") return;
    const el = containerRef.current;
    if (!el) return;

    let rafId = 0;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const isPill = window.innerWidth >= 768;
      setSize((prev) =>
        Math.abs(prev.width - rect.width) < 1 &&
        Math.abs(prev.height - rect.height) < 1 &&
        prev.isPill === isPill
          ? prev
          : { width: rect.width, height: rect.height, isPill }
      );
    };

    measure();
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(measure);
    });
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [mounted, season]);

  const garland = useMemo(() => {
    if (season !== "christmas" || size.width <= 0 || size.height <= 0) return null;
    return buildBottomGarland(size.width, size.height, size.isPill);
  }, [season, size]);

  const rimPath = useMemo(() => {
    if (season !== "new-year" || size.width <= 0 || size.height <= 0) return null;
    return buildBottomRimPath(size.width, size.height, size.isPill);
  }, [season, size]);

  if (!mounted || season === "none") return null;

  const animate = fxMode === "on" && !prefersReducedMotion;

  if (season === "christmas") {
    return (
      <div
        ref={containerRef}
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none z-20 overflow-visible"
      >
        {garland && (
          <svg
            width={size.width}
            height={size.height + 22}
            viewBox={`0 0 ${size.width} ${size.height + 22}`}
            className="absolute top-0 left-0 overflow-visible pointer-events-none"
          >
            <path
              d={garland.d}
              fill="none"
              stroke="rgba(30, 41, 59, 0.9)"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <path
              d={garland.d}
              fill="none"
              stroke="rgba(217, 179, 108, 0.42)"
              strokeWidth="0.9"
              strokeLinecap="round"
            />
            {garland.bulbs.map((b, i) => {
              const pal = TEALIGHT_PALETTE[b.paletteIndex];
              return (
                <g
                  key={i}
                  transform={`translate(${b.x.toFixed(1)}, ${b.y.toFixed(1)}) rotate(${b.angle.toFixed(1)})`}
                >
                  <rect x="-1.6" y="-0.6" width="3.2" height="2.4" rx="0.7" fill="#3b2f1e" />
                  <rect x="-1.2" y="1.0" width="2.4" height="0.9" rx="0.3" fill="#b48a4e" opacity="0.85" />
                  <g
                    className={animate ? "seasonal-tealight" : "seasonal-tealight-static"}
                    style={{
                      animationDelay: `${b.delay.toFixed(2)}s`,
                      transformOrigin: "0px 4.5px",
                    }}
                  >
                    <circle cx="0" cy="5.0" r="8.5" fill={pal.glow} opacity="0.22" />
                    <circle cx="0" cy="5.0" r="4.6" fill={pal.glow} opacity="0.45" />
                    <path
                      d="M 0 1.8 C 2.4 3.0, 2.5 6.4, 0 7.6 C -2.5 6.4, -2.4 3.0, 0 1.8 Z"
                      fill={pal.bulb}
                    />
                    <ellipse cx="0" cy="4.4" rx="0.95" ry="1.45" fill={pal.core} opacity="0.95" />
                  </g>
                </g>
              );
            })}
          </svg>
        )}
      </div>
    );
  }

  // New Year (1C): silky tapered champagne comet gliding smoothly along the curved bottom rim
  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none z-20 overflow-visible"
    >
      {rimPath && (
        <NewYearComet
          rimPath={rimPath}
          width={size.width}
          height={size.height}
          animate={animate}
        />
      )}
    </div>
  );
}
