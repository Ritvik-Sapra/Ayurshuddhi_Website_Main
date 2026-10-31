import type { CSSProperties } from "react";
import { cn } from "@/frontend/lib/cn";

/** Fan-shaped ginkgo leaf with its veins, drawn upright from its stem at (0, 0). */
export function GinkgoLeaf({ className, style }: { className?: string; style?: CSSProperties }) {
  const veins = Array.from({ length: 11 }, (_, i) => -50 + i * 10);
  return (
    <svg
      viewBox="-70 -130 140 140"
      fill="none"
      aria-hidden="true"
      className={cn("stroke-cream", className)}
      style={style}
      strokeWidth={1.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M0 0 L0 -26" />
      <path d="M0 -26 C-34 -52 -60 -80 -52 -112 Q-26 -124 0 -104 Q26 -124 52 -112 C60 -80 34 -52 0 -26Z" />
      {veins.map((x) => (
        <path key={x} d={`M0 -26 Q${x * 0.45} -66 ${x * 0.95} ${-108 + Math.abs(x) * 0.35}`} />
      ))}
    </svg>
  );
}

/** A bamboo stalk with nodes and a few leaves. */
export function Bamboo({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg
      viewBox="0 0 120 520"
      fill="none"
      aria-hidden="true"
      className={cn("stroke-cream", className)}
      style={style}
      strokeWidth={1.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M52 0V520M68 0V520" />
      {[70, 190, 310, 430].map((y) => (
        <path key={y} d={`M50 ${y}Q60 ${y + 5} 70 ${y}`} />
      ))}
      {[
        { x: 68, y: 120, d: "M68 120Q96 112 116 88Q90 90 68 120Z" },
        { x: 68, y: 250, d: "M68 250Q98 246 118 222Q92 222 68 250Z" },
        { x: 52, y: 180, d: "M52 180Q26 176 6 152Q32 152 52 180Z" },
        { x: 52, y: 370, d: "M52 370Q24 366 4 342Q30 342 52 370Z" },
      ].map((leaf) => (
        <path key={leaf.d} d={leaf.d} />
      ))}
    </svg>
  );
}

/**
 * Decorative line art behind the menu links: ginkgo leaves and bamboo. Purely
 * ornamental, so it is aria-hidden and ignores the pointer.
 */
export function MenuBotanicals() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <GinkgoLeaf className="absolute -bottom-6 -left-4 w-56 -rotate-12 opacity-20 lg:w-80" />
      <GinkgoLeaf className="absolute bottom-24 left-24 hidden w-36 rotate-12 opacity-20 lg:block" />
      <GinkgoLeaf className="absolute -top-8 right-1/4 w-40 rotate-180 opacity-15 lg:w-60" />
      <Bamboo className="absolute -bottom-10 right-2 h-3/4 opacity-20" />
      <Bamboo className="absolute -bottom-10 right-16 hidden h-1/2 opacity-15 lg:block" />
    </div>
  );
}

/** Small seeded random generator, so the scatter is the same on the server and the client. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The same artwork as the menu, scattered with a bit of randomness (position, size, tilt and
 * strength vary per piece) over a tall background. Seeded, so it never changes between renders.
 * Sits behind the page's content: put it first inside a `relative isolate` parent.
 */
export function BotanicalScatter({ count = 12, seed = 7 }: { count?: number; seed?: number }) {
  const random = seeded(seed);
  const pieces = Array.from({ length: count }, (_, i) => {
    const bamboo = i % 4 === 3;
    return {
      bamboo,
      left: -6 + random() * 100,
      top: (i / count) * 100 + random() * (100 / count),
      size: bamboo ? 90 + random() * 50 : 150 + random() * 230,
      tilt: -35 + random() * 70 + (random() < 0.3 ? 180 : 0),
      opacity: 0.08 + random() * 0.12,
    };
  });
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-clip">
      {pieces.map((piece, index) => {
        const style = {
          left: `${piece.left}%`,
          top: `${piece.top}%`,
          opacity: piece.opacity,
          rotate: `${piece.tilt}deg`,
        };
        return piece.bamboo ? (
          <Bamboo
            key={index}
            className="absolute"
            style={{ ...style, width: piece.size * 0.4, height: piece.size * 3 }}
          />
        ) : (
          <GinkgoLeaf key={index} className="absolute" style={{ ...style, width: piece.size }} />
        );
      })}
    </div>
  );
}
