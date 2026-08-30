/**
 * Generates the placeholder species illustrations in `public/species/`.
 *
 * The artwork is drawn from the shape parameters in `prisma/seed-data/species.ts`
 * rather than sourced from the web, so every image in this repository is original
 * and unambiguously licensed with the project. Output is deterministic — the
 * pseudo-random spot placement is seeded from the slug — so regenerating produces
 * byte-identical files and never churns the diff.
 *
 * Run with:  npm run art:generate
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { allSeedSpecies, type BodyShape, type SeedSpecies } from "../prisma/seed-data/species";

const WIDTH = 480;
const HEIGHT = 320;
const CY = 168;

/** Deterministic PRNG so the same slug always yields the same illustration. */
function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i += 1) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let state = h >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Geometry {
  /** Nose tip. */
  snoutX: number;
  /** Tail-base (caudal peduncle) x. */
  pedX: number;
  /** Where the body is deepest. */
  peakX: number;
  /** Half-height of the body at its deepest point. */
  depth: number;
  /** Half-height of the belly (usually a little less than the back). */
  belly: number;
  /** Half-height at the tail base. */
  pedDepth: number;
  /** Tail tip x and half-spread. */
  tailX: number;
  tailSpread: number;
  /** Tail fork depth; 0 draws a rounded (unforked) tail. */
  tailNotch: number;
  /** Dorsal fin: [startX, endX, height]. */
  dorsal: [number, number, number];
  /** Optional second dorsal fin, for perch-like fish. */
  dorsal2?: [number, number, number];
  /** Anal fin: [startX, endX, height]. */
  anal: [number, number, number];
  /** Adipose fin (salmonids). */
  adipose?: boolean;
  /** Long whisker-like barbels. */
  barbels?: "long" | "short";
  /** Eye radius. */
  eyeR: number;
}

const geometries: Record<BodyShape, Geometry> = {
  pike: {
    snoutX: 46, pedX: 348, peakX: 200, depth: 42, belly: 38, pedDepth: 16,
    tailX: 424, tailSpread: 54, tailNotch: 18,
    dorsal: [268, 336, 40], anal: [272, 332, 34], eyeR: 6.5,
  },
  zander: {
    snoutX: 52, pedX: 344, peakX: 190, depth: 46, belly: 40, pedDepth: 16,
    tailX: 420, tailSpread: 52, tailNotch: 16,
    dorsal: [150, 232, 42], dorsal2: [248, 330, 34], anal: [262, 326, 30], eyeR: 8,
  },
  perch: {
    snoutX: 58, pedX: 338, peakX: 176, depth: 66, belly: 52, pedDepth: 18,
    tailX: 416, tailSpread: 54, tailNotch: 14,
    dorsal: [140, 228, 52], dorsal2: [244, 324, 36], anal: [256, 322, 34], eyeR: 8.5,
  },
  carp: {
    snoutX: 58, pedX: 340, peakX: 186, depth: 78, belly: 62, pedDepth: 22,
    tailX: 420, tailSpread: 58, tailNotch: 18,
    dorsal: [156, 300, 44], anal: [268, 326, 30], barbels: "short", eyeR: 7.5,
  },
  bream: {
    snoutX: 62, pedX: 336, peakX: 178, depth: 92, belly: 74, pedDepth: 20,
    tailX: 418, tailSpread: 62, tailNotch: 26,
    dorsal: [214, 282, 50], anal: [222, 320, 46], eyeR: 8.5,
  },
  trout: {
    snoutX: 50, pedX: 344, peakX: 176, depth: 52, belly: 44, pedDepth: 18,
    tailX: 418, tailSpread: 50, tailNotch: 10,
    dorsal: [174, 244, 42], anal: [280, 334, 32], adipose: true, eyeR: 7.5,
  },
  grayling: {
    snoutX: 54, pedX: 344, peakX: 180, depth: 50, belly: 42, pedDepth: 17,
    tailX: 418, tailSpread: 52, tailNotch: 16,
    dorsal: [150, 258, 74], anal: [284, 332, 28], adipose: true, eyeR: 8,
  },
  whitefish: {
    snoutX: 56, pedX: 344, peakX: 178, depth: 48, belly: 40, pedDepth: 16,
    tailX: 418, tailSpread: 54, tailNotch: 22,
    dorsal: [178, 236, 38], anal: [284, 334, 28], adipose: true, eyeR: 8.5,
  },
  eel: {
    snoutX: 40, pedX: 392, peakX: 150, depth: 24, belly: 22, pedDepth: 12,
    tailX: 430, tailSpread: 14, tailNotch: 0,
    dorsal: [150, 392, 16], anal: [210, 392, 14], eyeR: 5,
  },
  catfish: {
    snoutX: 44, pedX: 372, peakX: 122, depth: 56, belly: 52, pedDepth: 14,
    tailX: 430, tailSpread: 32, tailNotch: 0,
    dorsal: [150, 190, 26], anal: [230, 372, 30], barbels: "long", eyeR: 5,
  },
  barbel: {
    snoutX: 50, pedX: 344, peakX: 172, depth: 50, belly: 44, pedDepth: 17,
    tailX: 420, tailSpread: 54, tailNotch: 24,
    dorsal: [168, 228, 44], anal: [276, 328, 30], barbels: "short", eyeR: 7,
  },
  cyprinid: {
    snoutX: 54, pedX: 342, peakX: 178, depth: 58, belly: 48, pedDepth: 18,
    tailX: 418, tailSpread: 56, tailNotch: 24,
    dorsal: [176, 242, 44], anal: [274, 328, 32], eyeR: 8.5,
  },
};

