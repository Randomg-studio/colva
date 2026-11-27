// COLVA · Ajedrez 3D · by FlexGo Group — Versión 0.2.1
// Reglas: chess.js 1.4.0 (licencia BSD-2). Gráficos: Three.js 0.160 (licencia MIT). IA: motor propio en ia.js.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Chess } from 'chess.js';
import { crearPieza, cargarModelos, REINOS, ALTURA } from './piezas.js?v=4';
import { crearEntorno, crearTablero, posCasilla, puntoTex } from './escenario.js?v=4';

const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const leer = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } };
const V3 = THREE.Vector3;
const PRUEBA = new URLSearchParams(location.search).has('prueba');
const esCelular = matchMedia('(max-width: 760px)').matches || matchMedia('(pointer: coarse)').matches;

// ---------- Ajustes ----------
const AJ = Object.assign({ anim: 'completas', calidad: esCelular ? 'normal' : 'alta', ayudas: true, girar: true, vol: 0.6, tablero: 'neon' }, leer('colva-ajustes', {}));
const guardarAjustes = () => guardar('colva-ajustes', AJ);

// ---------- Escena ----------
const canvas = $('lienzo');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 500);
camera.position.set(0, 10, 10);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.enablePan = false;
controls.minDistance = 7; controls.maxDistance = 32; controls.maxPolarAngle = 1.32; controls.minPolarAngle = 0.15;
controls.enabled = false;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.5, 0.5, 0.86);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const sol = new THREE.DirectionalLight(0xffdcb0, 1.55);
sol.position.set(12, 15, 5); sol.castShadow = true;
Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 });
sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.02;
scene.add(sol);
scene.add(new THREE.HemisphereLight(0xfff0dd, 0x141018, 0.18));
const luzAzul = new THREE.DirectionalLight(0x3f7fff, 1.1); luzAzul.position.set(-10, 5, -8); scene.add(luzAzul);
const luzBorde = new THREE.PointLight(0x2f8bff, 6, 14, 1.6); luzBorde.position.set(0, -0.2, 0); scene.add(luzBorde);
const luzFx = new THREE.PointLight(0xffffff, 0, 6, 2); scene.add(luzFx);

