// Jaque de Reinos · by FlexGo Group — Motor propio de la IA rival (Web Worker).
// Las reglas oficiales de la partida las aplica chess.js en juego.js; este motor solo
// "piensa" la jugada de la IA. Si alguna vez propusiera una jugada no válida, juego.js la descarta.
// Tablero 0x88: casilla = fila*16 + columna (fila 0 = fila 1 del tablero, columna 0 = "a").

const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6, BLANCO = 0, NEGRO = 8;
const VALOR = [0, 100, 320, 335, 500, 900, 0];
const MATE = 100000, INF = 1e9;

const tab = new Int8Array(128);
let lado = BLANCO, enroque = 0, alPaso = -1, medio = 0, clave = 0;
const rey = [4, 116];
const pila = []; // deshacer
let hist = [];   // claves de posiciones (partida + búsqueda) para detectar repeticiones

// ---------- Claves Zobrist (32 bits) ----------
let semilla = 0x9e3779b9;
const azar = () => { semilla ^= semilla << 13; semilla ^= semilla >>> 17; semilla ^= semilla << 5; return semilla | 0; };
const ZP = []; for (let p = 0; p < 16; p++) { ZP.push(new Int32Array(128)); for (let s = 0; s < 128; s++) ZP[p][s] = azar(); }
const ZLADO = azar(), ZENR = new Int32Array(16).map(azar), ZEP = new Int32Array(8).map(azar);

const MASCARA = new Uint8Array(128).fill(15);
MASCARA[0] = 13; MASCARA[7] = 14; MASCARA[4] = 12; MASCARA[112] = 7; MASCARA[119] = 11; MASCARA[116] = 3;

// ---------- Tablas de posición (vista de las blancas, fila 8 arriba) ----------
const PST = {
  [P]: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  [N]: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  [B]: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  [R]: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  [Q]: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  [K]: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
};
const REY_FINAL = [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50];
const idx = (s, color) => { const f = s & 7, r = s >> 4; return color === BLANCO ? (7 - r) * 8 + f : r * 8 + f; };

// ---------- Cargar FEN ----------
const LETRA = { p: P, n: N, b: B, r: R, q: Q, k: K };
const aCasilla = (t) => (t.charCodeAt(1) - 49) * 16 + (t.charCodeAt(0) - 97);
const aTexto = (s) => String.fromCharCode(97 + (s & 7)) + String.fromCharCode(49 + (s >> 4));
function cargar(fen) {
  tab.fill(0);
  const [pos, l, en, ep, hm] = fen.split(' ');
  let r = 7, f = 0;
  for (const c of pos) {
    if (c === '/') { r--; f = 0; continue; }
    if (c >= '1' && c <= '8') { f += +c; continue; }
    const color = c === c.toLowerCase() ? NEGRO : BLANCO;
    const s = r * 16 + f; tab[s] = LETRA[c.toLowerCase()] | color;
    if ((tab[s] & 7) === K) rey[color ? 1 : 0] = s;
    f++;
  }
  lado = l === 'w' ? BLANCO : NEGRO;
  enroque = (en.includes('K') ? 1 : 0) | (en.includes('Q') ? 2 : 0) | (en.includes('k') ? 4 : 0) | (en.includes('q') ? 8 : 0);
  alPaso = ep && ep !== '-' ? aCasilla(ep) : -1;
  medio = +hm || 0;
  clave = calcularClave();
}
function calcularClave() {
  let h = 0;
  for (let s = 0; s < 128; s++) if (!(s & 0x88) && tab[s]) h ^= ZP[tab[s]][s];
  if (lado) h ^= ZLADO;
  h ^= ZENR[enroque];
  if (alPaso >= 0) h ^= ZEP[alPaso & 7];
  return h;
}