const n = (value: number): string =>
  Number.isInteger(value) ? String(value) : value.toFixed(1);

function bodyPath(g: Geometry): string {
  const { snoutX, pedX, peakX, depth, belly, pedDepth } = g;
  const headRun = peakX - snoutX;
  const tailRun = pedX - peakX;
  return [
    `M${n(snoutX)},${n(CY)}`,
    // Nose up over the back to the deepest point.
    `C${n(snoutX + headRun * 0.28)},${n(CY - depth * 0.82)} ${n(peakX - headRun * 0.34)},${n(CY - depth)} ${n(peakX)},${n(CY - depth)}`,
    // Back tapering into the tail wrist.
    `C${n(peakX + tailRun * 0.4)},${n(CY - depth)} ${n(pedX - tailRun * 0.22)},${n(CY - pedDepth * 1.5)} ${n(pedX)},${n(CY - pedDepth)}`,
    `L${n(pedX)},${n(CY + pedDepth)}`,
    // Belly back to the nose.
    `C${n(pedX - tailRun * 0.22)},${n(CY + pedDepth * 1.5)} ${n(peakX + tailRun * 0.4)},${n(CY + belly)} ${n(peakX)},${n(CY + belly)}`,
    `C${n(peakX - headRun * 0.34)},${n(CY + belly)} ${n(snoutX + headRun * 0.28)},${n(CY + belly * 0.78)} ${n(snoutX)},${n(CY)}`,
    "Z",
  ].join(" ");
}

function tailPath(g: Geometry): string {
  const { pedX, pedDepth, tailX, tailSpread, tailNotch } = g;
  if (tailNotch === 0) {
    // Rounded paddle, for eel and catfish.
    return [
      `M${n(pedX)},${n(CY - pedDepth)}`,
      `Q${n(tailX)},${n(CY - tailSpread)} ${n(tailX)},${n(CY)}`,
      `Q${n(tailX)},${n(CY + tailSpread)} ${n(pedX)},${n(CY + pedDepth)}`,
      "Z",
    ].join(" ");
  }
  return [
    `M${n(pedX)},${n(CY - pedDepth)}`,
    `L${n(tailX)},${n(CY - tailSpread)}`,
    `Q${n(tailX - tailNotch)},${n(CY)} ${n(tailX)},${n(CY + tailSpread)}`,
    `L${n(pedX)},${n(CY + pedDepth)}`,
    `Q${n(pedX + 14)},${n(CY)} ${n(pedX)},${n(CY - pedDepth)}`,
    "Z",
  ].join(" ");
}

/** A fin as a swept triangle with a soft trailing edge. */
function finPath(
  x1: number,
  x2: number,
  height: number,
  baseY: number,
  direction: -1 | 1,
): string {
  const tipX = x1 + (x2 - x1) * 0.42;
  const tipY = baseY + direction * height;
  return [
    `M${n(x1)},${n(baseY)}`,
    `Q${n(tipX - (x2 - x1) * 0.1)},${n(tipY)} ${n(tipX)},${n(tipY)}`,
    `Q${n(tipX + (x2 - x1) * 0.3)},${n(tipY + direction * -height * 0.16)} ${n(x2)},${n(baseY)}`,
    "Z",
  ].join(" ");
}

/** Vertical offset of the body outline at a given x, used to place fins/patterns. */
function edgeAt(g: Geometry, x: number, side: -1 | 1): number {
  const extent = side === -1 ? g.depth : g.belly;
  const t = Math.max(0, Math.min(1, (x - g.snoutX) / (g.pedX - g.snoutX)));
  // Bell curve peaking near the deepest point, tapering to the wrist.
  const peakT = (g.peakX - g.snoutX) / (g.pedX - g.snoutX);
  const shape =
    t < peakT
      ? Math.sin((t / peakT) * (Math.PI / 2))
      : 1 - 0.82 * Math.pow((t - peakT) / (1 - peakT), 1.5);
  return CY + side * (extent * shape * 0.94 + g.pedDepth * 0.06);
}