function aplicarCalidad() {
  const pr = AJ.calidad === 'alta' ? Math.min(devicePixelRatio, 2) : AJ.calidad === 'normal' ? Math.min(devicePixelRatio, 1.5) : 1;
  renderer.setPixelRatio(pr);
  renderer.shadowMap.enabled = AJ.calidad !== 'baja';
  sol.shadow.mapSize.set(AJ.calidad === 'alta' ? 2048 : 1024, AJ.calidad === 'alta' ? 2048 : 1024);
  if (sol.shadow.map) { sol.shadow.map.dispose(); sol.shadow.map = null; }
  scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  bloom.enabled = AJ.calidad !== 'baja';
  redimensionar();
}
function redimensionar() {
  camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.85 ? 55 : 45; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', redimensionar);

// ---------- Mundo y tablero (ver escenario.js) ----------
const animables = [];
const casillas = [];
let grupoTablero = null, animTablero = [];
function ponerTablero(tema) {
  if (grupoTablero) scene.remove(grupoTablero);
  animTablero = [];
  const t = crearTablero(tema, animTablero);
  grupoTablero = t.grupo; scene.add(grupoTablero);
  casillas.length = 0; casillas.push(...t.casillas);
  luzBorde.color.setHex(tema === 'fortaleza' ? 0xffa63a : 0x2f8bff);
}

// ---------- Marcas sobre el tablero ----------
const grupoMarcas = new THREE.Group(); scene.add(grupoMarcas);
const geoJaque = new THREE.PlaneGeometry(1.5, 1.5), geoPunto = new THREE.CircleGeometry(0.17, 28), geoAnillo = new THREE.RingGeometry(0.36, 0.46, 32), geoCasilla = new THREE.PlaneGeometry(0.98, 0.98);
const matPunto = new THREE.MeshBasicMaterial({ color: 0xf5c04a, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false });
const matAnillo = new THREE.MeshBasicMaterial({ color: 0xff4a2a, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false });
const matSel = new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending });
const matUltima = new THREE.MeshBasicMaterial({ color: 0x3f7fe0, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending });
const matJaque = new THREE.MeshBasicMaterial({ map: puntoTex, color: 0xff2a1a, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
function marca(geo, mat, c, y = 0.012) { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.copy(posCasilla(c)).setY(y); grupoMarcas.add(m); return m; }
function dibujarMarcas() {
  grupoMarcas.clear();
  const u = chess.history({ verbose: true }).at(-1);
  if (u) { marca(geoCasilla, matUltima, u.from, 0.005); marca(geoCasilla, matUltima, u.to, 0.005); }
  if (chess.inCheck()) { const k = buscarRey(chess.turn()); if (k) { const m = marca(geoJaque, matJaque, k, 0.01); m.userData.latido = true; } }
  if (seleccion) {
    marca(geoCasilla, matSel, seleccion, 0.008);
    if (AJ.ayudas) for (const [c, cap] of destinos) cap ? marca(geoAnillo, matAnillo, c) : marca(geoPunto, matPunto, c);
  }
}
function buscarRey(color) { for (const fila of chess.board()) for (const p of fila) if (p && p.type === 'k' && p.color === color) return p.square; return null; }

// ---------- Estado de la partida ----------
let chess = new Chess();
const grupoPiezas = new THREE.Group(); scene.add(grupoPiezas);
let piezas = new Map(); // casilla -> grupo 3D
let seleccion = null, destinos = new Map();
let bloqueo = false, pausado = false, partidaId = 0, enPartida = false;
let estado = { modo: 'ia', humano: 'w', nivel: 2, reloj: null, tiempos: null, fin: null };

function nuevaPieza(tipo, color, c) {
  const g = crearPieza(tipo, color); g.rotation.order = 'YXZ';
  g.position.copy(posCasilla(c)); g.userData.casilla = c; grupoPiezas.add(g); piezas.set(c, g); return g;
}
function sincronizar() {
  for (const g of piezas.values()) grupoPiezas.remove(g);
  grupoPiezas.clear(); piezas = new Map();
  for (const fila of chess.board()) for (const p of fila) if (p) nuevaPieza(p.type, p.color, p.square);
  dibujarMarcas();
}

// ---------- Interpolaciones (animaciones) ----------
let multVel = 1, saltando = false;
const tweens = new Set();
const suave = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
const salida = (k) => 1 - Math.pow(1 - k, 3);
const lineal = (k) => k;
function tween(ms, fn, ease = suave) { return new Promise((res) => tweens.add({ t: 0, ms, fn, ease, res })); }
const esperar = (ms) => tween(ms, () => {});
function actualizarTweens(dt) {
  const paso = dt * 1000 * multVel * (saltando ? 60 : 1);
  for (const tw of [...tweens]) { tw.t += paso; const k = Math.min(1, tw.t / tw.ms); tw.fn(tw.ease(k), k); if (k >= 1) { tweens.delete(tw); tw.res(); } }
}
const efectos = [];
function actualizarEfectos(dt) { const d = dt * multVel * (saltando ? 6 : 1); for (let i = efectos.length - 1; i >= 0; i--) if (!efectos[i](d)) efectos.splice(i, 1); }
let temblor = 0;
const sacudir = (f) => { temblor = Math.max(temblor, f); };

const energia = (g) => REINOS[g.userData.color].energia;
const angulo = (desde, hasta) => Math.atan2(hasta.x - desde.x, hasta.z - desde.z);
function girarA(g, ang, ms = 200) {
  const ini = g.rotation.y; let d = ((ang - ini + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  if (Math.abs(d) < 0.01) return Promise.resolve();
  return tween(ms, (k) => { g.rotation.y = ini + d * k; });
}
const girarHacia = (g, p, ms) => girarA(g, angulo(g.position, p), ms);
const mirarFrente = (g, ms = 220) => girarA(g, g.userData.frente, ms);
function saltoA(g, destino, ms, alto) {
  const ini = g.position.clone();
  return tween(ms, (k) => { g.position.lerpVectors(ini, destino, k); g.position.y = ini.y + (destino.y - ini.y) * k + Math.sin(Math.PI * k) * alto; });
}

// ---------- Efectos ----------
const geoFrag = [new THREE.TetrahedronGeometry(1), new THREE.DodecahedronGeometry(1, 0), new THREE.BoxGeometry(1.3, 1.3, 1.3)];
const geoHoja = new THREE.CircleGeometry(1, 4);
function desmoronar(g, { fuerza = 1.2, dir = null, arriba = 1.4, hojas = false, aplastar = false } = {}) {
  g.updateMatrixWorld(true);
  const mallas = []; g.traverse((o) => { if (o.isMesh && o.visible && o.geometry.attributes.position) mallas.push(o); });
  const N = AJ.calidad === 'baja' ? 24 : 46, clones = new Map(), frs = [];
  const matHoja = hojas ? new THREE.MeshBasicMaterial({ color: hojas, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }) : null;
  const v = new V3(), centro = g.position.clone();
  for (let i = 0; i < N && mallas.length; i++) {
    const m = mallas[(Math.random() * mallas.length) | 0], pa = m.geometry.attributes.position;
    v.fromBufferAttribute(pa, (Math.random() * pa.count) | 0).applyMatrix4(m.matrixWorld);
    let mat = matHoja;
    if (!mat) { mat = clones.get(m.material); if (!mat) { mat = m.material.clone(); mat.transparent = true; clones.set(m.material, mat); } }
    const f = new THREE.Mesh(hojas ? geoHoja : geoFrag[i % 3], mat);
    const s = hojas ? rnd(0.04, 0.08) : rnd(0.035, 0.09); f.scale.setScalar(s);
    if (aplastar) v.y = Math.min(v.y, 0.25);
    f.position.copy(v); f.castShadow = !hojas; scene.add(f);
    const vel = new V3(rnd(-1, 1), 0, rnd(-1, 1)).normalize().multiplyScalar(rnd(0.3, 1) * fuerza);
    if (dir) vel.addScaledVector(dir, fuerza * rnd(0.6, 1.4));
    vel.y = hojas ? rnd(0.4, 1.4) : rnd(0.2, arriba);
    frs.push({ f, vel, rot: new V3(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), fase: rnd(0, 6) });
  }
  grupoPiezas.remove(g); g.userData.alCaer?.();
  polvo(centro, hojas || (g.userData.color === 'w' ? 0xe9dcc0 : 0x3a3f3a));
  let t = 0;
  efectos.push((dt) => {
    t += dt;
    for (const r of frs) {
      const p = r.f.position;
      if (hojas) { r.vel.y -= 0.4 * dt; r.vel.x += Math.sin(t * 5 + r.fase) * 2 * dt; r.vel.z += Math.cos(t * 4 + r.fase) * 2 * dt; r.vel.multiplyScalar(0.985); }
      else r.vel.y -= 9.8 * dt;
      p.addScaledVector(r.vel, dt);
      const suelo = r.f.scale.x * 0.5;
      if (!hojas && p.y < suelo && Math.abs(p.x) < 4.7 && Math.abs(p.z) < 4.7) { p.y = suelo; r.vel.y *= -0.3; r.vel.x *= 0.55; r.vel.z *= 0.55; r.rot.multiplyScalar(0.5); }
      r.f.rotation.x += r.rot.x * dt; r.f.rotation.y += r.rot.y * dt; r.f.rotation.z += r.rot.z * dt;
    }
    const op = t > 1.2 ? Math.max(0, 1 - (t - 1.2) / 0.9) : 1;
    if (matHoja) matHoja.opacity = op; for (const m of clones.values()) m.opacity = op;
    if (t > 2.1) { for (const r of frs) scene.remove(r.f); matHoja?.dispose(); for (const m of clones.values()) m.dispose(); return false; }
    return true;
  });
}
function particulas(centro, color, n, { vel = 1, arriba = 0.5, tam = 0.3, vida = 0.9, aditivo = false, gravedad = 0 } = {}) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), vs = [];
  for (let i = 0; i < n; i++) { p.set([centro.x, centro.y, centro.z], i * 3); vs.push(new V3(rnd(-1, 1), rnd(0, 1) * arriba + 0.1, rnd(-1, 1)).normalize().multiplyScalar(rnd(0.3, 1) * vel)); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const mat = new THREE.PointsMaterial({ color, size: tam, map: puntoTex, transparent: true, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending });
  const pts = new THREE.Points(g, mat); scene.add(pts);
  let t = 0;
  efectos.push((dt) => {
    t += dt;
    for (let i = 0; i < n; i++) { vs[i].y -= gravedad * dt; p[i * 3] += vs[i].x * dt; p[i * 3 + 1] += vs[i].y * dt; p[i * 3 + 2] += vs[i].z * dt; vs[i].multiplyScalar(0.97); }
    g.attributes.position.needsUpdate = true; mat.opacity = Math.max(0, 1 - t / vida); mat.size = tam * (1 + t);
    if (t > vida) { scene.remove(pts); g.dispose(); mat.dispose(); return false; }
    return true;
  });
}
const polvo = (c, color) => particulas(c.clone().setY(0.2), color, 34, { vel: 1.2, arriba: 0.6, tam: 0.45, vida: 1.1 });
const chispas = (c, color) => particulas(c, color, 40, { vel: 3.5, arriba: 1, tam: 0.14, vida: 0.6, aditivo: true, gravedad: 4 });
function onda(c, color, radio = 1.6) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.32, 48), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.copy(c).setY(0.03); scene.add(m);
  let t = 0;
  efectos.push((dt) => { t += dt; const k = t / 0.55; m.scale.setScalar(1 + k * radio * 3); m.material.opacity = Math.max(0, 1 - k); if (k >= 1) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); return false; } return true; });
}
function destello(c, color, fuerza = 6, ms = 500) {
  luzFx.color.setHex(color); luzFx.position.copy(c);
  return tween(ms, (k, kl) => { luzFx.intensity = fuerza * (kl < 0.2 ? kl / 0.2 : 1 - (kl - 0.2) / 0.8); }, lineal);
}
function crearRayo(a, b, color) {
  const g = new THREE.Group();
  const largo = a.distanceTo(b);
  const exterior = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 12, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  const nucleo = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  exterior.position.y = nucleo.position.y = 0.5; g.add(exterior, nucleo);
  g.position.copy(a); g.quaternion.setFromUnitVectors(new V3(0, 1, 0), b.clone().sub(a).normalize());
  g.scale.set(1, 0.001, 1); scene.add(g);
  return {
    crecer: (k) => g.scale.set(1, Math.max(0.001, largo * k), 1),
    vibrar: () => { const s = rnd(0.7, 1.5); exterior.scale.set(s, 1, s); },
    apagar: (k) => { g.scale.x = g.scale.z = 1 - k; exterior.material.opacity = 0.55 * (1 - k); },
    quitar: () => { scene.remove(g); exterior.geometry.dispose(); nucleo.geometry.dispose(); },
  };
}
function encoger(g) { const s = g.scale.x; return tween(200, (k) => g.scale.setScalar(s * (1 - k))).then(() => grupoPiezas.remove(g)); }
const centroDe = (g) => g.position.clone().setY(ALTURA[g.userData.tipo] * 0.55);

