"use client";

import React, { useEffect, useRef } from "react";
import { useSeason } from "./SeasonalThemeProvider";

interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  opacity: number;
  phase: number;
  speed: number;
  kind: "dot" | "crystal" | "spark";
  colorIndex: number;
}

const DARK_NEW_YEAR_COLORS = ["#fef08a", "#fde047", "#f8fafc", "#fbbf24"];
const LIGHT_NEW_YEAR_COLORS = ["#b45309", "#ca8a04", "#d97706", "#92400e"];

export default function SeasonalEffects() {
  const { season, effectsActive } = useSeason();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!effectsActive || (season !== "christmas" && season !== "new-year")) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let particles: AmbientParticle[] = [];
    let animationId: number | null = null;
    let isTabVisible = document.visibilityState === "visible";
    let lastTime = performance.now();

    const setupSize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const initParticles = () => {
      const isMobile = width < 768;
      const count =
        season === "christmas"
          ? isMobile ? 20 : 45
          : isMobile ? 14 : 28;

      particles = Array.from({ length: count }, () => {
        if (season === "christmas") {
          const isCrystal = Math.random() < 0.22;
          return {
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * 14,
            vy: isCrystal ? 26 + Math.random() * 20 : 18 + Math.random() * 26,
            size: isCrystal ? 3.5 + Math.random() * 2.5 : 1.4 + Math.random() * 2.2,
            opacity: isCrystal ? 0.45 + Math.random() * 0.35 : 0.28 + Math.random() * 0.4,
            phase: Math.random() * Math.PI * 2,
            speed: 0.5 + Math.random() * 0.9,
            kind: isCrystal ? "crystal" : "dot",
            colorIndex: Math.floor(Math.random() * 4),
          };
        }

        // New Year: slow rising champagne glints and tiny 4-point star twinkles
        const isSpark = Math.random() < 0.38;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 8,
          vy: -(12 + Math.random() * 20),
          size: isSpark ? 3 + Math.random() * 3 : 1.2 + Math.random() * 2,
          opacity: 0.25 + Math.random() * 0.45,
          phase: Math.random() * Math.PI * 2,
          speed: 1.0 + Math.random() * 1.4,
          kind: isSpark ? "spark" : "dot",
          colorIndex: Math.floor(Math.random() * 4),
        };
      });
    };

    const drawCrystal = (x: number, y: number, r: number, rotation: number, stroke: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const angle = (i * Math.PI) / 3;
        const dx = Math.cos(angle) * r;
        const dy = Math.sin(angle) * r;
        ctx.moveTo(-dx, -dy);
        ctx.lineTo(dx, dy);
      }
      ctx.stroke();
      ctx.restore();
    };

    const drawSpark = (x: number, y: number, r: number, fill: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(0, 0, r, 0);
      ctx.quadraticCurveTo(0, 0, 0, r);
      ctx.quadraticCurveTo(0, 0, -r, 0);
      ctx.quadraticCurveTo(0, 0, 0, -r);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const renderFrame = (now: number) => {
      if (!isTabVisible) {
        animationId = null;
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const isDark = document.documentElement.classList.contains("dark");

      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.phase += p.speed * dt;
        const sway = Math.sin(p.phase) * (season === "christmas" ? 18 : 8);
        p.x += (p.vx + sway) * dt;
        p.y += p.vy * dt;

        if (season === "christmas") {
          if (p.y > height + 10) {
            p.y = -10;
            p.x = Math.random() * width;
          }
          if (p.x > width + 10) p.x = -10;
          if (p.x < -10) p.x = width + 10;

          if (p.kind === "crystal") {
            const alpha = isDark ? p.opacity : p.opacity * 0.72;
            const stroke = isDark
              ? `rgba(255, 255, 255, ${alpha})`
              : `rgba(100, 116, 139, ${alpha})`;
            drawCrystal(p.x, p.y, p.size, p.phase * 0.35, stroke);
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            const alpha = isDark ? p.opacity : p.opacity * 0.6;
            ctx.fillStyle = isDark
              ? `rgba(255, 255, 255, ${alpha})`
              : `rgba(148, 163, 184, ${alpha})`;
            ctx.fill();
          }
        } else {
          if (p.y < -12) {
            p.y = height + 12;
            p.x = Math.random() * width;
          }
          if (p.x > width + 12) p.x = -12;
          if (p.x < -12) p.x = width + 12;

          const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(p.phase * 2));
          const palette = isDark ? DARK_NEW_YEAR_COLORS : LIGHT_NEW_YEAR_COLORS;
          ctx.globalAlpha = p.opacity * twinkle * (isDark ? 0.9 : 0.62);
          if (p.kind === "spark") {
            drawSpark(p.x, p.y, p.size, palette[p.colorIndex]);
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fillStyle = palette[p.colorIndex];
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }

      animationId = requestAnimationFrame(renderFrame);
    };

    const start = () => {
      if (animationId !== null || !isTabVisible) return;
      lastTime = performance.now();
      animationId = requestAnimationFrame(renderFrame);
    };

    const handleResize = () => {
      setupSize();
      initParticles();
    };

    const handleVisibility = () => {
      isTabVisible = document.visibilityState === "visible";
      if (isTabVisible) {
        start();
      } else if (animationId !== null) {
        cancelAnimationFrame(animationId);
        animationId = null;
      }
    };

    setupSize();
    initParticles();
    start();

    window.addEventListener("resize", handleResize);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (animationId !== null) cancelAnimationFrame(animationId);
    };
  }, [season, effectsActive]);

  if (!effectsActive || (season !== "christmas" && season !== "new-year")) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-40"
    />
  );
}
