"use client";

/**
 * Particle portrait — same tiny square dots as the Experience globe.
 *
 * Tunables:
 *   DOT_MIN_PX / DOT_MAX_PX  smallest and largest dot size in CSS px
 *   DOT_BASE / DOT_GAIN      dot size = cellSize * (DOT_BASE + brightness * DOT_GAIN)
 *   SPEED_GROW               how much dots swell while they are flying (0 = none)
 */

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import portraitData from "@/data/asciiPortrait.json";

type Particle = {
  gx: number;
  gy: number;
  norm: number;
  x: number;
  y: number;
  homeTx: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  phase: number;
  shimmerSpeed: number;
  spring: number;
  friction: number;
  alpha: number;
};

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 2.4;
const ZOOM_STEP = 0.2;

const DOT_MIN_PX = 0.9;
const DOT_MAX_PX = 2.8;
const DOT_BASE = 0.14;
const DOT_GAIN = 0.36;
const SPEED_GROW = 0.06;

export function AsciiPortrait() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reassembleRef = useRef<(() => void) | null>(null);
  const zoomRef = useRef<((value: number) => void) | null>(null);
  const isDarkRef = useRef(true);
  const drawRef = useRef<(() => void) | null>(null);
  const { resolvedTheme } = useTheme();
  const [zoom, setZoom] = useState(1);

  // Sync theme ref and trigger immediate redraw on theme switch
  useEffect(() => {
    isDarkRef.current =
      resolvedTheme === "dark" ||
      document.documentElement.classList.contains("dark");
    drawRef.current?.();
  }, [resolvedTheme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !context) return;

    isDarkRef.current = document.documentElement.classList.contains("dark");

    const { cols, rows } = portraitData;
    let currentZoom = 1;

    const particles: Particle[] = portraitData.particles.map(
      ([gx, gy, brightness]) => {
        const norm = brightness / 255;
        return {
          gx,
          gy,
          norm,
          x: 0,
          y: 0,
          homeTx: 0,
          tx: 0,
          ty: 0,
          vx: 0,
          vy: 0,
          phase: Math.random() * Math.PI * 2,
          shimmerSpeed: 0.015 + Math.random() * 0.025,
          spring: 0.042 + Math.random() * 0.024,
          friction: 0.82 + Math.random() * 0.04,
          alpha: 0.3 + norm * 0.7,
        };
      },
    );

    const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, active: false };
    const gaze = { offset: 0 };
    const leftEyeX = cols * 0.34;
    const rightEyeX = cols * 0.48;
    const eyeY = rows * 0.29;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let cellSize = 7;
    let panX = 0;
    let panY = 0;
    let isDragging = false;
    let lastDragX = 0;
    let lastDragY = 0;
    let animationFrame = 0;
    let isVisible = true;

    const layoutParticles = () => {
      const bounds = canvas.getBoundingClientRect();
      if (bounds.width === 0 || bounds.height === 0) return;

      width = bounds.width;
      height = bounds.height;
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

      const maxPortraitW = width * 0.84;
      const maxPortraitH = height * 0.82;
      cellSize = Math.min(maxPortraitW / cols, maxPortraitH / rows) * currentZoom;

      const portraitWidth = cols * cellSize;
      const portraitHeight = rows * cellSize;
      const maxPanX = Math.max(0, (portraitWidth - width) / 2);
      const maxPanY = Math.max(0, (portraitHeight - height) / 2);
      panX = Math.min(maxPanX, Math.max(-maxPanX, panX));
      panY = Math.min(maxPanY, Math.max(-maxPanY, panY));

      const offsetX = (width - portraitWidth) / 2 + panX;
      const offsetY = (height - portraitHeight) / 2 + panY;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.homeTx = offsetX + (p.gx + 0.5) * cellSize;
        p.tx = p.homeTx;
        p.ty = offsetY + (p.gy + 0.5) * cellSize;
        if (reducedMotion) {
          p.x = p.homeTx;
          p.y = p.ty;
        }
      }

      if (reducedMotion) draw();
    };

    const scatterParticles = () => {
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const angle = Math.random() * Math.PI * 2;
        const radius = Math.max(width, height) * (0.45 + Math.random() * 0.65);
        p.x = width * 0.5 + Math.cos(angle) * radius;
        p.y = height * 0.5 + Math.sin(angle) * radius;
        p.vx = (Math.random() - 0.5) * 8;
        p.vy = (Math.random() - 0.5) * 8;
      }
    };

    const draw = () => {
      if (width === 0 || height === 0) return;

      const isDark = isDarkRef.current;

      // Solid theme-matched canvas fill
      context.globalAlpha = 1;
      context.fillStyle = isDark ? "#000000" : "#FFFDF5";
      context.fillRect(0, 0, width, height);

      const repulsionRadius =
        Math.max(56, Math.min(width, height) * 0.14) * Math.sqrt(currentZoom);
      const rSq = repulsionRadius * repulsionRadius;
      const repulsionStrength = 4.6;

      // Subtle eye-gaze tracking toward cursor
      const gazeTarget =
        pointer.active && !reducedMotion
          ? ((pointer.x / width) * 2 - 1) * cellSize * 0.75
          : 0;
      gaze.offset += (gazeTarget - gaze.offset) * 0.12;

      // One fill colour for every dot; opacity is set per particle
      context.fillStyle = isDark ? "#ffffff" : "#0c0c0c";

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (!reducedMotion) {
          const leftDist = Math.hypot(p.gx - leftEyeX, p.gy - eyeY);
          const rightDist = Math.hypot(p.gx - rightEyeX, p.gy - eyeY);
          const eyeDistance = Math.min(leftDist, rightDist);
          const eyeInfluence = Math.max(0, 1 - eyeDistance / 2.6);
          p.tx = p.homeTx + gaze.offset * eyeInfluence;

          const dxHome = p.tx - p.x;
          const dyHome = p.ty - p.y;
          p.vx += dxHome * p.spring;
          p.vy += dyHome * p.spring;

          if (pointer.active) {
            const dx = p.x - pointer.x;
            const dy = p.y - pointer.y;
            const distSq = dx * dx + dy * dy;

            if (distSq < rSq && distSq > 0.001) {
              const dist = Math.sqrt(distSq);
              const falloff = 1 - dist / repulsionRadius;
              const force = falloff * falloff * repulsionStrength;
              p.vx += (dx / dist) * force + pointer.vx * falloff * 0.12;
              p.vy += (dy / dist) * force + pointer.vy * falloff * 0.12;
            }
          }

          p.vx *= p.friction;
          p.vy *= p.friction;
          p.x += p.vx;
          p.y += p.vy;
          p.phase += p.shimmerSpeed;
        }

        if (p.x < -20 || p.x > width + 20 || p.y < -20 || p.y > height + 20) {
          continue;
        }

        // Dots swell a little while they fly, then settle back to rest size
        const speed = Math.abs(p.vx) + Math.abs(p.vy);
        const grow = 1 + Math.min(speed, 10) * SPEED_GROW;
        const size = Math.min(
          DOT_MAX_PX,
          Math.max(DOT_MIN_PX, cellSize * (DOT_BASE + p.norm * DOT_GAIN)),
        ) * grow;

        const shimmer = reducedMotion ? 0 : Math.sin(p.phase) * 0.12;
        context.globalAlpha = Math.min(1, Math.max(0.12, p.alpha + shimmer));
        context.fillRect(p.x - size / 2, p.y - size / 2, size, size);
      }

      context.globalAlpha = 1;
      pointer.vx *= 0.8;
      pointer.vy *= 0.8;
    };

    drawRef.current = draw;

    const animate = () => {
      draw();
      if (!reducedMotion && isVisible) {
        animationFrame = window.requestAnimationFrame(animate);
      } else {
        animationFrame = 0;
      }
    };

    const startAnimation = () => {
      if (!reducedMotion && isVisible && animationFrame === 0) {
        animationFrame = window.requestAnimationFrame(animate);
      }
    };

    const resizeObserver = new ResizeObserver(layoutParticles);
    resizeObserver.observe(canvas);

    const visibilityObserver = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
      if (isVisible) {
        if (reducedMotion) draw();
        else startAnimation();
      } else if (animationFrame !== 0) {
        window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
      }
    });
    visibilityObserver.observe(canvas);

    const themeObserver = new MutationObserver(() => {
      isDarkRef.current = document.documentElement.classList.contains("dark");
      draw();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const handlePointerDown = (event: PointerEvent) => {
      if (currentZoom <= 1 || event.button !== 0) return;
      isDragging = true;
      lastDragX = event.clientX;
      lastDragY = event.clientY;
      pointer.active = false;
      canvas.style.cursor = "grabbing";
      canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
    };

    const handlePointerMove = (event: PointerEvent) => {
      const bounds = canvas.getBoundingClientRect();
      const nextX = event.clientX - bounds.left;
      const nextY = event.clientY - bounds.top;

      if (isDragging) {
        const oldPanX = panX;
        const oldPanY = panY;
        const maxPanX = Math.max(0, (cols * cellSize - width) / 2);
        const maxPanY = Math.max(0, (rows * cellSize - height) / 2);
        panX = Math.min(maxPanX, Math.max(-maxPanX, panX + event.clientX - lastDragX));
        panY = Math.min(maxPanY, Math.max(-maxPanY, panY + event.clientY - lastDragY));
        const movedX = panX - oldPanX;
        const movedY = panY - oldPanY;
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.homeTx += movedX;
          p.tx += movedX;
          p.ty += movedY;
          p.x += movedX;
          p.y += movedY;
        }
        if (reducedMotion) draw();
        lastDragX = event.clientX;
        lastDragY = event.clientY;
        pointer.active = false;
        return;
      }

      if (pointer.active) {
        pointer.vx = nextX - pointer.x;
        pointer.vy = nextY - pointer.y;
      }
      pointer.x = nextX;
      pointer.y = nextY;
      pointer.active = true;
    };

    const handlePointerLeave = () => {
      if (!isDragging) pointer.active = false;
    };

    const handleDoubleClick = () => {
      if (!reducedMotion) {
        scatterParticles();
        startAnimation();
      }
    };

    const stopDragging = () => {
      isDragging = false;
      pointer.active = false;
      canvas.style.cursor = currentZoom > 1 ? "grab" : "crosshair";
    };

    canvas.style.cursor = currentZoom > 1 ? "grab" : "crosshair";
    canvas.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("pointerdown", handlePointerDown);
    canvas.addEventListener("pointerup", stopDragging);
    canvas.addEventListener("pointercancel", stopDragging);
    canvas.addEventListener("pointerleave", handlePointerLeave);
    canvas.addEventListener("dblclick", handleDoubleClick);

    layoutParticles();

    if (!reducedMotion) {
      scatterParticles();
      startAnimation();
    } else {
      draw();
    }

    reassembleRef.current = () => {
      if (reducedMotion) {
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.x = p.homeTx;
          p.y = p.ty;
          p.vx = 0;
          p.vy = 0;
        }
        draw();
        return;
      }

      scatterParticles();
      startAnimation();
    };

    zoomRef.current = (value) => {
      currentZoom = Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, Math.round(value * 10) / 10),
      );
      if (currentZoom <= 1) {
        panX = 0;
        panY = 0;
      }
      canvas.style.cursor = currentZoom > 1 ? "grab" : "crosshair";
      canvas.style.touchAction = currentZoom > 1 ? "none" : "pan-y";
      setZoom(currentZoom);
      layoutParticles();
      startAnimation();
    };

    return () => {
      drawRef.current = null;
      reassembleRef.current = null;
      zoomRef.current = null;
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      themeObserver.disconnect();
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerdown", handlePointerDown);
      canvas.removeEventListener("pointerup", stopDragging);
      canvas.removeEventListener("pointercancel", stopDragging);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
      canvas.removeEventListener("dblclick", handleDoubleClick);
      if (animationFrame !== 0) window.cancelAnimationFrame(animationFrame);
    };
  }, []);

  return (
    <div className="relative h-full w-full bg-[#FFFDF5] text-black dark:bg-black dark:text-white transition-colors duration-200">
      <canvas
        ref={canvasRef}
        aria-label="Interactive monochrome particle portrait of Rushabh Shete"
        className="absolute inset-0 block h-full w-full touch-pan-y"
      >
        Interactive monochrome particle portrait of Rushabh Shete.
      </canvas>

      {/* Top Overlay Header & Zoom Controls */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:flex-nowrap sm:gap-4 sm:px-8 sm:pt-6 lg:px-12">
        <div className="pointer-events-auto border-2 border-black bg-[#FFFDF5]/90 px-3 py-2 shadow-neo-sm backdrop-blur-sm dark:border-white dark:bg-[#0a0a0a]/90 dark:shadow-neo-light-sm">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-black/65 dark:text-white/65 sm:text-xs">
            Interactive portrait
          </p>
          <h2 className="mt-0.5 text-lg font-black uppercase tracking-tight sm:text-2xl">
            One particle at a time
          </h2>
        </div>

        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 font-mono text-xs font-bold uppercase sm:gap-2">
          <button
            type="button"
            aria-label="Zoom out"
            disabled={zoom <= MIN_ZOOM}
            onClick={() => zoomRef.current?.(zoom - ZOOM_STEP)}
            className="flex h-9 w-9 items-center justify-center border-2 border-black bg-[#FFFDF5] text-lg shadow-neo-sm transition-all hover:bg-black hover:text-white active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:cursor-not-allowed disabled:opacity-35 dark:border-white dark:bg-[#0a0a0a] dark:shadow-neo-light-sm dark:hover:bg-white dark:hover:text-black sm:h-10 sm:w-10"
          >
            −
          </button>
          <span className="w-12 border-2 border-black bg-[#FFFDF5]/90 py-2 text-center tabular-nums text-black dark:border-white dark:bg-[#0a0a0a]/90 dark:text-white sm:w-14">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Zoom in"
            disabled={zoom >= MAX_ZOOM}
            onClick={() => zoomRef.current?.(zoom + ZOOM_STEP)}
            className="flex h-9 w-9 items-center justify-center border-2 border-black bg-[#FFFDF5] text-lg shadow-neo-sm transition-all hover:bg-black hover:text-white active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:cursor-not-allowed disabled:opacity-35 dark:border-white dark:bg-[#0a0a0a] dark:shadow-neo-light-sm dark:hover:bg-white dark:hover:text-black sm:h-10 sm:w-10"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => zoomRef.current?.(1)}
            className="ml-1 border-2 border-black bg-[#FFFDF5] px-3 py-2 text-[10px] shadow-neo-sm transition-all hover:bg-black hover:text-white active:translate-x-[2px] active:translate-y-[2px] active:shadow-none dark:border-white dark:bg-[#0a0a0a] dark:shadow-neo-light-sm dark:hover:bg-white dark:hover:text-black sm:ml-1.5"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Bottom Overlay Hint & Reassemble Button */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-4 px-4 pb-4 font-mono text-[9px] font-bold uppercase tracking-[0.14em] sm:px-8 sm:pb-6 sm:text-[10px] lg:px-12">
        <span className="max-w-[65%] border-2 border-black bg-[#FFFDF5]/90 px-2.5 py-1.5 leading-relaxed text-black/75 dark:border-white dark:bg-[#0a0a0a]/90 dark:text-white/75 sm:max-w-none">
          Move, touch, or double-click to scatter particles
        </span>
        <button
          type="button"
          onClick={() => reassembleRef.current?.()}
          className="pointer-events-auto shrink-0 border-2 border-black bg-neo-secondary px-3.5 py-2 text-black shadow-neo-sm transition-all hover:bg-black hover:text-white active:translate-x-[2px] active:translate-y-[2px] active:shadow-none dark:border-white dark:bg-white dark:text-black dark:shadow-neo-light-sm dark:hover:bg-neo-secondary dark:hover:text-black"
        >
          Reassemble
        </button>
      </div>
    </div>
  );
}