// ---------- Ataques por pieza ----------
// Ilumina las casillas del camino en diagonal (como en el arte de «Ataque en diagonal»)
function caminoDiagonal(desde, hasta, color) {
  const f1 = desde.charCodeAt(0), r1 = +desde[1], f2 = hasta.charCodeAt(0), r2 = +hasta[1];
  const df = Math.sign(f2 - f1), dr = Math.sign(r2 - r1), n = Math.max(Math.abs(f2 - f1), Math.abs(r2 - r1));
  const mats = [];
  for (let i = 1; i <= n; i++) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const p = new THREE.Mesh(geoCasilla, mat); p.rotation.x = -Math.PI / 2;
    p.position.copy(posCasilla(String.fromCharCode(f1 + df * i) + (r1 + dr * i))).setY(0.015); scene.add(p); mats.push([p, mat, i / n]);
  }
  let t = 0;
  efectos.push((dt) => { t += dt; for (const [p, mat, d] of mats) mat.opacity = Math.max(0, Math.min(0.55, (t * 3 - d) * 2) - Math.max(0, t - 0.9) * 1.2);
    if (t > 1.5) { for (const [p, mat] of mats) { scene.remove(p); mat.dispose(); } return false; } return true; });
}
// «Amenaza»: anillo rojo y signo de alerta sobre la pieza que va a caer
const texAlerta = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.shadowColor = '#ff2a1a'; g.shadowBlur = 20; g.fillStyle = '#c8312b'; g.beginPath(); g.arc(64, 64, 44, 0, Math.PI * 2); g.fill();
  g.shadowBlur = 0; g.lineWidth = 6; g.strokeStyle = '#F5D77B'; g.stroke();
  g.font = '900 64px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('!', 64, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
