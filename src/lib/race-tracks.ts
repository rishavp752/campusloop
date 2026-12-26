export type TrackId = "skyline-sunset" | "palm-bay" | "volcano-drift" | "neon-pier" | "sunset-archipelago";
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
    topSpeed: 59,
    accel: 39,
    handling: 2.45,
  },
  {
    id: "cobalt",
    name: "Cobalt Interceptor",
    tagline: "Highest straight-line speed",
    primary: "#2541F5",
    secondary: "#38BDF8",
    accent: "#E0F2FE",
    topSpeed: 62.5,
    accel: 37,
    handling: 2.28,
  },
  {
    id: "coral",
    name: "Coral Ripper",
    tagline: "Sharpest hairpin drift control",
    primary: "#F43F5E",
    secondary: "#FB923C",
    accent: "#FFE4E6",
    topSpeed: 57.5,
    accel: 41.5,
    handling: 2.68,
  },
  {
    id: "emerald",
    name: "Emerald Crusher",
    tagline: "Explosive launch & sand grip",
    primary: "#10B981",
    secondary: "#A3E635",
    accent: "#DCFCE7",
    topSpeed: 58.5,
    accel: 44,
    handling: 2.48,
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
  kind: "palm" | "pine" | "umbrella" | "rock" | "lava" | "lamp";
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

// Large, expanded sweeping 3D Grand Prix circuits (~2,550–3,000m per lap!)
export const TRACK_CONFIGS: TrackConfig[] = [
  {
    id: "skyline-sunset",
    name: "Skyline Sunset Highway",
    subtitle: "Wet twilight expressway, neon chevrons, city skyline & Ferris wheel",
    difficulty: "High-Speed",
    roadWidth: 32,
    boundsHalfX: 700,
    boundsHalfZ: 560,
    palette: {
      sky: "#3B285A",
      fog: "#7C4C78",
      water: "#2A1F47",
      shore: "#4C3566",
      terrain: "#222534",
      road: "#242736",
      roadLine: "#FBBF24",
      curbA: "#A855F7",
      curbB: "#38BDF8",
      boost: "#38BDF8",
      keyLight: "#FFBE88",
      hemiSky: "#C084FC",
      hemiGround: "#1E1B3A",
    },
    controlPoints: [
      { x: -230, z: -320 },
      { x: 40, z: -320 },
      { x: 310, z: -310 },
      { x: 510, z: -190 },
      { x: 550, z: 10 },
      { x: 410, z: 195 },
      { x: 225, z: 310 },
      { x: 30, z: 225 },
      { x: -120, z: 120 },
      { x: -285, z: 280 },
      { x: -495, z: 215 },
      { x: -555, z: 15 },
      { x: -495, z: -185 },
      { x: -395, z: -295 },
    ],
    boostFractions: [0.05, 0.16, 0.28, 0.4, 0.52, 0.64, 0.76, 0.87, 0.94],
    crateFractions: [0.1, 0.22, 0.34, 0.46, 0.58, 0.7, 0.82, 0.9],
  },
  {
    id: "palm-bay",
    name: "Palm Bay Circuit",
    subtitle: "Grand tropical lagoon bends & wide beach super-straights",
    difficulty: "Breezy",
    roadWidth: 28,
    boundsHalfX: 640,
    boundsHalfZ: 510,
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
    controlPoints: [
      { x: -170, z: -295 },
      { x: 65, z: -320 },
      { x: 290, z: -295 },
      { x: 445, z: -195 },
      { x: 475, z: -25 },
      { x: 385, z: 145 },
      { x: 260, z: 265 },
      { x: 95, z: 195 },
      { x: -50, z: 135 },
      { x: -205, z: 265 },
      { x: -390, z: 230 },
      { x: -480, z: 65 },
      { x: -445, z: -135 },
      { x: -345, z: -260 },
    ],
    boostFractions: [0.06, 0.19, 0.32, 0.45, 0.58, 0.71, 0.83, 0.93],
    crateFractions: [0.12, 0.25, 0.39, 0.52, 0.65, 0.77, 0.89],
  },
  {
    id: "volcano-drift",
    name: "Volcano Driftway",
    subtitle: "Massive obsidian switchbacks & ember canyon nitro straights",
    difficulty: "Technical",
    roadWidth: 26,
    boundsHalfX: 670,
    boundsHalfZ: 540,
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
    controlPoints: [
      { x: -190, z: -315 },
      { x: 50, z: -340 },
      { x: 275, z: -275 },
      { x: 445, z: -315 },
      { x: 530, z: -160 },
      { x: 445, z: 45 },
      { x: 360, z: 245 },
      { x: 170, z: 315 },
      { x: 10, z: 195 },
      { x: -120, z: 95 },
      { x: -275, z: 260 },
      { x: -475, z: 215 },
      { x: -530, z: 15 },
      { x: -435, z: -190 },
    ],
    boostFractions: [0.06, 0.18, 0.3, 0.43, 0.56, 0.68, 0.8, 0.91],
    crateFractions: [0.11, 0.24, 0.37, 0.5, 0.62, 0.74, 0.87],
  },
  {
    id: "neon-pier",
    name: "Midnight Neon Pier",
    subtitle: "Wide twilight harbor expressway & fast cobalt sweepers",
    difficulty: "High-Speed",
    roadWidth: 30,
    boundsHalfX: 690,
    boundsHalfZ: 510,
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
    controlPoints: [
      { x: -215, z: -300 },
      { x: 75, z: -310 },
      { x: 355, z: -295 },
      { x: 540, z: -180 },
      { x: 560, z: 35 },
      { x: 440, z: 230 },
      { x: 205, z: 300 },
      { x: -50, z: 285 },
      { x: -285, z: 295 },
      { x: -495, z: 205 },
      { x: -555, z: -15 },
      { x: -470, z: -210 },
    ],
    boostFractions: [0.05, 0.16, 0.27, 0.39, 0.51, 0.63, 0.75, 0.86, 0.94],
    crateFractions: [0.1, 0.22, 0.34, 0.46, 0.58, 0.7, 0.82, 0.91],
  },
  {
    id: "sunset-archipelago",
    name: "Sunset Archipelago",
    subtitle: "Golden coral causeways, twin S-curves & turbo island loops",
    difficulty: "High-Speed",
    roadWidth: 28,
    boundsHalfX: 680,
    boundsHalfZ: 540,
    palette: {
      sky: "#FB7185",
      fog: "#FDBA74",
      water: "#0369A1",
      shore: "#FDE68A",
      terrain: "#D97706",
      road: "#27272A",
      roadLine: "#FEF08A",
      curbA: "#0EA5E9",
      curbB: "#FEF9C3",
      boost: "#F472B6",
      keyLight: "#FED7AA",
      hemiSky: "#FBCFE8",
      hemiGround: "#78350F",
    },
    controlPoints: [
      { x: -210, z: -310 },
      { x: 20, z: -340 },
      { x: 260, z: -270 },
      { x: 465, z: -255 },
      { x: 545, z: -85 },
      { x: 405, z: 65 },
      { x: 495, z: 225 },
      { x: 315, z: 325 },
      { x: 85, z: 245 },
      { x: -95, z: 325 },
      { x: -335, z: 285 },
      { x: -505, z: 140 },
      { x: -425, z: -45 },
      { x: -485, z: -215 },
    ],
    boostFractions: [0.05, 0.17, 0.29, 0.42, 0.54, 0.67, 0.79, 0.91],
    crateFractions: [0.11, 0.24, 0.36, 0.49, 0.61, 0.73, 0.85],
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
  checkpointIndices: number[];
  props: TrackProp[];
}

export function buildTrackData(config: TrackConfig): BuiltTrackData {
  const pts = config.controlPoints;
  const n = pts.length;
  const raw: Array<{ x: number; z: number }> = [];
  const samplesPerSegment = 40;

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
  const checkpointIndices = [0.25, 0.5, 0.75].map((f) => Math.floor(f * total) % total);

  // Deterministic scenery placed safely outside road shoulders
  const props: TrackProp[] = [];
  const kinds: TrackProp["kind"][] =
    config.id === "skyline-sunset"
      ? ["pine", "pine", "lamp", "rock"]
      : config.id === "palm-bay"
      ? ["palm", "palm", "umbrella", "rock"]
      : config.id === "volcano-drift"
      ? ["rock", "lava", "rock", "rock"]
      : config.id === "sunset-archipelago"
      ? ["palm", "lamp", "umbrella", "rock"]
      : ["lamp", "palm", "lamp", "rock"];

  const umbrellaColors = ["#F43F5E", "#2541F5", "#FACC15", "#10B981"];

  let seed = config.id.length * 7919 + 42;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const roadClearance = config.roadWidth * 0.5 + 13;
  for (let i = 0; i < total; i += 6) {
    const pt = spline[i];
    for (const side of [-1, 1]) {
      const distOut = roadClearance + 4 + nextRand() * 28;
      const px = pt.x + pt.nx * side * distOut;
      const pz = pt.z + pt.nz * side * distOut;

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
      if (
        (config.id === "skyline-sunset" || config.id === "neon-pier" || config.id === "sunset-archipelago") &&
        i % 12 === 0
      ) {
        kind = "lamp";
      }

      props.push({
        x: px,
        z: pz,
        kind,
        scale: 0.85 + nextRand() * 0.45,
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
    checkpointIndices,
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
    for (let offset = -35; offset <= 35; offset++) {
      const idx = (hintIndex + offset + n) % n;
      const dx = x - spline[idx].x;
      const dz = z - spline[idx].z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    }
    if (bestDistSq < 56 * 56) {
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
