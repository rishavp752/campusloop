import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { BUGGIES, BuggyId, BuiltTrackData, TrackConfig } from "@/lib/race-tracks";

export interface BuggyMeshHandle {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  frontPivots: THREE.Object3D[];
  flameLeft: THREE.Mesh;
  flameRight: THREE.Mesh;
  shield: THREE.Mesh;
  brakeLights: THREE.Mesh[];
  labelSprite: THREE.Sprite | null;
}

export interface ParticlePoolHandle {
  mesh: THREE.InstancedMesh;
  active: Uint8Array;
  pos: Float32Array;
  vel: Float32Array;
  life: Float32Array;
  maxLife: Float32Array;
  size: Float32Array;
  cursor: number;
  count: number;
}

export interface AnimatedLandmarkHandle {
  ferrisWheel: THREE.Group | null;
  balloons: Array<{ group: THREE.Group; baseY: number; phase: number }>;
  chevronMaterials: THREE.MeshBasicMaterial[];
}

export interface BuiltSceneResources {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
  envTexture: THREE.Texture;
  trackGroup: THREE.Group;
  boostMaterials: THREE.MeshBasicMaterial[];
  crateMeshes: THREE.Group[];
  landmarks: AnimatedLandmarkHandle;
  disposables: Array<{ dispose: () => void }>;
  particlePool: ParticlePoolHandle;
}

const _tmpMat = new THREE.Matrix4();
const _tmpQuat = new THREE.Quaternion();
const _tmpPos = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();
const _tmpEuler = new THREE.Euler();
const _tmpColor = new THREE.Color();