function amenaza(v) {
  const anillo = new THREE.Mesh(geoAnillo, new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  anillo.rotation.x = -Math.PI / 2; anillo.position.copy(v.position).setY(0.02); scene.add(anillo);
  const alerta = new THREE.Sprite(new THREE.SpriteMaterial({ map: texAlerta, depthTest: false, transparent: true }));
  alerta.scale.setScalar(0.75); alerta.position.copy(v.position).setY(ALTURA[v.userData.tipo] + 0.45); scene.add(alerta);
  let t = 0, vivo = true;
  efectos.push((dt) => { t += dt; anillo.material.opacity = 0.6 + Math.sin(t * 14) * 0.35; anillo.scale.setScalar(1 + Math.sin(t * 7) * 0.08); alerta.position.y = ALTURA[v.userData.tipo] + 0.45 + Math.sin(t * 6) * 0.05; alerta.material.opacity = Math.min(1, t * 5);
    if (!vivo) { scene.remove(anillo, alerta); anillo.material.dispose(); alerta.material.dispose(); return false; } return true; });
  v.userData.alCaer = () => { vivo = false; };
  return () => { vivo = false; };
}

async function ataqueAlfil(a, v, destino, mov) {
  await girarHacia(a, v.position, 240);
  const ini = a.position.clone();
  await tween(260, (k) => { a.position.y = 0.2 * k; });
  const orbe = a.userData.punta;
  if (orbe) await tween(260, (k) => orbe.scale.setScalar(1 + k * 1.6));
  const desde = orbe ? orbe.getWorldPosition(new V3()) : centroDe(a).setY(1);
  const rayo = crearRayo(desde, centroDe(v), energia(a));
  sonido('rayo'); destello(centroDe(v), energia(a), 7, 700); if (mov) caminoDiagonal(mov.from, mov.to, energia(a));
  await tween(160, (k) => rayo.crecer(k), salida);
  const vb = v.position.clone();
  await tween(420, () => { rayo.vibrar(); v.position.set(vb.x + rnd(-0.04, 0.04), 0, vb.z + rnd(-0.04, 0.04)); }, lineal);
  desmoronar(v, { fuerza: 0.9, arriba: 1 }); chispas(centroDe(v), energia(a)); sacudir(0.12); sonido('derrumbe');
  await tween(220, (k) => rayo.apagar(k)); rayo.quitar();
  if (orbe) orbe.scale.setScalar(1);
  await esperar(200);
  await tween(480, (k) => { a.position.lerpVectors(ini, destino, k); a.position.y = 0.2 * (1 - k); });
  await mirarFrente(a);
}
async function ataqueTorre(a, v, destino) {
  await girarHacia(a, v.position, 220);
  await tween(170, (k) => a.scale.set(1 + 0.12 * k, 1 - 0.2 * k, 1 + 0.12 * k));
  const ini = a.position.clone(), altoV = ALTURA[v.userData.tipo] * 0.8;
  sonido('salto');
  await tween(560, (k) => {
    a.position.lerpVectors(ini, destino, k); a.position.y = Math.sin(Math.PI * k * 0.92) * 2.2 + altoV * k;
    const s = Math.min(1, k * 4); a.scale.set(1.12 - 0.12 * s, 0.8 + 0.25 * s - 0.05 * s, 1.12 - 0.12 * s);
  }, lineal);
  const y0 = a.position.y;
  await tween(110, (k) => { a.position.y = y0 * (1 - k); v.scale.set(1 + 0.45 * k, 1 - 0.85 * k, 1 + 0.45 * k); }, lineal);
  desmoronar(v, { fuerza: 2.3, arriba: 0.9, aplastar: true }); onda(destino, energia(a), 1.8); sacudir(0.32); sonido('golpe');
  await tween(260, (k) => { const s = Math.sin(Math.PI * k); a.scale.set(1 + 0.15 * s, 1 - 0.2 * s, 1 + 0.15 * s); });
  a.scale.set(1, 1, 1);
  await mirarFrente(a);
}
function esquinaL(desde, hasta) {
  const f1 = desde.charCodeAt(0), r1 = +desde[1], f2 = hasta.charCodeAt(0), r2 = +hasta[1];
  return Math.abs(f2 - f1) === 2 ? String.fromCharCode(f2) + r1 : String.fromCharCode(f1) + r2;
}
async function saltoL(a, desde, hasta) {
  const esq = posCasilla(esquinaL(desde, hasta));
  await girarHacia(a, esq, 150); sonido('salto');
  await saltoA(a, esq, 300, 0.75);
  await girarHacia(a, posCasilla(hasta), 140);
  await saltoA(a, posCasilla(hasta), 280, 0.5);
  sonido('mover'); await mirarFrente(a);
}
async function ataqueCaballo(a, v, destino, mov) {
  const esq = posCasilla(esquinaL(mov.from, mov.to));
  await girarHacia(a, esq, 150); sonido('salto');
  await saltoA(a, esq, 300, 0.8);
  await girarHacia(a, v.position, 140);
  const cerca = esq.clone().lerp(destino, 0.45);
  await saltoA(a, cerca, 240, 0.45);
  await tween(150, (k) => { a.rotation.x = -0.35 * k; });
  await tween(110, (k) => { a.rotation.x = -0.35 + 0.85 * k; a.position.lerpVectors(cerca, destino.clone().lerp(cerca, 0.35), k); }, lineal);
  const dir = v.position.clone().sub(a.position).setY(0).normalize();
  chispas(centroDe(v), energia(a)); desmoronar(v, { fuerza: 2.2, dir, arriba: 1.6 }); sacudir(0.16); sonido('golpe');
  await tween(160, (k) => { a.rotation.x = 0.5 * (1 - k); });
  await saltoA(a, destino, 220, 0.2);
  await mirarFrente(a);
}
async function ataqueReina(a, v, destino) {
  await girarHacia(a, v.position, 220);
  const ini = a.position.clone(), cerca = ini.clone().lerp(destino, Math.max(0, 1 - 0.85 / ini.distanceTo(destino)));
  await tween(380, (k) => a.position.lerpVectors(ini, cerca, k));
  const esp = a.userData.espada, hoja = esp?.userData.hoja;
  sonido('espada');
  if (hoja) await tween(200, (k) => { hoja.scale.y = Math.max(0.001, k); hoja.position.y = 0.06 + 0.275 * k; }, salida);
  const anillo = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 8, 48), new THREE.MeshBasicMaterial({ color: energia(a), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  anillo.rotation.x = Math.PI / 2; anillo.position.copy(a.position).setY(0.62); scene.add(anillo);
  const r0 = a.rotation.y; let cortada = false;
  await tween(700, (k, kl) => {
    a.rotation.y = r0 + Math.PI * 4 * k;
    anillo.scale.setScalar(1 + kl * 1.6); anillo.material.opacity = 1 - kl;
    if (!cortada && kl > 0.55) { cortada = true; desmoronar(v, { hojas: energia(a) }); chispas(centroDe(v), energia(a)); sacudir(0.1); sonido('corte'); }
  });
  scene.remove(anillo); anillo.geometry.dispose(); anillo.material.dispose();
  if (hoja) await tween(180, (k) => { hoja.scale.y = Math.max(0.001, 1 - k); hoja.position.y = 0.06 + 0.275 * (1 - k); });
  await tween(260, (k) => a.position.lerpVectors(cerca, destino, k));
  await mirarFrente(a);
}
async function ataquePeon(a, v, destino) {
  await girarHacia(a, v.position, 180);
  const ini = a.position.clone();
  await tween(220, (k) => a.position.lerpVectors(ini, ini.clone().lerp(destino, 0.3), k));
  await tween(120, (k) => a.position.lerpVectors(ini.clone().lerp(destino, 0.3), ini.clone().lerp(destino, 0.55), k), salida);
  sonido('golpe'); chispas(centroDe(v).setY(0.4), energia(a));
  const dir = v.position.clone().sub(ini).setY(0).normalize(), eje = new V3(dir.z, 0, -dir.x);
  const q0 = v.quaternion.clone(), p0 = v.position.clone();
  await tween(420, (k) => { v.quaternion.copy(q0).premultiply(new THREE.Quaternion().setFromAxisAngle(eje, 1.45 * k)); v.position.copy(p0).addScaledVector(dir, 0.35 * k); }, (k) => k * k);
  sacudir(0.08); desmoronar(v, { fuerza: 0.8, dir, arriba: 0.7 });
  await tween(240, (k) => a.position.lerpVectors(ini.clone().lerp(destino, 0.55), destino, k));
  await mirarFrente(a);
}
async function ataqueRey(a, v, destino) {
  await girarHacia(a, v.position, 200);
  await saltoA(a, a.position.clone().lerp(destino, 0.5), 300, 0.4);
  onda(destino, energia(a), 1.2); chispas(centroDe(v), energia(a)); desmoronar(v, { fuerza: 1.6, arriba: 1.2 }); sacudir(0.18); sonido('golpe');
  await saltoA(a, destino, 240, 0.25);
  await mirarFrente(a);
}
const ATAQUES = { b: ataqueAlfil, r: ataqueTorre, n: ataqueCaballo, q: ataqueReina, p: ataquePeon, k: ataqueRey };

async function mover(g, destino, ms) {
  const ini = g.position.clone(), d = ini.distanceTo(destino);
  if (g.userData.tipo !== 'n') await girarHacia(g, destino, 120);
  await tween(ms || 260 + 55 * d, (k) => { g.position.lerpVectors(ini, destino, k); g.position.y = Math.sin(Math.PI * k) * (0.1 + d * 0.03); });
  sonido('mover');
  await mirarFrente(g, 160);
}
async function coronacion(g, mov) {
  const c = posCasilla(mov.to);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 6, 24, 1, true), new THREE.MeshBasicMaterial({ color: energia(g), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  col.position.copy(c).setY(3); scene.add(col); sonido('corona');
  await tween(350, (k) => { col.material.opacity = 0.6 * k; g.scale.setScalar(1 - k); });
  grupoPiezas.remove(g);
  const n = crearPieza(mov.promotion, mov.color); n.rotation.order = 'YXZ'; n.position.copy(c); n.userData.casilla = mov.to; n.scale.setScalar(0.001); grupoPiezas.add(n);
  piezas.set(mov.to, n);
  chispas(c.clone().setY(0.6), energia(g));
  await tween(450, (k) => { n.scale.setScalar(Math.max(0.001, k)); col.material.opacity = 0.6 * (1 - k); }, salida);
  scene.remove(col); col.geometry.dispose(); col.material.dispose();
}
async function animarJugada(mov) {
  const g = piezas.get(mov.from); if (!g) { sincronizar(); return; }
  const casVict = mov.flags.includes('e') ? mov.to[0] + mov.from[1] : mov.to;
  const victima = mov.captured ? piezas.get(casVict) : null;
  piezas.delete(mov.from); if (victima) piezas.delete(casVict);
  const destino = posCasilla(mov.to);
  multVel = AJ.anim === 'rapidas' ? 2.2 : 1;
  const tareas = [];
  if (victima) {
    if (AJ.anim === 'apagadas') { tareas.push(mover(g, destino, 260), encoger(victima)); sonido('golpe'); }
    else {
      $('saltar').classList.remove('oculto');
      const quitarAmenaza = amenaza(victima); sonido('alerta');
      tareas.push(esperar(420).then(() => ATAQUES[mov.piece](g, victima, destino, mov)).finally(quitarAmenaza));
    }
  } else if (mov.piece === 'n') tareas.push(AJ.anim === 'apagadas' ? mover(g, destino, 280) : saltoL(g, mov.from, mov.to));
  else tareas.push(mover(g, destino));
  if (mov.flags.includes('k') || mov.flags.includes('q')) {
    const fila = mov.from[1], rd = (mov.flags.includes('k') ? 'h' : 'a') + fila, rh = (mov.flags.includes('k') ? 'f' : 'd') + fila;
    const t = piezas.get(rd);
    if (t) { piezas.delete(rd); piezas.set(rh, t); t.userData.casilla = rh; tareas.push(esperar(120).then(() => saltoA(t, posCasilla(rh), 420, 0.9))); }
  }
  await Promise.all(tareas);
  g.userData.casilla = mov.to; piezas.set(mov.to, g);
  if (mov.promotion) await coronacion(g, mov);
  $('saltar').classList.add('oculto'); saltando = false;
}
async function reyDerrotado(color) {
  const c = buscarRey(color), g = c && piezas.get(c); if (!g) return;
  const mats = [];
  g.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); mats.push(o.material); } });
  const ini = mats.map((m) => ({ ei: m.emissiveIntensity ?? 0, col: m.color?.clone() }));
  const gris = new THREE.Color(0x2a2a2e);
  sonido('caida');
  const objIni = controls.target.clone(), objFin = g.position.clone().setY(0.5);
  await tween(1500, (k) => {
    g.rotation.x = 0.42 * k; g.scale.set(1, 1 - 0.24 * k, 1); g.position.y = -0.02 * k;
    mats.forEach((m, i) => { if (m.emissiveIntensity !== undefined) m.emissiveIntensity = ini[i].ei * (1 - k); if (m.color && ini[i].col) m.color.copy(ini[i].col).lerp(gris, 0.45 * k); });
    controls.target.lerpVectors(objIni, objFin, k * 0.35);
  });
  polvo(g.position, 0x8a8478); particulas(g.position.clone().setY(1.4), 0x9a9a9a, 20, { vel: 0.4, arriba: 1, tam: 0.3, vida: 1.6 });
}