function patternMarkup(species: SeedSpecies, g: Geometry): string {
  const pattern = species.art.pattern ?? "none";
  if (pattern === "none") return "";
  const random = seededRandom(species.slug);
  const parts: string[] = [];

  if (pattern === "bars") {
    const count = 7;
    for (let i = 0; i < count; i += 1) {
      const x = g.snoutX + 70 + ((g.pedX - g.snoutX - 90) * i) / (count - 1);
      const top = edgeAt(g, x, -1) + 3;
      const bottom = CY + (edgeAt(g, x, 1) - CY) * 0.35;
      const width = 9 + random() * 6;
      parts.push(
        `<path d="M${n(x)},${n(top)} q${n(width * 0.4)},${n((bottom - top) / 2)} 0,${n(bottom - top)} l${n(-width)},0 q${n(-width * 0.3)},${n(-(bottom - top) / 2)} 0,${n(-(bottom - top))} Z" fill="#0d1a12" opacity="0.24"/>`,
      );
    }
  }

  if (pattern === "spots" || pattern === "redSpots") {
    const count = pattern === "redSpots" ? 22 : 34;
    for (let i = 0; i < count; i += 1) {
      const x = g.snoutX + 46 + random() * (g.pedX - g.snoutX - 66);
      const top = edgeAt(g, x, -1);
      const bottom = edgeAt(g, x, 1);
      const y = top + 6 + random() * Math.max(4, bottom - top - 14);
      const r = 2.4 + random() * (pattern === "redSpots" ? 3.2 : 2.4);
      if (pattern === "redSpots" && i % 3 === 0) {
        parts.push(
          `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r + 1.6)}" fill="#f3e6cf" opacity="0.75"/>`,
          `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="#c0392b" opacity="0.85"/>`,
        );
      } else {
        parts.push(
          `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="#16241c" opacity="0.4"/>`,
        );
      }
    }
  }

  if (pattern === "scales") {
    for (let x = g.snoutX + 74; x < g.pedX - 16; x += 17) {
      const top = edgeAt(g, x, -1);
      const bottom = edgeAt(g, x, 1);
      for (let y = top + 8; y < bottom - 6; y += 13) {
        parts.push(
          `<path d="M${n(x)},${n(y)} q9,6.5 0,13" fill="none" stroke="#1c2a20" stroke-opacity="0.18" stroke-width="1.4"/>`,
        );
      }
    }
  }

  return `<g clip-path="url(#bodyClip)">${parts.join("")}</g>`;
}

function barbelsMarkup(g: Geometry, kind: "long" | "short"): string {
  const mouthX = g.snoutX + 6;
  const mouthY = CY + g.belly * 0.24;
  if (kind === "long") {
    return [
      `<path d="M${n(mouthX)},${n(mouthY - 12)} C${n(mouthX - 34)},${n(mouthY - 44)} ${n(mouthX - 6)},${n(mouthY - 74)} ${n(mouthX + 46)},${n(mouthY - 84)}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity="0.85"/>`,
      `<path d="M${n(mouthX + 2)},${n(mouthY + 4)} C${n(mouthX - 26)},${n(mouthY + 34)} ${n(mouthX + 6)},${n(mouthY + 56)} ${n(mouthX + 44)},${n(mouthY + 62)}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" opacity="0.7"/>`,
      `<path d="M${n(mouthX + 8)},${n(mouthY + 8)} C${n(mouthX - 6)},${n(mouthY + 36)} ${n(mouthX + 24)},${n(mouthY + 52)} ${n(mouthX + 58)},${n(mouthY + 54)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity="0.55"/>`,
    ].join("");
  }
  return [
    `<path d="M${n(mouthX + 2)},${n(mouthY)} q-16,10 -8,24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" opacity="0.75"/>`,
    `<path d="M${n(mouthX + 12)},${n(mouthY + 2)} q-12,14 -2,26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity="0.6"/>`,
  ].join("");
}

