import { AsciiPortrait } from "./AsciiPortrait";

export function AsciiPortraitSection() {
  return (
    <section
      id="ascii-portrait"
      aria-label="Interactive ASCII portrait"
      className="relative h-[min(760px,82svh)] min-h-[540px] overflow-hidden bg-[#FFFDF5] dark:bg-black sm:min-h-[600px]"
    >
      <AsciiPortrait />
    </section>
  );
}