// ---------- Sonidos (sintetizados, sin archivos) ----------
let ac = null, master = null;
function iniciarAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = AJ.vol; master.connect(ac.destination); } catch (e) {}
}
function tono(frec, dur, { tipo = 'sine', vol = 0.3, hasta = null, retraso = 0 } = {}) {
  const t = ac.currentTime + retraso, o = ac.createOscillator(), g = ac.createGain();
  o.type = tipo; o.frequency.setValueAtTime(frec, t); if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function ruido(dur, { frec = 800, tipo = 'lowpass', vol = 0.4, hasta = null } = {}) {
  const t = ac.currentTime, b = ac.createBuffer(1, Math.max(1, ac.sampleRate * dur), ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(); s.buffer = b;
  const f = ac.createBiquadFilter(); f.type = tipo; f.frequency.setValueAtTime(frec, t); if (hasta) f.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t);
}
function sonido(n) {
  if (!ac || !master || AJ.vol <= 0 || saltando) return;
  switch (n) {
    case 'mover': ruido(0.09, { frec: 1100, vol: 0.35 }); tono(190, 0.08, { vol: 0.15 }); break;
    case 'tic': tono(900, 0.05, { vol: 0.08 }); break;
    case 'alerta': tono(740, 0.12, { tipo: 'square', vol: 0.05 }); tono(740, 0.12, { tipo: 'square', vol: 0.05, retraso: 0.16 }); break;
    case 'salto': ruido(0.18, { frec: 400, tipo: 'bandpass', vol: 0.25, hasta: 1500 }); break;
    case 'golpe': ruido(0.35, { frec: 500, vol: 0.7 }); tono(90, 0.35, { vol: 0.5, hasta: 40 }); break;
    case 'derrumbe': ruido(0.8, { frec: 900, vol: 0.45, hasta: 150 }); break;
    case 'rayo': tono(1400, 0.5, { tipo: 'sawtooth', vol: 0.12, hasta: 120 }); ruido(0.5, { frec: 3000, tipo: 'highpass', vol: 0.15 }); break;
    case 'espada': ruido(0.3, { frec: 2500, tipo: 'bandpass', vol: 0.25, hasta: 6000 }); tono(520, 0.4, { tipo: 'triangle', vol: 0.08, hasta: 900 }); break;
    case 'corte': ruido(0.25, { frec: 5000, tipo: 'highpass', vol: 0.3 }); break;
    case 'corona': [523, 659, 784, 1046].forEach((f, i) => tono(f, 0.4, { vol: 0.12, retraso: i * 0.08 })); break;
    case 'jaque': tono(660, 0.6, { vol: 0.18 }); tono(990, 0.6, { vol: 0.12, retraso: 0.12 }); break;
    case 'caida': tono(220, 1.2, { tipo: 'triangle', vol: 0.2, hasta: 70 }); ruido(1, { frec: 600, vol: 0.2, hasta: 100 }); break;
    case 'victoria': [392, 523, 659, 784].forEach((f, i) => tono(f, 0.6, { tipo: 'triangle', vol: 0.18, retraso: i * 0.13 })); break;
    case 'derrota': [392, 330, 262].forEach((f, i) => tono(f, 0.7, { tipo: 'triangle', vol: 0.16, retraso: i * 0.2 })); break;
  }
}

// ---------- Cámara ----------
function vistaPara(color) {
  // Distancia para que entre todo el tablero (9,6 de ancho) también en pantallas angostas
  const aspecto = innerWidth / innerHeight, vertical = aspecto < 0.85;
  const ancho = 5.0 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspecto);
  const r = Math.min(30, Math.max(13.2, ancho)), phi = vertical ? 0.5 : 0.82, theta = color === 'w' ? 0 : Math.PI;
  return new THREE.Spherical(r, phi, theta);
}
let orbitaMenu = true;
function moverCamara(color, ms = 900) {
  const ini = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)), fin = vistaPara(color);
  let dT = fin.theta - ini.theta; dT = ((dT + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  const t0 = controls.target.clone();
  return tween(ms, (k) => {
    controls.target.lerpVectors(t0, new V3(0, 0, 0), k);
    const s = new THREE.Spherical(ini.radius + (fin.radius - ini.radius) * k, ini.phi + (fin.phi - ini.phi) * k, ini.theta + dT * k);
    camera.position.setFromSpherical(s).add(controls.target);
  });
}

// ---------- Interfaz ----------
const PANTALLAS = ['carga', 'inicio', 'menu', 'preparar', 'estilo', 'coleccion', 'como', 'ajustes', 'pausa', 'resultado', 'coronar', 'confirmar'];
let volverDeAjustes = 'menu';
// Aviso de cookies: solo fuera de la partida y hasta que se pulse «Entendido».
const MENUS = ['inicio', 'menu', 'preparar', 'estilo', 'coleccion', 'como', 'ajustes'];
const avisoVisto = () => { try { return localStorage.getItem('flexgo-aviso-cookies') === 'v1'; } catch (e) { return true; } };
function mostrar(id) {
  for (const p of PANTALLAS) $(p).classList.toggle('oculto', p !== id);
  $('aviso-cookies').classList.toggle('oculto', avisoVisto() || !MENUS.includes(id));
}
$('ac-ok').onclick = () => { try { localStorage.setItem('flexgo-aviso-cookies', 'v1'); } catch (e) {} $('aviso-cookies').classList.add('oculto'); };
const SIMBOLO = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };
const VALOR = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const aEspanol = (san) => san.replace(/^[KQRBN]/, (l) => ({ K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' })[l]).replace(/=([QRBN])/, (_, l) => '=' + ({ Q: 'D', R: 'T', B: 'A', N: 'C' })[l]);
function nombreJugador(color) {
  if (estado.modo === 'ia') return color === estado.humano ? 'Tú · ' + REINOS[color].nombre : 'Sistema ' + ['', 'Aprendiz', 'Escudero', 'Caballero', 'Maestro'][estado.nivel] + ' · ' + REINOS[color].nombre;
  return REINOS[color].nombre;
}
const colorAbajo = () => (estado.modo === 'ia' ? estado.humano : vistaActual);
let vistaActual = 'w';
let numJugadas = 0;
function actualizarHud() {
  const hist = chess.history({ verbose: true }); numJugadas = hist.length;
  const capt = { w: [], b: [] };
  for (const m of hist) if (m.captured) capt[m.color].push(m.captured);
  const mat = (c) => capt[c].reduce((s, t) => s + VALOR[t], 0);
  const abajo = colorAbajo(), arriba = abajo === 'w' ? 'b' : 'w';
  for (const [id, color] of [['j-abajo', abajo], ['j-arriba', arriba]]) {
    const el = $(id), otro = color === 'w' ? 'b' : 'w';
    el.className = 'jugador ' + (id === 'j-abajo' ? 'abajo ' : 'arriba ') + REINOS[color].id + (chess.turn() === color && !estado.fin ? ' turno' : '');
    el.querySelector('.nombre').textContent = nombreJugador(color);
    const dif = mat(color) - mat(otro);
    el.querySelector('.capturas').textContent = capt[color].sort((a, b) => VALOR[b] - VALOR[a]).map((t) => SIMBOLO[t]).join('') + (dif > 0 ? '  +' + dif : '');
    el.querySelector('.reloj').textContent = estado.tiempos ? formatoTiempo(estado.tiempos[color]) : '';
    el.querySelector('.reloj').classList.toggle('poco', !!estado.tiempos && estado.tiempos[color] < 20000);
  }
  const lista = $('jugadas'); lista.innerHTML = '';
  const sans = chess.history();
  for (let i = 0; i < sans.length; i += 2) {
    lista.insertAdjacentHTML('beforeend', `<span class="n">${i / 2 + 1}.</span><span class="${i === sans.length - 1 ? 'ultima' : ''}">${aEspanol(sans[i])}</span><span class="${i + 1 === sans.length - 1 ? 'ultima' : ''}">${sans[i + 1] ? aEspanol(sans[i + 1]) : ''}</span>`);
  }
  lista.scrollTop = lista.scrollHeight;
  $('h-deshacer').disabled = !hist.length || !!estado.fin;
  $('h-tablas').disabled = !!estado.fin; $('h-rendir').disabled = !!estado.fin;
}
function formatoTiempo(ms) { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000); if (ms < 10000) return (ms / 1000).toFixed(1); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
let avisoT = 0;
function avisar(txt, ms = 1400) { const a = $('aviso'); a.textContent = txt; a.classList.remove('oculto'); a.style.animation = 'none'; void a.offsetWidth; a.style.animation = ''; clearTimeout(avisoT); avisoT = setTimeout(() => a.classList.add('oculto'), ms); }
function confirmar(titulo, txt) {
  return new Promise((res) => {
    $('k-titulo').textContent = titulo; $('k-txt').textContent = txt; $('confirmar').classList.remove('oculto');
    $('k-si').onclick = () => { $('confirmar').classList.add('oculto'); res(true); };
    $('k-no').onclick = () => { $('confirmar').classList.add('oculto'); res(false); };
  });
}
function elegirCoronacion() {
  return new Promise((res) => {
    $('coronar').classList.remove('oculto');
    for (const b of $('c-opciones').querySelectorAll('button')) b.onclick = () => { $('coronar').classList.add('oculto'); res(b.dataset.v); };
  });
}

// ---------- Selección y jugadas del humano ----------
const ray = new THREE.Raycaster(), puntero = new THREE.Vector2();
function casillaEn(x, y) {
  puntero.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(puntero, camera);
  const hit = ray.intersectObjects([...grupoPiezas.children, ...casillas], true)[0];
  if (!hit) return null;
  let o = hit.object; while (o && !o.userData.casilla) o = o.parent;
  return o?.userData.casilla || null;
}
const turnoHumano = () => enPartida && !estado.fin && !bloqueo && !pausado && (estado.modo === 'local' || chess.turn() === estado.humano);
function seleccionar(c) {
  seleccion = c; destinos = new Map();
  for (const m of chess.moves({ square: c, verbose: true })) destinos.set(m.to, !!m.captured);
  const g = piezas.get(c); if (g) tween(140, (k) => { g.position.y = 0.12 * Math.sin(Math.PI * k); });
  dibujarMarcas();
}
function deseleccionar() { seleccion = null; destinos = new Map(); dibujarMarcas(); }
async function tocar(c) {
  if (!turnoHumano() || !c) return;
  iniciarAudio();
  if (seleccion && destinos.has(c)) {
    const opciones = chess.moves({ square: seleccion, verbose: true }).filter((m) => m.to === c);
    let promo;
    if (opciones.some((m) => m.promotion)) { bloqueo = true; promo = await elegirCoronacion(); bloqueo = false; }
    const desde = seleccion; deseleccionar();
    return jugar({ from: desde, to: c, promotion: promo });
  }
  const p = chess.get(c);
  if (p && p.color === chess.turn()) { if (seleccion === c) deseleccionar(); else { seleccionar(c); sonido('tic'); } return; }
  deseleccionar();
}
let abajoXY = null;
canvas.addEventListener('pointerdown', (e) => { abajoXY = [e.clientX, e.clientY, performance.now()]; });
canvas.addEventListener('pointerup', (e) => {
  if (!abajoXY) return;
  const [x, y, t] = abajoXY; abajoXY = null;
  if (Math.hypot(e.clientX - x, e.clientY - y) < 9 && performance.now() - t < 600) tocar(casillaEn(e.clientX, e.clientY));
});
let ultimoHover = 0;
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || performance.now() - ultimoHover < 60) return; ultimoHover = performance.now();
  if (!turnoHumano()) { canvas.style.cursor = ''; return; }
  const c = casillaEn(e.clientX, e.clientY), p = c && chess.get(c);
  canvas.style.cursor = c && ((p && p.color === chess.turn()) || destinos.has(c)) ? 'pointer' : '';
});