export function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createSunsetSkyTexture(isSunsetCity: boolean): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (isSunsetCity) {
    grad.addColorStop(0.0, "#1D1540");
    grad.addColorStop(0.24, "#4A2A6A");
    grad.addColorStop(0.42, "#9B4B85");
    grad.addColorStop(0.55, "#F27968");
    grad.addColorStop(0.66, "#FDBA74");
    grad.addColorStop(0.75, "#FCE5A6");
    grad.addColorStop(1.0, "#24193E");
  } else {
    grad.addColorStop(0, "#1E293B");
    grad.addColorStop(0.6, "#38BDF8");
    grad.addColorStop(1, "#0EA5E9");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  if (isSunsetCity) {
    // Soft glowing horizon sun halo
    const sunGrad = ctx.createRadialGradient(256, 340, 12, 256, 340, 180);
    sunGrad.addColorStop(0, "rgba(255, 248, 210, 0.92)");
    sunGrad.addColorStop(0.28, "rgba(255, 180, 110, 0.45)");
    sunGrad.addColorStop(1, "rgba(255, 130, 100, 0)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 120, 512, 340);

    // Subtle atmospheric twilight cloud bands
    ctx.fillStyle = "rgba(255, 198, 178, 0.16)";
    for (let i = 0; i < 8; i++) {
      const y = 185 + i * 19;
      ctx.beginPath();
      ctx.ellipse((i * 117) % 512, y, 120 + (i % 3) * 35, 7 + (i % 2) * 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoadTexture(roadHex: string, lineHex: string, isWetHighway: boolean): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = roadHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt aggregate grain
  for (let i = 0; i < 4800; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197) % 512;
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.08)";
    ctx.fillRect(x, y, 2, 2);
  }

  if (isWetHighway) {
    // Sunset wet sheen reflections down highway lanes
    const wetL = ctx.createLinearGradient(80, 0, 195, 0);
    wetL.addColorStop(0, "rgba(168,85,247,0)");
    wetL.addColorStop(0.5, "rgba(251,146,60,0.16)");
    wetL.addColorStop(1, "rgba(56,189,248,0)");
    ctx.fillStyle = wetL;
    ctx.fillRect(80, 0, 115, 512);

    const wetR = ctx.createLinearGradient(315, 0, 430, 0);
    wetR.addColorStop(0, "rgba(56,189,248,0)");
    wetR.addColorStop(0.5, "rgba(244,114,182,0.15)");
    wetR.addColorStop(1, "rgba(168,85,247,0)");
    ctx.fillStyle = wetR;
    ctx.fillRect(315, 0, 115, 512);

    // Double yellow highway edge lines
    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(18, 0, 7, 512);
    ctx.fillRect(30, 0, 7, 512);
    ctx.fillRect(475, 0, 7, 512);
    ctx.fillRect(487, 0, 7, 512);

    // Multi-lane crisp dashed white dividers (3 lanes!)
    ctx.fillStyle = "rgba(248, 250, 252, 0.78)";
    ctx.fillRect(172, 24, 9, 195);
    ctx.fillRect(172, 280, 9, 195);
    ctx.fillRect(331, 24, 9, 195);
    ctx.fillRect(331, 280, 9, 195);
  } else {
    // Tire tracks + classic shoulder lines
    ctx.fillStyle = "rgba(0,0,0,0.12)";
    ctx.fillRect(105, 0, 62, 512);
    ctx.fillRect(345, 0, 62, 512);
    ctx.fillStyle = lineHex;
    ctx.globalAlpha = 0.74;
    ctx.fillRect(22, 0, 12, 512);
    ctx.fillRect(478, 0, 12, 512);
    ctx.globalAlpha = 0.65;
    ctx.fillRect(250, 28, 12, 210);
    ctx.fillRect(250, 284, 12, 210);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCurbTexture(colorA: string, colorB: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 64, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBuildingWindowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = "#181C2E";
  ctx.fillRect(0, 0, 256, 512);

  // Grid of warm golden, cool white & cyan lit skyscraper windows
  let seed = 4099;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let y = 12; y < 500; y += 18) {
    for (let x = 10; x < 246; x += 22) {
      const r = rand();
      if (r < 0.34) {
        ctx.fillStyle = r < 0.14 ? "#FDE68A" : r < 0.26 ? "#E0F2FE" : "#C4B5FD";
        ctx.fillRect(x, y, 14, 10);
      } else {
        ctx.fillStyle = "#262B42";
        ctx.fillRect(x, y, 14, 10);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBannerTexture(label: string, accentHex: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, "#581C87");
  grad.addColorStop(0.5, "#9333EA");
  grad.addColorStop(1, "#581C87");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 192);

  // Subtle magenta/cyan trim bands
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillRect(0, 178, 1024, 14);

  // Checkered flag corners on left & right
  const drawCheck = (startX: number) => {
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 4; col++) {
        ctx.fillStyle = (r + col) % 2 === 0 ? "#FFFFFF" : "#1E1B4B";
        ctx.fillRect(startX + col * 24, 48 + r * 24, 24, 24);
      }
    }
  };
  drawCheck(36);
  drawCheck(892);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "italic 900 84px Outfit, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 512, 98);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNeonChevronTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 128, 128);

  // Outer glow halo
  ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
  ctx.lineWidth = 28;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(28, 18);
  ctx.lineTo(86, 64);
  ctx.lineTo(28, 110);
  ctx.stroke();

  // Crisp glowing cyan core
  ctx.strokeStyle = "#7DD3FC";
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(28, 18);
  ctx.lineTo(86, 64);
  ctx.lineTo(28, 110);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWaterTexture(baseHex: string, foamHex: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = foamHex;
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 4;
  for (let y = 16; y < 256; y += 44) {
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const wy = y + Math.sin((x / 256) * Math.PI * 4 + y) * 6;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(32, 32);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckeredTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  const cols = 12;
  const rows = 2;
  const cw = c.width / cols;
  const ch = c.height / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? "#FFFFFF" : "#0F172A";
      ctx.fillRect(col * cw, r * ch, cw + 0.5, ch + 0.5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBoostChevronTexture(boostHex: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "rgba(10, 16, 32, 0.85)";
  ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = boostHex;
  ctx.lineWidth = 14;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const y of [70, 140, 210]) {
    ctx.beginPath();
    ctx.moveTo(22, y + 26);
    ctx.lineTo(64, y - 20);
    ctx.lineTo(106, y + 26);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, "rgba(0,0,0,0.56)");
  grad.addColorStop(0.65, "rgba(0,0,0,0.24)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function createNametagSprite(name: string, isLocal: boolean): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = isLocal ? "rgba(124, 58, 237, 0.92)" : "rgba(11, 16, 38, 0.82)";
  ctx.beginPath();
  ctx.roundRect(16, 10, 224, 44, 14);
  ctx.fill();
  ctx.strokeStyle = isLocal ? "rgba(255,255,255,0.65)" : "rgba(255,255,255,0.28)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 26px Outfit, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(name.slice(0, 14), 128, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    depthTest: false,
    transparent: true,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(4.8, 1.2, 1);
  sprite.position.set(0, 3.6, 0);
  sprite.renderOrder = 10;
  return sprite;
}

function buildRibbonGeometry(
  track: BuiltTrackData,
  halfWidthInner: number,
  halfWidthOuter: number,
  yHeight: number,
  uvRepeatLen: number,
  side?: "left" | "right"
): THREE.BufferGeometry {
  const spline = track.spline;
  const n = spline.length;
  const positions = new Float32Array((n + 1) * 2 * 3);
  const normals = new Float32Array((n + 1) * 2 * 3);
  const uvs = new Float32Array((n + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const pt = spline[i % n];
    const dist = i === n ? track.totalLength : pt.dist;
    let lOff = -halfWidthOuter;
    let rOff = halfWidthOuter;
    if (side === "left") {
      lOff = -halfWidthOuter;
      rOff = -halfWidthInner;
    } else if (side === "right") {
      lOff = halfWidthInner;
      rOff = halfWidthOuter;
    }

    const vBase = i * 2;
    positions[vBase * 3] = pt.x + pt.nx * lOff;
    positions[vBase * 3 + 1] = yHeight;
    positions[vBase * 3 + 2] = pt.z + pt.nz * lOff;

    positions[(vBase + 1) * 3] = pt.x + pt.nx * rOff;
    positions[(vBase + 1) * 3 + 1] = yHeight;
    positions[(vBase + 1) * 3 + 2] = pt.z + pt.nz * rOff;

    normals[vBase * 3 + 1] = 1;
    normals[(vBase + 1) * 3 + 1] = 1;

    uvs[vBase * 2] = 0;
    uvs[vBase * 2 + 1] = dist / uvRepeatLen;
    uvs[(vBase + 1) * 2] = 1;
    uvs[(vBase + 1) * 2 + 1] = dist / uvRepeatLen;

    if (i < n) {
      const a = vBase;
      const b = vBase + 1;
      const c = vBase + 2;
      const d = vBase + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

// Vertical guardrail ribbon facing inward toward the track
function buildGuardrailGeometry(
  track: BuiltTrackData,
  offsetFromCenter: number,
  bottomY: number,
  topY: number
): THREE.BufferGeometry {
  const spline = track.spline;
  const n = spline.length;
  const positions = new Float32Array((n + 1) * 2 * 3);
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const pt = spline[i % n];
    const x = pt.x + pt.nx * offsetFromCenter;
    const z = pt.z + pt.nz * offsetFromCenter;
    const vBase = i * 2;
    positions[vBase * 3] = x;
    positions[vBase * 3 + 1] = bottomY;
    positions[vBase * 3 + 2] = z;

    positions[(vBase + 1) * 3] = x;
    positions[(vBase + 1) * 3 + 1] = topY;
    positions[(vBase + 1) * 3 + 2] = z;

    if (i < n) {
      const a = vBase;
      const b = vBase + 1;
      const c = vBase + 2;
      const d = vBase + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildFerrisWheelLandmark(): THREE.Group {
  const group = new THREE.Group();
  const supportMat = new THREE.MeshStandardMaterial({
    color: "#312E81",
    roughness: 0.4,
    metalness: 0.7,
  });
  const rimMat = new THREE.MeshBasicMaterial({ color: "#C084FC" });
  const spokeMat = new THREE.MeshBasicMaterial({ color: "#A855F7" });
  const podMat = new THREE.MeshBasicMaterial({ color: "#F5D0FE" });

  // A-frame support legs
  const legGeo = new THREE.BoxGeometry(2.2, 68, 2.2);
  const l1 = new THREE.Mesh(legGeo, supportMat);
  l1.position.set(-14, 30, 0);
  l1.rotation.z = -0.34;
  const l2 = new THREE.Mesh(legGeo, supportMat);
  l2.position.set(14, 30, 0);
  l2.rotation.z = 0.34;
  group.add(l1, l2);

  // Rotating wheel hub
  const wheel = new THREE.Group();
  wheel.position.set(0, 62, 0);
  const outerRim = new THREE.Mesh(new THREE.TorusGeometry(46, 1.35, 10, 40), rimMat);
  const innerRim = new THREE.Mesh(new THREE.TorusGeometry(30, 0.75, 8, 32), spokeMat);
  wheel.add(outerRim, innerRim);

  const spokeCount = 14;
  const spokeGeo = new THREE.BoxGeometry(0.65, 92, 0.65);
  const podGeo = new THREE.BoxGeometry(4.2, 3.2, 4.2);
  for (let i = 0; i < spokeCount; i++) {
    const ang = (i * Math.PI * 2) / spokeCount;
    if (i < spokeCount / 2) {
      const sp = new THREE.Mesh(spokeGeo, spokeMat);
      sp.rotation.z = ang;
      wheel.add(sp);
    }
    const pod = new THREE.Mesh(podGeo, podMat);
    pod.position.set(Math.cos(ang) * 46, Math.sin(ang) * 46, 0);
    wheel.add(pod);
  }
  group.add(wheel);
  group.userData.wheelRotor = wheel;
  return group;
}

function buildHotAirBalloon(colorA: string, colorB: string): THREE.Group {
  const g = new THREE.Group();
  const env = new THREE.Mesh(
    new THREE.SphereGeometry(12, 16, 14),
    new THREE.MeshStandardMaterial({ color: colorA, roughness: 0.65 })
  );
  env.scale.set(1, 1.18, 1);
  env.position.y = 14;
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(11.7, 1.3, 8, 20),
    new THREE.MeshStandardMaterial({ color: colorB, roughness: 0.6 })
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = 14;
  const basket = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 3.2, 4.2),
    new THREE.MeshStandardMaterial({ color: "#78350F", roughness: 0.9 })
  );
  basket.position.y = -2;
  g.add(env, band, basket);
  return g;
}

export function createBuggyMesh(
  buggyId: BuggyId,
  name: string,
  isLocal: boolean,
  shadowTex: THREE.CanvasTexture
): BuggyMeshHandle {
  const cfg = BUGGIES.find((b) => b.id === buggyId) || BUGGIES[0];
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: cfg.primary,
    roughness: 0.22,
    metalness: 0.45,
    clearcoat: 0.95,
    clearcoatRoughness: 0.1,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: cfg.secondary,
    roughness: 0.3,
    metalness: 0.3,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: "#111624",
    roughness: 0.55,
    metalness: 0.72,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: "#0F172A",
    roughness: 0.9,
    metalness: 0.08,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: cfg.accent,
    roughness: 0.2,
    metalness: 0.85,
  });

  // Soft contact shadow directly under car
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 5.8),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.08;
  group.add(shadowPlane);

  // Sleek wide-body supercar/buggy lower chassis (nose faces +Z!)
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.72, 4.1), bodyMat);
  lowerHull.position.set(0, 0.86, -0.05);
  lowerHull.castShadow = true;
  group.add(lowerHull);

  // Rear diffuser skirt
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.32, 0.5), darkMetal);
  diffuser.position.set(0, 0.52, -1.98);
  group.add(diffuser);

  // Sloped aerodynamic nose hood
  const nose = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.44, 1.65), bodyMat);
  nose.position.set(0, 0.96, 1.7);
  nose.rotation.x = 0.22;
  group.add(nose);

  // Racing stripe down hood & roof
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 4.2), stripeMat);
  stripe.position.set(0, 1.24, 0.02);
  group.add(stripe);

  // Low sculpted cockpit canopy
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.68, 1.78), darkMetal);
  cab.position.set(0, 1.44, -0.18);
  group.add(cab);

  // Tinted glass windshield
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.4, 0.14),
    new THREE.MeshStandardMaterial({
      color: "#38BDF8",
      roughness: 0.1,
      metalness: 0.9,
      emissive: "#0C4A6E",
      emissiveIntensity: 0.35,
    })
  );
  visor.position.set(0, 1.56, 0.68);
  visor.rotation.x = -0.38;
  group.add(visor);

  // Sleek carbon rear wing spoiler + endplates
  const wingStrutL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.34), darkMetal);
  wingStrutL.position.set(-0.92, 1.48, -1.9);
  const wingStrutR = wingStrutL.clone();
  wingStrutR.position.x = 0.92;
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.12, 0.72), darkMetal);
  wingBlade.position.set(0, 1.88, -1.98);
  wingBlade.rotation.x = 0.16;
  const plateL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.36, 0.8), stripeMat);
  plateL.position.set(-1.38, 1.88, -1.98);
  const plateR = plateL.clone();
  plateR.position.x = 1.38;
  group.add(wingStrutL, wingStrutR, wingBlade, plateL, plateR);

  // Twin rear exhaust pipes
  const exhaustGeo = new THREE.CylinderGeometry(0.17, 0.2, 0.52, 10);
  exhaustGeo.rotateX(Math.PI / 2);
  const exL = new THREE.Mesh(exhaustGeo, rimMat);
  exL.position.set(-0.62, 0.62, -2.18);
  const exR = exL.clone();
  exR.position.x = 0.62;
  group.add(exL, exR);

  // Dual electric-cyan/blue nitro exhaust flames (matches reference!)
  const flameGeo = new THREE.ConeGeometry(0.36, 2.75, 10);
  flameGeo.rotateX(-Math.PI / 2);
  const flameMatL = new THREE.MeshBasicMaterial({
    color: "#38BDF8",
    transparent: true,
    opacity: 0.92,
  });
  const flameMatR = flameMatL.clone();
  const flameLeft = new THREE.Mesh(flameGeo, flameMatL);
  flameLeft.position.set(-0.62, 0.64, -3.55);
  flameLeft.visible = false;
  const flameRight = new THREE.Mesh(flameGeo, flameMatR);
  flameRight.position.set(0.62, 0.64, -3.55);
  flameRight.visible = false;
  group.add(flameLeft, flameRight);

  // Headlights (front)
  const headMat = new THREE.MeshBasicMaterial({ color: "#FEF9C3" });
  const hL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.12), headMat);
  hL.position.set(-0.76, 0.9, 2.52);
  const hR = hL.clone();
  hR.position.x = 0.76;
  group.add(hL, hR);

  // Glowing full-width crimson LED taillight strip
  const tailBarMat = new THREE.MeshBasicMaterial({ color: "#FF1E42" });
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.14, 0.12), tailBarMat);
  tailBar.position.set(0, 1.02, -2.12);
  const brakeMatL = new THREE.MeshBasicMaterial({ color: "#991B1B" });
  const brakeMatR = brakeMatL.clone();
  const bL = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.14), brakeMatL);
  bL.position.set(-0.82, 1.02, -2.14);
  const bR = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.14), brakeMatR);
  bR.position.set(0.82, 1.02, -2.14);
  group.add(tailBar, bL, bR);

  // 4 Sport Wheels
  const wheels: THREE.Object3D[] = [];
  const frontPivots: THREE.Object3D[] = [];

  const makeWheel = (radius: number, width: number) => {
    const wg = new THREE.Group();
    const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 14);
    tireGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    wg.add(tire);
    const rimGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.04, 10);
    rimGeo.rotateZ(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wg.add(rim);
    return wg;
  };

  const rl = makeWheel(0.7, 0.6);
  rl.position.set(-1.42, 0.7, -1.32);
  const rr = makeWheel(0.7, 0.6);
  rr.position.set(1.42, 0.7, -1.32);
  group.add(rl, rr);
  wheels.push(rl, rr);

  for (const sx of [-1.34, 1.34]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0.62, 1.38);
    const w = makeWheel(0.62, 0.5);
    pivot.add(w);
    group.add(pivot);
    frontPivots.push(pivot);
    wheels.push(w);
  }

  // Translucent Bubble Shield sphere
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(2.95, 18, 14),
    new THREE.MeshBasicMaterial({
      color: "#38BDF8",
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    })
  );
  shield.position.set(0, 1.35, 0);
  shield.visible = false;
  group.add(shield);

  const labelSprite = isLocal ? null : createNametagSprite(name, false);
  if (labelSprite) group.add(labelSprite);

  return {
    group,
    wheels,
    frontPivots,
    flameLeft,
    flameRight,
    shield,
    brakeLights: [bL, bR],
    labelSprite,
  };
}

