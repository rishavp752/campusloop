export type TrackId = "palm-bay" | "volcano-drift" | "neon-pier";
export type BuggyId = "sunburst" | "cobalt" | "coral" | "emerald";
export type PowerUpType = "NITRO" | "SHIELD" | "ZAP" | "BOMB" | "OIL";

export interface BuggyConfig {
  id: BuggyId;
  name: string;
  tagline: string;
  primary: string;
  secondary: string;
  accent: string;
  topSpeed: number; // meters per second in 3D world
  accel: number;
  handling: number; // rad/sec
}

export const BUGGIES: BuggyConfig[] = [
  {
    id: "sunburst",
    name: "Sunburst Baja",
    tagline: "Balanced coastal racer",
    primary: "#FF6B2B",
    secondary: "#FACC15",
    accent: "#FFF3D6",
    topSpeed: 54,
    accel: 34,
    handling: 2.35,
  },
  {
    id: "cobalt",
    name: "Cobalt Interceptor",
    tagline: "Highest straight-line speed",
    primary: "#2541F5",
    secondary: "#38BDF8",
    accent: "#E0F2FE",
    topSpeed: 57,
    accel: 32,
    handling: 2.18,
  },
  {
    id: "coral",
    name: "Coral Ripper",
    tagline: "Sharpest hairpin drift control",
    primary: "#F43F5E",
    secondary: "#FB923C",
    accent: "#FFE4E6",
    topSpeed: 52.5,
    accel: 36,
    handling: 2.55,
  },
  {
    id: "emerald",
    name: "Emerald Crusher",
    tagline: "Explosive launch & sand grip",
    primary: "#10B981",
    secondary: "#A3E635",
    accent: "#DCFCE7",
    topSpeed: 53.5,
    accel: 38.5,
    handling: 2.38,
  },
];

export interface TrackPoint {
  x: number;
  z: number;
  tx: number; // unit tangent X
  tz: number; // unit tangent Z
  nx: number; // unit right normal X
  nz: number; // unit right normal Z
  dist: number; // cumulative arc distance from start
}

export interface TrackProp {
  x: number;
  z: number;
  kind: "palm" | "umbrella" | "rock" | "lava" | "lamp";
  scale: number;
  yaw: number;
  color: string;
}

export interface TrackConfig {
  id: TrackId;
  name: string;
  subtitle: string;
  difficulty: "Breezy" | "Technical" | "High-Speed";
  roadWidth: number;
  boundsHalfX: number;
  boundsHalfZ: number;
  palette: {
    sky: string;
    fog: string;
    water: string;
    shore: string;
    terrain: string;
    road: string;
    roadLine: string;
    curbA: string;
    curbB: string;
    boost: string;
    keyLight: string;
    hemiSky: string;
    hemiGround: string;
  };
  controlPoints: Array<{ x: number; z: number }>;
  boostFractions: number[]; // 0..1 positions around the track
  crateFractions: number[]; // 0..1 positions for item crate gates
}