// ---------- Flujo de la partida ----------
async function jugar(m) {
  let mov;
  try { mov = chess.move(m); } catch (e) { return false; }
  bloqueo = true; const id = partidaId;
  if (estado.tiempos && estado.reloj.inc && chess.history().length > 1) estado.tiempos[mov.color] += estado.reloj.inc * 1000;
  await animarJugada(mov);
  if (id !== partidaId) return true;
  dibujarMarcas(); actualizarHud(); guardarPartida();
  const fin = revisarFin();
  if (fin) { await terminar(fin); return true; }
  if (chess.inCheck()) { avisar('¡Jaque!'); sonido('jaque'); }
  bloqueo = false;
  if (estado.modo === 'local' && AJ.girar) { vistaActual = chess.turn(); bloqueo = true; await moverCamara(vistaActual, 1000); bloqueo = false; actualizarHud(); }
  if (estado.modo === 'ia' && chess.turn() !== estado.humano) turnoIA();
  return true;
}
function revisarFin() {
  const gana = chess.turn() === 'w' ? 'b' : 'w';
  if (chess.isCheckmate()) return { gana, motivo: 'Jaque mate' };
  if (chess.isStalemate()) return { gana: null, motivo: 'Ahogado: el rey no está en jaque, pero no tiene ninguna jugada' };
  if (chess.isThreefoldRepetition()) return { gana: null, motivo: 'Repetición: la misma posición se dio tres veces' };
  if (chess.isDrawByFiftyMoves()) return { gana: null, motivo: '50 jugadas seguidas sin capturas ni movimientos de peón' };
  if (chess.isInsufficientMaterial()) return { gana: null, motivo: 'No queda material para dar jaque mate' };
  return null;
}
const ia = new Worker('ia.js?v=2');
let idIA = 0;
function turnoIA() {
  const id = partidaId, pedido = ++idIA; bloqueo = true;
  const tPensar = setTimeout(() => $('pensando').classList.remove('oculto'), 500);
  const inicio = performance.now();
  ia.onmessage = async (e) => {
    if (e.data.id !== pedido || id !== partidaId) return;
    const espera = Math.max(0, 500 - (performance.now() - inicio));
    await new Promise((r) => setTimeout(r, espera));
    clearTimeout(tPensar); $('pensando').classList.add('oculto');
    if (id !== partidaId || pausado) { if (pausado) pendienteIA = e.data.jugada; return; }
    aplicarJugadaIA(e.data.jugada);
  };
  ia.postMessage({ id: pedido, fen: chess.fen(), historial: chess.history({ verbose: true }).map((m) => m.before), nivel: estado.nivel });
}
let pendienteIA = null;
function aplicarJugadaIA(j) {
  bloqueo = false;
  const legales = chess.moves({ verbose: true });
  const valida = j && legales.find((m) => m.from === j.from && m.to === j.to && (!m.promotion || m.promotion === (j.promotion || 'q')));
  const m = valida || legales[(Math.random() * legales.length) | 0];
  jugar({ from: m.from, to: m.to, promotion: m.promotion ? (j?.promotion || 'q') : undefined });
}
function insuficiente(color) {
  const resto = []; for (const f of chess.board()) for (const p of f) if (p && p.color === color && p.type !== 'k') resto.push(p.type);
  return !resto.length || (resto.length === 1 && (resto[0] === 'n' || resto[0] === 'b'));
}
async function terminar(fin) {
  estado.fin = fin; bloqueo = true; borrarPartida(); actualizarHud();
  if (fin.motivo === 'Jaque mate') { avisar('¡Jaque mate!', 2200); await reyDerrotado(fin.gana === 'w' ? 'b' : 'w'); await esperar(500); }
  let titulo;
  if (!fin.gana) titulo = 'Tablas';
  else if (estado.modo === 'ia') titulo = fin.gana === estado.humano ? '¡Victoria!' : 'Derrota';
  else titulo = '¡Ganan ' + REINOS[fin.gana].las + '!';
  sonido(!fin.gana || (estado.modo === 'ia' && fin.gana !== estado.humano) ? 'derrota' : 'victoria');
  $('r-titulo').textContent = titulo;
  $('r-motivo').textContent = fin.motivo + (fin.gana && estado.modo === 'ia' ? ' · ganaron ' + REINOS[fin.gana].las : '');
  let datos = 'Jugadas: ' + Math.ceil(chess.history().length / 2) + '.';
  if (estado.modo === 'ia') {
    const h = leer('colva-marcador', {}), k = 'n' + estado.nivel, r = h[k] || { g: 0, p: 0, t: 0 };
    r[!fin.gana ? 't' : fin.gana === estado.humano ? 'g' : 'p']++; h[k] = r; guardar('colva-marcador', h);
    datos += ` Contra el sistema ${['', 'Aprendiz', 'Escudero', 'Caballero', 'Maestro'][estado.nivel]} en este navegador: ${r.g} ganadas, ${r.p} perdidas y ${r.t} tablas.`;
  }
  $('r-datos').textContent = datos;
  mostrar('resultado');
}
function empezar(conf, pgn) {
  partidaId++; idIA++; tweens.clear(); efectos.length = 0; saltando = false; pausado = false; pendienteIA = null;
  chess = new Chess();
  if (pgn) { try { chess.loadPgn(pgn); } catch (e) { chess = new Chess(); } }
  estado = { ...conf, fin: null };
  if (!estado.tiempos && estado.reloj) estado.tiempos = { w: estado.reloj.base * 1000, b: estado.reloj.base * 1000 };
  vistaActual = estado.modo === 'ia' ? estado.humano : (AJ.girar ? chess.turn() : 'w');
  seleccion = null; destinos = new Map();
  controls.target.set(0, 0, 0);
  sincronizar(); actualizarHud();
  mostrar(null); $('hud').classList.remove('oculto'); $('r-volver').classList.add('oculto'); $('pensando').classList.add('oculto');
  enPartida = true; orbitaMenu = false; controls.enabled = false; bloqueo = true;
  moverCamara(vistaActual, 1100).then(() => {
    controls.enabled = true; bloqueo = false; guardarPartida();
    const fin = revisarFin(); if (fin) { terminar(fin); return; }
    if (estado.modo === 'ia' && chess.turn() !== estado.humano) turnoIA();
  });
}
function guardarPartida() { if (enPartida && !estado.fin) guardar('colva-partida', { pgn: chess.pgn(), conf: { modo: estado.modo, humano: estado.humano, nivel: estado.nivel, reloj: estado.reloj, tiempos: estado.tiempos } }); }
function borrarPartida() { try { localStorage.removeItem('colva-partida'); } catch (e) {} }
function irAlMenu() {
  partidaId++; idIA++; enPartida = false; bloqueo = false; pausado = false; tweens.clear(); saltando = false;
  $('hud').classList.add('oculto'); $('r-volver').classList.add('oculto');
  controls.enabled = false; orbitaMenu = true; controls.target.set(0, 0, 0);
  chess = new Chess(); estado.fin = null; sincronizar();
  $('m-continuar').classList.toggle('oculto', !leer('colva-partida', null));
  mostrar('menu');
}