// ---------- Ataques ----------
const DN = [33, 31, 18, 14, -33, -31, -18, -14], DA = [15, 17, -15, -17], DT = [1, -1, 16, -16], DR = [1, -1, 16, -16, 15, 17, -15, -17];
function atacada(s, por) { // ¿la casilla s está atacada por el color "por"?
  if (por === BLANCO) { if (!((s - 15) & 0x88) && tab[s - 15] === P) return true; if (!((s - 17) & 0x88) && tab[s - 17] === P) return true; }
  else { if (!((s + 15) & 0x88) && tab[s + 15] === (P | NEGRO)) return true; if (!((s + 17) & 0x88) && tab[s + 17] === (P | NEGRO)) return true; }
  for (const d of DN) { const t = s + d; if (!(t & 0x88) && tab[t] === (N | por)) return true; }
  for (const d of DR) { const t = s + d; if (!(t & 0x88) && tab[t] === (K | por)) return true; }
  for (const d of DT) { let t = s + d; while (!(t & 0x88)) { const p = tab[t]; if (p) { if (p === (R | por) || p === (Q | por)) return true; break; } t += d; } }
  for (const d of DA) { let t = s + d; while (!(t & 0x88)) { const p = tab[t]; if (p) { if (p === (B | por) || p === (Q | por)) return true; break; } t += d; } }
  return false;
}
const enJaque = () => atacada(rey[lado ? 1 : 0], lado ^ 8);

// ---------- Generar jugadas (pseudolegales) ----------
// jugada = desde | hasta<<7 | corona<<14 | marcas<<17   (marcas: 1 al paso, 2 enroque, 4 doble avance)
const J = (d, h, c = 0, m = 0) => d | (h << 7) | (c << 14) | (m << 17);
function generar(soloCapturas) {
  const out = [], yo = lado, otro = lado ^ 8;
  for (let s = 0; s < 128; s++) {
    if (s & 0x88) { s += 7; continue; }
    const p = tab[s]; if (!p || (p & 8) !== yo) continue;
    const t = p & 7;
    if (t === P) {
      const ad = yo === BLANCO ? 16 : -16, ini = yo === BLANCO ? 1 : 6, ult = yo === BLANCO ? 7 : 0;
      const u = s + ad;
      if (!(u & 0x88) && !tab[u]) {
        if ((u >> 4) === ult) { for (const c of [Q, N, R, B]) out.push(J(s, u, c)); }
        else if (!soloCapturas) { out.push(J(s, u)); if ((s >> 4) === ini && !tab[u + ad]) out.push(J(s, u + ad, 0, 4)); }
      }
      for (const lat of [-1, 1]) {
        const c = u + lat; if (c & 0x88) continue;
        if (tab[c] && (tab[c] & 8) === otro) { if ((c >> 4) === ult) for (const k of [Q, N, R, B]) out.push(J(s, c, k)); else out.push(J(s, c)); }
        else if (c === alPaso) out.push(J(s, c, 0, 1));
      }
      continue;
    }
    const dirs = t === N ? DN : t === B ? DA : t === R ? DT : DR;
    const desliza = t === B || t === R || t === Q;
    for (const d of dirs) {
      let u = s + d;
      while (!(u & 0x88)) {
        const q = tab[u];
        if (q) { if ((q & 8) === otro) out.push(J(s, u)); break; }
        if (!soloCapturas) out.push(J(s, u));
        if (!desliza) break;
        u += d;
      }
    }
    if (t === K && !soloCapturas) {
      const base = yo === BLANCO ? 0 : 112, bk = yo === BLANCO ? 1 : 4, bq = yo === BLANCO ? 2 : 8;
      if (s === base + 4) {
        if ((enroque & bk) && !tab[base + 5] && !tab[base + 6] && tab[base + 7] === (R | yo) && !atacada(base + 4, otro) && !atacada(base + 5, otro) && !atacada(base + 6, otro)) out.push(J(s, base + 6, 0, 2));
        if ((enroque & bq) && !tab[base + 3] && !tab[base + 2] && !tab[base + 1] && tab[base] === (R | yo) && !atacada(base + 4, otro) && !atacada(base + 3, otro) && !atacada(base + 2, otro)) out.push(J(s, base + 2, 0, 2));
      }
    }
  }
  return out;
}

