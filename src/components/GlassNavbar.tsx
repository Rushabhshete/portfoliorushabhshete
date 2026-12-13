// "use client";

// import { motion, useScroll } from "framer-motion";
// import { Download, Menu, X } from "lucide-react";
// import { useState } from "react";
// import { LiquidGlass } from "./LiquidGlass";
// import { NeoButton } from "./NeoButton";
// import { ThemeToggle } from "./ThemeToggle";

// const navLinks = [
//   { name: "Home", href: "#home" },
//   { name: "About", href: "#about" },
//   { name: "Skills", href: "#skills" },
//   { name: "Experience", href: "#experience" },
//   { name: "Projects", href: "#projects" },
//   { name: "Contact", href: "#contact" },
// ];

// const goTo = (href: string) => document.querySelector(href)?.scrollIntoView({ behavior: "smooth" });
// const openResume = () => window.open("/Rushabh_Shete_Resume.pdf", "_blank");

// export function GlassNavbar() {
//   const [isOpen, setIsOpen] = useState(false);
//   const { scrollYProgress } = useScroll();

//   return (
//     <>
//       <motion.div
//         className="fixed top-0 left-0 right-0 h-1.5 bg-neo-accent z-[60] origin-left"
//         style={{ scaleX: scrollYProgress }}
//       />

//       <header className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-3 sm:px-6">
//         <div className="pointer-events-auto relative w-full max-w-7xl">
//           {/* ---------- main glass bar ---------- */}
//           <LiquidGlass radius="pill" bezel={22} scale={52} className="text-black dark:text-white">
//             <nav aria-label="Primary" className="flex h-16 items-center justify-between px-3 sm:px-5">
//               {/* Logo */}
//               <a
//                 href="#home"
//                 onClick={(e) => {
//                   e.preventDefault();
//                   goTo("#home");
//                 }}
//                 className="cursor-pointer rounded-full border-2 border-black bg-neo-secondary px-4 py-1.5 shadow-neo-sm transition-transform hover:-translate-y-0.5 hover:rotate-2"
//               >
//                 <span className="text-xl font-black uppercase tracking-tighter text-black">RS</span>
//               </a>

//               {/* Desktop nav */}
//               <div className="hidden items-center gap-4 lg:flex">
//                 <ul className="flex items-center gap-1 text-sm font-bold uppercase tracking-widest">
//                   {navLinks.map((link) => (
//                     <li key={link.name}>
//                       <a
//                         href={link.href}
//                         onClick={(e) => {
//                           e.preventDefault();
//                           goTo(link.href);
//                         }}
//                         className="rounded-full px-3.5 py-1.5 transition-colors duration-150 hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black"
//                       >
//                         {link.name}
//                       </a>
//                     </li>
//                   ))}
//                 </ul>

//                 <div className="mx-1 h-8 w-px bg-black/20 dark:bg-white/25" />

//                 <div className="flex items-center gap-3">
//                   <ThemeToggle inNavbar />
//                   <NeoButton variant="primary" className="h-9 px-4 text-xs" onClick={openResume}>
//                     <Download className="mr-1.5 h-3.5 w-3.5" /> Resume
//                   </NeoButton>
//                 </div>
//               </div>

//               {/* Mobile toggle */}
//               <div className="flex items-center gap-3 lg:hidden">
//                 <ThemeToggle inNavbar />
//                 <button
//                   type="button"
//                   aria-label={isOpen ? "Close menu" : "Open menu"}
//                   aria-expanded={isOpen}
//                   className="neo-click rounded-full border-2 border-black bg-white/70 p-2 text-black shadow-neo-sm dark:border-white dark:bg-black/60 dark:text-white"
//                   onClick={() => setIsOpen(!isOpen)}
//                 >
//                   {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
//                 </button>
//               </div>
//             </nav>
//           </LiquidGlass>

//           {/* ---------- mobile menu: its own glass panel ---------- */}
//           {isOpen && (
//             <motion.div
//               initial={{ opacity: 0, y: -10, scale: 0.97 }}
//               animate={{ opacity: 1, y: 0, scale: 1 }}
//               transition={{ type: "spring", stiffness: 260, damping: 24 }}
//               className="absolute left-0 right-0 top-full mt-3 lg:hidden"
//             >
//               <LiquidGlass radius={32} bezel={26} scale={56} className="text-black dark:text-white">
//                 <div className="flex flex-col p-4">
//                   <ul className="mb-4 flex flex-col gap-2.5 font-bold uppercase tracking-widest">
//                     {navLinks.map((link) => (
//                       <li key={link.name}>
//                         <a
//                           href={link.href}
//                           onClick={(e) => {
//                             e.preventDefault();
//                             setIsOpen(false);
//                             goTo(link.href);
//                           }}
//                           className="block rounded-2xl border-2 border-black/80 bg-white/60 px-4 py-3 text-black transition-colors hover:bg-neo-accent hover:text-white dark:border-white/70 dark:bg-black/40 dark:text-white dark:hover:bg-neo-accent"
//                         >
//                           {link.name}
//                         </a>
//                       </li>
//                     ))}
//                   </ul>
//                   <NeoButton variant="primary" className="w-full justify-center" onClick={openResume}>
//                     <Download className="mr-2 h-5 w-5" /> Download Resume
//                   </NeoButton>
//                 </div>
//               </LiquidGlass>
//             </motion.div>
//           )}
//         </div>
//       </header>
//     </>
//   );
// }