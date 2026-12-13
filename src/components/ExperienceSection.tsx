"use client";

/**
 * ExperienceSection — pinned, scroll-scrubbed particle Earth + experience cards.
 *
 * Tunables:
 *   SCROLL_LENGTH_PER_EXPERIENCE  scroll distance per job, in % of viewport height
 *   FOCUS_ZOOM                    how far the camera pushes in on India (1 = whole planet)
 *   FOCUS_BLEND                   0 = centre on the city, 1 = centre on India's middle
 *   SPIN_IN                       radians the globe spins while the particles re-form
 *   INDIA_CENTER                  the point the camera frames when FOCUS_BLEND > 0
 *   particle counts / sizes       in ParticleGlobe.tsx (+ scripts/gen-earth-points.mjs)
 *   Lenis lerp                    in SmoothScroll.tsx
 */

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Briefcase, Calendar, MapPin } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ParticleGlobe, type GlobePin, type GlobeState } from "./ParticleGlobe";
import { RevealText } from "./RevealText";

interface Experience {
  id: string;
  company: string;
  role: string;
  period: string;
  bullets: string[];
  location: GlobePin;
  cardColor: string;
  companyChip: string;
}

const EXPERIENCES: Experience[] = [
  {
    id: "01",
    company: "Adeptken Consultancy LLP",
    role: "Java Full Stack Developer",
    period: "Apr 2026 - Present",
    bullets: [
      "Client: IDBI Head Office Mumbai",
      "Full Stack Java Development",
      "Enterprise Banking Solutions",
      "System Architecture & Integration",
    ],
    location: { name: "Mumbai", lat: 19.076, lon: 72.8777 },
    cardColor: "bg-neo-accent text-white",
    companyChip: "bg-white text-black rotate-1",
  },
  {
    id: "02",
    company: "PJ Softtech Pvt. Ltd.",
    role: "React Developer",
    period: "May 2024 - Apr 2026",
    bullets: [
      "Built CRM systems (Lead, Employee, Inquiry, Admission)",
      "Micro-frontends using Module Federation",
      "Spring Boot API integration (Auth + RBAC)",
      "Razorpay payment integration",
      "MUI + Ant Design UI",
      "Agile + Git workflows",
    ],
    location: { name: "Pune", lat: 18.5204, lon: 73.8567 },
    cardColor: "bg-neo-secondary text-black",
    companyChip: "bg-white text-black -rotate-1",
  },
  {
    id: "03",
    company: "Infosys Ltd.",
    role: "System Engineer",
    period: "Jan 2022 - Jun 2022",
    bullets: [
      "Java, C++ experience",
      "Oracle PeopleSoft",
      "Enterprise systems exposure",
      "Built foundation in SDLC",
    ],
    location: { name: "Mysuru", lat: 12.2958, lon: 76.6394 },
    cardColor: "bg-neo-muted text-black",
    companyChip: "bg-neo-secondary text-black rotate-1",
  },
];

const PINS: GlobePin[] = EXPERIENCES.map((experience) => experience.location);

const SCROLL_LENGTH_PER_EXPERIENCE = 160;
const FOCUS_ZOOM = 3.2;
const FOCUS_BLEND = 0.55;
const SPIN_IN = -2.6;
const INDIA_CENTER = { lat: 21.5, lon: 79 };
const DEG = Math.PI / 180;

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Camera rotation that frames a mix of the city and the middle of India. */
function cameraFor(location: GlobePin) {
  const lat = location.lat + (INDIA_CENTER.lat - location.lat) * FOCUS_BLEND;
  const lon = location.lon + (INDIA_CENTER.lon - location.lon) * FOCUS_BLEND;
  return { targetLon: -((lon + 90) * DEG), targetLat: lat };
}

