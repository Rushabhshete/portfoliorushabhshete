"use client";

/**
 * ParticleGlobe — B/W particle Earth drawn on a 2D canvas.
 *
 * Data: /public/earth-points.bin (made by scripts/gen-earth-points.mjs)
 *   5 particle classes: ocean · land · coast · india fill · india border
 *
 * Tunables (all at the top of this file):
 *   CAMERA_F        camera distance (bigger = flatter, less perspective)
 *   SIZE / ALPHA    dot size (CSS px) and base opacity per class
 *   MOBILE_KEEP     fraction of each class kept on screens < 1024px
 *   IDLE_SWAY_*     tiny always-on rocking so the globe never looks frozen
 *   RETURN_DELAY    seconds after you release a drag before it eases back
 *   RETURN_SPEED    how fast it eases back to the focused location
 */

import gsap from "gsap";
import { RefObject, useEffect, useRef } from "react";

export interface GlobePin {
  name: string;
  lat: number;
  lon: number;
}

export interface GlobeState {
  /** 0 = particles scattered, 1 = Earth fully formed */
  assemble: number;
  /** yaw (radians) that centres the camera target. rotY = -(lon + 90deg) */
  targetLon: number;
  /** pitch in DEGREES that centres the camera target */
  targetLat: number;
  /** extra yaw (radians) used for the "spin in" flourish while re-forming */
  spinIn: number;
  /** 1 = whole planet, ~3 = zoomed on India */
  zoom: number;
  /** pin + label opacity */
  pinAlpha: number;
  /** which entry of `pins` is highlighted */
  activeIndex: number;
}

interface ParticleGlobeProps {
  stateRef: RefObject<GlobeState>;
  pins: GlobePin[];
  sectionRef: RefObject<HTMLElement | null>;
  labelRef: RefObject<HTMLDivElement | null>;
  reducedMotion: boolean;
}

// ------------------------------------------------------------------ tunables
const DATA_URL = "/earth-points.bin";
const CAMERA_F = 6;
const CULL_Z = -1 / CAMERA_F; // points of a sphere with z above this face away
const CLASS_COUNT = 5;
//                      ocean land  coast fill  border
const SIZE = [1.0, 1.25, 1.35, 1.5, 1.8];
const ALPHA = [0.22, 0.6, 1, 0.9, 1];
const MOBILE_KEEP = [0.5, 0.5, 0.5, 0.8, 1];
const FALLBACK_COUNT = 6000;
const IDLE_SWAY_YAW = 0.05;
const IDLE_SWAY_PITCH = 0.025;
const RETURN_DELAY = 1.4;
const RETURN_SPEED = 3.2;
const DRAG_FRICTION = 4;
// ---------------------------------------------------------------------------

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

interface RawData {
  counts: number[];
  coords: Int16Array;
}

interface Buffers {
  home: Float32Array;
  scatter: Float32Array;
  delay: Float32Array;
  phase: Float32Array;
  ranges: Array<[number, number]>;
  mobile: boolean;
}

function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildBuffers(raw: RawData | null, mobile: boolean): Buffers {
  const counts = raw ? raw.counts : [0, FALLBACK_COUNT, 0, 0, 0];
  const keep = counts.map((n, c) => (mobile ? Math.ceil(n * MOBILE_KEEP[c]) : n));
  const total = keep.reduce((sum, n) => sum + n, 0);

  const home = new Float32Array(total * 3);
  const scatter = new Float32Array(total * 3);
  const delay = new Float32Array(total);
  const phase = new Float32Array(total);
  const ranges: Array<[number, number]> = [];
  const random = seeded(1337);

  let rawOffset = 0;
  let write = 0;
  for (let c = 0; c < CLASS_COUNT; c += 1) {
    const start = write;
    for (let j = 0; j < keep[c]; j += 1) {
      let lat: number;
      let lon: number;
      if (raw) {
        lon = raw.coords[(rawOffset + j) * 2] / 100;
        lat = raw.coords[(rawOffset + j) * 2 + 1] / 100;
      } else {
        const y = 1 - (2 * (j + 0.5)) / keep[c];
        lat = Math.asin(y) / DEG;
        lon = ((((j * GOLDEN) / DEG) % 360) + 540) % 360 - 180;
      }
      const la = lat * DEG;
      const lo = lon * DEG;
      const o = write * 3;
      home[o] = Math.cos(la) * Math.cos(lo);
      home[o + 1] = Math.sin(la);
      home[o + 2] = Math.cos(la) * Math.sin(lo);
      scatter[o] = (random() - 0.5) * 4.2;
      scatter[o + 1] = (random() - 0.5) * 3.8;
      scatter[o + 2] = (random() - 0.5) * 3.0;
      delay[write] = random();
      phase[write] = random() * TAU;
      write += 1;
    }
    rawOffset += counts[c];
    ranges.push([start, write]);
  }
  return { home, scatter, delay, phase, ranges, mobile };
}