function renderSpecies(species: SeedSpecies): string {
  const g = geometries[species.art.shape];
  const [dark, light] = species.art.colors;
  const fin = species.art.fin;
  const id = species.slug;

  const dorsalBaseStart = edgeAt(g, g.dorsal[0], -1);
  const dorsal = finPath(g.dorsal[0], g.dorsal[1], g.dorsal[2], dorsalBaseStart + 2, -1);
  const dorsal2 = g.dorsal2
    ? finPath(g.dorsal2[0], g.dorsal2[1], g.dorsal2[2], edgeAt(g, g.dorsal2[0], -1) + 2, -1)
    : "";
  const anal = finPath(g.anal[0], g.anal[1], g.anal[2], edgeAt(g, g.anal[0], 1) - 2, 1);

  const pectoralX = g.snoutX + (g.peakX - g.snoutX) * 0.78;
  const pectoralY = CY + g.belly * 0.34;
  const eyeX = g.snoutX + (g.peakX - g.snoutX) * 0.3;
  const eyeY = CY - g.depth * 0.34;

  const adipose = g.adipose
    ? `<ellipse cx="${n(g.pedX - 34)}" cy="${n(edgeAt(g, g.pedX - 34, -1) - 4)}" rx="13" ry="6" fill="${fin}" opacity="0.85"/>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-labelledby="${id}-title">
  <title id="${id}-title">${species.nameDe} (${species.scientificName})</title>
  <defs>
    <linearGradient id="${id}-water" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#eef4f4"/>
      <stop offset="100%" stop-color="#d7e4e6"/>
    </linearGradient>
    <linearGradient id="${id}-body" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${dark}"/>
      <stop offset="52%" stop-color="${light}"/>
      <stop offset="100%" stop-color="#f4f1e8"/>
    </linearGradient>
    <clipPath id="bodyClip"><path d="${bodyPath(g)}"/></clipPath>
  </defs>

  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#${id}-water)"/>
  <g opacity="0.5" stroke="#9fbcc0" stroke-width="1.6" fill="none" stroke-linecap="round">
    <path d="M28,58 q26,-9 52,0 t52,0"/>
    <path d="M330,268 q26,-9 52,0 t52,0"/>
  </g>

  <g color="${dark}">
    <!-- fins are drawn behind the body so their bases disappear under it -->
    <g fill="${fin}" opacity="0.92">
      <path d="${tailPath(g)}"/>
      <path d="${dorsal}"/>
      ${dorsal2 ? `<path d="${dorsal2}"/>` : ""}
      <path d="${anal}"/>
      ${adipose}
    </g>

    <path d="${bodyPath(g)}" fill="url(#${id}-body)"/>
    ${patternMarkup(species, g)}
    <path d="${bodyPath(g)}" fill="none" stroke="${dark}" stroke-opacity="0.55" stroke-width="2"/>

    <!-- gill cover and lateral line -->
    <path d="M${n(g.snoutX + (g.peakX - g.snoutX) * 0.62)},${n(edgeAt(g, g.snoutX + (g.peakX - g.snoutX) * 0.62, -1) + 4)} q10,${n(g.depth * 0.9)} -4,${n(g.depth * 1.6)}" fill="none" stroke="${dark}" stroke-opacity="0.35" stroke-width="2"/>
    <path d="M${n(g.snoutX + (g.peakX - g.snoutX) * 0.8)},${n(CY - g.depth * 0.12)} Q${n(g.peakX + 40)},${n(CY - g.depth * 0.3)} ${n(g.pedX - 6)},${n(CY - g.pedDepth * 0.3)}" fill="none" stroke="${dark}" stroke-opacity="0.28" stroke-width="1.6"/>

    <ellipse cx="${n(pectoralX)}" cy="${n(pectoralY)}" rx="${n((g.peakX - g.snoutX) * 0.16)}" ry="9" fill="${fin}" opacity="0.9" transform="rotate(22 ${n(pectoralX)} ${n(pectoralY)})"/>

    ${g.barbels ? barbelsMarkup(g, g.barbels) : ""}

    <circle cx="${n(eyeX)}" cy="${n(eyeY)}" r="${n(g.eyeR)}" fill="#f6f2e6"/>
    <circle cx="${n(eyeX)}" cy="${n(eyeY)}" r="${n(g.eyeR * 0.55)}" fill="#1b1f1a"/>
    <circle cx="${n(eyeX - g.eyeR * 0.28)}" cy="${n(eyeY - g.eyeR * 0.3)}" r="${n(g.eyeR * 0.18)}" fill="#ffffff" opacity="0.9"/>
  </g>
</svg>
`;
}

async function main(): Promise<void> {
  const outDir = path.resolve(process.cwd(), "public", "species");
  await mkdir(outDir, { recursive: true });

  for (const species of allSeedSpecies) {
    const svg = renderSpecies(species);
    await writeFile(path.join(outDir, `${species.slug}.svg`), svg, "utf8");
  }

  console.log(`Generated ${allSeedSpecies.length} species illustrations in public/species/`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