export function ExperienceSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const globeRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<(HTMLElement | null)[]>([]);
  const progressRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);
  const scrollHintRef = useRef<HTMLSpanElement>(null);
  const stateRef = useRef<GlobeState>({
    assemble: 0,
    targetLon: cameraFor(EXPERIENCES[0].location).targetLon,
    targetLat: cameraFor(EXPERIENCES[0].location).targetLat,
    spinIn: SPIN_IN,
    zoom: 1,
    pinAlpha: 0,
    activeIndex: 0,
  });
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useGSAP(
    () => {
      const state = stateRef.current;
      const first = cameraFor(EXPERIENCES[0].location);

      if (reduceMotion) {
        // static, fully formed globe framed on India; cards are stacked normally
        Object.assign(state, {
          assemble: 1,
          targetLon: first.targetLon,
          targetLat: first.targetLat,
          spinIn: 0,
          zoom: 2.2,
          pinAlpha: 1,
          activeIndex: 0,
        });
        return;
      }

      const cards = cardsRef.current.filter((card): card is HTMLElement => card !== null);
      const bullets = cards.map((card) =>
        Array.from(card.querySelectorAll<HTMLElement>("[data-experience-bullet]")),
      );
      gsap.set(cards, { autoAlpha: 0, x: -80, rotation: -1.5 });
      bullets.forEach((items) => gsap.set(items, { autoAlpha: 0, y: 12 }));
      if (globeRef.current) gsap.set(globeRef.current, { autoAlpha: 1 });

      Object.assign(state, {
        assemble: 0,
        targetLon: first.targetLon,
        targetLat: first.targetLat,
        spinIn: SPIN_IN,
        zoom: 1,
        pinAlpha: 0,
        activeIndex: 0,
      });

      const total = EXPERIENCES.length;
      const timeline = gsap.timeline({
        defaults: { ease: "none", immediateRender: false },
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top top",
          end: () => `+=${total * SCROLL_LENGTH_PER_EXPERIENCE}%`,
          pin: true,
          scrub: 0.8,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (progressRef.current) {
              progressRef.current.style.transform = `scaleY(${self.progress})`;
            }
            const active = Math.min(total - 1, Math.floor(self.progress * total));
            if (counterRef.current) {
              const text = `#${EXPERIENCES[active].id} / 0${total}`;
              if (counterRef.current.textContent !== text) counterRef.current.textContent = text;
            }
            if (scrollHintRef.current) {
              scrollHintRef.current.style.opacity = self.progress < 0.015 ? "1" : "0";
            }
          },
        },
      });

      let previousLon = first.targetLon;

      EXPERIENCES.forEach((experience, index) => {
        const b = index; // every experience owns one unit of timeline time
        const camera = cameraFor(experience.location);
        previousLon += Math.atan2(
          Math.sin(camera.targetLon - previousLon),
          Math.cos(camera.targetLon - previousLon),
        ); // shortest way round
        const card = cards[index];
        const items = bullets[index];

        // --- while the particles are scattered: swap target, nobody can see it ---
        timeline.set(
          state,
          {
            activeIndex: index,
            targetLon: previousLon,
            targetLat: camera.targetLat,
            spinIn: SPIN_IN,
            zoom: 1,
            pinAlpha: 0,
          },
          b,
        );

        // --- 1. swarm in and spin onto the target ---
        timeline.fromTo(state, { assemble: 0 }, { assemble: 1, duration: 0.28, ease: "power2.out" }, b);
        timeline.fromTo(state, { spinIn: SPIN_IN }, { spinIn: 0, duration: 0.3, ease: "power3.out" }, b);

        // --- 2. push in on India, drop the pin, show the card ---
        timeline.fromTo(state, { zoom: 1 }, { zoom: FOCUS_ZOOM, duration: 0.18, ease: "power2.inOut" }, b + 0.26);
        timeline.fromTo(state, { pinAlpha: 0 }, { pinAlpha: 1, duration: 0.08, ease: "power1.out" }, b + 0.4);
        if (card) {
          timeline.fromTo(
            card,
            { autoAlpha: 0, x: -80, rotation: -1.5 },
            { autoAlpha: 1, x: 0, rotation: 0, duration: 0.18, ease: "power3.out" },
            b + 0.3,
          );
          timeline.fromTo(
            items,
            { autoAlpha: 0, y: 12 },
            { autoAlpha: 1, y: 0, duration: 0.1, stagger: 0.03, ease: "power2.out" },
            b + 0.38,
          );
        }

        // --- 3. hold (b + 0.5 → b + 0.74): the globe idles and can be dragged ---

        // --- 4. card leaves, camera pulls back ---
        if (card) {
          timeline.fromTo(
            card,
            { autoAlpha: 1, x: 0, rotation: 0 },
            { autoAlpha: 0, x: -80, rotation: -1, duration: 0.1, ease: "power2.in" },
            b + 0.74,
          );
        }
        timeline.fromTo(state, { pinAlpha: 1 }, { pinAlpha: 0, duration: 0.06, ease: "power1.in" }, b + 0.74);
        timeline.fromTo(state, { zoom: FOCUS_ZOOM }, { zoom: 1, duration: 0.14, ease: "power2.inOut" }, b + 0.74);

        // --- 5. explode ---
        timeline.fromTo(state, { assemble: 1 }, { assemble: 0, duration: 0.14, ease: "power2.in" }, b + 0.86);
        timeline.fromTo(state, { spinIn: 0 }, { spinIn: 0.9, duration: 0.14, ease: "power1.in" }, b + 0.86);

        if (index === total - 1 && globeRef.current) {
          timeline.fromTo(
            globeRef.current,
            { autoAlpha: 1 },
            { autoAlpha: 0, duration: 0.06, ease: "power1.in" },
            b + 0.94,
          );
        }
      });

      let alive = true;
      document.fonts.ready.then(() => {
        if (alive) ScrollTrigger.refresh();
      });
      return () => {
        alive = false;
      };
    },
    { scope: sectionRef, dependencies: [reduceMotion], revertOnUpdate: true },
  );

  return (
    <section
      id="experience"
      ref={sectionRef}
      className={`relative z-10 w-full ${reduceMotion ? "min-h-svh py-12 sm:py-16" : "h-svh"}`}
    >
      <div
        className={`mx-auto flex w-full max-w-7xl flex-col px-4 sm:px-8 ${
          reduceMotion ? "min-h-svh" : "h-full"
        }`}
      >
        <header className="relative flex h-[78px] shrink-0 items-center justify-between border-b-4 border-black pb-2 dark:border-white sm:h-[96px] sm:border-b-8">
          <RevealText
            text="Experience"
            className="text-4xl font-black uppercase tracking-tighter dark:text-white sm:text-5xl md:text-7xl"
          />
          <div className="absolute right-0 top-1 flex flex-col items-end gap-1 sm:top-2">
            <div className="rotate-2 border-2 border-black bg-black px-2 py-1 text-xs font-black uppercase text-white shadow-[4px_4px_0px_#fff] sm:border-4 sm:px-4 sm:py-2 sm:text-sm md:text-xl">
              WORK LOG
            </div>
            {!reduceMotion && (
              <div className="flex items-center gap-2 border-2 border-black bg-white px-2 py-0.5 text-[9px] font-black uppercase text-black shadow-neo-sm sm:gap-3 sm:px-2.5 sm:text-[10px]">
                <span ref={counterRef}>#01 / 03</span>
                <span
                  ref={scrollHintRef}
                  className="animate-pulse tracking-widest transition-opacity duration-300"
                >
                  SCROLL
                </span>
              </div>
            )}
          </div>
        </header>

        <div
          className={`relative flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-2 ${
            reduceMotion ? "lg:items-start" : ""
          }`}
        >
          {/* ---------------- globe ---------------- */}
          <div
            ref={globeRef}
            className={`experience-globe-pane relative order-1 min-h-0 lg:col-start-2 lg:row-start-1 ${
              reduceMotion ? "h-[34svh] shrink-0 lg:h-[70svh]" : "h-[40%] lg:h-full"
            }`}
          >
            <div className="absolute inset-2 overflow-hidden border-4 border-black bg-black shadow-neo-md dark:border-white sm:inset-3 lg:inset-4">
              <ParticleGlobe
                stateRef={stateRef}
                pins={PINS}
                sectionRef={sectionRef}
                labelRef={labelRef}
                reducedMotion={reduceMotion}
              />
              <div
                ref={labelRef}
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 z-10 whitespace-nowrap border-2 border-black bg-white px-2 py-1 text-[10px] font-black uppercase tracking-wider text-black shadow-neo-sm sm:px-3 sm:text-xs"
                style={{ opacity: 0 }}
              >
                <MapPin className="mr-1 inline h-3 w-3" />
                <span>MUMBAI, IN</span>
              </div>
              <div className="pointer-events-none absolute left-2 top-2 border-2 border-white px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-white sm:text-[10px]">
                Earth // India
              </div>
              <div className="pointer-events-none absolute bottom-2 left-2 text-[9px] font-black uppercase tracking-widest text-white/60 sm:text-[10px]">
                ↔ Drag to rotate
              </div>
            </div>
          </div>

          {/* ---------------- cards ---------------- */}
          <div
            className={`experience-card-pane relative order-2 min-h-0 lg:col-start-1 lg:row-start-1 ${
              reduceMotion ? "flex-1 space-y-8 pt-4 lg:pt-0" : "h-[60%] lg:h-full"
            }`}
          >
            {!reduceMotion && (
              <div className="absolute -left-2 bottom-5 top-5 z-20 w-2 border-x-2 border-black bg-black/10 sm:-left-4 sm:w-4">
                <div
                  ref={progressRef}
                  className="h-full origin-top bg-neo-accent"
                  style={{ transform: "scaleY(0)" }}
                />
              </div>
            )}

            {EXPERIENCES.map((experience, index) => (
              <div
                key={experience.id}
                className={
                  reduceMotion
                    ? "relative"
                    : "pointer-events-none absolute inset-0 flex items-center px-1 sm:px-2"
                }
              >
                <article
                  ref={(element) => {
                    cardsRef.current[index] = element;
                  }}
                  aria-label={`${experience.role} at ${experience.company}`}
                  className={`experience-card pointer-events-auto relative w-full ${experience.cardColor} border-4 border-black p-4 shadow-neo-md sm:p-6 lg:p-7`}
                >
                  <div className="absolute -right-2 -top-3 z-10 rotate-3 border-2 border-black bg-white px-2 py-1 text-xs font-black uppercase tracking-widest text-black shadow-neo-sm sm:-right-3 sm:-top-4 sm:border-4 sm:px-4 sm:text-sm">
                    #{experience.id}
                  </div>

                  <div className="experience-card-header mb-3 flex flex-wrap items-start justify-between gap-2 border-b-2 border-black pb-3 sm:mb-5 sm:gap-3 sm:border-b-4 sm:pb-4">
                    <div className="min-w-0">
                      <h2
                        className={`experience-company-chip inline-block border-2 border-black px-2 py-1 text-lg font-black uppercase tracking-tighter sm:border-4 sm:px-3 sm:text-2xl md:text-3xl ${experience.companyChip}`}
                      >
                        {experience.company}
                      </h2>
                      <h3 className="experience-role mt-2 flex items-center gap-2 text-sm font-bold sm:mt-3 sm:text-lg md:text-xl">
                        <Briefcase className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
                        {experience.role}
                      </h3>
                    </div>
                    <div className="flex flex-col items-start gap-2">
                      <p className="flex items-center gap-2 border-2 border-black bg-black px-2 py-1 text-[11px] font-bold text-white shadow-neo-sm sm:border-4 sm:px-3 sm:text-sm">
                        <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        {experience.period}
                      </p>
                      <p className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wide sm:text-xs">
                        <MapPin className="h-3 w-3" />
                        {experience.location.name}, IN
                      </p>
                    </div>
                  </div>

                  <ul className="experience-bullet-list grid grid-cols-1 gap-2 text-xs font-bold leading-snug sm:grid-cols-2 sm:gap-3 sm:text-sm">
                    {experience.bullets.map((bullet) => (
                      <li
                        key={bullet}
                        data-experience-bullet
                        className={`experience-bullet flex items-start gap-2 rounded-sm border-2 border-black p-2 ${
                          index === 0 ? "bg-black/20" : "bg-white/50"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`text-base leading-none ${
                            index === 0 ? "text-white" : "text-neo-accent"
                          }`}
                        >
                          ▶
                        </span>
                        {bullet}
                      </li>
                    ))}
                  </ul>
                </article>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}