// Large, sweeping, non-intersecting 3D circuits built for behind-the-car chase racing
export const TRACK_CONFIGS: TrackConfig[] = [
  {
    id: "palm-bay",
    name: "Palm Bay Circuit",
    subtitle: "Wide tropical lagoon bends & sunlit beach straights",
    difficulty: "Breezy",
    roadWidth: 25,
    boundsHalfX: 460,
    boundsHalfZ: 360,
    palette: {
      sky: "#62C2F9",
      fog: "#9EE0FF",
      water: "#0EA5E9",
      shore: "#7DD3FC",
      terrain: "#F2D492",
      road: "#2E3748",
      roadLine: "#F8FAFC",
      curbA: "#F43F5E",
      curbB: "#FFFFFF",
      boost: "#38BDF8",
      keyLight: "#FFF4D6",
      hemiSky: "#BAE6FD",
      hemiGround: "#E7C582",
    },
    // Smooth clockwise sweeping grand-prix coastal circuit (~1,850m per lap)
    controlPoints: [
      { x: -120, z: -210 },
      { x: 45, z: -225 },
      { x: 205, z: -210 },
      { x: 315, z: -140 },
      { x: 335, z: -20 },
      { x: 270, z: 105 },
      { x: 185, z: 185 },
      { x: 65, z: 135 },
      { x: -35, z: 95 },
      { x: -145, z: 185 },
      { x: -275, z: 165 },
      { x: -340, z: 45 },
      { x: -315, z: -95 },
      { x: -245, z: -185 },
    ],
    boostFractions: [0.09, 0.27, 0.48, 0.68, 0.86],
    crateFractions: [0.16, 0.36, 0.56, 0.76, 0.92],
  },
  {
    id: "volcano-drift",
    name: "Volcano Driftway",
    subtitle: "Grand obsidian switchbacks & ember canyon straightaways",
    difficulty: "Technical",
    roadWidth: 23,
    boundsHalfX: 480,
    boundsHalfZ: 380,
    palette: {
      sky: "#3B1E1A",
      fog: "#6E2D1E",
      water: "#EA580C",
      shore: "#FB923C",
      terrain: "#3E3633",
      road: "#1F1B1A",
      roadLine: "#FDE68A",
      curbA: "#F97316",
      curbB: "#FEF3C7",
      boost: "#FACC15",
      keyLight: "#FFD29D",
      hemiSky: "#FDBA74",
      hemiGround: "#292524",
    },
    // Sweeping canyon switchbacks with generous drift radii (~2,050m per lap)
    controlPoints: [
      { x: -135, z: -225 },
      { x: 35, z: -240 },
      { x: 195, z: -195 },
      { x: 315, z: -225 },
      { x: 375, z: -115 },
      { x: 315, z: 30 },
      { x: 255, z: 175 },
      { x: 120, z: 225 },
      { x: 5, z: 140 },
      { x: -85, z: 65 },
      { x: -195, z: 185 },
      { x: -335, z: 155 },
      { x: -375, z: 10 },
      { x: -310, z: -135 },
    ],
    boostFractions: [0.08, 0.25, 0.44, 0.64, 0.81, 0.93],
    crateFractions: [0.15, 0.34, 0.54, 0.72, 0.89],
  },
  {
    id: "neon-pier",
    name: "Midnight Neon Pier",
    subtitle: "Twilight harbor super-straights & wide cobalt sweepers",
    difficulty: "High-Speed",
    roadWidth: 26,
    boundsHalfX: 500,
    boundsHalfZ: 360,
    palette: {
      sky: "#0F172A",
      fog: "#1E293B",
      water: "#0A1124",
      shore: "#1D4ED8",
      terrain: "#1B2436",
      road: "#22263A",
      roadLine: "#6E85FF",
      curbA: "#6E85FF",
      curbB: "#F43F5E",
      boost: "#34D399",
      keyLight: "#C7D2FE",
      hemiSky: "#60A5FA",
      hemiGround: "#0F172A",
    },
    // Long high-speed oval-chicane harbor track (~2,000m per lap)
    controlPoints: [
      { x: -155, z: -215 },
      { x: 55, z: -220 },
      { x: 255, z: -210 },
      { x: 385, z: -130 },
      { x: 400, z: 25 },
      { x: 315, z: 165 },
      { x: 145, z: 215 },
      { x: -35, z: 205 },
      { x: -205, z: 210 },
      { x: -355, z: 145 },
      { x: -395, z: -10 },
      { x: -335, z: -150 },
    ],
    boostFractions: [0.06, 0.21, 0.37, 0.55, 0.72, 0.87],
    crateFractions: [0.13, 0.3, 0.46, 0.64, 0.8, 0.94],
  },
];

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

export interface BuiltTrackData {
  config: TrackConfig;
  spline: TrackPoint[];
  totalLength: number;
  boostIndices: number[];
  crateIndices: number[];
  props: TrackProp[];
}

