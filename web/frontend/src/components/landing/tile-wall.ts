// Fond du panneau noir de l'accueil : un mur de tuiles arrondies et brillantes, éclairé par derrière d'une lumière
// rouge Here!, avec des rayons à 18° (l'angle du slash de la marque). Les tuiles se soulèvent autour du pointeur,
// et une onde part du centre une fois, à l'apparition du panneau. Rendu à la demande : rien ne tourne au repos.
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

// Charte Here! : rouge #E10600, encre #0B0B0B ; la lumière vire au blanc rosé en son cœur.
export const PALETTE = { accent: "#E10600", hot: "#FFD9D4", deep: "#7A0400", tile: "#1C0807", page: "#0B0B0B" };

const WALL = { tileSize: 0.99, corner: 0.14, pitch: 1.05, cameraZ: 12, backdropSize: 16, hoverLift: 1, hoverRadius: 0.9 };
const RIPPLE = { speed: 10, width: 0.55, height: 0.45, fade: 10 };

// Rayons : [angle en degrés, longueur, élargissement, intensité]. Les deux grands suivent l'angle du slash (18°).
const RAYS: [number, number, number, number][] = [
  [72, 11, 0.55, 0.6],
  [66, 8, 0.12, 0.4],
  [252, 11, 0.6, 0.55],
  [244, 8, 0.14, 0.35],
  [162, 4, 0.35, 0.1],
  [342, 3.5, 0.3, 0.08],
];

const ADDITIVE = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending } as const;

type Frame = { width: number; height: number; lightX: number; lightY: number; unitPx: number };

/** Pixels par unité : des tuiles d'environ 63 px sur ordinateur, un peu plus petites sur téléphone. */
function pixelsPerUnit(width: number) {
  const span = width > 639 ? 408 : 274 + Math.min(71.04, Math.max(36, (width - 56) * 0.156)) * 1.6;
  return Math.min(width, span) / 6.43;
}

function canvasTexture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) paint(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Le point chaud derrière les tuiles : cœur blanc, puis rouge, jusqu'à la couleur de la page. */
function backdropTexture(p: typeof PALETTE) {
  const size = 1024;
  const half = size / 2;
  const mid = `#${new THREE.Color(p.deep).lerp(new THREE.Color(p.page), 0.7).getHexString()}`;
  return canvasTexture(size, size, (ctx) => {
    ctx.fillStyle = p.page;
    ctx.fillRect(0, 0, size, size);
    const g = ctx.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.015, p.hot);
    g.addColorStop(0.04, p.accent);
    g.addColorStop(0.09, p.deep);
    g.addColorStop(0.18, mid);
    g.addColorStop(0.32, p.page);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  });
}

/** Un rayon : vif au départ, qui s'efface sur sa longueur, doux sur les bords. */
function rayTexture() {
  return canvasTexture(512, 64, (ctx, w, h) => {
    const along = ctx.createLinearGradient(0, 0, w, 0);
    along.addColorStop(0, "#fff");
    along.addColorStop(0.25, "rgba(255,255,255,.55)");
    along.addColorStop(0.6, "rgba(255,255,255,.15)");
    along.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = along;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "destination-in";
    const across = ctx.createLinearGradient(0, 0, 0, h);
    across.addColorStop(0, "rgba(0,0,0,0)");
    across.addColorStop(0.5, "#000");
    across.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = across;
    ctx.fillRect(0, 0, w, h);
  });
}