// ---------- Hacer y deshacer ----------
function hacer(m) {
  const d = m & 127, h = (m >> 7) & 127, c = (m >> 14) & 7, fl = m >> 17;
  const p = tab[d]; let cap = tab[h], capS = h;
  pila.push(m, cap, enroque, alPaso, medio, clave);
  if (fl & 1) { capS = lado === BLANCO ? h - 16 : h + 16; cap = tab[capS]; tab[capS] = 0; clave ^= ZP[cap][capS]; pila[pila.length - 5] = cap; }
  else if (cap) clave ^= ZP[cap][h];
  clave ^= ZP[p][d];
  const nueva = c ? (c | lado) : p;
  tab[h] = nueva; tab[d] = 0; clave ^= ZP[nueva][h];
  if (fl & 2) {
    const [rd, rh] = h > d ? [d + 3, d + 1] : [d - 4, d - 1];
    const tr = tab[rd]; tab[rh] = tr; tab[rd] = 0; clave ^= ZP[tr][rd] ^ ZP[tr][rh];
  }
  if ((p & 7) === K) rey[lado ? 1 : 0] = h;
  if (alPaso >= 0) clave ^= ZEP[alPaso & 7];
  alPaso = fl & 4 ? (d + h) >> 1 : -1;
  if (alPaso >= 0) clave ^= ZEP[alPaso & 7];
  clave ^= ZENR[enroque]; enroque &= MASCARA[d] & MASCARA[h]; clave ^= ZENR[enroque];
  medio = (p & 7) === P || cap ? 0 : medio + 1;
  lado ^= 8; clave ^= ZLADO;
  hist.push(clave);
}
function deshacer() {
  hist.pop();
  clave = pila.pop(); medio = pila.pop(); alPaso = pila.pop(); enroque = pila.pop();
  const cap = pila.pop(), m = pila.pop();
  lado ^= 8;
  const d = m & 127, h = (m >> 7) & 127, c = (m >> 14) & 7, fl = m >> 17;
  const p = c ? (P | lado) : tab[h];
  tab[d] = p; tab[h] = 0;
  if (fl & 1) tab[lado === BLANCO ? h - 16 : h + 16] = cap; else tab[h] = cap;
  if (fl & 2) { const [rd, rh] = h > d ? [d + 3, d + 1] : [d - 4, d - 1]; tab[rd] = tab[rh]; tab[rh] = 0; }
  if ((p & 7) === K) rey[lado ? 1 : 0] = d;
}
// Hace la jugada solo si es legal (no deja al propio rey en jaque).
function hacerLegal(m) { hacer(m); if (atacada(rey[lado ^ 8 ? 1 : 0], lado)) { deshacer(); return false; } return true; }

// ---------- Evaluación (desde el lado que mueve) ----------
function evaluar() {
  let mg = 0, piezasMayores = 0;
  for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const p = tab[s]; if (p && (p & 7) !== P && (p & 7) !== K) piezasMayores += VALOR[p & 7]; }
  const final = piezasMayores <= 2600;
  for (let s = 0; s < 128; s++) {
    if (s & 0x88) { s += 7; continue; }
    const p = tab[s]; if (!p) continue;
    const t = p & 7, color = p & 8;
    const v = VALOR[t] + (t === K && final ? REY_FINAL : PST[t])[idx(s, color)];
    mg += color === BLANCO ? v : -v;
  }
  return lado === BLANCO ? mg : -mg;
}

