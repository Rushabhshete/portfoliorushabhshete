"use client";

/**
 * LiquidGlass — a glass surface that BENDS whatever scrolls underneath it.
 *
 * How: an SVG <feDisplacementMap> is fed a refraction map (drawn on a canvas for
 * the element's exact size) and applied through `backdrop-filter: url(#id)`.
 * Red / green / blue are displaced by slightly different amounts, which gives the
 * coloured fringe you see on real glass.
 *
 * Browser support: SVG filters inside backdrop-filter only work in Chromium
 * (Chrome, Edge, Brave, Opera, Android Chrome). Safari and Firefox automatically
 * get the frosted-glass fallback defined by the `.liquid-glass` CSS class.
 *
 * Props:
 *   radius  corner radius in px, or "pill" for fully rounded ends
 *   bezel   width (px) of the curved rim where the bending happens
 *   scale   maximum displacement in px (strength of the bend)
 *   blur    frosted blur (px) applied before the refraction
 */

import { CSSProperties, ReactNode, useEffect, useId, useRef, useState } from "react";

interface LiquidGlassProps {
  children: ReactNode;
  className?: string;
  radius?: number | "pill";
  bezel?: number;
  scale?: number;
  blur?: number;
  style?: CSSProperties;
}

function makeRefractionMap(width: number, height: number, radius: number, bezel: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return "";

  const image = context.createImageData(width, height);
  const data = image.data;
  const halfW = width / 2;
  const halfH = height / 2;
  const innerX = halfW - radius;
  const innerY = halfH - radius;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const px = x + 0.5 - halfW;
      const py = y + 0.5 - halfH;
      const qx = Math.abs(px) - innerX;
      const qy = Math.abs(py) - innerY;
      const ox = Math.max(qx, 0);
      const oy = Math.max(qy, 0);
      const outside = Math.hypot(ox, oy);
      const depth = -(outside + Math.min(Math.max(qx, qy), 0) - radius); // px inside the edge

      let strength = 0;
      let nx = 0;
      let ny = 0;
      if (depth > 0 && depth < bezel) {
        const t = 1 - depth / bezel; // 1 at the rim → 0 at the inner edge of the bezel
        strength = t * t;
        if (outside > 1e-6) {
          nx = (Math.sign(px) * ox) / outside;
          ny = (Math.sign(py) * oy) / outside;
        } else if (qx > qy) {
          nx = Math.sign(px);
        } else {
          ny = Math.sign(py);
        }
      }

      const i = (y * width + x) * 4;
      data[i] = 128 + 127 * strength * nx; // R → x displacement (sample outward)
      data[i + 1] = 128 + 127 * strength * ny; // G → y displacement
      data[i + 2] = 128;
      data[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

export function LiquidGlass({
  children,
  className = "",
  radius = "pill",
  bezel = 20,
  scale = 48,
  blur = 6,
  style,
}: LiquidGlassProps) {
  const ref = useRef<HTMLDivElement>(null);
  const filterId = `lg-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [refract, setRefract] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [mapUrl, setMapUrl] = useState("");

  const cornerRadius = radius === "pill" ? size.height / 2 : radius;

  useEffect(() => {
    // Every Chromium-based browser has "Chrome/" in its user agent; Safari and Firefox do not.
    setRefract(/Chrome\//.test(navigator.userAgent));
  }, []);

  useEffect(() => {
    const element = ref.current;
    if (!element || !refract) return;
    const observer = new ResizeObserver(([entry]) => {
      const box = entry.borderBoxSize?.[0];
      setSize({
        width: Math.round(box ? box.inlineSize : entry.contentRect.width),
        height: Math.round(box ? box.blockSize : entry.contentRect.height),
      });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [refract]);

  useEffect(() => {
    if (!refract || size.width < 8 || size.height < 8) return;
    const limit = Math.min(size.width, size.height) / 2;
    setMapUrl(
      makeRefractionMap(size.width, size.height, Math.min(cornerRadius, limit), Math.min(bezel, limit)),
    );
  }, [refract, size.width, size.height, cornerRadius, bezel]);

  const active = refract && mapUrl !== "";
  const backdrop = `blur(${blur}px) url(#${filterId}) saturate(1.7) brightness(1.06)`;

  return (
    <>
      {active && (
        <svg
          aria-hidden="true"
          width="0"
          height="0"
          style={{ position: "absolute", pointerEvents: "none" }}
        >
          <defs>
            <filter id={filterId} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
              <feImage
                href={mapUrl}
                x="0"
                y="0"
                width={size.width}
                height={size.height}
                preserveAspectRatio="none"
                result="map"
              />
              <feDisplacementMap in="SourceGraphic" in2="map" scale={scale} xChannelSelector="R" yChannelSelector="G" result="dispR" />
              <feColorMatrix in="dispR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="red" />
              <feDisplacementMap in="SourceGraphic" in2="map" scale={scale * 0.93} xChannelSelector="R" yChannelSelector="G" result="dispG" />
              <feColorMatrix in="dispG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="green" />
              <feDisplacementMap in="SourceGraphic" in2="map" scale={scale * 0.86} xChannelSelector="R" yChannelSelector="G" result="dispB" />
              <feColorMatrix in="dispB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="blue" />
              <feBlend in="red" in2="green" mode="screen" result="rg" />
              <feBlend in="rg" in2="blue" mode="screen" result="rgb" />
              <feGaussianBlur in="rgb" stdDeviation="0.5" />
            </filter>
          </defs>
        </svg>
      )}
      <div
        ref={ref}
        className={`liquid-glass relative ${className}`}
        style={{
          borderRadius: radius === "pill" ? 9999 : radius,
          ...(active ? { backdropFilter: backdrop, WebkitBackdropFilter: backdrop } : null),
          ...style,
        }}
      >
        <div className="relative z-[1]">{children}</div>
      </div>
    </>
  );
}