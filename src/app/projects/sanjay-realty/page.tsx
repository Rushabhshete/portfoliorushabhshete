import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ExternalLink } from "lucide-react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Sanjay Realty Case Study | Rushabh Shete",
  description:
    "A case study of the Sanjay Realty digital experience built for property buyers, businesses, and communities in Pune.",
};

const caseStudyDetails = [
  {
    title: "Who it serves",
    body: "Property buyers, businesses, and housing societies exploring Pune real estate and redevelopment.",
    color: "bg-neo-secondary",
  },
  {
    title: "My role",
    body: "Built the Next.js website experience and organized the developer's service and project content into a multi-page site.",
    color: "bg-neo-muted",
  },
  {
    title: "A key decision",
    body: "Gave redevelopment, hospitality, infrastructure, and property projects distinct paths within one shared brand experience.",
    color: "bg-neo-accent",
  },
  {
    title: "What shipped",
    body: "A live site with project portfolio, service pages, gallery, blog, and contact journeys.",
    color: "bg-white dark:bg-[#202020]",
  },
];

export default function SanjayRealtyCaseStudyPage() {
  return (
    <>
      <Navbar />
      <main className="section-dotted min-h-screen px-4 pb-16 pt-32 text-black dark:text-white sm:px-8 sm:pb-24 sm:pt-40">
        <article className="mx-auto max-w-7xl border-4 border-black bg-neo-secondary p-4 shadow-neo-md dark:border-white dark:bg-[#252525] dark:shadow-neo-light-md sm:p-8 lg:p-12">
          <Link
            href="/#projects"
            className="mb-8 inline-flex min-h-11 items-center gap-2 border-2 border-black bg-white px-4 py-2 text-sm font-black uppercase tracking-wide text-black shadow-neo-sm transition-transform hover:-translate-y-0.5 dark:border-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to featured work
          </Link>

          <header className="grid gap-8 border-b-4 border-black pb-8 dark:border-white lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <p className="mb-4 inline-block border-2 border-black bg-black px-3 py-1 text-xs font-black uppercase tracking-[0.18em] text-white">
                Selected case study · Pune, India
              </p>
              <h1 className="text-4xl font-black uppercase leading-[0.95] tracking-tighter sm:text-6xl lg:text-7xl">
                Sanjay Realty
              </h1>
              <p className="mt-3 text-xl font-black uppercase tracking-tight sm:text-3xl">
                Digital experience
              </p>
              <p className="mt-5 max-w-3xl text-base font-bold leading-relaxed sm:text-lg">
                A clear digital front door for Pune property buyers, businesses, and
                communities exploring homes, commercial spaces, and redevelopment.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {["Next.js", "Tailwind CSS", "Responsive UX"].map((tag) => (
                  <span
                    key={tag}
                    className="border-2 border-black bg-white px-2.5 py-1 text-xs font-black uppercase text-black"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <a
              href="https://sanjayrealty.in/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 border-4 border-black bg-black px-5 py-3 text-center text-sm font-black uppercase tracking-wider text-white shadow-neo-sm transition-transform hover:-translate-y-0.5"
            >
              Visit live site
              <ExternalLink className="h-4 w-4" />
            </a>
          </header>

          <figure className="mt-8 overflow-hidden border-4 border-black bg-black text-white shadow-neo-md dark:border-white dark:shadow-neo-light-sm">
            <Image
              src="/sanjay-realty-hero.jpg"
              alt="A featured Sanjay Realty development in Pune at sunset"
              width={1024}
              height={1024}
              priority
              sizes="(max-width: 1024px) 100vw, 80vw"
              className="aspect-[16/9] w-full object-cover object-center"
            />
            <figcaption className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
              <span className="font-bold">Building Pune&apos;s Next Landmarks</span>
              <span className="text-xs font-black uppercase tracking-wider text-white/70">
                Sanjay Realty · Live website
              </span>
            </figcaption>
          </figure>

          <section aria-labelledby="case-study-overview" className="mt-10 sm:mt-14">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em]">Project overview</p>
                <h2
                  id="case-study-overview"
                  className="mt-1 text-2xl font-black uppercase tracking-tight sm:text-3xl"
                >
                  The work, at a glance
                </h2>
              </div>
              <ArrowUpRight aria-hidden="true" className="h-8 w-8" />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {caseStudyDetails.map((detail) => (
                <section
                  key={detail.title}
                  className={`border-2 border-black p-4 text-black shadow-neo-sm dark:border-white ${detail.color} ${
                    detail.title === "What shipped" ? "dark:text-white" : ""
                  }`}
                >
                  <h3 className="font-black uppercase tracking-wide">{detail.title}</h3>
                  <p className="mt-2 text-sm font-medium leading-relaxed">{detail.body}</p>
                </section>
              ))}
            </div>
          </section>

          <section
            aria-labelledby="approach-heading"
            className="mt-10 grid gap-6 border-t-4 border-black pt-8 dark:border-white sm:mt-14 sm:grid-cols-2 sm:pt-10"
          >
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em]">Approach</p>
              <h2
                id="approach-heading"
                className="mt-1 text-2xl font-black uppercase tracking-tight sm:text-3xl"
              >
                Clear paths through a multi-part offering
              </h2>
            </div>
            <p className="text-base font-bold leading-relaxed sm:text-lg">
              The site organizes services and project content into a multi-page
              experience. Redevelopment, hospitality, infrastructure, and property
              each have distinct paths, while sharing one consistent brand and
              responsive interface.
            </p>
          </section>

          <div className="mt-10 flex flex-wrap gap-3 border-t-2 border-black pt-6 dark:border-white">
            <Link
              href="/#projects"
              className="inline-flex min-h-11 items-center justify-center gap-2 border-2 border-black bg-white px-4 py-2 text-sm font-black uppercase text-black shadow-neo-sm transition-transform hover:-translate-y-0.5 dark:border-white"
            >
              <ArrowLeft className="h-4 w-4" />
              More featured work
            </Link>
            <a
              href="https://sanjayrealty.in/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center justify-center gap-2 border-2 border-black bg-black px-4 py-2 text-sm font-black uppercase text-white shadow-neo-sm transition-transform hover:-translate-y-0.5 dark:border-white"
            >
              Explore Sanjay Realty
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