// ---------- Búsqueda ----------
let nodos = 0, limite = 0, abortado = false, mejorRaiz = 0, ruidoRaiz = null;
const asesinas = [];
const hayRepeticion = () => { for (let i = hist.length - 3; i >= 0 && i >= hist.length - 1 - medio; i -= 2) if (hist[i] === clave) return true; return false; };
function ordenar(js, ply, primero) {
  const k = asesinas[ply] || [];
  const nota = js.map((m) => {
    if (m === primero) return 1e7;
    const h = (m >> 7) & 127, c = (m >> 14) & 7;
    const v = tab[h] & 7;
    if (v) return 1e6 + VALOR[v] * 10 - VALOR[tab[m & 127] & 7] / 10;
    if (c) return 9e5 + VALOR[c];
    if (m === k[0]) return 8e5; if (m === k[1]) return 7e5;
    return 0;
  });
  const orden = js.map((_, i) => i).sort((a, b) => nota[b] - nota[a]);
  return orden.map((i) => js[i]);
}
function quies(alfa, beta, ply) {
  if ((++nodos & 2047) === 0 && performance.now() > limite) abortado = true;
  if (abortado) return 0;
  const quieto = evaluar();
  if (quieto >= beta) return beta;
  if (quieto > alfa) alfa = quieto;
  if (ply > 40) return quieto;
  for (const m of ordenar(generar(true), 63, 0)) {
    if (!hacerLegal(m)) continue;
    const v = -quies(-beta, -alfa, ply + 1); deshacer();
    if (abortado) return 0;
    if (v >= beta) return beta;
    if (v > alfa) alfa = v;
  }
  return alfa;
}
function buscar(prof, alfa, beta, ply) {
  if ((++nodos & 2047) === 0 && performance.now() > limite) abortado = true;
  if (abortado) return 0;
  if (ply > 0 && (medio >= 100 || hayRepeticion())) return 0;
  const jaque = enJaque();
  if (jaque && ply < 30) prof++;
  if (prof <= 0) return quies(alfa, beta, ply);
  let legales = 0, mejor = -INF;
  for (const m of ordenar(generar(false), ply, ply === 0 ? mejorRaiz : 0)) {
    if (!hacerLegal(m)) continue;
    legales++;
    // En la raíz se suma un poco de azar para variar; la ventana se corre igual para no elegir jugadas descartadas.
    const r = ply === 0 && ruidoRaiz ? ruidoRaiz.get(m) || 0 : 0;
    const v = -buscar(prof - 1, -(beta - r), -(alfa - r), ply + 1) + r;
    deshacer();
    if (abortado) return 0;
    if (v > mejor) { mejor = v; if (ply === 0) mejorRaiz = m; }
    if (v > alfa) alfa = v;
    if (alfa >= beta) {
      if (!(tab[(m >> 7) & 127])) { const k = asesinas[ply] || (asesinas[ply] = [0, 0]); if (k[0] !== m) { k[1] = k[0]; k[0] = m; } }
      break;
    }
  }
  if (!legales) return jaque ? -MATE + ply : 0;
  return mejor;
}

// Niveles: 1 Aprendiz, 2 Escudero, 3 Caballero, 4 Maestro
const NIVELES = {
  1: { prof: 1, ms: 400, ruido: 120, azar: 0.15 },
  2: { prof: 3, ms: 800, ruido: 30, azar: 0.03 },
  3: { prof: 5, ms: 1500, ruido: 12, azar: 0 },
  4: { prof: 14, ms: 3000, ruido: 4, azar: 0 },
};
function pensar(fen, historial, nivel) {
  const cfg = NIVELES[nivel] || NIVELES[2];
  hist = [];
  for (const f of historial) { cargar(f); hist.push(clave); }
  cargar(fen); hist.push(clave);
  pila.length = 0; asesinas.length = 0;
  const legales = generar(false).filter((m) => { if (!hacerLegal(m)) return false; deshacer(); return true; });
  if (!legales.length) return null;
  if (legales.length === 1 || Math.random() < cfg.azar) return legales[(Math.random() * legales.length) | 0];
  ruidoRaiz = new Map(legales.map((m) => [m, (Math.random() * 2 - 1) * cfg.ruido]));
  limite = performance.now() + cfg.ms; abortado = false; nodos = 0; mejorRaiz = 0;
  let elegida = legales[0];
  for (let p = 1; p <= cfg.prof; p++) {
    const v = buscar(p, -INF, INF, 0);
    if (abortado) break;
    elegida = mejorRaiz;
    if (Math.abs(v) > MATE - 100) break; // ya encontró un mate
  }
  return elegida;
}
function perft(prof) {
  if (!prof) return 1;
  let n = 0;
  for (const m of generar(false)) { if (!hacerLegal(m)) continue; n += perft(prof - 1); deshacer(); }
  return n;
}

self.onmessage = (e) => {
  const d = e.data;
  if (d.tipo === 'perft') { cargar(d.fen); hist = []; const t = performance.now(); const n = perft(d.prof); self.postMessage({ id: d.id, n, ms: performance.now() - t }); return; }
  const m = pensar(d.fen, d.historial || [], d.nivel);
  if (m == null) { self.postMessage({ id: d.id, jugada: null }); return; }
  const c = (m >> 14) & 7;
  self.postMessage({ id: d.id, jugada: { from: aTexto(m & 127), to: aTexto((m >> 7) & 127), promotion: c ? ' pnbrqk'[c] : undefined }, nodos });
};