// ---------- Botones ----------
document.addEventListener('click', (e) => { const v = e.target.closest('[data-volver]'); if (v) mostrar(v.dataset.volver); });
function grupoOpciones(id, alElegir) {
  const cont = $(id);
  cont.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; for (const x of cont.children) x.classList.toggle('on', x === b); alElegir?.(b.dataset.v); sonido('tic'); });
  return () => cont.querySelector('.on')?.dataset.v;
}
const elegidoColor = grupoOpciones('p-color'), elegidoNivel = grupoOpciones('p-nivel'), elegidoReloj = grupoOpciones('p-reloj');
let modoPreparar = 'ia';
$('m-ia').onclick = () => { iniciarAudio(); modoPreparar = 'ia'; $('p-titulo').textContent = 'Jugar contra el sistema'; $('p-bloque-ia').classList.remove('oculto'); mostrar('preparar'); };
$('m-local').onclick = () => { iniciarAudio(); modoPreparar = 'local'; $('p-titulo').textContent = 'Jugar con amigos'; $('p-bloque-ia').classList.add('oculto'); mostrar('preparar'); };
$('m-como').onclick = () => mostrar('como');
// Personaliza tu estilo: elegir tablero
function marcarTablero() { for (const id of ['e-tableros', 'a-tablero']) for (const b of $(id).children) b.classList.toggle('on', b.dataset.v === AJ.tablero); }
function elegirTablero(v) { if (v === AJ.tablero) return; AJ.tablero = v; guardarAjustes(); ponerTablero(v); aplicarCalidad(); marcarTablero(); }
$('m-estilo').onclick = () => { marcarTablero(); mostrar('estilo'); };
$('e-tableros').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { elegirTablero(b.dataset.v); sonido('tic'); } });
// Colección Real: arte de referencia de las 12 figuras
const FIGURAS = [['rey', 'Rey'], ['reina', 'Reina'], ['alfil', 'Alfil'], ['caballo', 'Caballo'], ['torre', 'Torre'], ['peon', 'Peón']];
function pintarColeccion(f) { $('k-galeria').innerHTML = FIGURAS.map(([a, n]) => `<figure><img src="arte/coleccion/${a}-${f}.jpg" alt="${n} ${f === 'blanco' ? 'blanco' : 'negro'}" loading="lazy"><figcaption>${n}</figcaption></figure>`).join(''); }
grupoOpciones('k-faccion', pintarColeccion);
$('m-coleccion').onclick = () => { pintarColeccion($('k-faccion').querySelector('.on').dataset.v); mostrar('coleccion'); };
$('m-ajustes').onclick = () => { volverDeAjustes = 'menu'; abrirAjustes(); };
$('m-continuar').onclick = () => { const s = leer('colva-partida', null); if (s) { iniciarAudio(); empezar(s.conf, s.pgn); } };
let ultimaConf = null;
$('p-jugar').onclick = () => {
  const r = elegidoReloj(), reloj = r && r !== '0' ? { base: +r.split(',')[0], inc: +r.split(',')[1] } : null;
  ultimaConf = { modo: modoPreparar, humano: elegidoColor() || 'w', nivel: +(elegidoNivel() || 2), reloj, tiempos: null };
  borrarPartida(); empezar(ultimaConf);
};
$('saltar').onclick = () => { saltando = true; };
$('h-camara').onclick = () => { if (bloqueo && !estado.fin) return; vistaActual = vistaActual === 'w' ? 'b' : 'w'; moverCamara(vistaActual, 800); actualizarHud(); };
$('h-deshacer').onclick = () => {
  if (bloqueo || estado.fin || !chess.history().length) return;
  partidaId++; idIA++;
  chess.undo();
  if (estado.modo === 'ia' && chess.turn() !== estado.humano && chess.history().length) chess.undo();
  if (estado.modo === 'ia' && chess.turn() !== estado.humano) { sincronizar(); actualizarHud(); guardarPartida(); turnoIA(); return; }
  sincronizar(); actualizarHud(); guardarPartida();
};
$('h-rendir').onclick = async () => {
  if (estado.fin) return;
  const quien = estado.modo === 'ia' ? estado.humano : chess.turn();
  if (await confirmar('¿Rendirse?', estado.modo === 'ia' ? 'La partida termina y gana el sistema.' : 'Se rinden ' + REINOS[quien].las + ', que tienen el turno.')) {
    partidaId++; idIA++; tweens.clear(); $('pensando').classList.add('oculto');
    terminar({ gana: quien === 'w' ? 'b' : 'w', motivo: 'Abandono: se rindieron ' + REINOS[quien].las });
  }
};
$('h-tablas').onclick = async () => {
  if (estado.fin || bloqueo) return;
  if (estado.modo === 'local') { if (await confirmar('¿Tablas?', '¿Los dos jugadores aceptan terminar en empate?')) terminar({ gana: null, motivo: 'Tablas por acuerdo' }); return; }
  // La IA acepta si no va ganando en material y ya se jugaron al menos 20 jugadas.
  let suyo = 0, mio = 0;
  for (const f of chess.board()) for (const p of f) if (p) (p.color === estado.humano ? (mio += VALOR[p.type]) : (suyo += VALOR[p.type]));
  if (chess.history().length >= 40 && suyo <= mio) terminar({ gana: null, motivo: 'Tablas por acuerdo: el sistema aceptó' });
  else avisar('El sistema rechaza las tablas', 1600);
};
$('h-menu').onclick = () => { if (estado.fin) return; pausado = true; mostrar('pausa'); };
$('z-seguir').onclick = () => { pausado = false; mostrar(null); if (pendienteIA) { const j = pendienteIA; pendienteIA = null; aplicarJugadaIA(j); } };
$('z-ajustes').onclick = () => { volverDeAjustes = 'pausa'; abrirAjustes(); };
$('z-menu').onclick = () => { guardarPartida(); irAlMenu(); };
$('r-revancha').onclick = () => { borrarPartida(); empezar({ ...(ultimaConf || estado), tiempos: null }); };
$('r-menu').onclick = () => irAlMenu();
$('r-ver').onclick = () => { mostrar(null); $('r-volver').classList.remove('oculto'); controls.enabled = true; };
$('r-volver').onclick = () => { $('r-volver').classList.add('oculto'); mostrar('resultado'); };