export function buildTrackData(config: TrackConfig): BuiltTrackData {
  const pts = config.controlPoints;
  const n = pts.length;
  const raw: Array<{ x: number; z: number }> = [];
  const samplesPerSegment = 36;

  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];

    for (let s = 0; s < samplesPerSegment; s++) {
      const t = s / samplesPerSegment;
      raw.push({
        x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
        z: catmullRom(p0.z, p1.z, p2.z, p3.z, t),
      });
    }
  }

  const total = raw.length;
  let cumDist = 0;
  const spline: TrackPoint[] = raw.map((curr, idx) => {
    const prev = raw[(idx - 1 + total) % total];
    const next = raw[(idx + 1) % total];
    if (idx > 0) {
      cumDist += Math.hypot(curr.x - prev.x, curr.z - prev.z);
    }
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    const tx = dx / len;
    const tz = dz / len;
    // Right-hand normal when looking along +tangent in XZ plane: ( -tz, tx )
    return {
      x: curr.x,
      z: curr.z,
      tx,
      tz,
      nx: -tz,
      nz: tx,
      dist: cumDist,
    };
  });

  const lastPt = spline[total - 1];
  const totalLength = cumDist + Math.hypot(spline[0].x - lastPt.x, spline[0].z - lastPt.z);

  const boostIndices = config.boostFractions.map((f) => Math.floor(f * total) % total);
  const crateIndices = config.crateFractions.map((f) => Math.floor(f * total) % total);

  // Deterministic scenery placed safely outside road shoulders
  const props: TrackProp[] = [];
  const kinds: TrackProp["kind"][] =
    config.id === "palm-bay"
      ? ["palm", "palm", "umbrella", "rock"]
      : config.id === "volcano-drift"
      ? ["rock", "lava", "rock", "rock"]
      : ["lamp", "palm", "lamp", "rock"];

  const umbrellaColors = ["#F43F5E", "#2541F5", "#FACC15", "#10B981"];

  let seed = config.id.length * 7919 + 42;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Ring-based placement along track edges for rich coastal/canyon framing with zero overlap
  const roadClearance = config.roadWidth * 0.5 + 12;
  for (let i = 0; i < total; i += 6) {
    const pt = spline[i];
    for (const side of [-1, 1]) {
      const distOut = roadClearance + 4 + nextRand() * 24;
      const px = pt.x + pt.nx * side * distOut;
      const pz = pt.z + pt.nz * side * distOut;

      // Ensure prop isn't encroaching on another part of the track loop
      let tooClose = false;
      for (let j = 0; j < total; j += 5) {
        const dx = px - spline[j].x;
        const dz = pz - spline[j].z;
        if (dx * dx + dz * dz < roadClearance * roadClearance) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      let kind = kinds[(i + (side > 0 ? 1 : 0)) % kinds.length];
      // For neon-pier, lamps stay neat & close to the curb
      if (config.id === "neon-pier" && i % 12 === 0) {
        kind = "lamp";
      }

      props.push({
        x: px,
        z: pz,
        kind,
        scale: 0.85 + nextRand() * 0.4,
        yaw: nextRand() * Math.PI * 2,
        color: umbrellaColors[(i + (side > 0 ? 2 : 0)) % umbrellaColors.length],
      });
    }
  }

  return {
    config,
    spline,
    totalLength,
    boostIndices,
    crateIndices,
    props,
  };
}

export function findNearestSplineIndex(
  spline: TrackPoint[],
  x: number,
  z: number,
  hintIndex?: number
): { index: number; distSq: number } {
  const n = spline.length;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintIndex !== undefined) {
    for (let offset = -30; offset <= 30; offset++) {
      const idx = (hintIndex + offset + n) % n;
      const dx = x - spline[idx].x;
      const dz = z - spline[idx].z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    }
    if (bestDistSq < 48 * 48) {
      return { index: bestIdx, distSq: bestDistSq };
    }
  }

  for (let i = 0; i < n; i++) {
    const dx = x - spline[i].x;
    const dz = z - spline[i].z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestIdx = i;
    }
  }

  return { index: bestIdx, distSq: bestDistSq };
}