export function buildBuggyBlitzScene(
  mount: HTMLElement,
  track: BuiltTrackData
): BuiltSceneResources {
  const cfg: TrackConfig = track.config;
  const isSunsetCity = cfg.id === "skyline-sunset";
  const isSoftwareGl = detectSoftwareWebGL();
  const disposables: Array<{ dispose: () => void }> = [];

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = isSunsetCity ? 1.15 : 1.08;
  const isMobileViewport = typeof window !== "undefined" && window.innerWidth < 1024;
  const isPhoneViewport = typeof window !== "undefined" && window.innerWidth < 768;
  renderer.setPixelRatio(
    isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, isPhoneViewport ? 1.25 : isMobileViewport ? 1.5 : 1.75)
  );
  renderer.shadowMap.enabled = !isSoftwareGl && !isPhoneViewport;
  renderer.shadowMap.type = THREE.BasicShadowMap;
  renderer.setSize(mount.clientWidth || 800, mount.clientHeight || 500);
  mount.innerHTML = "";
  mount.appendChild(renderer.domElement);

  const onContextLost = (e: Event) => e.preventDefault();
  renderer.domElement.addEventListener("webglcontextlost", onContextLost, false);

  const maxAniso = isSoftwareGl ? 1 : Math.min(isPhoneViewport ? 2 : isMobileViewport ? 4 : 8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(cfg.palette.sky);
  scene.fog = new THREE.Fog(cfg.palette.fog, isSunsetCity ? 260 : 210, isSunsetCity ? 980 : 760);

  // Sky dome gradient for sunset city highway
  if (isSunsetCity || cfg.id === "sunset-archipelago") {
    const skyTex = createSunsetSkyTexture(true);
    const skyGeo = new THREE.SphereGeometry(1100, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);
    disposables.push(skyTex, skyGeo, skyMat);
  }

  // Mandatory Studio Environment Reflection Map
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  pmrem.dispose();
  disposables.push(envTexture);

  const camera = new THREE.PerspectiveCamera(
    65,
    (mount.clientWidth || 800) / Math.max(1, mount.clientHeight || 500),
    0.5,
    1450
  );

  // Warm Sunset Key + Cool Lavender Hemisphere Lighting Rig
  const hemi = new THREE.HemisphereLight(
    cfg.palette.hemiSky,
    cfg.palette.hemiGround,
    isSunsetCity ? 1.05 : 0.92
  );
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(cfg.palette.keyLight, isSunsetCity ? 1.75 : 1.55);
  sun.position.set(140, 180, -240);
  if (!isSoftwareGl) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -220;
    sun.shadow.camera.right = 220;
    sun.shadow.camera.top = 220;
    sun.shadow.camera.bottom = -220;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.05;
  }
  scene.add(sun);

  const trackGroup = new THREE.Group();
  scene.add(trackGroup);

  // 1. Horizon Ground / Water Plane
  const waterTex = createWaterTexture(cfg.palette.water, cfg.palette.shore);
  waterTex.anisotropy = maxAniso;
  const waterGeo = new THREE.PlaneGeometry(4000, 4000);
  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTex,
    roughness: isSunsetCity ? 0.55 : 0.35,
    metalness: isSunsetCity ? 0.35 : 0.25,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = -0.6;
  trackGroup.add(waterMesh);
  disposables.push(waterTex, waterGeo, waterMat);

  const halfRoad = cfg.roadWidth * 0.5;

  // 2. Outer Shoulder & Terrain Ribbons
  const shoreGeo = buildRibbonGeometry(track, 0, halfRoad + 64, -0.25, 40);
  const shoreMat = new THREE.MeshStandardMaterial({
    color: cfg.palette.shore,
    roughness: 0.85,
  });
  trackGroup.add(new THREE.Mesh(shoreGeo, shoreMat));
  disposables.push(shoreGeo, shoreMat);

  const terrainGeo = buildRibbonGeometry(track, 0, halfRoad + 48, -0.05, 40);
  const terrainMat = new THREE.MeshStandardMaterial({
    color: cfg.palette.terrain,
    roughness: 0.94,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  trackGroup.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // 3. Wet Reflective Asphalt Highway Surface
  const roadTex = createRoadTexture(cfg.palette.road, cfg.palette.roadLine, isSunsetCity);
  roadTex.anisotropy = maxAniso;
  const roadGeo = buildRibbonGeometry(track, 0, halfRoad, 0.06, isSunsetCity ? 34 : 26);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: isSunsetCity ? 0.38 : 0.82,
    metalness: isSunsetCity ? 0.32 : 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  trackGroup.add(roadMesh);
  disposables.push(roadTex, roadGeo, roadMat);

  // 4. Alternating Rumble Curbs
  const curbTex = createCurbTexture(cfg.palette.curbA, cfg.palette.curbB);
  curbTex.anisotropy = maxAniso;
  const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.65 });
  const leftCurbGeo = buildRibbonGeometry(track, halfRoad, halfRoad + 2.4, 0.14, 14, "left");
  const rightCurbGeo = buildRibbonGeometry(track, halfRoad, halfRoad + 2.4, 0.14, 14, "right");
  trackGroup.add(new THREE.Mesh(leftCurbGeo, curbMat));
  trackGroup.add(new THREE.Mesh(rightCurbGeo, curbMat));
  disposables.push(curbTex, curbMat, leftCurbGeo, rightCurbGeo);

  // 4b. Sleek Highway Guardrails along Skyline Sunset / Neon Pier
  if (isSunsetCity || cfg.id === "neon-pier") {
    const railMat = new THREE.MeshStandardMaterial({
      color: "#94A3B8",
      roughness: 0.35,
      metalness: 0.72,
      side: THREE.DoubleSide,
    });
    const railLGeo = buildGuardrailGeometry(track, -(halfRoad + 3.2), 0.1, 1.45);
    const railRGeo = buildGuardrailGeometry(track, halfRoad + 3.2, 0.1, 1.45);
    trackGroup.add(new THREE.Mesh(railLGeo, railMat));
    trackGroup.add(new THREE.Mesh(railRGeo, railMat));
    disposables.push(railMat, railLGeo, railRGeo);
  }

  // 5. Overhead "RACE TO WIN" / "HIVE GRAND PRIX" Banner Arch + Checkered Line
  const startPt = track.spline[0];
  const startYaw = Math.atan2(startPt.tx, startPt.tz);
  const checkerTex = createCheckeredTexture();
  checkerTex.anisotropy = maxAniso;
  const startLine = new THREE.Mesh(
    new THREE.PlaneGeometry(cfg.roadWidth, 5.5),
    new THREE.MeshBasicMaterial({
      map: checkerTex,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  startLine.rotation.x = -Math.PI / 2;
  startLine.rotation.z = -startYaw;
  startLine.position.set(startPt.x, 0.18, startPt.z);
  trackGroup.add(startLine);

  const gantryGroup = new THREE.Group();
  gantryGroup.position.set(startPt.x, 0, startPt.z);
  gantryGroup.rotation.y = startYaw;
  const pillarMat = new THREE.MeshStandardMaterial({ color: "#1E1B4B", roughness: 0.4, metalness: 0.65 });
  const pillarGeo = new THREE.BoxGeometry(1.7, 12.2, 1.7);
  const pL = new THREE.Mesh(pillarGeo, pillarMat);
  pL.position.set(-halfRoad - 2.6, 6.1, 0);
  const pR = pL.clone();
  pR.position.x = halfRoad + 2.6;

  const bannerTex = createBannerTexture(
    isSunsetCity ? "RACE TO WIN" : "HIVE GRAND PRIX",
    isSunsetCity ? "#38BDF8" : "#FACC15"
  );
  bannerTex.anisotropy = maxAniso;
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(cfg.roadWidth + 7, 3.6, 1.25),
    new THREE.MeshBasicMaterial({ map: bannerTex })
  );
  banner.position.set(0, 11.2, 0);
  gantryGroup.add(pL, pR, banner);
  trackGroup.add(gantryGroup);
  disposables.push(checkerTex, bannerTex, pillarMat, pillarGeo);

  // 5b. Mid-Circuit Overpass Checkpoint Arches
  const archGlowMat = new THREE.MeshBasicMaterial({ color: cfg.palette.boost });
  const archBeamGeo = new THREE.BoxGeometry(cfg.roadWidth + 6, 0.9, 1.0);
  const archBannerTex = createBannerTexture("RACE TO WIN", "#E879F9");
  const archBannerMat = new THREE.MeshBasicMaterial({ map: archBannerTex });
  for (let i = 0; i < track.checkpointIndices.length; i++) {
    const cpIdx = track.checkpointIndices[i];
    const pt = track.spline[cpIdx];
    const yaw = Math.atan2(pt.tx, pt.tz);
    const cpArch = new THREE.Group();
    cpArch.position.set(pt.x, 0, pt.z);
    cpArch.rotation.y = yaw;
    const cl = new THREE.Mesh(pillarGeo, pillarMat);
    cl.position.set(-halfRoad - 2.6, 5.6, 0);
    cl.scale.set(0.8, 0.92, 0.8);
    const cr = cl.clone();
    cr.position.x = halfRoad + 2.6;
    const beam = isSunsetCity
      ? new THREE.Mesh(new THREE.BoxGeometry(cfg.roadWidth + 6.5, 3.2, 1.1), archBannerMat)
      : new THREE.Mesh(archBeamGeo, archGlowMat);
    beam.position.set(0, 10.6, 0);
    cpArch.add(cl, cr, beam);
    trackGroup.add(cpArch);
  }
  disposables.push(archGlowMat, archBeamGeo, archBannerTex, archBannerMat);

  // 6. Glowing Neon-Blue Chevron Corner Guide Signs (pulsing along sweeping turns!)
  const chevronMaterials: THREE.MeshBasicMaterial[] = [];
  if (isSunsetCity || cfg.id === "neon-pier") {
    const chevTex = createNeonChevronTexture();
    const chevMat = new THREE.MeshBasicMaterial({
      map: chevTex,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    chevronMaterials.push(chevMat);
    const chevGeo = new THREE.PlaneGeometry(7.2, 7.2);
    const nS = track.spline.length;
    for (let i = 4; i < nS; i += 8) {
      const prev = track.spline[(i - 4 + nS) % nS];
      const curr = track.spline[i];
      const next = track.spline[(i + 4) % nS];
      // Signed turn angle determines outer rail side
      const cross = prev.tx * next.tz - prev.tz * next.tx;
      if (Math.abs(cross) < 0.08 && i % 24 !== 4) continue;
      const side = cross >= 0 ? -1 : 1;
      const sign = new THREE.Mesh(chevGeo, chevMat);
      sign.position.set(
        curr.x + curr.nx * side * (halfRoad + 4.4),
        3.6,
        curr.z + curr.nz * side * (halfRoad + 4.4)
      );
      sign.rotation.y = Math.atan2(curr.tx, curr.tz) + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      trackGroup.add(sign);
    }
    disposables.push(chevTex, chevMat, chevGeo);
  }

  // 7. Landmarks for Skyline Sunset Highway: City Skyscrapers, Ferris Wheel, Hot Air Balloons!
  let ferrisWheel: THREE.Group | null = null;
  const balloons: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];

  if (isSunsetCity) {
    // Towering City Skyline skyscrapers with lit windows (InstancedMesh = fast!)
    const winTex = createBuildingWindowTexture();
    winTex.anisotropy = maxAniso;
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    const bMat = new THREE.MeshStandardMaterial({
      map: winTex,
      emissive: "#6366F1",
      emissiveMap: winTex,
      emissiveIntensity: 0.45,
      roughness: 0.5,
      metalness: 0.45,
    });
    const buildingDefs: Array<{ x: number; z: number; w: number; h: number; d: number }> = [];
    let bSeed = 9187;
    const bRand = () => {
      bSeed = (bSeed * 1664525 + 1013904223) % 4294967296;
      return bSeed / 4294967296;
    };

    // Place a sweeping skyline ring safely around the outer perimeter & inner plaza
    const ringCount = 54;
    for (let i = 0; i < ringCount; i++) {
      const ang = (i * Math.PI * 2) / ringCount;
      const dist = 700 + bRand() * 140;
      buildingDefs.push({
        x: Math.cos(ang) * dist,
        z: Math.sin(ang) * (dist * 0.85),
        w: 28 + bRand() * 34,
        h: 75 + bRand() * 175,
        d: 28 + bRand() * 34,
      });
    }
    // Mid-city towers tucked safely inside the grand center gap
    const innerTowers = [
      { x: 0, z: -90, w: 34, h: 145, d: 34 },
      { x: 58, z: -65, w: 28, h: 105, d: 28 },
      { x: -62, z: -115, w: 32, h: 120, d: 32 },
      { x: 145, z: -40, w: 30, h: 95, d: 30 },
      { x: -165, z: -55, w: 36, h: 132, d: 36 },
      { x: 245, z: 35, w: 32, h: 112, d: 32 },
      { x: -250, z: 45, w: 30, h: 92, d: 30 },
    ];
    buildingDefs.push(...innerTowers);

    const skyline = new THREE.InstancedMesh(bGeo, bMat, buildingDefs.length);
    buildingDefs.forEach((b, idx) => {
      _tmpPos.set(b.x, b.h * 0.5 - 2, b.z);
      _tmpQuat.identity();
      _tmpScale.set(b.w, b.h, b.d);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      skyline.setMatrixAt(idx, _tmpMat);
    });
    skyline.instanceMatrix.needsUpdate = true;
    skyline.computeBoundingSphere();
    trackGroup.add(skyline);
    disposables.push(winTex, bGeo, bMat);

    // Iconic Glowing Purple Ferris Wheel!
    ferrisWheel = buildFerrisWheelLandmark();
    ferrisWheel.position.set(170, 0, -455);
    ferrisWheel.scale.setScalar(1.22);
    ferrisWheel.rotation.y = 0.28;
    trackGroup.add(ferrisWheel);

    // Colorful floating Hot Air Balloons
    const balloonSpecs = [
      { x: -290, y: 125, z: -520, a: "#F97316", b: "#FACC15", p: 0.0 },
      { x: 15, y: 150, z: -590, a: "#EC4899", b: "#38BDF8", p: 1.9 },
      { x: 340, y: 132, z: -180, a: "#A855F7", b: "#FDE047", p: 3.7 },
      { x: -380, y: 142, z: 160, a: "#38BDF8", b: "#FB7185", p: 5.1 },
    ];
    balloonSpecs.forEach((spec) => {
      const b = buildHotAirBalloon(spec.a, spec.b);
      b.position.set(spec.x, spec.y, spec.z);
      trackGroup.add(b);
      balloons.push({ group: b, baseY: spec.y, phase: spec.p });
    });
  }

  // 8. Glowing Boost Pads on Road
  const boostMaterials: THREE.MeshBasicMaterial[] = [];
  const boostTex = createBoostChevronTexture(cfg.palette.boost);
  boostTex.anisotropy = maxAniso;
  const boostGeo = new THREE.PlaneGeometry(7.8, 12.2);
  for (const bIdx of track.boostIndices) {
    const pt = track.spline[bIdx];
    const yaw = Math.atan2(pt.tx, pt.tz);
    const mat = new THREE.MeshBasicMaterial({
      map: boostTex,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const pad = new THREE.Mesh(boostGeo, mat);
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = -yaw;
    pad.position.set(pt.x, 0.22, pt.z);
    trackGroup.add(pad);
    boostMaterials.push(mat);
  }
  disposables.push(boostTex, boostGeo, ...boostMaterials);

  // 9. Spinning Mystery Item Crate Gates
  const crateMeshes: THREE.Group[] = [];
  const crateGeo = new THREE.BoxGeometry(2.6, 2.6, 2.6);
  const crateMat = new THREE.MeshStandardMaterial({
    color: "#FACC15",
    emissive: "#CA8A04",
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.2,
  });
  const crateRimGeo = new THREE.BoxGeometry(2.85, 0.35, 2.85);
  const crateRimMat = new THREE.MeshStandardMaterial({ color: "#0F172A", roughness: 0.5 });

  for (const cIdx of track.crateIndices) {
    const pt = track.spline[cIdx];
    for (const lane of [-5.8, 5.8]) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(crateGeo, crateMat), new THREE.Mesh(crateRimGeo, crateRimMat));
      g.position.set(pt.x + pt.nx * lane, 2.1, pt.z + pt.nz * lane);
      g.userData.baseY = 2.1;
      trackGroup.add(g);
      crateMeshes.push(g);
    }
  }
  disposables.push(crateGeo, crateMat, crateRimGeo, crateRimMat);

  // 10. Instanced Scenery Props (Palms, Evergreen Pines, Rocks, Umbrellas, Lamps, Lava)
  const pines = track.props.filter((p) => p.kind === "pine");
  if (pines.length > 0) {
    const tGeo = new THREE.CylinderGeometry(0.45, 0.72, 6.0, 6);
    const tMat = new THREE.MeshStandardMaterial({ color: "#3B2618", roughness: 0.92 });
    const c1Geo = new THREE.ConeGeometry(4.2, 8.2, 7);
    const c2Geo = new THREE.ConeGeometry(3.0, 6.2, 7);
    const pMat = new THREE.MeshStandardMaterial({ color: "#14382A", roughness: 0.85 });

    const trunks = new THREE.InstancedMesh(tGeo, tMat, pines.length);
    const lowCones = new THREE.InstancedMesh(c1Geo, pMat, pines.length);
    const highCones = new THREE.InstancedMesh(c2Geo, pMat, pines.length);
    pines.forEach((p, idx) => {
      _tmpQuat.setFromEuler(_tmpEuler.set(0, p.yaw, 0));
      _tmpScale.setScalar(p.scale * 1.15);
      _tmpPos.set(p.x, 3.0 * p.scale, p.z);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      trunks.setMatrixAt(idx, _tmpMat);

      _tmpPos.set(p.x, 8.2 * p.scale, p.z);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      lowCones.setMatrixAt(idx, _tmpMat);

      _tmpPos.set(p.x, 12.6 * p.scale, p.z);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      highCones.setMatrixAt(idx, _tmpMat);
    });
    trunks.instanceMatrix.needsUpdate = true;
    lowCones.instanceMatrix.needsUpdate = true;
    highCones.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    lowCones.computeBoundingSphere();
    highCones.computeBoundingSphere();
    trackGroup.add(trunks, lowCones, highCones);
    disposables.push(tGeo, tMat, c1Geo, c2Geo, pMat);
  }

  const palms = track.props.filter((p) => p.kind === "palm");
  if (palms.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.45, 0.78, 9.5, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: "#854D0E", roughness: 0.9 });
    const leafGeo = new THREE.ConeGeometry(4.4, 2.8, 7);
    const leafMat = new THREE.MeshStandardMaterial({ color: "#16A34A", roughness: 0.8 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palms.length);
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, palms.length);
    palms.forEach((p, idx) => {
      _tmpPos.set(p.x, 4.7 * p.scale, p.z);
      _tmpQuat.setFromEuler(_tmpEuler.set(0.06, p.yaw, 0.04));
      _tmpScale.setScalar(p.scale);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      trunks.setMatrixAt(idx, _tmpMat);

      _tmpPos.set(p.x, 9.4 * p.scale, p.z);
      _tmpQuat.setFromEuler(_tmpEuler.set(0, p.yaw, 0));
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      leaves.setMatrixAt(idx, _tmpMat);
    });
    trunks.instanceMatrix.needsUpdate = true;
    leaves.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    leaves.computeBoundingSphere();
    trackGroup.add(trunks, leaves);
    disposables.push(trunkGeo, trunkMat, leafGeo, leafMat);
  }

  const rocks = track.props.filter((p) => p.kind === "rock");
  if (rocks.length > 0) {
    const rGeo = new THREE.DodecahedronGeometry(3.2, 0);
    const rMat = new THREE.MeshStandardMaterial({
      color: cfg.id === "volcano-drift" ? "#57534E" : isSunsetCity ? "#3B3750" : "#94A3B8",
      roughness: 0.95,
    });
    const inst = new THREE.InstancedMesh(rGeo, rMat, rocks.length);
    rocks.forEach((p, idx) => {
      _tmpPos.set(p.x, 1.4 * p.scale, p.z);
      _tmpQuat.setFromEuler(_tmpEuler.set(0.2, p.yaw, 0.1));
      _tmpScale.set(p.scale * 1.15, p.scale * 0.72, p.scale);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      inst.setMatrixAt(idx, _tmpMat);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    trackGroup.add(inst);
    disposables.push(rGeo, rMat);
  }

  const umbrellas = track.props.filter((p) => p.kind === "umbrella");
  if (umbrellas.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.14, 0.14, 4.4, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: "#E2E8F0", roughness: 0.5 });
    const topGeo = new THREE.ConeGeometry(3.6, 1.5, 8);
    const topMat = new THREE.MeshStandardMaterial({ color: "#FFFFFF", roughness: 0.65 });

    const poles = new THREE.InstancedMesh(poleGeo, poleMat, umbrellas.length);
    const tops = new THREE.InstancedMesh(topGeo, topMat, umbrellas.length);
    umbrellas.forEach((p, idx) => {
      _tmpPos.set(p.x, 2.2 * p.scale, p.z);
      _tmpQuat.identity();
      _tmpScale.setScalar(p.scale);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      poles.setMatrixAt(idx, _tmpMat);

      _tmpPos.set(p.x, 4.4 * p.scale, p.z);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      tops.setMatrixAt(idx, _tmpMat);
      tops.setColorAt(idx, _tmpColor.set(p.color));
    });
    poles.instanceMatrix.needsUpdate = true;
    tops.instanceMatrix.needsUpdate = true;
    if (tops.instanceColor) tops.instanceColor.needsUpdate = true;
    poles.computeBoundingSphere();
    tops.computeBoundingSphere();
    trackGroup.add(poles, tops);
    disposables.push(poleGeo, poleMat, topGeo, topMat);
  }

  const lamps = track.props.filter((p) => p.kind === "lamp");
  if (lamps.length > 0) {
    const postGeo = new THREE.CylinderGeometry(0.26, 0.34, 9.5, 6);
    const postMat = new THREE.MeshStandardMaterial({ color: "#1E293B", roughness: 0.4, metalness: 0.7 });
    const bulbGeo = new THREE.SphereGeometry(0.85, 8, 8);
    const bulbMat = new THREE.MeshBasicMaterial({ color: isSunsetCity ? "#FDE68A" : cfg.palette.boost });
    const posts = new THREE.InstancedMesh(postGeo, postMat, lamps.length);
    const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, lamps.length);
    lamps.forEach((p, idx) => {
      _tmpPos.set(p.x, 4.75, p.z);
      _tmpQuat.identity();
      _tmpScale.setScalar(1);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      posts.setMatrixAt(idx, _tmpMat);

      _tmpPos.set(p.x, 9.6, p.z);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      bulbs.setMatrixAt(idx, _tmpMat);
    });
    posts.instanceMatrix.needsUpdate = true;
    bulbs.instanceMatrix.needsUpdate = true;
    posts.computeBoundingSphere();
    bulbs.computeBoundingSphere();
    trackGroup.add(posts, bulbs);
    disposables.push(postGeo, postMat, bulbGeo, bulbMat);
  }

  const lavas = track.props.filter((p) => p.kind === "lava");
  if (lavas.length > 0) {
    const lGeo = new THREE.CylinderGeometry(4.5, 5.2, 0.4, 8);
    const lMat = new THREE.MeshBasicMaterial({ color: "#F97316" });
    const inst = new THREE.InstancedMesh(lGeo, lMat, lavas.length);
    lavas.forEach((p, idx) => {
      _tmpPos.set(p.x, 0.02, p.z);
      _tmpQuat.identity();
      _tmpScale.setScalar(p.scale);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      inst.setMatrixAt(idx, _tmpMat);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    trackGroup.add(inst);
    disposables.push(lGeo, lMat);
  }

  // 11. Zero-GC Particle Pool
  const pCount = 96;
  const pGeo = new THREE.SphereGeometry(0.45, 6, 6);
  const pMat = new THREE.MeshBasicMaterial({ color: "#FFFFFF" });
  const pMesh = new THREE.InstancedMesh(pGeo, pMat, pCount);
  pMesh.frustumCulled = false;
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < pCount; i++) {
    pMesh.setMatrixAt(i, zeroMat);
    pMesh.setColorAt(i, _tmpColor.set("#38BDF8"));
  }
  pMesh.instanceMatrix.needsUpdate = true;
  if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true;
  scene.add(pMesh);
  disposables.push(pGeo, pMat);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  disposables.push({
    dispose: () => {
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost, false);
    },
  });

  return {
    scene,
    camera,
    renderer,
    isSoftwareGl,
    envTexture,
    trackGroup,
    boostMaterials,
    crateMeshes,
    landmarks: {
      ferrisWheel,
      balloons,
      chevronMaterials,
    },
    disposables,
    particlePool: {
      mesh: pMesh,
      active: new Uint8Array(pCount),
      pos: new Float32Array(pCount * 3),
      vel: new Float32Array(pCount * 3),
      life: new Float32Array(pCount),
      maxLife: new Float32Array(pCount),
      size: new Float32Array(pCount),
      cursor: 0,
      count: pCount,
    },
  };
}

