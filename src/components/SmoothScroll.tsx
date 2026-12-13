"use client";

import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ReactNode, useEffect } from "react";
import "lenis/dist/lenis.css";

export const LENIS_LERP = 0.08;

gsap.registerPlugin(ScrollTrigger);

export function SmoothScroll({ children }: { children: ReactNode }) {
  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | null = null;

    const updateScrollTrigger = () => ScrollTrigger.update();
    const updateLenis = (time: number) => lenis?.raf(time * 1000);
    const updateMotionPreference = () => {
      if (motionPreference.matches) stop();
      else start();
    };

    const start = () => {
      if (lenis || motionPreference.matches) return;
      lenis = new Lenis({ lerp: LENIS_LERP, smoothWheel: true });
      lenis.on("scroll", updateScrollTrigger);
      gsap.ticker.add(updateLenis);
    };

    const stop = () => {
      if (!lenis) return;
      lenis.off("scroll", updateScrollTrigger);
      gsap.ticker.remove(updateLenis);
      lenis.destroy();
      lenis = null;
    };

    gsap.ticker.lagSmoothing(0);
    start();
    motionPreference.addEventListener("change", updateMotionPreference);

    return () => {
      motionPreference.removeEventListener("change", updateMotionPreference);
      stop();
    };
  }, []);

  return <>{children}</>;
}
