"use client";

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useSeason } from './SeasonalThemeProvider';

interface ParticleEffectProps {
  mode?: 'repel' | 'attract';
  interactiveId?: string;
  variant?: 'auto' | 'default' | 'snow' | 'sparkle';
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  phase: number;
}

const SPARKLE_COLORS = [
  'rgba(254, 240, 138, 0.9)',
  'rgba(250, 204, 21, 0.75)',
  'rgba(255, 255, 255, 0.8)',
  'rgba(253, 224, 71, 0.65)',
];

export default function ParticleEffect({ mode = 'repel', variant = 'auto' }: ParticleEffectProps) {
  const { season, fxMode, prefersReducedMotion } = useSeason();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isHovering, setIsHovering] = useState(false);
  const mouseRef = useRef({ x: 0, y: 0 });
  const particlesRef = useRef<Particle[]>([]);
  const animationRef = useRef<number | null>(null);

  const effectiveVariant =
    variant !== 'auto'
      ? variant
      : fxMode === 'off' || prefersReducedMotion
        ? 'default'
        : season === 'christmas'
          ? 'snow'
          : season === 'new-year'
            ? 'sparkle'
            : 'default';

  // Initialize particles
  const initParticles = useCallback((width: number, height: number) => {
    const particles: Particle[] = [];
    const numParticles =
      effectiveVariant === 'snow' ? 95 : effectiveVariant === 'sparkle' ? 75 : 180;
    for (let i = 0; i < numParticles; i++) {
      if (effectiveVariant === 'snow') {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.35,
          vy: 0.45 + Math.random() * 0.9,
          size: Math.random() * 2.6 + 1,
          color: `rgba(255, 255, 255, ${Math.random() * 0.65 + 0.25})`,
          phase: Math.random() * Math.PI * 2,
        });
      } else if (effectiveVariant === 'sparkle') {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.3,
          vy: -(0.3 + Math.random() * 0.65),
          size: Math.random() * 2.4 + 0.8,
          color: SPARKLE_COLORS[i % SPARKLE_COLORS.length],
          phase: Math.random() * Math.PI * 2,
        });
      } else {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.4,
          vy: (Math.random() - 0.5) * 0.4,
          size: Math.random() * 2 + 0.5,
          color: `rgba(255, 255, 255, ${Math.random() * 0.6 + 0.2})`,
          phase: 0,
        });
      }
    }
    particlesRef.current = particles;
  }, [effectiveVariant]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = canvas.offsetWidth;
    let height = canvas.offsetHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    initParticles(width, height);

    const animate = () => {
      ctx.clearRect(0, 0, width, height);

      const mouse = mouseRef.current;
      const radius = mode === 'attract' ? 250 : 120;

      particlesRef.current.forEach(p => {
        if (effectiveVariant === 'snow') {
          p.phase += 0.015;
          p.x += p.vx + Math.sin(p.phase) * 0.25;
          p.y += p.vy;
        } else if (effectiveVariant === 'sparkle') {
          p.phase += 0.04;
          p.x += p.vx;
          p.y += p.vy;
        } else {
          p.x += p.vx;
          p.y += p.vy;
        }

        // Particle Interaction Logic
        if (isHovering) {
          const dx = mouse.x - p.x;
          const dy = mouse.y - p.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance > 0 && distance < radius) {
            const forceDirectionX = dx / distance;
            const forceDirectionY = dy / distance;
            const force = (radius - distance) / radius;

            if (mode === 'attract') {
              const pull = 0.5;
              p.vx = (p.vx + forceDirectionX * force * pull) * 0.95;
              p.vy = (p.vy + forceDirectionY * force * pull) * 0.95;
            } else {
              const push = 3;
              p.x -= forceDirectionX * force * push;
              p.y -= forceDirectionY * force * push;
            }
          } else if (effectiveVariant === 'default') {
            p.vx *= 0.99;
            p.vy *= 0.99;
          }
        }

        // Screen wrap
        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        if (effectiveVariant === 'sparkle') {
          const twinkle = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(p.phase));
          ctx.globalAlpha = twinkle;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
        if (effectiveVariant === 'sparkle') {
          ctx.globalAlpha = 1;
        }
      });

      animationRef.current = requestAnimationFrame(animate);
    };

    animate();

    const handleResize = () => {
      width = canvas.offsetWidth;
      height = canvas.offsetHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initParticles(width, height);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [initParticles, isHovering, mode, effectiveVariant]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (rect) {
      mouseRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      className="absolute inset-0 w-full h-full pointer-events-auto mix-blend-screen opacity-70 transition-opacity"
      style={{ zIndex: 10 }}
    />
  );
}