export function ParticleGlobe({
  stateRef,
  pins,
  sectionRef,
  labelRef,
  reducedMotion,
}: ParticleGlobeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const section = sectionRef.current;
    if (!canvas || !section) return;

    const state = stateRef.current;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let raw: RawData | null = null;
    let buffers: Buffers | null = null;
    let width = 0;
    let height = 0;
    let alive = true;
    let running = false;
    let activeName = "";
    const labelText = labelRef.current?.querySelector("span") ?? null;

    // ---- drag state (radians) ----
    let dragYaw = 0;
    let dragPitch = 0;
    let velYaw = 0;
    let velPitch = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let lastMoveMs = 0;
    let lastInteractMs = 0;

    const isMobileViewport = () => window.matchMedia("(max-width: 1023px)").matches;

    const radiusNow = () => Math.min(width, height) * 0.37 * state.zoom;

    const render = (timeSeconds: number, deltaMs: number) => {
      if (!alive || !buffers || width === 0 || height === 0) return;
      const { home, scatter, delay, phase, ranges } = buffers;
      const dt = Math.min(0.05, deltaMs / 1000);
      const assemble = state.assemble;
      const zoom = state.zoom;

      // ---- drag physics: inertia, then ease back to the focused view ----
      if (!dragging) {
        dragYaw += velYaw * dt;
        dragPitch += velPitch * dt;
        const damp = Math.exp(-DRAG_FRICTION * dt);
        velYaw *= damp;
        velPitch *= damp;
        if (performance.now() - lastInteractMs > RETURN_DELAY * 1000) {
          const k = 1 - Math.exp(-RETURN_SPEED * dt);
          dragYaw -= dragYaw * k;
          dragPitch -= dragPitch * k;
        }
      }
      dragYaw = ((((dragYaw + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
      dragPitch = Math.max(-1.2, Math.min(1.2, dragPitch));
      if (assemble < 0.05) {
        dragYaw = 0;
        dragPitch = 0;
        velYaw = 0;
        velPitch = 0;
      }

      const sway = reducedMotion ? 0 : assemble;
      const yaw =
        state.targetLon + state.spinIn + dragYaw + Math.sin(timeSeconds * 0.45) * IDLE_SWAY_YAW * sway;
      const pitch = Math.max(
        -1.45,
        Math.min(
          1.45,
          state.targetLat * DEG + dragPitch + Math.sin(timeSeconds * 0.37 + 1) * IDLE_SWAY_PITCH * sway,
        ),
      );
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const cosX = Math.cos(pitch);
      const sinX = Math.sin(pitch);

      const R = Math.min(width, height) * 0.37;
      const Rz = R * zoom;
      const cx = width / 2;
      const cy = height / 2;
      const sizeScale = 1 + (zoom - 1) * 0.22;

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#ffffff";

      // faint rim so the planet silhouette always reads
      if (assemble > 0.4) {
        const rim = (Math.sqrt(1 - 1 / (CAMERA_F * CAMERA_F)) * CAMERA_F) / (CAMERA_F - 1 / CAMERA_F);
        ctx.globalAlpha = 0.22 * (assemble - 0.4) * (1 / 0.6);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, rim * Rz, 0, TAU);
        ctx.stroke();
      }

      for (let c = 0; c < CLASS_COUNT; c += 1) {
        const [start, end] = ranges[c];
        const baseAlpha = ALPHA[c];
        const size = SIZE[c] * sizeScale;
        const half = size / 2;

        for (let i = start; i < end; i += 1) {
          const o = i * 3;
          const hx = home[o];
          const hy = home[o + 1];
          const hz = home[o + 2];

          // rotate the unit-sphere position into view space
          const rx = hx * cosY - hz * sinY;
          const rz = hx * sinY + hz * cosY;
          const vy = hy * cosX + rz * sinX;
          const vz = -hy * sinX + rz * cosX;

          // per-particle staggered progress (swarm, not a uniform scale)
          let t = (assemble - delay[i] * 0.35) / 0.65;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const e = t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) * (-2 * t + 2) * (-2 * t + 2)) / 2;

          let px = rx;
          let py = vy;
          let pz = vz;
          if (e < 1) {
            const inv = 1 - e;
            const swirlA = Math.sin(timeSeconds * 1.8 + phase[i]) * 0.07 * inv;
            const swirlB = Math.cos(timeSeconds * 1.4 + phase[i] * 1.3) * 0.07 * inv;
            px = rx + (scatter[o] - rx) * inv + swirlA;
            py = vy + (scatter[o + 1] - vy) * inv + swirlB;
            pz = vz + (scatter[o + 2] - vz) * inv - swirlA * 0.5;
          }

          let a = baseAlpha;
          if (pz > CULL_Z) {
            if (e >= 1) continue; // far side of a formed planet
            a *= 1 - e;
          }
          const front = pz < -1 ? 1 : pz > 0 ? 0 : -pz;
          a *= 0.35 + 0.65 * front * (2 - front);
          if (a < 0.02) continue;

          const s = CAMERA_F / (CAMERA_F + pz);
          const sx = cx + px * Rz * s;
          const sy = cy - py * Rz * s;
          if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;

          ctx.globalAlpha = a;
          ctx.fillRect(sx - half, sy - half, size, size);
        }
      }

      // ---- location pin ----
      const label = labelRef.current;
      const pin = pins[state.activeIndex];
      if (!label || !pin || state.pinAlpha <= 0.01) {
        if (label) label.style.opacity = "0";
        ctx.globalAlpha = 1;
        return;
      }
      const la = pin.lat * DEG;
      const lo = pin.lon * DEG;
      const hx = Math.cos(la) * Math.cos(lo);
      const hy = Math.sin(la);
      const hz = Math.cos(la) * Math.sin(lo);
      const rx = hx * cosY - hz * sinY;
      const rz = hx * sinY + hz * cosY;
      const vy = hy * cosX + rz * sinX;
      const vz = -hy * sinX + rz * cosX;
      if (vz > CULL_Z) {
        label.style.opacity = "0";
        ctx.globalAlpha = 1;
        return;
      }
      const s = CAMERA_F / (CAMERA_F + vz);
      const sx = cx + rx * Rz * s;
      const sy = cy - vy * Rz * s;

      const phasePulse = (timeSeconds % 1.4) / 1.4;
      ctx.lineWidth = 2;
      ctx.globalAlpha = state.pinAlpha * (1 - phasePulse) * 0.85;
      ctx.beginPath();
      ctx.arc(sx, sy, 7 + phasePulse * 28, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = state.pinAlpha;
      ctx.fillStyle = "#000000";
      ctx.fillRect(sx - 7, sy - 7, 14, 14);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(sx - 5, sy - 5, 10, 10);
      ctx.globalAlpha = 1;

      if (labelText && activeName !== pin.name) {
        activeName = pin.name;
        labelText.textContent = `${pin.name.toUpperCase()}, IN`;
      }
      label.style.opacity = String(state.pinAlpha);
      label.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, calc(-100% - 16px))`;
    };

    const redraw = () => render(performance.now() / 1000, 16);

    const start = () => {
      if (running) return;
      running = true;
      if (reducedMotion) redraw();
      else gsap.ticker.add(render);
    };
    const stop = () => {
      if (!running) return;
      running = false;
      if (!reducedMotion) gsap.ticker.remove(render);
    };

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      const mobile = isMobileViewport();
      const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!buffers || buffers.mobile !== mobile) buffers = buildBuffers(raw, mobile);
      if (reducedMotion) redraw();
    };

    // ---- drag to rotate ----
    const onDown = (event: PointerEvent) => {
      if (state.assemble < 0.9) return;
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      lastMoveMs = performance.now();
      lastInteractMs = lastMoveMs;
      velYaw = 0;
      velPitch = 0;
      canvas.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      if (!dragging) return;
      const now = performance.now();
      const elapsed = Math.max(1, now - lastMoveMs) / 1000;
      const perPixel = 1 / (radiusNow() * (CAMERA_F / (CAMERA_F - 1)));
      const dYaw = (event.clientX - lastX) * perPixel;
      const dPitch = event.pointerType === "touch" ? 0 : (event.clientY - lastY) * perPixel;
      dragYaw += dYaw;
      dragPitch += dPitch;
      velYaw = Math.max(-6, Math.min(6, velYaw * 0.7 + (dYaw / elapsed) * 0.3));
      velPitch = Math.max(-6, Math.min(6, velPitch * 0.7 + (dPitch / elapsed) * 0.3));
      lastX = event.clientX;
      lastY = event.clientY;
      lastMoveMs = now;
      lastInteractMs = now;
      if (reducedMotion) redraw();
    };
    const onUp = (event: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      lastInteractMs = performance.now();
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      if (performance.now() - lastMoveMs > 80) {
        velYaw = 0;
        velPitch = 0; // held still before release: no fling
      }
      if (reducedMotion) {
        dragYaw = 0;
        dragPitch = 0;
        redraw();
      }
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);

    // a plain sphere shows instantly; the real map replaces it when the data lands
    resize();

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    const visibility =
      "IntersectionObserver" in window
        ? new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()), {
            threshold: 0.02,
          })
        : null;
    if (visibility) visibility.observe(section);
    else start();

    fetch(DATA_URL)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.arrayBuffer();
      })
      .then((buffer) => {
        if (!alive) return;
        raw = {
          counts: Array.from(new Uint32Array(buffer, 0, CLASS_COUNT)),
          coords: new Int16Array(buffer, CLASS_COUNT * 4),
        };
        buffers = buildBuffers(raw, isMobileViewport());
        if (reducedMotion) redraw();
      })
      .catch((error: unknown) => {
        console.warn("earth-points.bin failed to load, showing a plain particle sphere.", error);
      });

    return () => {
      alive = false;
      stop();
      resizeObserver.disconnect();
      visibility?.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
  }, [labelRef, pins, reducedMotion, sectionRef, stateRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 h-full w-full cursor-grab touch-pan-y select-none active:cursor-grabbing"
    />
  );
}