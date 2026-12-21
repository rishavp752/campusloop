import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { BUGGIES, BuggyId, BuiltTrackData, TrackConfig } from "@/lib/race-tracks";

export interface BuggyMeshHandle {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  frontPivots: THREE.Object3D[];
  flame: THREE.Mesh;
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

export interface BuiltSceneResources {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
  envTexture: THREE.Texture;
  trackGroup: THREE.Group;
  boostMaterials: THREE.MeshBasicMaterial[];
  crateMeshes: THREE.Group[];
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

function createRoadTexture(roadHex: string, lineHex: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = roadHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt aggregate grain
  for (let i = 0; i < 4200; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197) % 512;
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.075)";
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle dark tire tracks in both lanes
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  ctx.fillRect(105, 0, 62, 512);
  ctx.fillRect(345, 0, 62, 512);

  // Crisp solid outer shoulder lines
  ctx.fillStyle = lineHex;
  ctx.globalAlpha = 0.72;
  ctx.fillRect(22, 0, 12, 512);
  ctx.fillRect(478, 0, 12, 512);

  // Dashed center lane line
  ctx.globalAlpha = 0.65;
  ctx.fillRect(250, 28, 12, 210);
  ctx.fillRect(250, 284, 12, 210);
  ctx.globalAlpha = 1;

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
  grad.addColorStop(0, "rgba(0,0,0,0.52)");
  grad.addColorStop(0.65, "rgba(0,0,0,0.22)");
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
  ctx.fillStyle = isLocal ? "rgba(37, 65, 245, 0.92)" : "rgba(11, 16, 38, 0.82)";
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

// Build a smooth closed-loop ribbon geometry facing +Y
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
      // CCW winding for +Y up: (AL, AR, BL) and (AR, BR, BL)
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
    roughness: 0.25,
    metalness: 0.2,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: cfg.secondary,
    roughness: 0.35,
    metalness: 0.15,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: "#181E2B",
    roughness: 0.65,
    metalness: 0.55,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: "#111827",
    roughness: 0.92,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: cfg.accent,
    roughness: 0.25,
    metalness: 0.82,
  });

  // Soft contact shadow directly under buggy
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 5.4),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.08;
  group.add(shadowPlane);

  // Main chassis body (nose faces +Z!)
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.72, 3.85), bodyMat);
  lowerHull.position.set(0, 0.92, -0.05);
  lowerHull.castShadow = true;
  group.add(lowerHull);

  // Sloped aerodynamic nose hood
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.48, 1.55), bodyMat);
  nose.position.set(0, 1.02, 1.6);
  nose.rotation.x = 0.22;
  group.add(nose);

  // Racing stripe down hood & roof
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 3.95), stripeMat);
  stripe.position.set(0, 1.32, 0.02);
  group.add(stripe);

  // Cabin roll-cage tub
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.78, 1.65), darkMetal);
  cab.position.set(0, 1.52, -0.25);
  group.add(cab);

  // Windshield visor
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(1.56, 0.44, 0.14),
    new THREE.MeshStandardMaterial({
      color: "#38BDF8",
      roughness: 0.12,
      metalness: 0.85,
      emissive: "#0C4A6E",
      emissiveIntensity: 0.35,
    })
  );
  visor.position.set(0, 1.65, 0.56);
  visor.rotation.x = -0.35;
  group.add(visor);

  // Driver helmet peeking inside cab
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 12, 10),
    new THREE.MeshStandardMaterial({ color: cfg.accent, roughness: 0.22, metalness: 0.2 })
  );
  helmet.position.set(0, 1.92, -0.2);
  group.add(helmet);

  // Rear racing spoiler wing + struts
  const wingStrutL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.82, 0.28), darkMetal);
  wingStrutL.position.set(-0.78, 1.55, -1.78);
  const wingStrutR = wingStrutL.clone();
  wingStrutR.position.x = 0.78;
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.14, 0.65), stripeMat);
  wingBlade.position.set(0, 1.98, -1.85);
  wingBlade.rotation.x = 0.18;
  group.add(wingStrutL, wingStrutR, wingBlade);

  // Twin rear exhaust pipes
  const exhaustGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.55, 10);
  exhaustGeo.rotateX(Math.PI / 2);
  const exL = new THREE.Mesh(exhaustGeo, rimMat);
  exL.position.set(-0.5, 0.85, -2.08);
  const exR = exL.clone();
  exR.position.x = 0.5;
  group.add(exL, exR);

  // Dynamic nitro boost flame cone (hidden when not boosting)
  const flameGeo = new THREE.ConeGeometry(0.55, 2.3, 10);
  flameGeo.rotateX(-Math.PI / 2);
  const flame = new THREE.Mesh(
    flameGeo,
    new THREE.MeshBasicMaterial({ color: "#FACC15", transparent: true, opacity: 0.9 })
  );
  flame.position.set(0, 0.88, -3.1);
  flame.visible = false;
  group.add(flame);

  // Headlights (front) & brake lights (rear)
  const headMat = new THREE.MeshBasicMaterial({ color: "#FEF9C3" });
  const hL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.12), headMat);
  hL.position.set(-0.68, 0.95, 2.38);
  const hR = hL.clone();
  hR.position.x = 0.68;
  group.add(hL, hR);

  const brakeMatL = new THREE.MeshBasicMaterial({ color: "#991B1B" });
  const brakeMatR = brakeMatL.clone();
  const bL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.12), brakeMatL);
  bL.position.set(-0.74, 1.02, -2.01);
  const bR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.12), brakeMatR);
  bR.position.set(0.74, 1.02, -2.01);
  group.add(bL, bR);

  // 4 Rugged Off-Road Wheels (rear wider, front steerable)
  const wheels: THREE.Object3D[] = [];
  const frontPivots: THREE.Object3D[] = [];

  const makeWheel = (radius: number, width: number) => {
    const wg = new THREE.Group();
    const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 14);
    tireGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    wg.add(tire);
    const rimGeo = new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width + 0.04, 10);
    rimGeo.rotateZ(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wg.add(rim);
    return wg;
  };

  // Rear wheels
  const rl = makeWheel(0.72, 0.62);
  rl.position.set(-1.38, 0.72, -1.28);
  const rr = makeWheel(0.72, 0.62);
  rr.position.set(1.38, 0.72, -1.28);
  group.add(rl, rr);
  wheels.push(rl, rr);

  // Front steerable wheels
  for (const sx of [-1.28, 1.28]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0.62, 1.32);
    const w = makeWheel(0.62, 0.5);
    pivot.add(w);
    group.add(pivot);
    frontPivots.push(pivot);
    wheels.push(w);
  }

  // Translucent Bubble Shield sphere
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(2.85, 18, 14),
    new THREE.MeshBasicMaterial({
      color: "#38BDF8",
      transparent: true,
      opacity: 0.25,
      wireframe: false,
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
    flame,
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
  const isSoftwareGl = detectSoftwareWebGL();
  const disposables: Array<{ dispose: () => void }> = [];

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const isMobileViewport = typeof window !== "undefined" && window.innerWidth < 1024;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isMobileViewport ? 1.5 : 2)
  );
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(mount.clientWidth || 800, mount.clientHeight || 500);
  mount.innerHTML = "";
  mount.appendChild(renderer.domElement);

  const onContextLost = (e: Event) => {
    e.preventDefault();
  };
  renderer.domElement.addEventListener("webglcontextlost", onContextLost, false);

  const maxAniso = isSoftwareGl ? 1 : Math.min(isMobileViewport ? 4 : 8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(cfg.palette.sky);
  scene.fog = new THREE.Fog(cfg.palette.fog, 210, 760);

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
    1200
  );

  // Warm Key + Cool Hemisphere Lighting Rig
  const hemi = new THREE.HemisphereLight(cfg.palette.hemiSky, cfg.palette.hemiGround, 0.92);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(cfg.palette.keyLight, 1.55);
  sun.position.set(160, 220, 110);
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

  // 1. Vast Ocean / Lava Floor extending to horizon (sized for grand circuits)
  const waterTex = createWaterTexture(cfg.palette.water, cfg.palette.shore);
  waterTex.anisotropy = maxAniso;
  const waterGeo = new THREE.PlaneGeometry(3800, 3800);
  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTex,
    roughness: 0.35,
    metalness: 0.25,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = -0.6;
  trackGroup.add(waterMesh);
  disposables.push(waterTex, waterGeo, waterMat);

  const halfRoad = cfg.roadWidth * 0.5;

  // 2. Island / Canyon Shoreline Ribbon
  const shoreGeo = buildRibbonGeometry(track, 0, halfRoad + 56, -0.25, 40);
  const shoreMat = new THREE.MeshStandardMaterial({
    color: cfg.palette.shore,
    roughness: 0.85,
  });
  trackGroup.add(new THREE.Mesh(shoreGeo, shoreMat));
  disposables.push(shoreGeo, shoreMat);

  // 3. Main Terrain Shoulder Ribbon
  const terrainGeo = buildRibbonGeometry(track, 0, halfRoad + 44, -0.05, 40);
  const terrainMat = new THREE.MeshStandardMaterial({
    color: cfg.palette.terrain,
    roughness: 0.94,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  trackGroup.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // 4. Road Asphalt Surface
  const roadTex = createRoadTexture(cfg.palette.road, cfg.palette.roadLine);
  roadTex.anisotropy = maxAniso;
  const roadGeo = buildRibbonGeometry(track, 0, halfRoad, 0.06, 26);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.82,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  trackGroup.add(roadMesh);
  disposables.push(roadTex, roadGeo, roadMat);

  // 5. Alternating Rumble Curbs (Left & Right)
  const curbTex = createCurbTexture(cfg.palette.curbA, cfg.palette.curbB);
  curbTex.anisotropy = maxAniso;
  const curbMat = new THREE.MeshStandardMaterial({
    map: curbTex,
    roughness: 0.65,
  });
  const leftCurbGeo = buildRibbonGeometry(track, halfRoad, halfRoad + 2.4, 0.14, 14, "left");
  const rightCurbGeo = buildRibbonGeometry(track, halfRoad, halfRoad + 2.4, 0.14, 14, "right");
  trackGroup.add(new THREE.Mesh(leftCurbGeo, curbMat));
  trackGroup.add(new THREE.Mesh(rightCurbGeo, curbMat));
  disposables.push(curbTex, curbMat, leftCurbGeo, rightCurbGeo);

  // 6. Checkered Start / Finish Line + Overhead Race Gantry Arch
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
  const pillarMat = new THREE.MeshStandardMaterial({ color: "#0F172A", roughness: 0.45, metalness: 0.6 });
  const pillarGeo = new THREE.BoxGeometry(1.5, 11.5, 1.5);
  const pL = new THREE.Mesh(pillarGeo, pillarMat);
  pL.position.set(-halfRoad - 2.2, 5.75, 0);
  const pR = pL.clone();
  pR.position.x = halfRoad + 2.2;
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(cfg.roadWidth + 6, 2.3, 1.1),
    new THREE.MeshBasicMaterial({ map: checkerTex })
  );
  banner.position.set(0, 10.6, 0);
  gantryGroup.add(pL, pR, banner);
  trackGroup.add(gantryGroup);
  disposables.push(checkerTex, pillarMat, pillarGeo);

  // 6b. Mid-Circuit Glowing Checkpoint Speed Arches for excitement & landmarks
  const archGlowMat = new THREE.MeshBasicMaterial({ color: cfg.palette.boost });
  const archBeamGeo = new THREE.BoxGeometry(cfg.roadWidth + 5.5, 0.85, 0.9);
  for (const cpIdx of track.checkpointIndices) {
    const pt = track.spline[cpIdx];
    const yaw = Math.atan2(pt.tx, pt.tz);
    const cpArch = new THREE.Group();
    cpArch.position.set(pt.x, 0, pt.z);
    cpArch.rotation.y = yaw;
    const cl = new THREE.Mesh(pillarGeo, pillarMat);
    cl.position.set(-halfRoad - 2.2, 5.4, 0);
    cl.scale.set(0.75, 0.92, 0.75);
    const cr = cl.clone();
    cr.position.x = halfRoad + 2.2;
    const beam = new THREE.Mesh(archBeamGeo, archGlowMat);
    beam.position.set(0, 10.2, 0);
    cpArch.add(cl, cr, beam);
    trackGroup.add(cpArch);
  }
  disposables.push(archGlowMat, archBeamGeo);

  // 7. Glowing Boost Pads on Road
  const boostMaterials: THREE.MeshBasicMaterial[] = [];
  const boostTex = createBoostChevronTexture(cfg.palette.boost);
  boostTex.anisotropy = maxAniso;
  const boostGeo = new THREE.PlaneGeometry(7.2, 11.5);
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

  // 8. Spinning Mystery Item Crate Gates (2 crates side-by-side per gate)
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
    for (const lane of [-5.2, 5.2]) {
      const g = new THREE.Group();
      const box = new THREE.Mesh(crateGeo, crateMat);
      const rim = new THREE.Mesh(crateRimGeo, crateRimMat);
      g.add(box, rim);
      g.position.set(pt.x + pt.nx * lane, 2.1, pt.z + pt.nz * lane);
      g.userData.baseY = 2.1;
      trackGroup.add(g);
      crateMeshes.push(g);
    }
  }
  disposables.push(crateGeo, crateMat, crateRimGeo, crateRimMat);

  // 9. Instanced Outer Scenery Props (1–2 draw calls total per prop type = ultra-fast!)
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
      _tmpEuler.set(0.06, p.yaw, 0.04);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.setScalar(p.scale);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      trunks.setMatrixAt(idx, _tmpMat);

      _tmpPos.set(p.x, 9.4 * p.scale, p.z);
      _tmpEuler.set(0, p.yaw, 0);
      _tmpQuat.setFromEuler(_tmpEuler);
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
      color: cfg.id === "volcano-drift" ? "#57534E" : "#94A3B8",
      roughness: 0.95,
    });
    const inst = new THREE.InstancedMesh(rGeo, rMat, rocks.length);
    rocks.forEach((p, idx) => {
      _tmpPos.set(p.x, 1.4 * p.scale, p.z);
      _tmpEuler.set(0.2, p.yaw, 0.1);
      _tmpQuat.setFromEuler(_tmpEuler);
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
      _tmpColor.set(p.color);
      tops.setColorAt(idx, _tmpColor);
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
    const postGeo = new THREE.CylinderGeometry(0.28, 0.36, 9, 6);
    const postMat = new THREE.MeshStandardMaterial({ color: "#1E293B", roughness: 0.4, metalness: 0.7 });
    const bulbGeo = new THREE.SphereGeometry(0.85, 8, 8);
    const bulbMat = new THREE.MeshBasicMaterial({ color: cfg.palette.boost });
    const posts = new THREE.InstancedMesh(postGeo, postMat, lamps.length);
    const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, lamps.length);
    lamps.forEach((p, idx) => {
      _tmpPos.set(p.x, 4.5, p.z);
      _tmpQuat.identity();
      _tmpScale.setScalar(1);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      posts.setMatrixAt(idx, _tmpMat);

      _tmpPos.set(p.x, 9.2, p.z);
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

  // 10. Pre-allocated Zero-GC Particle Pool (InstancedMesh spheres)
  const pCount = 96;
  const pGeo = new THREE.SphereGeometry(0.45, 6, 6);
  const pMat = new THREE.MeshBasicMaterial({ color: "#FFFFFF" });
  const pMesh = new THREE.InstancedMesh(pGeo, pMat, pCount);
  pMesh.frustumCulled = false;
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < pCount; i++) {
    pMesh.setMatrixAt(i, zeroMat);
    pMesh.setColorAt(i, _tmpColor.set("#FACC15"));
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