export function spawn3DParticle(
  pool: ParticlePoolHandle,
  x: number,
  y: number,
  z: number,
  vx: number,
  vy: number,
  vz: number,
  colorHex: string,
  size = 1.0,
  life = 0.45
) {
  const i = pool.cursor;
  pool.cursor = (pool.cursor + 1) % pool.count;
  pool.active[i] = 1;
  pool.pos[i * 3] = x;
  pool.pos[i * 3 + 1] = y;
  pool.pos[i * 3 + 2] = z;
  pool.vel[i * 3] = vx;
  pool.vel[i * 3 + 1] = vy;
  pool.vel[i * 3 + 2] = vz;
  pool.life[i] = life;
  pool.maxLife[i] = life;
  pool.size[i] = size;
  pool.mesh.setColorAt(i, _tmpColor.set(colorHex));
  if (pool.mesh.instanceColor) pool.mesh.instanceColor.needsUpdate = true;
}

export function step3DParticles(pool: ParticlePoolHandle, dt: number) {
  let dirty = false;
  for (let i = 0; i < pool.count; i++) {
    if (!pool.active[i]) continue;
    dirty = true;
    pool.life[i] -= dt;
    if (pool.life[i] <= 0) {
      pool.active[i] = 0;
      _tmpMat.makeScale(0, 0, 0);
      pool.mesh.setMatrixAt(i, _tmpMat);
      continue;
    }
    pool.pos[i * 3] += pool.vel[i * 3] * dt;
    pool.pos[i * 3 + 1] += pool.vel[i * 3 + 1] * dt;
    pool.pos[i * 3 + 2] += pool.vel[i * 3 + 2] * dt;
    const s = pool.size[i] * (pool.life[i] / pool.maxLife[i]);
    _tmpPos.set(pool.pos[i * 3], pool.pos[i * 3 + 1], pool.pos[i * 3 + 2]);
    _tmpQuat.identity();
    _tmpScale.setScalar(Math.max(0.01, s));
    _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
    pool.mesh.setMatrixAt(i, _tmpMat);
  }
  if (dirty) pool.mesh.instanceMatrix.needsUpdate = true;
}

export function createShadowTextureHelper(): THREE.CanvasTexture {
  return createContactShadowTexture();
}