function abrirAjustes() {
  marcarTablero();
  for (const [id, k] of [['a-anim', 'anim'], ['a-calidad', 'calidad']]) for (const b of $(id).children) b.classList.toggle('on', b.dataset.v === AJ[k]);
  $('a-ayudas').checked = AJ.ayudas; $('a-girar').checked = AJ.girar; $('a-vol').value = AJ.vol; $('a-vol-v').textContent = Math.round(AJ.vol * 100) + '%';
  mostrar('ajustes');
}
grupoOpciones('a-anim', (v) => { AJ.anim = v; guardarAjustes(); });
grupoOpciones('a-tablero', (v) => elegirTablero(v));
grupoOpciones('a-calidad', (v) => { AJ.calidad = v; guardarAjustes(); aplicarCalidad(); });
$('a-ayudas').onchange = (e) => { AJ.ayudas = e.target.checked; guardarAjustes(); dibujarMarcas(); };
$('a-girar').onchange = (e) => { AJ.girar = e.target.checked; guardarAjustes(); };
$('a-vol').oninput = (e) => { AJ.vol = +e.target.value; $('a-vol-v').textContent = Math.round(AJ.vol * 100) + '%'; if (master) master.gain.value = AJ.vol; guardarAjustes(); };
$('a-cerrar').onclick = () => mostrar(volverDeAjustes === 'pausa' ? 'pausa' : 'menu');
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && enPartida && !estado.fin) { if (pausado) $('z-seguir').onclick(); else $('h-menu').onclick(); }
  if (e.key === ' ' && !$('saltar').classList.contains('oculto')) { e.preventDefault(); saltando = true; }
});

// ---------- Bucle principal ----------
const reloj3d = new THREE.Clock();
let tiempo = 0, ultimoSeg = 0;
function bucle() {
  requestAnimationFrame(bucle);
  const dtReal = reloj3d.getDelta(), dt = Math.min(0.05, dtReal); tiempo += dt;
  actualizarTweens(dt); actualizarEfectos(dt);
  for (const a of animables) a(dt);
  for (const a of animTablero) a(dt);
  for (const m of grupoMarcas.children) if (m.userData.latido) m.material.opacity = 0.6 + Math.sin(tiempo * 6) * 0.3;
  // Reloj de ajedrez: corre solo cuando el jugador puede mover
  if (enPartida && estado.tiempos && !estado.fin && !pausado && numJugadas >= 1 && !(bloqueo && estado.modo !== 'ia') && tweens.size === 0) {
    const c = chess.turn(); estado.tiempos[c] -= Math.min(dtReal, 5) * 1000; // tiempo real
    if (estado.tiempos[c] <= 0) {
      estado.tiempos[c] = 0; partidaId++; idIA++; $('pensando').classList.add('oculto');
      const otro = c === 'w' ? 'b' : 'w';
      terminar(insuficiente(otro) ? { gana: null, motivo: 'Se acabó el tiempo, pero el rival no tiene material para dar mate' } : { gana: otro, motivo: 'Se acabó el tiempo de ' + REINOS[c].las });
    }
    if (tiempo - ultimoSeg > 0.1) { ultimoSeg = tiempo; actualizarRelojes(); }
  }
  if (orbitaMenu) { const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)); s.theta += dt * 0.08; s.radius += (15 - s.radius) * 0.02; s.phi += (0.95 - s.phi) * 0.02; camera.position.setFromSpherical(s).add(controls.target); camera.lookAt(controls.target); }
  else if (controls.enabled) controls.update(); else camera.lookAt(controls.target);
  let off = null;
  if (temblor > 0.001) { off = new V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(temblor * 0.25); camera.position.add(off); temblor *= Math.pow(0.02, dt); }
  if (bloom.enabled) composer.render(); else renderer.render(scene, camera);
  if (off) camera.position.sub(off);
}
function actualizarRelojes() {
  const abajo = colorAbajo(), arriba = abajo === 'w' ? 'b' : 'w';
  for (const [id, c] of [['j-abajo', abajo], ['j-arriba', arriba]]) { const r = $(id).querySelector('.reloj'); r.textContent = formatoTiempo(estado.tiempos[c]); r.classList.toggle('poco', estado.tiempos[c] < 20000); }
}

// ---------- Arranque ----------
async function arrancar() {
  const barra = (p, txt) => { $('carga-barra').style.width = p + '%'; if (txt) $('carga-txt').textContent = txt; };
  aplicarCalidad(); barra(20, 'Encendiendo el salón…');
  try { await Promise.race([document.fonts.load('700 38px Cinzel'), new Promise((r) => setTimeout(r, 2500))]); } catch (e) {}
  crearEntorno(scene, animables); barra(45, 'Puliendo el mármol…');
  ponerTablero(AJ.tablero); barra(65, 'Preparando la Colección Real…');
  await cargarModelos((k) => barra(65 + k * 25));
  sincronizar(); barra(100, '¡Listo!');
  bucle();
  await new Promise((r) => setTimeout(r, 350));
  mostrar('inicio');
  const seguir = () => { removeEventListener('keydown', seguir); $('inicio').removeEventListener('pointerup', seguir); iniciarAudio(); irAlMenu(); };
  addEventListener('keydown', seguir); $('inicio').addEventListener('pointerup', seguir);
}
arrancar().catch((e) => { console.error(e); $('carga-txt').textContent = 'No se pudo iniciar el juego. Revisa tu conexión a internet y recarga la página.'; });

if (PRUEBA) window.__jdr = {
  get chess() { return chess; }, get estado() { return estado; }, AJ, piezas: () => piezas,
  jugar: (from, to, promotion) => jugar({ from, to, promotion }), tocar, irAlMenu, empezar,
  cargarFen: (fen) => { chess.load(fen); sincronizar(); actualizarHud(); },
  ocupado: () => bloqueo || tweens.size > 0,
  camara: (x, y, z) => { camera.position.set(x, y, z); controls.update(); },
  pantalla: (x, y) => casillaEn(x, y), marcas: grupoMarcas, seleccion: () => [seleccion, [...destinos.keys()]],
};
