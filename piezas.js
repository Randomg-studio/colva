// COLVA · Colección Real — Piezas 3D.
// Mientras no haya modelos .glb, cada pieza es una figura hecha con código sobre su pedestal,
// inspirada en el arte de la colección (marfil, oro y azul noble / obsidiana, oro y carmesí).
// Para usar modelos propios: pon el .glb en modelos/ y anótalo en modelos/modelos.json,
// por ejemplo  { "blancas-alfil": "blancas-alfil.glb" }.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const REINOS = {
  w: { id: 'blancas', nombre: 'Blancas', las: 'las Blancas', energia: 0xffcf6a, energiaCss: '#F5D77B' },
  b: { id: 'negras', nombre: 'Negras', las: 'las Negras', energia: 0xff3b30, energiaCss: '#ff5a4f' },
};
export const NOMBRE_PIEZA = { p: 'peon', n: 'caballo', b: 'alfil', r: 'torre', q: 'reina', k: 'rey' };
export const ALTURA = { p: 0.86, r: 1.0, n: 1.08, b: 1.12, q: 1.24, k: 1.36 };

// ---------- Texturas hechas con código ----------
function lienzo(w, h, dibujar, rep = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4;
  return t;
}
const r = (a, b) => a + Math.random() * (b - a);
function vetas(fondo, vena, alfa) {
  return lienzo(256, 256, (g, w, h) => {
    g.fillStyle = fondo; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 7; i++) {
      g.strokeStyle = vena; g.globalAlpha = r(alfa * 0.4, alfa); g.lineWidth = r(0.5, 1.8);
      g.beginPath(); let x = r(0, w), y = 0; g.moveTo(x, y);
      while (y < h) { const nx = x + r(-35, 35), ny = y + r(25, 60); g.quadraticCurveTo(x + r(-20, 20), (y + ny) / 2, nx, ny); x = nx; y = ny; }
      g.stroke();
    }
    g.globalAlpha = 1;
  });
}
export function texLadrillo(base, junta) {
  return lienzo(256, 256, (g, w, h) => {
    g.fillStyle = junta; g.fillRect(0, 0, w, h);
    const fh = 32, fw = 64;
    for (let y = 0, f = 0; y < h; y += fh, f++) for (let x = (f % 2) * -fw / 2; x < w; x += fw) {
      const l = r(-12, 12); g.fillStyle = shade(base, l); g.fillRect(x + 2, y + 2, fw - 4, fh - 4);
      g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x + 2, y + fh - 6, fw - 4, 4);
    }
  });
}
function shade(hex, d) { const n = parseInt(hex.slice(1), 16); const c = (v) => Math.max(0, Math.min(255, v + d)); return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`; }

// ---------- Materiales por facción ----------
const cacheMat = {};
export function materialesReino(color) {
  if (cacheMat[color]) return cacheMat[color];
  const b = color === 'w';
  const M = {
    principal: new THREE.MeshPhysicalMaterial(b
      ? { color: 0xe9dcc2, map: vetas('#ffffff', '#c9b48a', 0.35), roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.18, sheen: 0.2 }
      : { color: 0x16130f, map: vetas('#ffffff', '#6b5530', 0.5), roughness: 0.16, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06 }),
    oro: new THREE.MeshPhysicalMaterial({ color: 0xd6a64a, metalness: 1, roughness: 0.24, clearcoat: 0.4 }),
    armadura: new THREE.MeshStandardMaterial(b ? { color: 0xdedad2, metalness: 0.9, roughness: 0.3 } : { color: 0x2b2a2e, metalness: 0.85, roughness: 0.32 }),
    tela: new THREE.MeshStandardMaterial({ color: b ? 0x245ba0 : 0x8e1520, roughness: 0.65, side: THREE.DoubleSide }),
    capa: new THREE.MeshPhysicalMaterial(b ? { color: 0xe6dac0, map: vetas('#ffffff', '#c9b48a', 0.3), roughness: 0.45, sheen: 0.6, sheenColor: 0x9fb8e0, side: THREE.DoubleSide } : { color: 0x7a1019, roughness: 0.55, sheen: 0.5, sheenColor: 0xff6a5a, side: THREE.DoubleSide }),
    piel: new THREE.MeshStandardMaterial({ color: b ? 0xf7f1e6 : 0x2a2520, roughness: 0.95 }), // armiño del rey
    sombra: new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1 }),
    gema: new THREE.MeshStandardMaterial({ color: b ? 0x7cc4ff : 0xff4a3a, emissive: b ? 0x3a9bff : 0xff2a1a, emissiveIntensity: 1.6, roughness: 0.2 }),
    luz: new THREE.MeshStandardMaterial({ color: 0xffc56b, emissive: 0xffa53a, emissiveIntensity: 1.8 }),
    piedra: new THREE.MeshStandardMaterial({ map: b ? texLadrillo('#e6dccb', '#b9ad98') : texLadrillo('#2c2824', '#14110f'), roughness: 0.85 }),
    energia: new THREE.MeshBasicMaterial({ color: REINOS[color].energia, toneMapped: false }),
  };
  M.piedra.map.repeat.set(2, 1.2);
  return (cacheMat[color] = M);
}

// ---------- Ayudas de modelado ----------
const torno = (p, seg = 36) => new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), seg);
function m(g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; }
const PED = 0.78; // escala del pedestal (más bajo y angosto, para que luzca la figura)
const Y0 = 0.27 * PED; // altura de la cara superior del pedestal

function pedestal(g0, M, emblema) {
  const g = new THREE.Group(); g.scale.set(0.86, PED, 0.86); g0.add(g);
  m(g, torno([[0, 0], [0.37, 0], [0.38, 0.018], [0.37, 0.045], [0.34, 0.052], [0, 0.052]]), M.oro);
  m(g, torno([[0, 0.05], [0.335, 0.05], [0.338, 0.07], [0.315, 0.2], [0.3, 0.225], [0, 0.225]]), M.principal);
  m(g, new THREE.TorusGeometry(0.334, 0.012, 8, 48), M.oro, 0, 0.075, 0, Math.PI / 2);
  m(g, new THREE.TorusGeometry(0.302, 0.011, 8, 48), M.oro, 0, 0.214, 0, Math.PI / 2);
  m(g, torno([[0, 0.222], [0.3, 0.222], [0.312, 0.24], [0.285, Y0], [0, Y0]]), M.oro);
  // emblema frontal con laureles
  const e = new THREE.Group(); e.position.set(0, 0.14, 0.316); e.rotation.x = -0.12; g.add(e);
  emblema(e, M);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const h = m(e, new THREE.SphereGeometry(0.018, 8, 6), M.oro, s * (0.05 + i * 0.022), -0.02 + i * 0.012, -0.004 - i * 0.003, 0, 0, s * 0.6);
    h.scale.set(1.6, 0.55, 0.5);
  }
}
const emDisco = (e, M) => m(e, new THREE.CylinderGeometry(0.035, 0.035, 0.012, 20), M.oro, 0, 0, 0, Math.PI / 2);
function emCorona(e, M) { emDisco(e, M); for (const x of [-0.02, 0, 0.02]) m(e, new THREE.ConeGeometry(0.008, 0.03, 4), M.oro, x, 0.035, 0.002); }
function emCruz(e, M) { m(e, new THREE.BoxGeometry(0.012, 0.06, 0.012), M.oro); m(e, new THREE.BoxGeometry(0.038, 0.012, 0.012), M.oro, 0, 0.01, 0); }
function emTorre(e, M) { m(e, new THREE.BoxGeometry(0.03, 0.04, 0.012), M.oro); for (const x of [-0.011, 0.011]) m(e, new THREE.BoxGeometry(0.009, 0.012, 0.012), M.oro, x, 0.025, 0); }
function emLeon(e, M) { emDisco(e, M); m(e, new THREE.SphereGeometry(0.02, 12, 8), M.oro, 0, 0, 0.008); }

function perfilCabeza() { // cabeza de corcel, perfil propio (x adelante, y arriba)
  const s = new THREE.Shape();
  s.moveTo(-0.2, 0); s.lineTo(0.13, 0); s.quadraticCurveTo(0.14, 0.2, 0.26, 0.33); s.lineTo(0.37, 0.43);
  s.quadraticCurveTo(0.4, 0.5, 0.33, 0.56); s.lineTo(0.13, 0.69); s.lineTo(0.07, 0.8); s.lineTo(0.02, 0.88);
  s.lineTo(-0.03, 0.77); s.quadraticCurveTo(-0.2, 0.7, -0.25, 0.45); s.quadraticCurveTo(-0.27, 0.2, -0.2, 0);
  return s;
}
export const formaCabezaCaballo = perfilCabeza;
function escudoForma(a, h) { const s = new THREE.Shape(); s.moveTo(-a, h * 0.5); s.lineTo(a, h * 0.5); s.lineTo(a, -h * 0.05); s.quadraticCurveTo(a * 0.9, -h * 0.35, 0, -h * 0.5); s.quadraticCurveTo(-a * 0.9, -h * 0.35, -a, -h * 0.05); s.closePath(); return s; }
const extruir = (s, prof, bisel = 0.006) => { const gg = new THREE.ExtrudeGeometry(s, { depth: prof, bevelEnabled: true, bevelThickness: bisel, bevelSize: bisel, bevelSegments: 2, curveSegments: 10 }); gg.translate(0, 0, -prof / 2); return gg; };
function capaTrasera(g, M, rArriba, rAbajo, alto, y) {
  m(g, new THREE.CylinderGeometry(rArriba, rAbajo, alto, 20, 1, true, Math.PI - 1.15, 2.3), M.capa, 0, y, -0.01);
  m(g, new THREE.TorusGeometry(rAbajo * 0.98, 0.008, 6, 20, 2.3), M.oro, 0, y - alto / 2 + 0.005, -0.01, Math.PI / 2, 0, Math.PI / 2 - 1.15 + Math.PI);
  // bordados dorados en la espalda: dos franjas y un medallón
  const incl = Math.atan2(rAbajo - rArriba, alto), rm = (rArriba + rAbajo) / 2 + 0.006;
  for (const off of [-0.55, 0, 0.55]) {
    const th = Math.PI + off, o = new THREE.Mesh(off ? new THREE.BoxGeometry(0.014, alto * 0.92, 0.006) : new THREE.CylinderGeometry(0.035, 0.035, 0.008, 16), M.oro);
    o.rotation.order = 'YXZ'; o.rotation.set(off ? -incl : Math.PI / 2 - incl, th, 0);
    const rr = off ? rm : rArriba + (rAbajo - rArriba) * 0.35 + 0.008;
    o.position.set(Math.sin(th) * rr, off ? y : y + alto * 0.15, Math.cos(th) * rr - 0.01); g.add(o);
  }
}

// ---------- Figuras ----------
function peon(M) {
  const g = new THREE.Group(); pedestal(g, M, emDisco);
  for (const x of [-0.045, 0.045]) m(g, new THREE.CylinderGeometry(0.03, 0.036, 0.16, 10), M.armadura, x, Y0 + 0.08, 0);
  m(g, torno([[0, 0], [0.11, 0], [0.1, 0.07], [0.08, 0.17], [0.07, 0.2], [0, 0.2]]), M.principal).position.y = Y0 + 0.13;
  m(g, new THREE.CylinderGeometry(0.075, 0.085, 0.13, 14), M.armadura, 0, Y0 + 0.27, 0);
  for (const s of [-1, 1]) m(g, new THREE.SphereGeometry(0.042, 12, 10), M.armadura, s * 0.09, Y0 + 0.32, 0);
  capaTrasera(g, M, 0.085, 0.13, 0.27, Y0 + 0.2);
  m(g, new THREE.SphereGeometry(0.066, 18, 14), M.armadura, 0, Y0 + 0.41, 0);
  m(g, new THREE.BoxGeometry(0.09, 0.012, 0.03), M.sombra, 0, Y0 + 0.41, 0.055);
  const pen = m(g, new THREE.SphereGeometry(0.045, 12, 10), M.tela, 0, Y0 + 0.5, -0.02, -0.5); pen.scale.set(0.45, 1, 1.6);
  const esc = new THREE.Group(); esc.position.set(-0.07, Y0 + 0.25, 0.11); esc.rotation.y = 0.35; g.add(esc);
  m(esc, extruir(escudoForma(0.085, 0.2), 0.018), M.oro);
  m(esc, extruir(escudoForma(0.07, 0.17), 0.02), M.tela, 0, 0.004, 0.006);
  m(esc, new THREE.SphereGeometry(0.022, 10, 8), M.oro, 0, 0.01, 0.02);
  m(g, new THREE.CylinderGeometry(0.009, 0.009, 0.66, 8), M.oro, 0.11, Y0 + 0.3, 0.03);
  m(g, new THREE.ConeGeometry(0.022, 0.07, 6), M.armadura, 0.11, Y0 + 0.66, 0.03);
  return g;
}

function torre(M) {
  const g = new THREE.Group(); pedestal(g, M, emTorre);
  m(g, new THREE.CylinderGeometry(0.205, 0.25, 0.54, 12), M.piedra, 0, Y0 + 0.27, 0);
  m(g, new THREE.CylinderGeometry(0.252, 0.256, 0.035, 12), M.oro, 0, Y0 + 0.03, 0);
  m(g, new THREE.CylinderGeometry(0.212, 0.212, 0.028, 12), M.oro, 0, Y0 + 0.5, 0);
  m(g, new THREE.CylinderGeometry(0.255, 0.21, 0.07, 12), M.piedra, 0, Y0 + 0.55, 0);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; m(g, new THREE.BoxGeometry(0.085, 0.09, 0.06), M.piedra, Math.sin(a) * 0.225, Y0 + 0.63, Math.cos(a) * 0.225, 0, a); }
  // ventanas encendidas y puerta
  for (const [x, y, z, ry] of [[0.11, 0.42, 0.19, 0.5], [-0.2, 0.3, 0.07, -1.25], [0.21, 0.22, -0.05, 1.8], [-0.08, 0.5, -0.19, 3.5]]) m(g, new THREE.BoxGeometry(0.035, 0.06, 0.02), M.luz, x, Y0 + y, z, 0, ry);
  m(g, new THREE.BoxGeometry(0.07, 0.1, 0.02), M.luz, 0, Y0 + 0.08, 0.243, -0.08);
  m(g, new THREE.TorusGeometry(0.035, 0.01, 6, 12, Math.PI), M.oro, 0, Y0 + 0.13, 0.246, -0.08);
  // estandarte
  const est = new THREE.Group(); est.position.set(0, Y0 + 0.3, 0.232); est.rotation.x = -0.07; g.add(est);
  const s = new THREE.Shape(); s.moveTo(-0.06, 0.1); s.lineTo(0.06, 0.1); s.lineTo(0.06, -0.08); s.lineTo(0, -0.12); s.lineTo(-0.06, -0.08); s.closePath();
  m(est, extruir(s, 0.008, 0.003), M.tela);
  m(est, new THREE.BoxGeometry(0.15, 0.012, 0.012), M.oro, 0, 0.105, 0);
  m(est, new THREE.SphereGeometry(0.02, 10, 8), M.oro, 0, 0.01, 0.01);
  return g;
}

function alfil(M) {
  const g = new THREE.Group(); pedestal(g, M, emCruz);
  m(g, torno([[0, 0], [0.19, 0], [0.165, 0.08], [0.12, 0.28], [0.1, 0.42], [0.08, 0.5], [0, 0.51]]), M.principal).position.y = Y0;
  m(g, new THREE.TorusGeometry(0.188, 0.011, 8, 40), M.oro, 0, Y0 + 0.012, 0, Math.PI / 2);
  m(g, new THREE.TorusGeometry(0.115, 0.012, 8, 32), M.oro, 0, Y0 + 0.3, 0, Math.PI / 2);
  m(g, new THREE.BoxGeometry(0.03, 0.27, 0.012), M.oro, 0, Y0 + 0.15, 0.155, -0.16);
  m(g, new THREE.CylinderGeometry(0.075, 0.15, 0.13, 20), M.principal, 0, Y0 + 0.5, 0);
  for (const s of [-1, 1]) m(g, new THREE.CylinderGeometry(0.035, 0.05, 0.2, 10), M.principal, s * 0.12, Y0 + 0.4, 0.04, 0.5, 0, s * 0.35);
  m(g, new THREE.SphereGeometry(0.085, 18, 14), M.principal, 0, Y0 + 0.6, -0.005);
  m(g, new THREE.ConeGeometry(0.07, 0.14, 16), M.principal, 0, Y0 + 0.7, -0.03, -0.35);
  m(g, new THREE.SphereGeometry(0.058, 14, 10), M.sombra, 0, Y0 + 0.585, 0.04);
  m(g, new THREE.TorusGeometry(0.072, 0.01, 6, 24, Math.PI * 1.2), M.oro, 0, Y0 + 0.6, 0.02, 0, 0, -Math.PI * 0.1);
  // báculo con cruz y gema
  m(g, new THREE.CylinderGeometry(0.011, 0.011, 0.8, 8), M.oro, 0.16, Y0 + 0.36, 0.07);
  m(g, new THREE.BoxGeometry(0.018, 0.13, 0.018), M.oro, 0.16, Y0 + 0.8, 0.07);
  m(g, new THREE.BoxGeometry(0.09, 0.018, 0.018), M.oro, 0.16, Y0 + 0.81, 0.07);
  const orbe = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 10), M.gema); orbe.position.set(0.16, Y0 + 0.81, 0.085); orbe.userData.aparte = true; g.add(orbe);
  g.userData.punta = orbe;
  return g;
}

function caballo(M) {
  const g = new THREE.Group(); pedestal(g, M, emLeon);
  const cu = new THREE.Group(); cu.position.y = Y0; g.add(cu);
  // corcel encabritado
  const cuerpo = m(cu, new THREE.CapsuleGeometry(0.075, 0.2, 6, 14), M.principal, 0, 0.25, -0.02, 1.0); cuerpo.scale.set(1, 1, 1.05);
  for (const x of [-0.05, 0.05]) { m(cu, new THREE.CylinderGeometry(0.025, 0.03, 0.22, 8), M.principal, x, 0.1, -0.08, -0.15); m(cu, new THREE.CylinderGeometry(0.03, 0.03, 0.025, 10), M.oro, x, 0.01, -0.06); }
  for (const x of [-0.045, 0.045]) { m(cu, new THREE.CylinderGeometry(0.022, 0.025, 0.17, 8), M.principal, x, 0.3, 0.14, -1.1); m(cu, new THREE.CylinderGeometry(0.026, 0.026, 0.025, 10), M.oro, x, 0.34, 0.22, -1.1); }
  const cola = m(cu, new THREE.ConeGeometry(0.04, 0.22, 8), M.principal, 0, 0.14, -0.17, -2.6);
  cola.scale.set(1, 1, 0.6);
  const cab = new THREE.Group(); cab.position.set(0, 0.24, 0.06); cab.rotation.y = -Math.PI / 2; cab.scale.setScalar(0.48); cu.add(cab);
  m(cab, extruir(perfilCabeza(), 0.2, 0.03), M.principal);
  m(cab, new THREE.BoxGeometry(0.22, 0.05, 0.24), M.oro, 0.2, 0.56, 0, 0, 0, -0.6);
  for (const z of [-0.13, 0.13]) m(cab, new THREE.SphereGeometry(0.03, 8, 6), M.gema, 0.2, 0.58, z);
  for (let i = 0; i < 6; i++) { const t = i / 5; m(cab, new THREE.ConeGeometry(0.05, 0.18, 6), M.principal, -0.07 - t * 0.2, 0.8 - t * 0.5, 0, 0, 0, 0.9 + t * 0.5); }
  // gualdrapa
  m(cu, new THREE.BoxGeometry(0.17, 0.09, 0.2), M.tela, 0, 0.27, -0.04, 1.0);
  m(cu, new THREE.BoxGeometry(0.175, 0.015, 0.205), M.oro, 0, 0.225, -0.06, 1.0);
  // jinete con espada en alto
  m(cu, new THREE.CylinderGeometry(0.045, 0.055, 0.15, 12), M.armadura, 0, 0.42, -0.09, -0.15);
  m(cu, new THREE.SphereGeometry(0.045, 14, 10), M.armadura, 0, 0.53, -0.07);
  m(cu, new THREE.BoxGeometry(0.06, 0.01, 0.02), M.sombra, 0, 0.53, -0.03);
  const pen = m(cu, new THREE.SphereGeometry(0.035, 10, 8), M.tela, 0, 0.6, -0.1, -0.6); pen.scale.set(0.45, 1, 1.7);
  capaTrasera(cu, M, 0.05, 0.1, 0.18, 0.39);
  m(cu, new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8), M.armadura, 0.07, 0.5, -0.06, 0.4, 0, -0.5);
  m(cu, new THREE.BoxGeometry(0.018, 0.3, 0.008), M.armadura, 0.11, 0.69, 0.02, 0.5);
  m(cu, new THREE.BoxGeometry(0.07, 0.014, 0.014), M.oro, 0.11, 0.55, -0.04, 0.5);
  return g;
}

function reina(M) {
  const g = new THREE.Group(); pedestal(g, M, emCorona);
  m(g, torno([[0, 0], [0.24, 0], [0.215, 0.06], [0.16, 0.2], [0.11, 0.36], [0.09, 0.46], [0, 0.47]]), M.principal).position.y = Y0;
  m(g, new THREE.TorusGeometry(0.238, 0.012, 8, 44), M.oro, 0, Y0 + 0.012, 0, Math.PI / 2);
  m(g, new THREE.TorusGeometry(0.16, 0.009, 8, 40), M.oro, 0, Y0 + 0.2, 0, Math.PI / 2);
  m(g, new THREE.BoxGeometry(0.03, 0.33, 0.012), M.oro, 0, Y0 + 0.18, 0.19, -0.27);
  capaTrasera(g, M, 0.1, 0.25, 0.52, Y0 + 0.26);
  m(g, new THREE.CylinderGeometry(0.065, 0.088, 0.13, 16), M.principal, 0, Y0 + 0.52, 0);
  m(g, new THREE.TorusGeometry(0.09, 0.012, 8, 28), M.oro, 0, Y0 + 0.46, 0, Math.PI / 2);
  for (const s of [-1, 1]) m(g, new THREE.SphereGeometry(0.035, 10, 8), M.principal, s * 0.085, Y0 + 0.57, 0);
  m(g, new THREE.CylinderGeometry(0.022, 0.026, 0.17, 8), M.principal, 0.11, Y0 + 0.5, 0.03, 0.3, 0, 0.2);
  m(g, new THREE.CylinderGeometry(0.022, 0.026, 0.15, 8), M.principal, -0.1, Y0 + 0.5, 0.03, 0.2, 0, -0.25);
  m(g, new THREE.CylinderGeometry(0.025, 0.03, 0.05, 10), M.principal, 0, Y0 + 0.61, 0);
  m(g, new THREE.SphereGeometry(0.062, 18, 14), M.principal, 0, Y0 + 0.67, 0.005);
  m(g, new THREE.SphereGeometry(0.068, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), M.principal, 0, Y0 + 0.68, -0.012);
  m(g, new THREE.CylinderGeometry(0.05, 0.07, 0.22, 14, 1, true, Math.PI - 1.2, 2.4), M.principal, 0, Y0 + 0.57, -0.02);
  // corona
  m(g, new THREE.CylinderGeometry(0.052, 0.05, 0.03, 16), M.oro, 0, Y0 + 0.735, 0);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; m(g, new THREE.ConeGeometry(0.01, 0.05, 4), M.oro, Math.sin(a) * 0.05, Y0 + 0.77, Math.cos(a) * 0.05); }
  m(g, new THREE.OctahedronGeometry(0.018), M.gema, 0, Y0 + 0.74, 0.052);
  // cetro con gema
  m(g, new THREE.CylinderGeometry(0.009, 0.009, 0.62, 8), M.oro, 0.14, Y0 + 0.38, 0.06);
  m(g, new THREE.OctahedronGeometry(0.03), M.gema, 0.14, Y0 + 0.72, 0.06);
  m(g, new THREE.TorusGeometry(0.03, 0.006, 6, 16), M.oro, 0.14, Y0 + 0.72, 0.06);
  // espada de energía (aparece al atacar)
  const espada = new THREE.Group(); espada.position.set(0.14, Y0 + 0.45, 0.06); espada.userData.aparte = true;
  const hoja = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.55, 0.012), M.energia); hoja.position.y = 0.06; hoja.scale.y = 0.001;
  espada.add(hoja); espada.userData.hoja = hoja; g.add(espada); g.userData.espada = espada;
  return g;
}

function rey(M) {
  const g = new THREE.Group(); pedestal(g, M, emLeon);
  m(g, torno([[0, 0], [0.25, 0], [0.23, 0.08], [0.17, 0.3], [0.14, 0.46], [0, 0.47]]), M.principal).position.y = Y0;
  m(g, new THREE.TorusGeometry(0.248, 0.012, 8, 44), M.oro, 0, Y0 + 0.012, 0, Math.PI / 2);
  for (const x of [-0.09, 0.09]) m(g, new THREE.BoxGeometry(0.025, 0.36, 0.012), M.oro, x, Y0 + 0.2, 0.17, -0.18);
  capaTrasera(g, M, 0.15, 0.27, 0.56, Y0 + 0.28);
  m(g, new THREE.CylinderGeometry(0.12, 0.14, 0.17, 16), M.armadura, 0, Y0 + 0.45, 0);
  const piel = m(g, new THREE.TorusGeometry(0.11, 0.045, 10, 28), M.piel, 0, Y0 + 0.54, -0.005, Math.PI / 2); piel.scale.z = 0.9;
  for (const s of [-1, 1]) m(g, new THREE.SphereGeometry(0.05, 12, 10), M.armadura, s * 0.13, Y0 + 0.53, 0);
  m(g, new THREE.SphereGeometry(0.066, 18, 14), M.principal, 0, Y0 + 0.64, 0);
  m(g, new THREE.ConeGeometry(0.045, 0.09, 12), M.principal, 0, Y0 + 0.585, 0.035, Math.PI + 0.35);
  // espada al frente, manos sobre el pomo
  m(g, new THREE.BoxGeometry(0.026, 0.34, 0.01), M.armadura, 0, Y0 + 0.24, 0.2, -0.1);
  m(g, new THREE.BoxGeometry(0.11, 0.022, 0.022), M.oro, 0, Y0 + 0.42, 0.18);
  m(g, new THREE.CylinderGeometry(0.012, 0.012, 0.06, 8), M.oro, 0, Y0 + 0.46, 0.18);
  for (const s of [-1, 1]) m(g, new THREE.SphereGeometry(0.03, 10, 8), M.armadura, s * 0.025, Y0 + 0.47, 0.17);
  // corona con cruz
  const emblema = M.gema.clone();
  m(g, new THREE.CylinderGeometry(0.062, 0.058, 0.045, 18), M.oro, 0, Y0 + 0.71, 0);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; m(g, new THREE.ConeGeometry(0.013, 0.05, 4), M.oro, Math.sin(a) * 0.058, Y0 + 0.755, Math.cos(a) * 0.058); }
  m(g, new THREE.SphereGeometry(0.04, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.tela, 0, Y0 + 0.73, 0);
  m(g, new THREE.BoxGeometry(0.016, 0.08, 0.016), M.oro, 0, Y0 + 0.81, 0);
  m(g, new THREE.BoxGeometry(0.05, 0.016, 0.016), M.oro, 0, Y0 + 0.82, 0);
  m(g, new THREE.OctahedronGeometry(0.016), emblema, 0, Y0 + 0.715, 0.062);
  g.userData.emblema = emblema;
  return g;
}

const FABRICA = { p: peon, r: torre, n: caballo, b: alfil, q: reina, k: rey };

// Une las mallas de cada material en una sola (muchas menos llamadas de dibujo: mejor rendimiento en celulares).
function fusionar(g) {
  g.updateMatrixWorld(true);
  const porMat = new Map(), quitar = [];
  g.traverse((o) => {
    if (!o.isMesh) return;
    let p = o, aparte = false; while (p && p !== g) { if (p.userData.aparte) aparte = true; p = p.parent; }
    if (aparte) return;
    let geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (geo.index) geo = geo.toNonIndexed();
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    if (!geo.attributes.uv) return;
    (porMat.get(o.material) || porMat.set(o.material, []).get(o.material)).push(geo);
    quitar.push(o);
  });
  for (const o of quitar) o.parent.remove(o);
  for (const [mat, geos] of porMat) {
    const malla = new THREE.Mesh(mergeGeometries(geos), mat); malla.castShadow = malla.receiveShadow = true; g.add(malla);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// Escala la figura a su altura objetivo para que el rey sea el más alto y el peón el más bajo.
function normalizar(g, tipo) {
  const caja = new THREE.Box3().setFromObject(g), alto = caja.max.y - caja.min.y;
  const k = ALTURA[tipo] / alto; g.scale.setScalar(k);
  return g;
}

// ---------- Modelos .glb opcionales ----------
const modelosGlb = {};
export async function cargarModelos(alAvanzar) {
  let lista = {};
  try { const rr = await fetch('modelos/modelos.json', { cache: 'no-store' }); if (rr.ok) lista = (await rr.json()).piezas || {}; } catch (e) {}
  const nombres = Object.keys(lista); if (!nombres.length) return 0;
  const loader = new GLTFLoader(); let n = 0;
  await Promise.all(nombres.map(async (k) => {
    try { const gltf = await loader.loadAsync('modelos/' + lista[k]); modelosGlb[k] = gltf.scene; n++; alAvanzar?.(n / nombres.length); }
    catch (e) { console.warn('No se pudo cargar el modelo', k, e); }
  }));
  return n;
}
function desdeGlb(tipo, color) {
  const fuente = modelosGlb[REINOS[color].id + '-' + NOMBRE_PIEZA[tipo]]; if (!fuente) return null;
  const g = new THREE.Group(), mm = fuente.clone(true);
  const caja = new THREE.Box3().setFromObject(mm), tam = caja.getSize(new THREE.Vector3());
  const k = ALTURA[tipo] / (tam.y || 1); mm.scale.setScalar(k);
  const c = caja.getCenter(new THREE.Vector3());
  mm.position.set(-c.x * k, -caja.min.y * k, -c.z * k);
  mm.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  g.add(mm); return g;
}

const plantillas = {};
// Las referencias (orbe del alfil, espada de la reina) se guardan aparte: userData se copia con JSON al clonar.
function rutaDe(raiz, obj) { const ruta = []; let p = obj; while (p && p !== raiz) { ruta.unshift(p.parent.children.indexOf(p)); p = p.parent; } return ruta; }
const seguir = (raiz, ruta) => ruta.reduce((c, i) => c.children[i], raiz);
export function crearPieza(tipo, color) {
  let g = desdeGlb(tipo, color);
  if (!g) {
    const k = tipo + color;
    if (!plantillas[k]) {
      const raw = FABRICA[tipo](materialesReino(color));
      const { punta, espada, emblema } = raw.userData;
      delete raw.userData.punta; delete raw.userData.espada; delete raw.userData.emblema;
      if (espada) delete espada.userData.hoja;
      normalizar(fusionar(raw), tipo); // las rutas se calculan después de unir, porque cambian los hijos
      plantillas[k] = { g: raw, punta: punta && rutaDe(raw, punta), espada: espada && rutaDe(raw, espada), emblema };
    }
    const pl = plantillas[k];
    g = pl.g.clone(true);
    if (pl.punta) g.userData.punta = seguir(g, pl.punta);
    if (pl.espada) { const e = seguir(g, pl.espada); e.userData.hoja = e.children[0]; g.userData.espada = e; }
    g.userData.emblema = pl.emblema;
  }
  g.userData.tipo = tipo; g.userData.color = color;
  g.userData.frente = color === 'w' ? Math.PI : 0;
  g.rotation.y = g.userData.frente;
  return g;
}
