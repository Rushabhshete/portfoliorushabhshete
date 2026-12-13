import { Briefcase, Code2, Mail } from "lucide-react";

export function Footer() {
  return (
    <footer className="relative z-10 w-full border-t-8 border-white bg-black px-4 py-12 text-white sm:px-8">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-8 md:flex-row">
        <div className="text-center md:text-left">
          <h2 className="mb-2 text-4xl font-black uppercase tracking-tighter md:text-5xl">
            Rushabh Shete
          </h2>
          <p className="text-xl font-bold text-gray-300">Full Stack Developer & Architect</p>
        </div>

        <div className="flex gap-4">
          <a
            href="https://github.com/Rushabhshete"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 border-4 border-black bg-white p-3 text-black transition-all hover:-translate-y-1 hover:bg-neo-accent hover:text-white"
          >
            <span className="font-bold">GH</span>
            <Code2 className="h-6 w-6" />
          </a>
          <a
            href="https://linkedin.com/in/rushabh-shete-46445316b"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 border-4 border-black bg-neo-secondary p-3 text-black transition-all hover:-translate-y-1 hover:bg-white"
          >
            <span className="font-bold">IN</span>
            <Briefcase className="h-6 w-6" />
          </a>
          <a
            href="mailto:rushabhshete188@gmail.com"
            className="border-4 border-black bg-neo-muted p-3 text-black transition-all hover:-translate-y-1 hover:bg-white"
          >
            <Mail className="h-6 w-6" />
          </a>
        </div>
      </div>

      <div className="mx-auto mt-12 max-w-7xl border-t-4 border-white pt-8 text-center md:text-left">
        <p className="text-lg font-bold">© 2026 Rushabh Shete. All rights reserved.</p>
      </div>
    </footer>
  );
}
