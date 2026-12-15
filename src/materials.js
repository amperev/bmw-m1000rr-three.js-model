// Canvas textures and PBR materials. Painted, lacquered and carbon parts are MeshPhysicalMaterial
// with clearcoat 1.0 so the RoomEnvironment reflections sit on a separate glossy layer.
import { THREE, X0, X1, Y0, Y1 } from './core.js';
import { subdiv } from './geom.js';
import { toS, FS, FY0, FY1 } from './surface.js';

let ANI = 8;
export function setAnisotropy(a) { ANI = a; }
export function canvasTex(w, h, draw, srgb = true, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANI;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
export const MC = { lb: '#1d8ed8', db: '#262f6b', rd: '#d8232d' };
function painter(g, W, H, map) {
  const poly = (pts, col, sub = true) => {
    const q = sub ? subdiv(pts, 0.01) : pts; g.beginPath();
    q.forEach((p, i) => { const r = map(p[0], p[1]); i ? g.lineTo(r[0], r[1]) : g.moveTo(r[0], r[1]); });
    g.closePath(); g.fillStyle = col; g.fill();
  };
  // three parallel M-colour bands offset from a centre path
  const bands = (path, w, gap = 0.006, cols = [MC.lb, MC.db, MC.rd]) => cols.forEach((col, k) => {
    const o = (k - 1) * (w + gap), L = [], R = [];
    path.forEach((p, i) => {
      const a = path[Math.max(i - 1, 0)], b = path[Math.min(i + 1, path.length - 1)];
      let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny); nx /= l; ny /= l;
      L.push([p[0] + nx * (o - w / 2), p[1] + ny * (o - w / 2)]); R.push([p[0] + nx * (o + w / 2), p[1] + ny * (o + w / 2)]);
    });
    poly([...L, ...R.reverse()], col);
  });
  return { poly, bands };
}
// fairing graphics, painted in (s, y) so they wrap round the nose
function fairTex(base, dark) {
  return canvasTex(2048, 1536, (g, W, H) => {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const sy = (s, y) => [s / FS * W, H - (y - FY0) / (FY1 - FY0) * H];
    const S = painter(g, W, H, sy), Xp = painter(g, W, H, (x, y) => sy(toS(x, y), y));
    S.bands([[0.078, 0.792], [0.094, 0.85], [0.118, 0.91], [0.15, 0.97], [0.19, 1.035]], 0.017, 0.005);
    Xp.poly([[1.04, 0.792], [1.16, 0.772], [1.30, 0.748], [1.335, 0.738], [1.22, 0.787], [1.06, 0.806]], MC.rd);
    Xp.poly([[0.99, 0.79], [1.04, 0.776], [1.12, 0.77], [1.04, 0.796]], MC.db);
    Xp.poly([[1.06, 0.336], [1.125, 0.336], [1.205, 0.47], [1.295, 0.575], [1.37, 0.64], [1.428, 0.70], [1.335, 0.712], [1.255, 0.66], [1.175, 0.575], [1.11, 0.47]], MC.db);
    Xp.poly([[1.165, 0.705], [1.33, 0.712], [1.428, 0.70], [1.44, 0.665], [1.335, 0.6], [1.24, 0.535]], MC.rd);
    Xp.poly([[1.02, 0.385], [1.048, 0.337], [1.078, 0.337], [1.145, 0.5], [1.13, 0.522]], MC.lb);
    Xp.poly([[0.665, 0.668], [0.80, 0.692], [0.95, 0.735], [1.06, 0.745], [1.0, 0.716], [0.86, 0.668], [0.70, 0.648]], MC.db);
    Xp.poly([[0.70, 0.646], [0.86, 0.666], [1.0, 0.712], [0.98, 0.69], [0.86, 0.648], [0.74, 0.632]], MC.lb);
    Xp.poly([[0.60, 0.742], [0.625, 0.765], [0.715, 0.766], [0.742, 0.742], [0.715, 0.718], [0.625, 0.718]], MC.lb);
    Xp.poly([[0.71, 0.776], [0.95, 0.786], [0.975, 0.772], [0.74, 0.758]], MC.db);
    Xp.poly([[0.565, 0.79], [0.595, 0.752], [0.61, 0.758], [0.585, 0.795]], dark);
  });
}
// side-view graphics for the tank cover and tail
function bodyTex(base, dark) {
  return canvasTex(2048, 1190, (g, W, H) => {
    const sx = W / (X1 - X0), sy = H / (Y1 - Y0);
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const S = painter(g, W, H, (x, y) => [(x - X0) * sx, H - (y - Y0) * sy]);
    S.poly([[0.83, 0.97], [0.92, 0.984], [1.0, 0.958], [1.12, 0.90], [1.12, 0.70], [0.975, 0.70], [0.94, 0.775]], dark);
    S.poly([[0.555, 0.70], [0.62, 0.70], [0.60, 0.80], [0.555, 0.83]], dark);
    for (const [k, c] of [[0, MC.lb], [1, MC.db], [2, MC.rd]]) { const x = 0.60 + k * 0.034; S.poly([[x, 0.858], [x + 0.024, 0.858], [x + 0.072, 0.962], [x + 0.048, 0.962]], c); }
    S.poly([[-0.16, 0.984], [-0.02, 0.952], [0.10, 0.918], [0.20, 0.886], [0.30, 0.85], [0.30, 0.55], [-0.16, 0.55]], dark);
    S.bands([[-0.09, 1.0], [0.0, 0.996], [0.09, 0.985], [0.17, 0.96]], 0.007, 0.003);
  });
}
export function buildMaterials(anisotropy = 8) {
  ANI = anisotropy;
  const LIV = {
    white: { fair: fairTex('#eceef0', '#0d0e10'), body: bodyTex('#eceef0', '#111215'), metalness: 0.0, roughness: 0.26 },
    black: { fair: fairTex('#1b1d22', '#0a0b0c'), body: bodyTex('#1b1d22', '#0b0c0e'), metalness: 0.55, roughness: 0.34 }
  };
  // 2x2 twill forged-look carbon with a normal-ish roughness variation
  const carbonMap = canvasTex(256, 256, (g) => {
    const n = 16, s = 256 / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const hz = ((i + j) % 4) < 2;
      const gr = hz ? g.createLinearGradient(0, j * s, 0, j * s + s) : g.createLinearGradient(i * s, 0, i * s + s, 0);
      gr.addColorStop(0, '#08090a'); gr.addColorStop(0.5, hz ? '#3b3e44' : '#25272c'); gr.addColorStop(1, '#08090a');
      g.fillStyle = gr; g.fillRect(i * s, j * s, s, s);
    }
  }, true, [36, 21]);
  const treadMap = canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#000'; g.lineWidth = 5; g.lineCap = 'round';
    for (let k = 0; k < 14; k++) {
      const u = k / 14 * w;
      g.beginPath(); g.moveTo(u, h * 0.2); g.quadraticCurveTo(u + 20, h * 0.3, u + 58, h * 0.4); g.stroke();
      g.beginPath(); g.moveTo(u + 36, h * 0.8); g.quadraticCurveTo(u + 56, h * 0.7, u + 94, h * 0.6); g.stroke();
    }
  }, false);
  treadMap.wrapS = THREE.RepeatWrapping;
  const finMap = canvasTex(256, 256, (g, w, h) => {      // radiator core: fins + tubes
    g.fillStyle = '#0b0c0d'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2b2e33'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
    g.fillStyle = '#16181b'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 6, h);
  }, true, [3, 3]);
  const meshMap = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a3d42'; g.lineWidth = 3;
    for (let i = -w; i < w * 2; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); }
  }, true, [6, 6]);
  const brushMap = canvasTex(512, 64, (g, w, h) => {      // brushed titanium streaks (roughness)
    g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const y = Math.random() * h, v = 100 + Math.random() * 90 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, w, 0.6 + Math.random()); }
  }, false, [1, 6]);
  const dashMap = canvasTex(512, 300, (g, w, h) => {
    g.fillStyle = '#050608'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 44; i++) {
      const x = 22 + i * 10.5, bh = 14 + i * 1.3;
      g.fillStyle = i < 30 ? '#e9eef5' : i < 37 ? '#ffb02a' : '#ff3b30';
      g.globalAlpha = i < 9 ? 1 : 0.25; g.fillRect(x, 96 - bh, 7, bh);
    }
    g.globalAlpha = 1; g.fillStyle = '#fff'; g.font = '700 110px "Saira Semi Condensed",sans-serif'; g.textAlign = 'right'; g.fillText('0', 300, 232);
    g.font = '500 28px "Saira Semi Condensed",sans-serif'; g.fillStyle = '#9aa3ad'; g.fillText('km/h', 380, 232);
    g.fillStyle = MC.lb; g.font = '700 80px "Saira Semi Condensed",sans-serif'; g.fillText('N', 482, 228);
    g.fillStyle = '#9aa3ad'; g.font = '500 22px "Saira Semi Condensed",sans-serif'; g.textAlign = 'left'; g.fillText('RACE PRO 1', 22, 276);
    [MC.lb, MC.db, MC.rd].forEach((c, i) => { g.fillStyle = c; g.fillRect(300 + i * 34, 262, 30, 8); });
  });

  const P = (o) => new THREE.MeshPhysicalMaterial(o);
  const CC = { clearcoat: 1.0, clearcoatRoughness: 0.03 };          // lacquer layer
  const M = {
    paint: P({ map: LIV.white.fair, vertexColors: true, roughness: 0.3, metalness: 0, ...CC }),
    body: P({ map: LIV.white.body, roughness: 0.3, metalness: 0, ...CC }),
    carbon: P({ map: carbonMap, roughness: 0.5, metalness: 0, envMapIntensity: 0.5, ...CC, clearcoatRoughness: 0.18 }),
    shell: P({ color: '#eceef0', roughness: 0.3, metalness: 0, ...CC }),
    gloss: P({ color: '#0e0f11', roughness: 0.35, ...CC }),
    plastic: P({ color: '#141518', roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
    satin: P({ color: '#141518', roughness: 0.62, metalness: 0.05 }),
    hole: P({ color: '#020203', roughness: 0.95 }),
    seat: P({ color: '#17181b', roughness: 0.95, sheen: 1, sheenColor: new THREE.Color('#4a4d52'), sheenRoughness: 0.7 }),
    frame: P({ color: '#1a1b1f', metalness: 0.5, roughness: 0.4, ...CC, clearcoatRoughness: 0.12 }),
    platinum: P({ color: '#6c6f74', metalness: 0.75, roughness: 0.38, ...CC, clearcoatRoughness: 0.1 }),
    engine: P({ color: '#1a1b1e', metalness: 0.45, roughness: 0.55 }),
    mag: P({ color: '#2b2d31', metalness: 0.7, roughness: 0.45 }),
    sump: P({ color: '#3e4044', metalness: 0.6, roughness: 0.5 }),
    alu: P({ color: '#d3d6db', metalness: 1, roughness: 0.22 }),
    steel: P({ color: '#b9bdc3', metalness: 1, roughness: 0.3 }),
    dark: P({ color: '#1d1e21', metalness: 0.75, roughness: 0.32 }),
    fork: P({ color: '#1c1d20', metalness: 0.8, roughness: 0.3, ...CC, clearcoatRoughness: 0.08 }),
    dlc: P({ color: '#4a4c52', metalness: 1, roughness: 0.16 }),
    gold: P({ color: '#d0a85a', metalness: 1, roughness: 0.2 }),
    redAno: P({ color: '#c0202a', metalness: 0.8, roughness: 0.3 }),
    blue: P({ color: '#1c46b8', metalness: 0.55, roughness: 0.3, ...CC, clearcoatRoughness: 0.08 }),
    rubber: P({ color: '#111213', roughness: 0.88 }),
    tire: P({ color: '#151516', roughness: 0.82, bumpMap: treadMap, bumpScale: 2.5 }),
    glass: P({ color: '#ffffff', vertexColors: true, metalness: 0, roughness: 0.03, specularIntensity: 0.6, transmission: 0.92, thickness: 0.003, ior: 1.5, side: THREE.DoubleSide }),
    lens: P({ color: '#22262c', metalness: 0.9, roughness: 0.1, ...CC, clearcoatRoughness: 0.02 }),
    mirror: P({ color: '#ffffff', metalness: 1, roughness: 0.02 }),
    proj: P({ color: '#5d636b', metalness: 1, roughness: 0.12, clearcoat: 1, emissive: '#000000' }),
    ti: P({ color: '#ffffff', vertexColors: true, metalness: 1, roughness: 0.3 }),
    tiShell: P({ color: '#bfc1c4', metalness: 1, roughness: 0.34, roughnessMap: brushMap, clearcoat: 0.3 }),
    tiDark: P({ color: '#8a8378', metalness: 1, roughness: 0.38, roughnessMap: brushMap, clearcoat: 0.2 }),
    radiator: P({ map: finMap, metalness: 0.5, roughness: 0.6 }),
    mesh: P({ map: meshMap, metalness: 0.4, roughness: 0.6 }),
    amberLens: P({ color: '#ff8a1a', roughness: 0.25, transmission: 0.4, thickness: 0.01, emissive: '#3a1400' }),
    fluid: P({ color: '#b07a18', roughness: 0.15, transmission: 0.55, thickness: 0.02 }),
    dash: new THREE.MeshBasicMaterial({ map: dashMap }),
    led: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.37, 0.4) }),
    amber: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.16, 0.02) }),
    red: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.02, 0.02) })
  };
  M.carbonDS = M.carbon.clone(); M.carbonDS.side = THREE.DoubleSide;
  M.plasticDS = M.plastic.clone(); M.plasticDS.side = THREE.DoubleSide;
  M.chainOuter = M.gold; M.chainInner = M.dark;
  const tape = {}; for (const k in MC) tape[k] = P({ color: MC[k], roughness: 0.35, ...CC, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return { M, LIV, tape };
}
