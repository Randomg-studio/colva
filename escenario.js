// COLVA — Escenario (salón oscuro de mármol y oro) y los dos tableros: «Neón azul» y «Fortaleza».
import * as THREE from 'three';
import { texLadrillo, formaCabezaCaballo } from './piezas.js?v=4';

const V3 = THREE.Vector3;
const rnd = (a, b) => a + Math.random() * (b - a);
export const posCasilla = (c) => new V3(c.charCodeAt(0) - 97 - 3.5, 0, 4.5 - (+c[1]));
export const SUELO_Y = -0.66;

function lienzo(w, h, dibujar, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
export const puntoTex = lienzo(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
function marmol(fondo, vena, brillo, n = 7, rep) {
  return lienzo(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, fondo[0]); gr.addColorStop(1, fondo[1]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${brillo},${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    for (let i = 0; i < n; i++) {
      g.strokeStyle = vena; g.globalAlpha = rnd(0.25, 0.75); g.lineWidth = rnd(0.5, 2);
      g.beginPath(); let x = rnd(-30, w), y = rnd(-30, 0); g.moveTo(x, y);
      for (let k = 0; k < 7; k++) { const nx = x + rnd(-30, 70), ny = y + rnd(25, 60); g.bezierCurveTo(x + rnd(-25, 25), y + rnd(0, 30), nx + rnd(-25, 25), ny - rnd(0, 30), nx, ny);
        if (Math.random() < 0.3) { g.moveTo(nx, ny); g.lineTo(nx + rnd(-30, 30), ny + rnd(10, 30)); g.moveTo(nx, ny); } x = nx; y = ny; }
      g.stroke();
    }
    g.globalAlpha = 1;
  }, rep);
}
function textoTex(txt, color) { return lienzo(64, 64, (g) => { g.font = '700 38px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(txt, 32, 34); }); }
function dibujarCaballo(g, cx, cy, esc, color) {
  const pts = formaCabezaCaballo().getPoints(12);
  g.fillStyle = color; g.beginPath();
  pts.forEach((p, i) => { const x = cx + (p.x + 0.0) * esc, y = cy - (p.y - 0.44) * esc; i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.closePath(); g.fill();
}
function estandarteTex() {
  return lienzo(128, 256, (g, w, h) => {
    g.fillStyle = '#245BA0'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * 0.82); g.lineTo(w / 2, h); g.lineTo(0, h * 0.82); g.closePath(); g.fill();
    g.strokeStyle = '#D6A64A'; g.lineWidth = 8; g.stroke();
    dibujarCaballo(g, w / 2, h * 0.42, 110, '#F5D77B');
  });
}

// ---------- Entorno: salón oscuro ----------
export function crearEntorno(scene, animables) {
  scene.fog = new THREE.Fog(0x0b0a09, 26, 95);
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP;
      void main(){
        vec3 c = mix(vec3(0.075,0.06,0.045), vec3(0.025,0.022,0.024), smoothstep(-0.05, 0.6, vP.y));
        c += vec3(0.05,0.12,0.3) * pow(max(dot(vP, normalize(vec3(-0.8,0.15,-0.5))), 0.0), 6.0);
        c += vec3(0.32,0.2,0.06) * pow(max(dot(vP, normalize(vec3(0.8,0.35,-0.3))), 0.0), 8.0);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  scene.add(cielo);
  // Suelo de mármol negro con vetas doradas
  const ts = marmol(['#0d0b0a', '#12100e'], '#3d2e17', '255,220,160', 9, [10, 10]);
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshPhysicalMaterial({ map: ts, roughness: 0.42, metalness: 0.1, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.25 }));
  suelo.rotation.x = -Math.PI / 2; suelo.position.y = SUELO_Y; suelo.receiveShadow = true; scene.add(suelo);
  // Columnas del salón
  const matCol = new THREE.MeshStandardMaterial({ color: 0x1a1714, roughness: 0.4, metalness: 0.2 });
  const matOroCol = new THREE.MeshStandardMaterial({ color: 0xb8893a, roughness: 0.35, metalness: 1 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.13, rr = 24;
    const g = new THREE.Group(); g.position.set(Math.cos(a) * rr, SUELO_Y, Math.sin(a) * rr); scene.add(g);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.95, 24, 18), matCol); c.position.y = 12; g.add(c);
    for (const y of [0.4, 23.6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 2.4), matCol); b.position.y = y; g.add(b); }
    for (const y of [0.9, 23.1]) { const o = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.08, 8, 28), matOroCol); o.rotation.x = Math.PI / 2; o.position.y = y; g.add(o); }
  }
  // Haces de luz azul y dorada
  const haz = lienzo(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const gx = g.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, 'rgba(0,0,0,1)'); gx.addColorStop(0.5, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = gx; g.fillRect(0, 0, w, h); });
  for (const [x, z, color, op, rz] of [[-16, -12, 0x2f6bff, 0.06, 0.35], [-10, -18, 0x2f6bff, 0.045, 0.25], [15, -14, 0xffb347, 0.04, -0.3], [18, 8, 0xffb347, 0.03, -0.25]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(4, 30), new THREE.MeshBasicMaterial({ map: haz, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    p.position.set(x, 10, z); p.rotation.set(0, Math.atan2(-x, -z), rz); scene.add(p);
  }
  // Polvo dorado flotante
  const n = 260, gp = new THREE.BufferGeometry(), pp = new Float32Array(n * 3), base = [];
  for (let i = 0; i < n; i++) { const v = [rnd(-18, 18), rnd(-0.5, 9), rnd(-18, 18)]; pp.set(v, i * 3); base.push(v); }
  gp.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const mp = new THREE.PointsMaterial({ color: 0xffd27a, size: 0.09, map: puntoTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 });
  scene.add(new THREE.Points(gp, mp));
  let t = 0;
  animables.push((dt) => { t += dt; for (let i = 0; i < n; i++) { pp[i * 3] = base[i][0] + Math.sin(t * 0.2 + i) * 0.5; pp[i * 3 + 1] = base[i][1] + Math.sin(t * 0.3 + i * 1.3) * 0.4; } gp.attributes.position.needsUpdate = true; });
}

// ---------- Tableros ----------
let texCasillas = null;
function materialesCasillas() {
  if (texCasillas) return texCasillas;
  const claras = [0, 1, 2, 3].map(() => marmol(['#f1e5c8', '#e6d5b0'], '#b98a3a', '255,250,235', 6));
  const oscuras = [0, 1, 2, 3].map(() => marmol(['#141110', '#0c0a09'], '#9a7330', '255,210,140', 6));
  texCasillas = {
    clara: claras.map((map) => new THREE.MeshPhysicalMaterial({ map, color: 0xdcd0b6, roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.25 })),
    oscura: oscuras.map((map) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.15, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 })),
  };
  return texCasillas;
}
const oro = () => new THREE.MeshPhysicalMaterial({ color: 0xd6a64a, metalness: 1, roughness: 0.22, clearcoat: 0.5 });
const brillo = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
function caja(g, w, h, d, mat, x, y, z, ry = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m); return m; }
function porLados(fn) { for (const [ang, sx, sz] of [[0, 0, 1], [Math.PI, 0, -1], [Math.PI / 2, 1, 0], [-Math.PI / 2, -1, 0]]) fn(ang, sx, sz); }
const ANCHO_MARCO = 0.78, BORDE = 4.0, AFUERA = BORDE + ANCHO_MARCO;

function escudo(matOro, matFondo, laureles) {
  const g = new THREE.Group();
  const forma = (a, h) => { const s = new THREE.Shape(); s.moveTo(-a, h * 0.5); s.quadraticCurveTo(0, h * 0.62, a, h * 0.5); s.lineTo(a, 0); s.quadraticCurveTo(a * 0.85, -h * 0.35, 0, -h * 0.5); s.quadraticCurveTo(-a * 0.85, -h * 0.35, -a, 0); s.closePath(); return s; };
  const ex = (s, d) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
  g.add(new THREE.Mesh(ex(forma(0.28, 0.42), 0.06), matOro));
  const f = new THREE.Mesh(ex(forma(0.22, 0.34), 0.06), matFondo); f.position.z = 0.03; g.add(f);
  const cab = new THREE.Mesh(new THREE.ExtrudeGeometry(formaCabezaCaballo(), { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 2 }), matOro);
  cab.scale.setScalar(0.34); cab.position.set(0.01, -0.15, 0.1); g.add(cab);
  if (laureles) {
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
      const a = -0.9 + i * 0.32, h = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), matOro);
      h.scale.set(1.8, 0.6, 0.4); h.position.set(s * (0.36 + Math.cos(a) * 0.18 + i * 0.03), -0.12 + i * 0.05, 0.04); h.rotation.z = s * (0.5 + i * 0.12); g.add(h);
    }
  } else {
    for (const s of [-1, 1]) { // alas
      const w = new THREE.Shape(); w.moveTo(0, 0.05); w.lineTo(0.55, 0.12); w.lineTo(0.5, 0.04); w.lineTo(0.75, 0.02); w.lineTo(0.62, -0.04); w.lineTo(0.85, -0.1); w.lineTo(0, -0.08); w.closePath();
      const ala = new THREE.Mesh(new THREE.ExtrudeGeometry(w, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1 }), matOro);
      ala.position.set(s * 0.24, 0.04, 0.0); ala.scale.x = s; g.add(ala);
    }
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function crearTablero(tema, anim) {
  const g = new THREE.Group(), casillas = [];
  const M = materialesCasillas(), geo = new THREE.BoxGeometry(1, 0.14, 1);
  for (let rr = 1; rr <= 8; rr++) for (let f = 0; f < 8; f++) {
    const c = String.fromCharCode(97 + f) + rr, clara = (f + rr) % 2 === 1;
    const m = new THREE.Mesh(geo, (clara ? M.clara : M.oscura)[(f * 5 + rr * 3) % 4]);
    m.position.copy(posCasilla(c)).setY(-0.07); m.receiveShadow = true; m.userData.casilla = c;
    g.add(m); casillas.push(m);
  }
  const mOro = oro();
  const fortaleza = tema === 'fortaleza';
  const matMarco = fortaleza
    ? new THREE.MeshPhysicalMaterial({ map: marmol(['#1d1916', '#121010'], '#7a5a28', '255,220,160', 8, [3, 0.4]), roughness: 0.3, clearcoat: 0.8 })
    : new THREE.MeshPhysicalMaterial({ color: 0x0d0c0b, roughness: 0.18, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
  const luzBorde = brillo(fortaleza ? 0xffa63a : 0x2f8bff);
  const L = BORDE * 2 + ANCHO_MARCO * 2;
  porLados((ry, sx, sz) => {
    const cx = sx * (BORDE + ANCHO_MARCO / 2), cz = sz * (BORDE + ANCHO_MARCO / 2), largo = sx ? L : L;
    caja(g, largo, 0.5, ANCHO_MARCO, matMarco, cx, -0.23, cz, ry);
    caja(g, BORDE * 2 + 0.16, 0.05, 0.07, mOro, sx * (BORDE + 0.035), 0.025, sz * (BORDE + 0.035), ry);
    caja(g, largo, 0.04, 0.07, mOro, sx * (AFUERA - 0.04), 0.025, sz * (AFUERA - 0.04), ry);
    caja(g, largo - 0.4, 0.045, 0.02, luzBorde, sx * (AFUERA + 0.005), -0.2, sz * (AFUERA + 0.005), ry);
    caja(g, largo, 0.05, 0.05, mOro, sx * (AFUERA + 0.01), -0.42, sz * (AFUERA + 0.01), ry);
  });
  // Base
  caja(g, L + 0.5, 0.16, L + 0.5, matMarco, 0, -0.56, 0);
  caja(g, L + 0.54, 0.03, L + 0.54, mOro, 0, -0.475, 0);
  // Esquinas
  const piedraTorre = new THREE.MeshStandardMaterial({ map: texLadrillo('#57514a', '#2a2622'), roughness: 0.85 });
  piedraTorre.map.repeat.set(3, 2);
  const ventana = new THREE.MeshStandardMaterial({ color: 0xffc56b, emissive: 0xffa53a, emissiveIntensity: 2 });
  const tEst = estandarteTex(), matEst = new THREE.MeshStandardMaterial({ map: tEst, side: THREE.DoubleSide, roughness: 0.7, transparent: true, alphaTest: 0.1 });
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = sx * (AFUERA - 0.38), z = sz * (AFUERA - 0.38);
    if (fortaleza) {
      const t = new THREE.Group(); t.position.set(x, 0, z); g.add(t);
      const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 1.35, 16), piedraTorre); cuerpo.position.y = 0.02; cuerpo.castShadow = true; t.add(cuerpo);
      for (const y of [-0.55, 0.45]) { const o = new THREE.Mesh(new THREE.TorusGeometry(y < 0 ? 0.59 : 0.52, 0.03, 8, 32), mOro); o.rotation.x = Math.PI / 2; o.position.y = y; t.add(o); }
      const tope = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.52, 0.14, 16), piedraTorre); tope.position.y = 0.75; t.add(tope);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const al = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.12), piedraTorre); al.position.set(Math.sin(a) * 0.52, 0.9, Math.cos(a) * 0.52); al.rotation.y = a; al.castShadow = true; t.add(al); }
      const dentro = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 16), ventana); dentro.position.y = 0.83; dentro.material = brillo(0x3a2208); t.add(dentro);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; const v = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.04), ventana); v.position.set(Math.sin(a) * 0.53, 0.2 + (i % 2) * 0.25, Math.cos(a) * 0.53); v.rotation.y = a; t.add(v); }
      const ang = Math.atan2(sx, sz); // estandarte hacia afuera
      const est = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.84), matEst); est.position.set(Math.sin(ang) * 0.6, 0.05, Math.cos(ang) * 0.6); est.rotation.y = ang; t.add(est);
      const barra = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.04), mOro); barra.position.set(Math.sin(ang) * 0.6, 0.48, Math.cos(ang) * 0.6); barra.rotation.y = ang; t.add(barra);
    } else {
      const e = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.68, 0.62, 8), mOro); e.rotation.y = Math.PI / 8; e.position.set(x, -0.17, z); e.castShadow = true; g.add(e);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 0.14, 8), mOro); cap.rotation.y = Math.PI / 8; cap.position.set(x, 0.21, z); cap.castShadow = true; g.add(cap);
      const ang = Math.atan2(sx, sz);
      for (const d of [-0.5, 0.5]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.03), luzBorde); l.position.set(x + Math.sin(ang + d) * 0.66, -0.17, z + Math.cos(ang + d) * 0.66); l.rotation.y = ang + d; g.add(l); }
    }
  }
  // Escudos al centro de los lados de las blancas y de las negras
  const fondoEsc = new THREE.MeshPhysicalMaterial({ color: fortaleza ? 0x1a1512 : 0x0f2c52, roughness: 0.3, clearcoat: 1, emissive: fortaleza ? 0x000000 : 0x0a2a66, emissiveIntensity: 0.6 });
  for (const sz of [1, -1]) {
    const e = escudo(mOro, fondoEsc, fortaleza); e.position.set(0, -0.2, sz * (AFUERA + 0.04)); e.rotation.y = sz > 0 ? 0 : Math.PI; e.scale.setScalar(0.85); g.add(e);
  }
  // Letras y números sobre el marco
  for (let i = 0; i < 8; i++) for (const [txt, x, z, ry] of [[String.fromCharCode(97 + i), i - 3.5, BORDE + 0.3, 0], [String.fromCharCode(97 + i), i - 3.5, -BORDE - 0.3, Math.PI], [String(i + 1), -BORDE - 0.3, 3.5 - i, 0], [String(i + 1), BORDE + 0.3, 3.5 - i, Math.PI]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: textoTex(txt, '#F5D77B'), transparent: true, depthWrite: false }));
    p.rotation.set(-Math.PI / 2, 0, ry); p.position.set(x, 0.052, z); g.add(p);
  }
  if (anim && !fortaleza) { let t = 0; anim.push((dt) => { t += dt; luzBorde.color.setRGB(0.18 + Math.sin(t * 1.6) * 0.05, 0.55 + Math.sin(t * 1.6) * 0.12, 1); }); }
  if (anim && fortaleza) { let t = 0; anim.push((dt) => { t += dt; ventana.emissiveIntensity = 1.8 + Math.sin(t * 7) * 0.15 + Math.sin(t * 13) * 0.1; }); }
  return { grupo: g, casillas };
}