function haloTexture() {
  return canvasTexture(256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.15, "rgba(255,255,255,.6)");
    g.addColorStop(0.45, "rgba(255,255,255,.12)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });
}

function roundedSquare(size: number, r: number) {
  const h = size / 2;
  const s = new THREE.Shape();
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}

/** Contre-jour : les bords des tuiles tournés vers la lumière, derrière le mur, s'allument. */
function addBackRim(material: THREE.MeshPhysicalMaterial, rim: { position: THREE.Vector3; color: THREE.Color }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimLight = { value: rim.position };
    shader.uniforms.uRimColor = { value: rim.color };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRimPos;\nvarying vec3 vRimNormal;")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
#ifdef USE_INSTANCING
  vRimPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  vRimNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
#else
  vRimPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vRimNormal = normalize(mat3(modelMatrix) * objectNormal);
#endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vRimPos;\nvarying vec3 vRimNormal;\nuniform vec3 uRimLight;\nuniform vec3 uRimColor;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
{
  vec3 n = normalize(vRimNormal);
  vec3 toEye = normalize(cameraPosition - vRimPos);
  vec3 toLight = uRimLight - vRimPos;
  float dist = length(toLight);
  float edge = pow(1.0 - clamp(abs(dot(n, toEye)), 0.0, 1.0), 1.5);
  float lit = clamp((dot(n, toLight / dist) + 0.35) / 1.35, 0.0, 1.0);
  totalEmissiveRadiance += uRimColor * (12.0 * edge * lit * lit) / (1.0 + dist * dist * 1.1);
}`,
      );
  };
  return material;
}

type Tiles = {
  key: string;
  mesh: THREE.InstancedMesh;
  x: Float32Array;
  y: Float32Array;
  lift: Float32Array;
  tiltX: Float32Array;
  tiltY: Float32Array;
  reach: number;
};

function gridExtent(frame: Frame) {
  const cells = (px: number) => px / frame.unitPx / WALL.pitch;
  return {
    cols: [Math.floor(-cells(frame.lightX)) - 1, Math.ceil(cells(frame.width - frame.lightX)) + 1],
    rows: [Math.floor(-cells(frame.height - frame.lightY)) - 1, Math.ceil(cells(frame.lightY)) + 1],
  };
}

function buildTiles(extent: ReturnType<typeof gridExtent>, geometry: THREE.BufferGeometry, material: THREE.Material): Tiles {
  const { cols, rows } = extent;
  const count = (cols[1] - cols[0] + 1) * (rows[1] - rows[0] + 1);
  const t: Tiles = {
    key: `${cols}:${rows}`,
    mesh: new THREE.InstancedMesh(geometry, material, count),
    x: new Float32Array(count),
    y: new Float32Array(count),
    lift: new Float32Array(count),
    tiltX: new Float32Array(count),
    tiltY: new Float32Array(count),
    reach: 0,
  };
  let i = 0;
  for (let c = cols[0]; c <= cols[1]; c++) {
    for (let r = rows[0]; r <= rows[1]; r++) {
      t.x[i] = c * WALL.pitch;
      t.y[i] = r * WALL.pitch;
      t.reach = Math.max(t.reach, Math.hypot(t.x[i], t.y[i]));
      i++;
    }
  }
  return t;
}

const placer = new THREE.Object3D();
function writeMatrices(t: Tiles) {
  for (let i = 0; i < t.x.length; i++) {
    placer.position.set(t.x[i], t.y[i], t.lift[i]);
    placer.rotation.set(t.tiltX[i], t.tiltY[i], 0);
    placer.updateMatrix();
    t.mesh.setMatrixAt(i, placer.matrix);
  }
  t.mesh.instanceMatrix.needsUpdate = true;
}

function rippleHeight(dist: number, front: number) {
  const w = RIPPLE.width * WALL.hoverRadius;
  const d = dist - front;
  return RIPPLE.height * WALL.hoverLift * Math.exp(-(d * d) / (2 * w * w)) * Math.exp(-dist / (RIPPLE.fade * WALL.hoverRadius));
}

/** Rapproche chaque tuile de sa position cible. Vrai tant que quelque chose bouge. */
function stepTiles(t: Tiles, target: THREE.Vector3, hover: number, rippleFront: number | null, dt: number) {
  const sigma = WALL.hoverRadius;
  const ease = 1 - Math.exp(-dt * 9);
  let moving = hover > 0.001;
  for (let i = 0; i < t.x.length; i++) {
    const dx = t.x[i] - target.x;
    const dy = t.y[i] - target.y;
    const hoverLift = WALL.hoverLift * Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma)) * hover;
    const dist = Math.hypot(t.x[i], t.y[i]) || 1e-6;
    const ring = rippleFront === null ? 0 : rippleHeight(dist, rippleFront);
    const goal = hoverLift + ring;
    t.lift[i] += (goal - t.lift[i]) * ease;
    const ringDir = rippleFront === null ? 0 : (dist - rippleFront) / dist;
    const total = goal || 1;
    const leanX = (dx * hoverLift + t.x[i] * ringDir * ring) / total;
    const leanY = (dy * hoverLift + t.y[i] * ringDir * ring) / total;
    const k = (t.lift[i] / (sigma * sigma)) * 0.45;
    t.tiltY[i] += (leanX * k - t.tiltY[i]) * ease;
    t.tiltX[i] += (-leanY * k - t.tiltX[i]) * ease;
    if (t.lift[i] > 5e-4) moving = true;
  }
  return moving;
}

function fitCamera(camera: THREE.PerspectiveCamera, frame: Frame) {
  camera.aspect = frame.width / frame.height;
  camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(frame.height / frame.unitPx / 2 / WALL.cameraZ));
  // La lumière (origine du monde) se place là où on le demande : derrière le texte du panneau.
  camera.setViewOffset(
    frame.width,
    frame.height,
    frame.width / 2 - frame.lightX,
    frame.height / 2 - frame.lightY,
    frame.width,
    frame.height,
  );
  camera.updateProjectionMatrix();
}

export function createTileWall(canvas: HTMLCanvasElement, { animate = true }: { animate?: boolean } = {}) {
  const p = PALETTE;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(p.page);
  scene.add(new THREE.AmbientLight(p.tile, 0.08));
  const glowLight = new THREE.PointLight(p.accent, 38, 0, 2);
  glowLight.position.set(0, 0, -0.6);
  scene.add(glowLight);

  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(WALL.backdropSize, WALL.backdropSize),
    new THREE.MeshBasicMaterial({ map: backdropTexture(p), toneMapped: false }),
  );
  backdrop.position.z = -0.9;
  scene.add(backdrop);

  const rays = new THREE.Group();
  rays.position.z = 0.2;
  rays.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(6, 3.2),
      new THREE.MeshBasicMaterial({ ...ADDITIVE, map: haloTexture(), opacity: 0.85, color: p.accent }),
    ),
  );
  const rayMap = rayTexture();
  const rayColor = new THREE.Color(p.accent).multiplyScalar(1.6);
  for (const [angle, length, spread, strength] of RAYS) {
    const geo = new THREE.PlaneGeometry(length, 1, 24, 1);
    geo.translate(length / 2 + 0.55, 0, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) * (0.12 + spread * 2.4 * ((pos.getX(i) - 0.55) / length)));
    const ray = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ ...ADDITIVE, map: rayMap, opacity: strength * 0.4, color: rayColor }));
    ray.rotation.z = THREE.MathUtils.degToRad(angle);
    rays.add(ray);
  }
  scene.add(rays);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); // net, sans payer le 2x des écrans HD
  renderer.toneMapping = THREE.NoToneMapping;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, WALL.cameraZ);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.35, 0.8));
  composer.addPass(new OutputPass());

  const tileGeometry = new THREE.ExtrudeGeometry(roundedSquare(WALL.tileSize, WALL.corner), {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.018,
    bevelSegments: 4,
    curveSegments: 14,
  });
  tileGeometry.center();
  const tileMaterial = addBackRim(
    new THREE.MeshPhysicalMaterial({ color: p.tile, metalness: 0.1, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
    {
      position: new THREE.Vector3(0, 0, -0.35),
      color: new THREE.Color(p.accent).lerp(new THREE.Color(p.hot), 0.3),
    },
  );

  let tiles: Tiles | null = null;
  let ready = false;
  let pointer: THREE.Vector2 | null = null;
  const raycaster = new THREE.Raycaster();
  const wallPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const target = new THREE.Vector3();
  let hover = 0;
  let rafId = 0;
  let lastTime = 0;
  let rippleStart: number | null = null;
  let rippleDuration = 0;

  const draw = () => {
    if (ready) composer.render();
  };

  const tick = (now: number) => {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    if (!tiles) {
      rafId = 0;
      return;
    }
    if (pointer) {
      raycaster.setFromCamera(pointer, camera);
      raycaster.ray.intersectPlane(wallPlane, target);
    }
    hover += ((pointer ? 1 : 0) - hover) * (1 - Math.exp(-dt * 6));
    const elapsed = rippleStart === null ? 0 : (now - rippleStart) / 1000;
    if (elapsed > rippleDuration) rippleStart = null;
    const front = rippleStart === null ? null : elapsed * RIPPLE.speed * WALL.hoverRadius;
    const moving = stepTiles(tiles, target, hover, front, dt) || front !== null;
    writeMatrices(tiles);
    draw();
    rafId = moving ? requestAnimationFrame(tick) : 0;
  };

  const wake = () => {
    if (!animate || rafId) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  };

  return {
    /** Taille du canevas et place de la lumière, en pixels CSS. */
    setFrame({ width, height, lightX, lightY }: Omit<Frame, "unitPx">) {
      if (width < 1 || height < 1) return;
      const frame = { width, height, lightX, lightY, unitPx: pixelsPerUnit(width) };
      renderer.setSize(width, height, false);
      composer.setSize(width, height);
      fitCamera(camera, frame);
      const extent = gridExtent(frame);
      if (tiles?.key !== `${extent.cols}:${extent.rows}`) {
        if (tiles) {
          scene.remove(tiles.mesh);
          tiles.mesh.dispose();
        }
        tiles = buildTiles(extent, tileGeometry, tileMaterial);
        writeMatrices(tiles);
        scene.add(tiles.mesh);
      }
      draw();
    },
    async warmUp() {
      await renderer.compileAsync(scene, camera);
      ready = true;
      draw();
    },
    /** Pointeur en coordonnées -1..1 sur le canevas, ou null hors du panneau. */
    setPointer(next: { x: number; y: number } | null) {
      pointer = next ? new THREE.Vector2(next.x, next.y) : null;
      wake();
    },
    playRipple() {
      if (!tiles || !animate) return;
      rippleStart = performance.now();
      rippleDuration = (tiles.reach + 3 * RIPPLE.width * WALL.hoverRadius) / (RIPPLE.speed * WALL.hoverRadius);
      wake();
    },
    dispose() {
      cancelAnimationFrame(rafId);
      tiles?.mesh.dispose();
      tileGeometry.dispose();
      tileMaterial.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj !== tiles?.mesh) {
          obj.geometry.dispose();
          const material = obj.material as THREE.MeshBasicMaterial;
          material.map?.dispose();
          material.dispose();
        }
      });
      composer.dispose();
      renderer.dispose();
    },
  };
}
