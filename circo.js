// Protótipo v2 do Circo dos Robsons, vista de cima (3/4), tudo desenhado em código.
// Áreas: entrada e bilheteria (chegada pela floresta) e praça central, com troca de área (escurece/clareia).
// Mapa em estrela: da praça saem o picadeiro (norte), as tendas (leste), a área dos jabutis (oeste) e a
// entrada (sul). Picadeiro, tendas e jabutis ainda não existem: essas saídas só avisam o destino no painel.
// A personagem e o Vigia da Entrada são provisórios; depois entram os sprites vistos de cima.
(function () {
'use strict';
const canvas = document.getElementById('circo'), ctx = canvas.getContext('2d');
const W = 640, H = 360;
ctx.imageSmoothingEnabled = false;

// ================================================================ paleta e utilitários
const C = { out: '#24121a', red: '#b8323a', cream: '#f0e0b0', gold: '#f0b43c', wood: '#8a5a34', woodD: '#5a381e', woodL: '#b07a4a', straw: '#d8b25a', strawD: '#a8843a', metal: '#3a3440' };
function rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
const RED = rgb(C.red), CREAM = rgb(C.cream), GOLD = rgb(C.gold), OUT = rgb(C.out), WOOD = rgb(C.wood), WOODD = rgb(C.woodD), WOODL = rgb(C.woodL), STRAW = rgb(C.straw), STRAWD = rgb(C.strawD), METAL = rgb(C.metal);
const dk = (c, f) => [Math.min(255, c[0] * f) | 0, Math.min(255, c[1] * f) | 0, Math.min(255, c[2] * f) | 0];
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
function hash(x, y) { let n = (x * 374761393 + y * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; }
function mk(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; if (fn) fn(g, w, h); return c; }
// Pinta pixel a pixel: f(x,y) devolve [r,g,b] ou null (transparente).
function pintar(w, h, f) {
  const c = mk(w, h), g = c.getContext('2d'), d = g.createImageData(w, h), a = d.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = f(x, y); if (!v) continue;
    const k = (y * w + x) * 4; a[k] = v[0]; a[k + 1] = v[1]; a[k + 2] = v[2]; a[k + 3] = 255;
  }
  g.putImageData(d, 0, 0); return c;
}
// Contorno escuro de 1 px em volta do desenho (a imagem cresce 1 px de cada lado).
function contorno(src, cor) {
  const w = src.width + 2, h = src.height + 2, c = mk(w, h, g => g.drawImage(src, 1, 1)), g = c.getContext('2d');
  const d = g.getImageData(0, 0, w, h), a = d.data, v = rgb(cor), add = [];
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 128;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (op(x, y)) continue;
    if (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1)) add.push(x, y);
  }
  for (let i = 0; i < add.length; i += 2) { const k = (add[i + 1] * w + add[i]) * 4; a[k] = v[0]; a[k + 1] = v[1]; a[k + 2] = v[2]; a[k + 3] = 255; }
  g.putImageData(d, 0, 0); return c;
}
function distSeg(px, py, s) {
  const [x1, y1, x2, y2] = s, dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
const COR_CAMINHO = [136, 102, 68], COR_TERRA = [96, 68, 46], COR_SERRAGEM = [200, 164, 112];
// Grama do lado de fora (praça, entrada, tendas, jardim dos jabutis), com folhinhas claras e florzinhas
function grama(x, y, v) {
  const f = hash(x * 7, y * 3);
  if (f > 0.996) return [236, 214, 120];
  if (f > 0.992) return [232, 150, 170];
  if (f > 0.989) return [240, 236, 224];
  const t = hash(x, y);
  if (t > 0.93) return dk([58, 96, 44], v);
  if (t < 0.05) return dk([26, 50, 26], v);
  return dk([38, 70, 34], v); // verde escuro
}
// Copas das árvores além da paliçada, ao sol (b = ondulação das copas, n = ruído)
function copaDia(x, y, b, n) {
  const k = clamp01(b + 0.4);
  if (k > 0.75 && hash(x * 3, y * 5) > 0.7) return [140, 196, 98];     // folhas pegando sol
  return dk([66, 128, 64], 0.62 + 0.45 * k + 0.08 * n);
}
// Letrinhas de 5 px de altura para as placas pintadas (só as letras usadas nas placas)
const FONTE3 = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'], G: ['.##', '#..', '#.#', '#.#', '.##'], I: ['###', '.#.', '.#.', '.#.', '###'],
  J: ['..#', '..#', '..#', '#.#', '.#.'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'], O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'], S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'],
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'],
  3: ['##.', '..#', '.#.', '..#', '##.'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '##.', '..#', '##.'],
  6: ['.##', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'],
  9: ['###', '#.#', '###', '..#', '##.'], ':': ['.', '#', '.', '#', '.']
};
const larguraTexto = t => [...t].reduce((s, ch) => s + (FONTE3[ch] ? FONTE3[ch][0].length : 2) + 1, -1);
function escrever(g, t, x, y, cor) {
  g.fillStyle = cor;
  for (const ch of t) {
    const gl = FONTE3[ch]; if (!gl) { x += 3; continue; }
    gl.forEach((row, r) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') g.fillRect(x + i, y + r, 1, 1); });
    x += gl[0].length + 1;
  }
}
// Porta de tenda com as cortinas abertas e presas por cordões dourados (referência: tenda listrada de porta
// franzida). dx = distância ao centro da porta, y0 = linha do alto da porta. Devolve null fora da porta.
function portaTenda(dx, y, y0, cor) {
  const ax = Math.abs(dx), t = y - y0;
  if (t < 0 || ax > 14) return null;
  if (t === 0 || ax === 14) return OUT;
  const abre = t < 14 ? 11 * Math.pow(t / 14, 0.6) : 11 - (t - 14) * 0.12; // meia-largura da abertura: cai reta depois do cordão
  if (ax < abre - 0.5) return t > 20 ? dk([170, 110, 60], 0.75) : dk([150, 70, 34], 0.3 + 0.55 * t / 20); // interior e chão iluminados
  if (ax < abre + 0.7) return OUT;                                      // beirada da cortina
  if (t >= 13 && t <= 15) return GOLD;                                  // cordão
  return dk(cor, ax % 3 === 0 ? 0.5 : 0.72);                            // pregas
}

// ================================================================ desenhos reaproveitados pelas áreas
// Lona grande (picadeiro) vista da praça
// Porta em arco com moldura dourada de lampadinhas e cortinas amarelas presas dos lados (referência: lona de
// noite com a porta iluminada). topoPorta = linha de cima do arco para cada distância ao centro.
const topoPorta = ax => 68 + 8 * (ax / 24) ** 2;
const LONA_LAMPADAS = []; // posições das lampadinhas da moldura, em coordenadas da imagem
for (let dx = -21; dx <= 21; dx += 6) LONA_LAMPADAS.push([180 + dx, Math.round(topoPorta(Math.abs(dx))) + 1]);
for (let y = 84; y <= 98; y += 7) LONA_LAMPADAS.push([158, y], [202, y]);
const lonaGrande = pintar(360, 104, (x, y) => {
  const cx = 180, ax = Math.abs(x - cx);
  if (ax <= 24 && y >= 68 && y <= 101 && y >= topoPorta(ax)) {
    const dentro = y - topoPorta(ax);
    if (ax >= 23 || dentro < 1 || y === 101) return OUT;
    if (ax >= 21 || dentro < 3) return GOLD; // moldura
    const t = y - topoPorta(ax) - 3, abre = t < 10 ? 15 * Math.pow(clamp01(t / 10), 0.6) : 15 - (t - 10) * 0.1;
    if (ax < abre - 0.5) return dk([150, 70, 34], 0.3 + 0.6 * clamp01((y - 72) / 29)); // luz lá de dentro
    if (ax < abre + 0.7) return OUT;
    if (t >= 9 && t <= 11) return RED; // cordão
    return dk([220, 168, 56], ax % 4 === 0 ? 0.72 : 0.95);
  }
  if (y < 72) {
    const ex = (x - cx) / 178, ey = (y - 72) / 80, r = ex * ex + ey * ey;
    if (r > 1) return null;
    if (r > 0.95) return OUT;
    const ang = Math.atan2(x - cx, y + 40), listra = Math.floor((ang + Math.PI) * 16 / Math.PI) % 2;
    return dk(listra ? RED : CREAM, 1 - 0.35 * Math.abs(ex) - 0.12 * (y / 72));
  }
  if (y < 84) {
    const i = Math.floor(x / 18), dx = x - (i * 18 + 9), dy = y - 72, rr = Math.sqrt(dx * dx + dy * dy * 1.6);
    if (x > 1 && x < 358 && rr < 9.5) return rr > 8.2 || dy < 1 ? OUT : (i % 2 ? GOLD : RED);
  }
  if (y >= 76 && y <= 101 && x >= 4 && x <= 356) {
    if (x === 4 || x === 356 || y === 101) return OUT;
    const dx = x - cx;
    const listra = Math.floor((x - 4) / 14) % 2;
    return dk(listra ? RED : CREAM, (1 - 0.4 * Math.pow(Math.abs(dx) / 178, 2)) * (y > 96 ? 0.8 : 1));
  }
  return null;
});
{ const g = lonaGrande.getContext('2d'); g.fillStyle = '#fff2c0'; for (const [x, y] of LONA_LAMPADAS) g.fillRect(x, y, 1, 1); }
// Tenda pequena
const tendaImg = (() => {
  const c = pintar(100, 92, (x, y) => {
    const cx = 50, dx = x - cx;
    if (y >= 4 && y <= 50) {
      const half = 4 + (y - 4) / 46 * 46;
      if (Math.abs(dx) > half) return null;
      if (Math.abs(dx) > half - 1.2 || y === 50) return OUT;
      const ang = Math.atan2(dx, y + 2), listra = Math.floor((ang + Math.PI) * 10 / Math.PI) % 2;
      return dk(listra ? RED : CREAM, 1 - 0.35 * Math.abs(dx) / 50);
    }
    if (y > 50 && y <= 58) {
      const i = Math.floor((x - 2) / 12), sx = x - (2 + i * 12 + 6), sy = y - 50, rr = Math.sqrt(sx * sx + sy * sy * 1.6);
      if (x >= 2 && x <= 98 && rr < 6.5) return rr > 5.4 ? OUT : (i % 2 ? GOLD : RED);
    }
    if (y > 52 && y <= 86 && x >= 4 && x <= 96) {
      if (x === 4 || x === 96 || y === 86) return OUT;
      const pt = portaTenda(dx, y, 59, RED); if (pt) return pt;
      const listra = Math.floor((x - 4) / 10) % 2;
      return dk(listra ? RED : CREAM, 1 - 0.3 * Math.abs(dx) / 50);
    }
    return null;
  });
  const g = c.getContext('2d');
  g.fillStyle = C.out; g.fillRect(49, 0, 2, 6); g.fillStyle = C.gold; g.fillRect(51, 0, 7, 2); g.fillRect(51, 2, 4, 1);
  return c;
})();
const mastro = contorno(pintar(40, 112, (x, y) => {
  if (x >= 18 && x <= 21 && y >= 8 && y <= 102) return x === 18 ? dk(((y + 2 * x) >> 2) % 2 ? RED : CREAM, 0.75) : (((y + 2 * x) >> 2) % 2 ? RED : CREAM);
  const bx = (x - 19.5) / 3.5, by = (y - 5) / 3.5; if (bx * bx + by * by <= 1) return GOLD;
  const ex = (x - 20) / 17, ey = (y - 104) / 7, r = ex * ex + ey * ey;
  if (r <= 1) return r > 0.8 ? WOODD : dk((x >> 2) % 2 ? WOODL : WOOD, 0.95 + 0.1 * (1 - r));
  return null;
}), C.out);
const caixote = contorno(pintar(22, 24, (x, y) => {
  if (y < 6) return (x === 0 || x === 21 || y === 0) ? WOODD : WOODL;
  if (x === 0 || x === 21 || y === 23 || y === 6) return WOODD;
  if (Math.abs((x - 1) - (y - 7) * 20 / 16) < 1.2) return WOODD;
  return (y - 6) % 6 === 5 ? WOODD : WOOD;
}), C.out);
const barril = contorno(pintar(16, 22, (x, y) => {
  const ex = (x - 7.5) / 7.5;
  if (y < 5) { const r = ex * ex + ((y - 2.5) / 2.5) ** 2; if (r > 1) return null; return r > 0.6 ? WOODD : dk(WOOD, 0.7); }
  if (y === 6 || y === 17) return GOLD;
  return dk(WOOD, 1.05 - 0.45 * Math.abs(ex));
}), C.out);
const banco = contorno(pintar(36, 16, (x, y) => {
  if (y >= 3 && y <= 7) return y === 3 ? WOODL : WOOD;
  if (y >= 8 && y <= 9) return WOODD;
  if (y >= 10 && ((x >= 3 && x <= 5) || (x >= 30 && x <= 32))) return WOODD;
  return null;
}), C.out);
const feno = contorno(pintar(26, 18, (x, y) => {
  if (x === 8 || x === 17) return WOODD;
  if (y < 6) return hash(x, y) > 0.7 ? STRAW : dk(STRAW, 1.12);
  return hash(x * 3, y) > 0.75 ? STRAWD : STRAW;
}), C.out);
const lanterna = contorno(pintar(10, 50, (x, y) => {
  if (y >= 1 && y <= 2 && x >= 2 && x <= 7) return METAL;
  if (y >= 3 && y <= 11 && x >= 1 && x <= 8) return (x === 1 || x === 8 || y === 3 || y === 11) ? METAL : dk(GOLD, 1.1);
  if (y >= 12 && y <= 47 && x >= 4 && x <= 5) return WOODD;
  if (y >= 46 && x >= 2 && x <= 7) return WOODD;
  return null;
}), C.out);
const postoArco = contorno(pintar(12, 66, (x, y) => {
  if (y < 5) return x >= 1 && x <= 10 ? GOLD : null;
  if (x >= 3 && x <= 8) return (Math.floor(y / 8) % 2 ? RED : CREAM);
  return null;
}), C.out);
// Bilheteria: placa no alto, toldo listrado de borda recortada, janela iluminada com o guichê em arco e
// saia listrada embaixo do balcão (referência: cabine de ingressos listrada)
const bilheteria = (() => {
  const SOBE = 12; // altura da placa acima do toldo
  const c = contorno(pintar(92, 88 + SOBE, (x, y0) => {
    if (y0 < SOBE) { // placa presa no toldo
      if (x >= 24 && x <= 67 && y0 <= 9) return (x === 24 || x === 67 || y0 === 0 || y0 === 9) ? WOODD : (y0 === 1 ? CREAM : dk(CREAM, 0.92));
      if (y0 > 9 && (x === 32 || x === 59)) return WOODD;
      return null;
    }
    const y = y0 - SOBE;
    if (y <= 24) {
      const half = 38 + y * 0.3, dx = x - 46;
      if (Math.abs(dx) > half) return null;
      return dk(Math.floor((dx + 64) / 9) % 2 ? RED : CREAM, 0.82 + 0.25 * (y / 24));
    }
    if (y <= 30) {
      const i = Math.floor(x / 10), sx = x - (i * 10 + 5), sy = y - 24, rr = Math.sqrt(sx * sx + sy * sy * 2);
      if (rr < 5.5 && x >= 1 && x <= 90) return rr > 4.6 ? OUT : (i % 2 ? GOLD : RED);
    }
    if (y <= 85 && x >= 6 && x <= 85) {
      if (x >= 22 && x <= 69 && y >= 36 && y <= 57) {
        if (x === 22 || x === 69 || y === 36) return WOODD;
        const gx = (x - 45.5) / 7, gy = (y - 58) / 9; // guichê em arco no pé do vidro
        if (gx * gx + gy * gy <= 1) return gx * gx + gy * gy > 0.75 ? WOODD : dk([90, 60, 40], 0.7);
        return dk([200, 140, 70], 0.5 + 0.55 * (y - 36) / 21);
      }
      if (x >= 18 && x <= 73 && y >= 58 && y <= 62) return y === 58 ? WOODL : WOOD;
      if (y >= 63) { // saia listrada
        if (y === 63) return dk(GOLD, 0.9);
        return dk(Math.floor((x - 6) / 7) % 2 ? RED : CREAM, 0.92 - 0.2 * ((y - 63) / 22));
      }
      if ((x - 6) % 8 === 7) return WOODD;
      return dk(Math.floor((x - 6) / 8) % 2 ? WOOD : WOODL, 0.95 - 0.18 * ((y - 30) / 55));
    }
    return null;
  }), C.out);
  const g = c.getContext('2d');
  escrever(g, 'INGRESSOS', 1 + 46 - Math.ceil(larguraTexto('INGRESSOS') / 2), 3, C.red);
  g.fillStyle = C.cream; g.fillRect(27, 54 + SOBE, 6, 4); g.fillStyle = C.out; g.fillRect(29, 55 + SOBE, 2, 2); // rolo de ingressos
  g.fillStyle = C.gold; g.fillRect(61, 54 + SOBE, 4, 3); g.fillRect(62, 53 + SOBE, 2, 1); // sininho
  return c;
})();
// Carroça de circo (frisos dourados, janelinha acesa); a cor do corpo muda (vermelha na entrada, verde nas tendas)
function fazerCarroca(cor) { return contorno(pintar(100, 62, (x, y) => {
  for (const [cx, cy] of [[16, 50], [84, 50]]) {
    const dx = x - cx, dy = (y - cy) * 1.1, d = Math.hypot(dx, dy);
    if (d <= 10) {
      if (d > 8.6) return WOODD;
      if (d < 2.2) return GOLD;
      const a = Math.atan2(dy, dx) * 4 / Math.PI;
      return Math.abs(a - Math.round(a)) < 0.18 ? GOLD : dk(WOODD, 0.8);
    }
  }
  if (y <= 11 && x >= 6 && x <= 93) return y <= 1 ? GOLD : dk(CREAM, 0.95 - 0.02 * y);
  if (y >= 12 && y <= 46 && x >= 4 && x <= 95) {
    if (y === 12 || y === 46 || x === 4 || x === 95 || y === 16 || y === 42) return GOLD;
    if (x >= 62 && x <= 80 && y >= 20 && y <= 34) return (x === 62 || x === 80 || y === 20 || y === 34) ? WOODD : dk([210, 150, 80], 0.7 + 0.4 * (y - 20) / 14);
    if (x >= 14 && x <= 50 && (y === 24 || y === 32) && (x & 1)) return dk(GOLD, 0.9); // arabescos
    return dk(cor, 0.95 - 0.25 * ((y - 12) / 34));
  }
  return null;
}), C.out); }
const carroca = fazerCarroca(RED);
// Pedestal da fila
const pilarFila = contorno(pintar(8, 16, (x, y) => {
  if (y <= 2 && x >= 2 && x <= 5) return GOLD;
  if (y > 2 && y <= 12 && x >= 3 && x <= 4) return dk(GOLD, 0.85);
  if (y >= 13 && x >= 1 && x <= 6) return dk(GOLD, 0.7);
  return null;
}), C.out);
// Pinheiro da floresta encantada, visto de cima em 3/4 (camadas de copa que diminuem para cima)
const pinheiro = contorno(pintar(56, 74, (x, y) => {
  const PINHO = [30, 40, 80], PINHO_L = [70, 92, 150];
  const camadas = [[28, 11, 7, 7], [28, 23, 14, 9], [28, 38, 21, 11], [28, 54, 27, 13]]; // de cima para baixo
  for (const [cx, cy, rx, ry] of camadas) {
    const ex = (x - cx) / rx, ey = (y - cy) / ry, r = ex * ex + ey * ey;
    if (r > 1) continue;
    const k = clamp01(0.55 - 0.45 * ex - 0.6 * ey);
    let c = [PINHO[0] + (PINHO_L[0] - PINHO[0]) * k, PINHO[1] + (PINHO_L[1] - PINHO[1]) * k, PINHO[2] + (PINHO_L[2] - PINHO[2]) * k];
    if (ey > 0.3 && r > 0.7) c = dk(c, 0.7);
    if (hash(x * 5, y * 7) > 0.85) c = dk(c, 1.15);
    return c.map(v => v | 0);
  }
  if (y >= 64 && y <= 71 && x >= 25 && x <= 30) return WOODD;
  return null;
}), C.out);

// ================================================================ personagens (vista de cima)
// A Lalai é desenhada pixel a pixel em lalai.js (a partir das referências em assets/characters/lalai/side) e é a
// base de estilo dos outros personagens. Aqui só se acrescenta o contorno escuro em volta de cada quadro.
// LALAI_OX / LALAI_OY: ponto de apoio do quadro (o meio dos pés fica em x, e a sola 1 pixel acima de y).
const LALAI = window.LalaiTopDown, LALAI_OX = LALAI.OX || 11, LALAI_OY = LALAI.OY || 31; // o desenho pode trazer o próprio ponto de apoio
const quadroLalai = (dir, passo, pose) => contorno(LALAI.quadro(dir, passo, pose), LALAI.CONTORNO || C.out); // a Lalai pode ter a cor de contorno própria
const SPR = {}; for (const d of ['baixo', 'cima', 'lado']) SPR[d] = [0, 1, 2].map(f => quadroLalai(d, f));
const SPR_SENTADA = {}; for (const d of ['baixo', 'cima', 'lado']) SPR_SENTADA[d] = quadroLalai(d, 0, 'sentada');
const SPR_MAOS = { cima: quadroLalai('cima', 0, 'maos'), lado: quadroLalai('lado', 0, 'maos') };
const PASSOS = [1, 0, 2, 0];
// Vigia da Entrada (o mesmo Vigia da floresta): quepe escuro com distintivo, cabelo e bigode grisalhos,
// uniforme azul-marinho com botões dourados e bolsa de couro a tiracolo. Chega ao circo junto com a Lalai.
const V = { cap: '#2a2c4a', capD: '#1a1a30', badge: '#f0b43c', hair: '#a4a4ae', skin: '#e8b890', must: '#cfcfd6', coat: '#2c3052', coatD: '#1e2038', btn: '#f0b43c', bag: '#8a5a34', bagD: '#5a381e', pants: '#22243a', pantsD: '#181a2c', shoe: '#141018', eye: '#1c1014', out: '#24121a' };
function spriteVigia(dir, f) { // f: 0 parado, 1 e 2 passos (como a personagem)
  return contorno(mk(22, 38, g => {
    const bob = f ? -1 : 0;
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(11 + x, 36 + y, w, h); };
    const S = (x, y, w, h, c) => R(x, y + bob, w, h, c); // parte de cima do corpo (sobe no passo)
    if (dir !== 'lado') {
      const ly = f === 1 ? -1 : 0, ry = f === 2 ? -1 : 0, la = f === 1 ? 1 : f === 2 ? -1 : 0;
      R(-4, -9 + ly, 3, 7, V.pants); R(-4, -2 + ly, 3, 2, V.shoe);
      R(1, -9 + ry, 3, 7, V.pants); R(1, -2 + ry, 3, 2, V.shoe);
      S(-8, -19 + la, 2, 8, V.coat); S(-8, -11 + la, 2, 1, V.skin);
      S(6, -19 - la, 2, 8, V.coat); S(6, -11 - la, 2, 1, V.skin);
      S(-6, -20, 12, 11, V.coat); S(-6, -10, 12, 1, V.coatD);
      if (dir === 'baixo') {
        S(0, -19, 1, 9, V.coatD); S(-1, -18, 1, 1, V.btn); S(-1, -15, 1, 1, V.btn); S(-1, -12, 1, 1, V.btn);
        for (let i = 0; i < 9; i++) S(4 - i, -20 + i, 1, 1, V.bag); // alça a tiracolo
        S(-9, -13, 4, 4, V.bag); S(-9, -10, 4, 1, V.bagD);
        S(-4, -28, 8, 8, V.skin);
        S(-5, -27, 1, 5, V.hair); S(4, -27, 1, 5, V.hair);
        S(-3, -25, 1, 1, V.eye); S(2, -25, 1, 1, V.eye);
        S(-3, -22, 6, 1, V.must);
        S(-5, -32, 10, 4, V.cap); S(-6, -28, 12, 1, V.capD); S(-1, -31, 2, 2, V.badge);
      } else {
        for (let i = 0; i < 9; i++) S(-5 + i, -20 + i, 1, 1, V.bag);
        S(5, -13, 4, 4, V.bag);
        S(-4, -28, 8, 7, V.hair); S(-3, -21, 6, 1, V.skin);
        S(-5, -32, 10, 4, V.cap); S(-6, -28, 12, 1, V.capD);
      }
    } else {
      const fx = f === 1 ? 1 : f === 2 ? -1 : 0;
      R(-3 - fx, -9, 3, 7, V.pantsD); R(-3 - fx, -2, 4, 2, V.shoe);
      R(-1 + fx, -9, 3, 7, V.pants); R(-1 + fx, -2, 5, 2, V.shoe);
      S(-8, -14, 3, 5, V.bag);
      S(-5, -20, 10, 11, V.coat); S(-5, -10, 10, 1, V.coatD);
      S(-1 - fx, -19, 3, 8, V.coatD); S(-1 - fx, -11, 3, 1, V.skin);
      S(-3, -28, 7, 8, V.skin); S(-4, -27, 3, 6, V.hair);
      S(2, -25, 1, 1, V.eye); S(2, -22, 3, 1, V.must); S(4, -24, 1, 1, V.skin);
      S(-4, -32, 8, 4, V.cap); S(2, -28, 5, 1, V.capD); S(1, -31, 1, 2, V.badge);
    }
  }), V.out);
}
const SPR_VIGIA = {}; for (const d of ['baixo', 'cima', 'lado']) SPR_VIGIA[d] = [0, 1, 2].map(f => spriteVigia(d, f));
// Irmão gêmeo do Bobinsky (gemeo.js): idêntico ao Bobinsky, faixa azul na cartola. Aparece antes dele.
const GEMEO = window.GemeoTopDown, GEMEO_OX = GEMEO.OX || 12, GEMEO_OY = GEMEO.OY || 43;
const quadroGemeo = (dir, passo, pose) => contorno(GEMEO.quadro(dir, passo, pose), GEMEO.CONTORNO || C.out);
const SPR_GEMEO = {}; for (const d of ['baixo', 'cima', 'lado']) SPR_GEMEO[d] = [0, 1, 2].map(f => quadroGemeo(d, f));
const SPR_GEMEO_SENT = {}; for (const d of ['baixo', 'cima', 'lado']) SPR_GEMEO_SENT[d] = quadroGemeo(d, 0, 'sentada');
const SPR_GEMEO_MAOS = { cima: quadroGemeo('cima', 0, 'maos'), lado: quadroGemeo('lado', 0, 'maos') };
// Jabuti de cartola e gravata-borboleta (como no ingresso), visto de cima em 3/4. f: 0 e 1 alternam as patas.
const J = { shell: [176, 112, 56], shellD: [120, 72, 36], shellL: [214, 150, 80], skin: '#e8b040', skinD: '#b8862a', hat: '#2a1418', band: '#b8323a', bow: '#e2602a', eye: '#1c1014', out: '#24121a' };
function spriteJabuti(dir, f) {
  return contorno(mk(26, 22, g => {
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(13 + x, 20 + y, w, h); };
    const casco = (cx, cy, rx, ry) => {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const ex = (x - cx) / rx, ey = (y - cy) / ry, r = ex * ex + ey * ey;
        if (r > 1) continue;
        let c = J.shell;
        if (ey > 0.62) c = J.shellD;                                                   // borda de baixo do casco
        else if (((x - y * 0.5 + 40) | 0) % 5 === 0 || (y + 40) % 4 === 0) c = J.shellD; // placas
        else if (ex < -0.15 && ey < -0.1) c = J.shellL;                                  // brilho
        R(x, y, 1, 1, `rgb(${c[0]},${c[1]},${c[2]})`);
      }
    };
    const pa = f ? -1 : 0, pb = f ? 0 : -1;
    if (dir === 'lado') { // virado para a direita
      R(-7, -3 + pa, 3, 3, J.skinD); R(3, -3 + pb, 3, 3, J.skinD);
      casco(-1, -7, 9.5, 6);
      R(7, -9, 5, 5, J.skin); R(10, -8, 1, 1, J.eye); R(9, -6, 2, 1, J.skinD);
      R(6, -4, 1, 2, J.bow); R(8, -4, 1, 2, J.bow); R(7, -4, 1, 1, J.bow);
      R(6, -10, 7, 1, J.hat); R(7, -15, 5, 5, J.hat); R(7, -11, 5, 1, J.band);
    } else if (dir === 'baixo') { // de frente
      R(-8, -3 + pa, 3, 3, J.skinD); R(5, -3 + pb, 3, 3, J.skinD);
      casco(0, -9, 9, 6);
      R(-3, -6, 6, 5, J.skin); R(-2, -5, 1, 1, J.eye); R(1, -5, 1, 1, J.eye); R(-1, -3, 2, 1, J.skinD);
      R(-3, -1, 2, 2, J.bow); R(1, -1, 2, 2, J.bow); R(-1, 0, 2, 1, J.bow);
      R(-4, -7, 8, 1, J.hat); R(-3, -12, 6, 5, J.hat); R(-3, -8, 6, 1, J.band);
    } else { // de costas: só a ponta da cartola aparece sobre o casco
      R(-8, -3 + pa, 3, 3, J.skinD); R(5, -3 + pb, 3, 3, J.skinD);
      R(-2, -17, 5, 4, J.hat); R(-2, -14, 5, 1, J.band);
      casco(0, -8, 9, 6.5);
      R(0, -1, 1, 1, J.skinD); // rabinho
    }
  }), J.out);
}
const SPR_JABUTI = {}; for (const d of ['baixo', 'cima', 'lado']) SPR_JABUTI[d] = [0, 1].map(f => spriteJabuti(d, f));
// Jabuti escondido no casco: sem patas nem cabeça; a cartola fica em cima do casco e, de frente ou de lado,
// dois olhinhos espiam da abertura escura.
function spriteJabutiCasco(dir) {
  return contorno(mk(26, 22, g => {
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(13 + x, 20 + y, w, h); };
    const [cx, cy, rx, ry] = dir === 'lado' ? [-1, -6, 9.5, 6] : [0, -7, 9, 6];
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const ex = (x - cx) / rx, ey = (y - cy) / ry; if (ex * ex + ey * ey > 1) continue;
      const c = ey > 0.62 ? J.shellD : (((x - y * 0.5 + 40) | 0) % 5 === 0 || (y + 40) % 4 === 0) ? J.shellD : (ex < -0.15 && ey < -0.1) ? J.shellL : J.shell;
      R(x, y, 1, 1, `rgb(${c[0]},${c[1]},${c[2]})`);
    }
    if (dir === 'baixo') { R(-3, -3, 6, 2, '#1a0e10'); R(-2, -3, 1, 1, '#f0e0b0'); R(1, -3, 1, 1, '#f0e0b0'); }
    if (dir === 'lado') { R(7, -8, 2, 4, '#1a0e10'); R(8, -7, 1, 1, '#f0e0b0'); }
    R(-3, -15, 6, 1, J.hat); R(-2, -18, 4, 3, J.hat); R(-2, -16, 4, 1, J.band); // cartola apoiada no casco
  }), J.out);
}
const SPR_JABUTI_CASCO = { baixo: spriteJabutiCasco('baixo'), cima: spriteJabutiCasco('cima'), lado: spriteJabutiCasco('lado') };
// Objetos do jardim dos jabutis
const arbusto = contorno(pintar(30, 26, (x, y) => {
  const ex = (x - 14.5) / 14.5, ey = (y - 13) / 12.5, r = ex * ex + ey * ey;
  if (r > 1) return null;
  const k = clamp01(0.6 - 0.5 * ex - 0.6 * ey);
  let c = [50 + 60 * k, 96 + 70 * k, 48 + 30 * k]; // verde de dia
  if (ey > 0.4 && r > 0.6) c = dk(c, 0.7);
  if (hash(x * 3, y * 7) > 0.85) c = dk(c, 1.2);
  return c.map(v => v | 0);
}), C.out);
const casinha = contorno(pintar(40, 36, (x, y) => { // casinha de palha com porta baixinha, do tamanho de um jabuti
  if (y <= 17) {
    const half = 6 + y * 0.82, dx = x - 19.5;
    if (Math.abs(dx) > half) return null;
    if (y === 17 || Math.abs(dx) > half - 1) return STRAWD;
    return ((x + y * 2) % 4 === 0) ? STRAWD : (dx < 0 ? STRAW : dk(STRAW, 0.85));
  }
  if (y <= 34 && x >= 3 && x <= 36) {
    const dx = x - 19.5;
    if (Math.abs(dx) < 6 && y >= 22 && (Math.abs(dx) < 4 || y >= 24)) return [40, 24, 20];
    return (x - 3) % 6 === 5 ? WOODD : dk(WOOD, 1 - 0.15 * (y - 18) / 16);
  }
  return null;
}), C.out);
const cocho = contorno(pintar(34, 14, (x, y) => { // cocho de madeira com folhas verdes
  if (y <= 5) {
    if (x < 2 || x > 31) return null;
    const h = hash(x, y);
    return h > 0.6 ? [120, 180, 80] : h > 0.3 ? [80, 140, 60] : (y > 2 ? [90, 150, 64] : null);
  }
  if (x >= 1 && x <= 32) return y === 6 ? WOODL : ((x - 1) % 8 === 7 ? WOODD : WOOD);
  return null;
}), C.out);
const pedra = contorno(pintar(14, 10, (x, y) => {
  const ex = (x - 6.5) / 6.5, ey = (y - 5.5) / 4.5;
  if (ex * ex + ey * ey > 1) return null;
  return dk([128, 122, 118], 1.15 - 0.35 * (ex + ey + 1) / 2);
}), C.out);
// ---- Objetos das tendas dos habitantes
// Tenda no mesmo formato da tenda da praça, em três estilos: 'listras' (corA/corB), 'estrelas' (corA com
// estrelinhas douradas) e 'remendos' (retalhos coloridos costurados; corA só na sanefa).
const RETALHOS = [[184, 50, 58], [200, 144, 42], [58, 138, 134], [106, 58, 138], [240, 224, 176], [90, 138, 58], [58, 90, 154]];
function fazerTenda(estilo, corA, corB) {
  const A = corA, B = corB || CREAM;
  const cor = (x, y, listra, sombra) => {
    if (estilo === 'estrelas') {
      const sx = x & 3, sy = y & 3;
      if (hash(x >> 2, y >> 2) > 0.8 && ((sx === 1 && sy <= 2) || (sy === 1 && sx <= 2))) return GOLD;
      return dk(A, sombra);
    }
    if (estilo === 'remendos') {
      const base = RETALHOS[Math.floor(hash(Math.floor((x + 3) / 9), Math.floor((y + 5) / 7)) * RETALHOS.length)];
      if (((x + 3) % 9 === 0 || (y + 5) % 7 === 0) && ((x + y) & 1)) return dk(base, 0.55 * sombra); // costura
      return dk(base, sombra);
    }
    return dk(listra ? A : B, sombra);
  };
  const c = pintar(100, 92, (x, y) => {
    const cx = 50, dx = x - cx;
    if (y >= 4 && y <= 50) {
      const half = 4 + (y - 4) / 46 * 46;
      if (Math.abs(dx) > half) return null;
      if (Math.abs(dx) > half - 1.2 || y === 50) return OUT;
      const ang = Math.atan2(dx, y + 2), listra = Math.floor((ang + Math.PI) * 10 / Math.PI) % 2;
      return cor(x, y, listra, 1 - 0.35 * Math.abs(dx) / 50);
    }
    if (y > 50 && y <= 58) {
      const i = Math.floor((x - 2) / 12), sx = x - (2 + i * 12 + 6), sy = y - 50, rr = Math.sqrt(sx * sx + sy * sy * 1.6);
      if (x >= 2 && x <= 98 && rr < 6.5) return rr > 5.4 ? OUT : (i % 2 ? GOLD : dk(A, 0.9));
    }
    if (y > 52 && y <= 86 && x >= 4 && x <= 96) {
      if (x === 4 || x === 96 || y === 86) return OUT;
      const pt = portaTenda(dx, y, 59, estilo === 'remendos' ? RETALHOS[0] : A); if (pt) return pt;
      return cor(x, y, Math.floor((x - 4) / 10) % 2, 1 - 0.3 * Math.abs(dx) / 50);
    }
    return null;
  });
  const g = c.getContext('2d');
  g.fillStyle = C.out; g.fillRect(49, 0, 2, 6); g.fillStyle = C.gold; g.fillRect(51, 0, 7, 2); g.fillRect(51, 2, 4, 1);
  return c;
}
// Tenda redonda (iurta) verde com faixa em zigue-zague, porta de madeira e janelinha redonda acesa
const VERDE = [60, 110, 80];
const iurta = contorno(pintar(110, 84, (x, y) => {
  const cx = 55, dx = x - cx;
  if (y <= 44) {
    const ex = dx / 54, ey = (y - 44) / 40, r = ex * ex + ey * ey;
    if (r > 1) return null;
    if (y <= 9 && Math.abs(dx) <= 7) return y <= 5 ? WOODD : GOLD; // anel do topo
    const ang = Math.atan2(dx, y + 10), costura = Math.abs(((ang + Math.PI) * 12 / Math.PI) % 1 - 0.5) > 0.44;
    return dk(costura ? dk(VERDE, 0.7) : VERDE, 1.1 - 0.3 * Math.abs(ex) - 0.15 * (1 - y / 44));
  }
  if (y <= 80 && x >= 2 && x <= 107) {
    if (y === 44 || y === 80) return dk(VERDE, 0.6);
    if (Math.abs(dx) <= 9 && y >= 54) {
      if (Math.abs(dx) === 9 || y === 54) return WOODD;
      if (dx * dx + (y - 62) * (y - 62) <= 9) return [214, 156, 84];
      return (dx + 9) % 6 === 5 ? WOODD : WOOD;
    }
    const zig = Math.abs((x % 12) - 6);
    if (y >= 49 && y <= 56 && Math.abs((y - 49) - zig) < 1) return GOLD;
    return dk(VERDE, (1 - 0.35 * Math.pow(Math.abs(dx) / 55, 2)) * (y > 74 ? 0.8 : 0.95));
  }
  return null;
}), C.out);
// Fogueira: anel de pedras com brasas (as chamas são desenhadas a cada quadro)
const fogueiraPedras = contorno(pintar(34, 16, (x, y) => {
  const ex = (x - 16.5) / 16.5, ey = (y - 8) / 7.5, r = ex * ex + ey * ey;
  if (r > 1) return null;
  if (r > 0.55) return hash(Math.floor(x / 4), Math.floor(y / 3)) > 0.3 ? dk([132, 124, 118], 1.1 - 0.3 * (ey + 1) / 2) : [92, 86, 82];
  return hash(x, y) > 0.8 ? [190, 70, 30] : [40, 26, 24];
}), C.out);
const tronco = contorno(pintar(40, 12, (x, y) => { // tronco deitado para sentar
  if (x < 3 || x > 36) return (Math.round(Math.hypot(x < 3 ? x - 1 : x - 38, (y - 6) * 0.5)) % 2) ? WOODL : dk(WOODL, 0.8);
  return ((y + (x >> 3)) % 4 === 0) ? WOODD : dk(WOOD, 1 - 0.3 * Math.abs(y - 4) / 6);
}), C.out);
const toco = contorno(pintar(16, 14, (x, y) => { // toco de árvore para sentar
  const ex = (x - 7.5) / 7.5, ey = (y - 3.5) / 3.5;
  if (ex * ex + ey * ey <= 1) return Math.round(Math.hypot(x - 7.5, (y - 3.5) * 2)) % 3 === 0 ? dk(WOODL, 0.8) : WOODL;
  if (y >= 3) return ((x + y) % 5 === 0) ? WOODD : dk(WOOD, 1 - 0.3 * Math.abs(ex));
  return null;
}), C.out);
const mesa = (() => { // mesa comprida com canecas, pão, bule e uma vela
  const c = contorno(pintar(64, 24, (x, y) => {
    if (y <= 9) return (y === 0 || x === 0 || x === 63) ? WOODD : (x % 12 === 11 ? dk(WOODL, 0.85) : WOODL);
    if (y <= 12) return WOODD;
    if ((x >= 2 && x <= 5) || (x >= 58 && x <= 61)) return WOODD;
    return null;
  }), C.out);
  const g = c.getContext('2d');
  g.fillStyle = C.out; g.fillRect(12, 2, 6, 6); g.fillStyle = C.cream; g.fillRect(13, 3, 4, 4);
  g.fillStyle = C.out; g.fillRect(25, 3, 10, 5); g.fillStyle = C.straw; g.fillRect(26, 4, 8, 3);
  g.fillStyle = C.out; g.fillRect(38, 1, 9, 7); g.fillStyle = '#3a5a9a'; g.fillRect(39, 2, 7, 5); g.fillRect(46, 3, 2, 2);
  g.fillStyle = C.out; g.fillRect(52, 0, 4, 8); g.fillStyle = C.cream; g.fillRect(53, 2, 2, 5); g.fillStyle = C.gold; g.fillRect(53, 0, 2, 2);
  return c;
})();
const banquinho = contorno(pintar(12, 12, (x, y) => {
  const ex = (x - 5.5) / 5.5, ey = (y - 3) / 3;
  if (ex * ex + ey * ey <= 1) return y <= 1 ? WOODL : dk(WOODL, 0.9);
  if (y >= 4 && (x === 2 || x === 9)) return WOODD;
  return null;
}), C.out);
const poste = contorno(pintar(6, 46, (x, y) => (x >= 2 && x <= 3) ? (y < 2 ? WOODL : WOODD) : (y >= 43 ? WOODD : null)), C.out);
// Varal de roupas e figurinos entre dois postes (desenhado na camada de cima)
function varal(g, ax, ay, bx, by) {
  const n = bx - ax, yAt = x => { const t = (x - ax) / n; return Math.round(ay + (by - ay) * t + 24 * t * (1 - t)); };
  g.fillStyle = C.out; for (let x = ax; x <= bx; x++) g.fillRect(x, yAt(x), 1, 1);
  const peca = (rects, cor) => {
    g.fillStyle = C.out; for (const [x, y, w, h] of rects) g.fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle = cor; for (const [x, y, w, h] of rects) g.fillRect(x, y, w, h);
  };
  let x = ax + 10, y = yAt(x) + 1;
  peca([[x - 4, y + 1, 9, 10], [x - 6, y + 1, 2, 4], [x + 5, y + 1, 2, 4]], '#b8323a'); // camisa
  x = ax + 27; y = yAt(x) + 1;
  peca([[x - 4, y, 9, 12]], C.cream); g.fillStyle = '#3a5a9a'; for (let r = 0; r < 12; r += 3) g.fillRect(x - 4, y + r, 9, 1); // figurino listrado
  x = ax + 42; y = yAt(x) + 1;
  peca([[x - 3, y, 2, 6], [x - 3, y + 5, 3, 2], [x + 1, y, 2, 6], [x + 1, y + 5, 3, 2]], C.gold); // meias
  x = ax + 57; y = yAt(x) + 1;
  peca(Array.from({ length: 12 }, (_, r) => [x - 3 - (r >> 1), y + r, 7 + 2 * (r >> 1), 1]), '#6a3a8a'); // capa
  x = ax + 76; y = yAt(x) + 1;
  peca([[x - 4, y, 9, 3], [x - 4, y + 3, 4, 9], [x + 1, y + 3, 4, 9]], '#4a7a3a'); // calça
  g.fillStyle = C.cream; for (const px of [ax + 10, ax + 27, ax + 42, ax + 57, ax + 76]) g.fillRect(px, yAt(px), 1, 2); // prendedores
}
// ---- Objetos do picadeiro
const mastroAlto = contorno(pintar(14, 136, (x, y) => { // mastro listrado que sobe até o teto da lona
  if (y >= 130) return x >= 1 && x <= 12 ? WOODD : null;
  if (x < 4 || x > 9) return null;
  if (y % 30 === 0 || y % 30 === 1) return GOLD;
  return dk(((y + x * 2) >> 3) % 2 ? RED : CREAM, x === 4 ? 0.75 : 1);
}), C.out);
const cortinaArtistas = contorno(pintar(64, 46, (x, y) => { // cortina de veludo dos artistas, presa dos lados
  if (y <= 8) { const i = Math.floor(x / 8), rr = Math.hypot(x - (i * 8 + 4), (y - 2) * 1.4); return y <= 1 ? GOLD : (rr < 4.5 ? (i % 2 ? GOLD : RED) : null); }
  const t = y - 9, abre = t < 17 ? 15 * Math.pow(t / 17, 0.6) : 15 - (t - 17) * 0.12; // abre até o cordão e cai reta
  const ax = Math.abs(x - 31.5);
  if (ax >= abre + 0.7) return (t >= 16 && t <= 18) ? GOLD : dk(RED, x % 4 === 0 || x % 4 === 3 ? 0.7 : 1);
  if (ax >= abre - 0.5) return OUT;
  return dk([150, 70, 34], 0.25 + 0.55 * (y - 9) / 36); // luz quente dos bastidores
}), C.out);
const cortinaPresa = contorno(pintar(18, 50, (x, y) => { // cortina vermelha presa, na entrada do sul
  if (y >= 24 && y <= 27) return GOLD;
  const larg = y < 26 ? 17 - y * 0.3 : 9 + (y - 26) * 0.35;
  if (x > larg) return null;
  return dk(RED, x % 4 === 0 ? 0.7 : 1);
}), C.out);
const pedestal = contorno(pintar(24, 18, (x, y) => { // pedestal redondo listrado (para números de equilíbrio)
  const ex = (x - 11.5) / 11.5, ey = (y - 4) / 4;
  if (ex * ex + ey * ey <= 1) return ey < -0.2 ? CREAM : dk(CREAM, 0.85);
  if (y >= 4 && y <= 17) return dk(Math.floor(x / 4) % 2 ? RED : GOLD, 1 - 0.3 * Math.abs(ex));
  return null;
}), C.out);
// Bola de equilíbrio em gomos coloridos. Ela rola quando a jogadora encosta: 6 quadros com os gomos girando
// (o brilho fica parado, como luz vinda de cima).
const QUADROS_BOLA = 6;
const bolaQuadros = Array.from({ length: QUADROS_BOLA }, (_, k) => contorno(pintar(18, 18, (x, y) => {
  const dx = x - 8.5, dy = y - 8.5, d = Math.hypot(dx, dy);
  if (d > 8.5) return null;
  const gomo = Math.floor(((Math.atan2(dy, dx) + Math.PI + k * Math.PI / 9) * 3 / Math.PI) % 6) % 3;
  const c = [RED, CREAM, [58, 90, 154]][gomo];
  return (dx < -2 && dy < -2 && d < 5) ? dk(c, 1.25) : dk(c, 1 - 0.35 * d / 8.5);
}), C.out));
const aroSuporte = contorno(pintar(26, 38, (x, y) => { // aro dourado num suporte
  const d = Math.hypot(x - 12.5, y - 11.5);
  if (d >= 9.5 && d <= 11.5) return ((Math.atan2(y - 11.5, x - 12.5) * 6 / Math.PI) | 0) % 2 ? GOLD : RED;
  if (y >= 22 && y <= 34 && x >= 12 && x <= 13) return WOODD;
  if (y >= 34 && x >= 6 && x <= 19) return WOODD;
  return null;
}), C.out);
const caixaClaves = mk(26, 36, g => { // caixote com claves de malabarismo
  g.drawImage(caixote, 1, 10);
  for (const [cx, inc] of [[7, -1], [13, 0], [19, 1]]) {
    g.fillStyle = C.out; g.fillRect(cx - 2 + inc, 0, 5, 14);
    g.fillStyle = C.cream; g.fillRect(cx - 1 + inc, 1, 3, 12);
    g.fillStyle = C.red; g.fillRect(cx - 1 + inc, 4, 3, 2); g.fillRect(cx + inc, 11, 1, 2);
  }
});
// ---- Objetos dos bastidores
const ROUPAS = ['#b8323a', '#3a5a9a', '#f0b43c', '#6a3a8a', '#3a8a86', '#e2602a', '#f0e0b0', '#4a7a3a'];
const arara = mk(78, 48, g => { // arara de figurinos
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  for (let i = 0; i < 9; i++) {
    const x = 8 + i * 7, cor = ROUPAS[i % ROUPAS.length], h = 18 + ((i * 7) % 4) * 4;
    R(x - 1, 7, 7, h + 2, C.out); R(x, 8, 5, h, cor); R(x + 3, 8, 2, h, 'rgba(0,0,0,0.18)');
    if (i % 3 === 0) { g.fillStyle = C.gold; for (let yy = 10; yy < 8 + h; yy += 4) R(x + 1 + (yy & 2 ? 2 : 0), yy, 1, 1, C.gold); } // brilhos
    R(x + 2, 5, 1, 3, C.metal); // cabide
  }
  R(2, 3, 74, 3, C.out); R(3, 4, 72, 1, '#8a8494');
  R(2, 3, 3, 43, C.out); R(3, 4, 1, 41, '#8a8494'); R(73, 3, 3, 43, C.out); R(74, 4, 1, 41, '#8a8494');
  R(0, 44, 8, 3, C.out); R(70, 44, 8, 3, C.out);
});
const penteadeira = (() => { // penteadeira com espelho cercado de lampadinhas
  const c = contorno(pintar(56, 52, (x, y) => {
    if (y <= 28) {
      if (x < 6 || x > 49) return null;
      if (x <= 8 || x >= 47 || y <= 2 || y >= 26) return WOODD;
      return dk([150, 170, 200], 0.6 + 0.3 * (1 - Math.abs((x - 9) / 38 - 0.3)) - 0.12 * (y / 26));
    }
    if (y <= 32) return y === 29 ? WOODL : dk(WOODL, 0.92);
    if (y <= 36) return WOODD;
    if (y <= 44) { if (x === 0 || x === 55 || x === 27 || x === 28) return WOODD; if (y === 40 && (x === 13 || x === 42)) return GOLD; return WOOD; }
    if ((x >= 2 && x <= 5) || (x >= 50 && x <= 53)) return WOODD;
    return null;
  }), C.out);
  const g = c.getContext('2d');
  g.fillStyle = '#ffe6a0'; for (let x = 10; x <= 46; x += 6) g.fillRect(x, 1, 2, 2); for (let y = 7; y <= 25; y += 6) { g.fillRect(7, y, 2, 2); g.fillRect(48, y, 2, 2); }
  g.fillStyle = C.out; g.fillRect(12, 27, 6, 4); g.fillStyle = '#e8a0b0'; g.fillRect(13, 28, 4, 2);
  g.fillStyle = C.out; g.fillRect(36, 25, 4, 6); g.fillStyle = '#6a3a8a'; g.fillRect(37, 26, 2, 4);
  g.fillStyle = C.out; g.fillRect(42, 26, 4, 5); g.fillStyle = C.gold; g.fillRect(43, 27, 2, 3);
  return c;
})();
const mesaCostura = (() => { // mesa de costura com máquina antiga, carretéis e tecido xadrez
  const c = contorno(pintar(90, 44, (x, y) => {
    if (y < 10) return null;
    if (y <= 22) {
      if (x >= 50 && x <= 86 && y >= 11 && y <= 21) return (((x - 50) >> 2) + ((y - 11) >> 2)) % 2 ? [184, 50, 58] : [240, 224, 176];
      return y === 10 ? WOODL : dk(WOODL, 0.94);
    }
    if (y <= 26) return WOODD;
    if ((x >= 2 && x <= 5) || (x >= 84 && x <= 87)) return WOODD;
    return null;
  }), C.out);
  const g = c.getContext('2d'), R = (x, y, w, h, cor) => { g.fillStyle = cor; g.fillRect(x + 1, y + 1, w, h); };
  R(11, 13, 28, 8, C.out); R(12, 14, 26, 6, '#1e1a22');        // base da máquina
  R(31, 3, 8, 13, C.out); R(32, 4, 6, 11, '#1e1a22');           // coluna
  R(13, 3, 26, 6, C.out); R(14, 4, 24, 4, '#1e1a22');           // braço
  R(14, 8, 4, 7, C.out); R(15, 8, 2, 6, '#8a8494');             // agulha
  R(16, 5, 18, 1, C.gold); R(13, 17, 24, 1, C.gold);            // frisos dourados
  R(38, 5, 5, 5, C.out); R(39, 6, 3, 3, C.gold);                // volante
  for (const [x, cor] of [[44, C.red], [48, '#3a5a9a'], [52, C.gold]]) { R(x - 1, 6, 4, 7, C.out); R(x, 7, 2, 5, cor); R(x, 7, 2, 1, C.cream); } // carretéis
  return c;
})();
const manequim = contorno(pintar(22, 46, (x, y) => { // manequim com vestido de retalhos
  const cx = 10.5;
  if (y <= 26) {
    const w = y < 4 ? 1.5 : y <= 10 ? 8 : y <= 16 ? 8 - (y - 10) * 0.5 : 5 + (y - 16) * 0.5;
    if (Math.abs(x - cx) > w) return null;
    if (y >= 8) return (Math.floor((x + 2) / 4) + Math.floor(y / 5)) % 2 ? RED : GOLD;
    return dk(CREAM, 0.95);
  }
  if (y <= 40) return (x >= 10 && x <= 11) ? WOODD : null;
  if (Math.abs(x - cx) <= (y - 40) * 2 + 2) return WOODD;
  return null;
}), C.out);
const rolosTecido = contorno(pintar(30, 42, (x, y) => { // rolos de tecido num cesto
  if (y >= 30) return (x + y) % 3 === 0 ? STRAWD : STRAW;
  for (const [x0, topo, cor] of [[2, 6, RETALHOS[0]], [8, 2, RETALHOS[2]], [14, 8, RETALHOS[3]], [20, 4, RETALHOS[1]]]) {
    if (x >= x0 && x <= x0 + 6 && y >= topo) return y <= topo + 1 ? dk(cor, 1.25) : dk(cor, x === x0 + 6 ? 0.7 : 1);
  }
  return null;
}), C.out);
const bau = contorno(pintar(34, 24, (x, y) => { // baú com cantoneiras e fecho dourados
  if ((x <= 2 || x >= 31) && (y <= 2 || y >= 21)) return GOLD;
  if (x === 7 || x === 26) return GOLD;
  if (y >= 8 && y <= 11 && x >= 15 && x <= 18) return GOLD;
  if (y <= 7) return dk([110, 70, 44], 1.05);
  if (y === 8) return WOODD;
  return dk([86, 54, 36], 1 - 0.15 * (y - 8) / 15);
}), C.out);
// Trecho de cerca baixa na horizontal (postes e travessas), como objeto: a jogadora passa atrás ou na frente
const cercaH = w => contorno(mk(w, 14, g => {
  g.fillStyle = C.woodD; g.fillRect(0, 5, w, 5); g.fillStyle = C.wood; g.fillRect(0, 6, w, 2);
  for (let x = 0; x < w; x += 16) { g.fillStyle = C.woodD; g.fillRect(x, 0, 6, 14); g.fillStyle = C.woodL; g.fillRect(x + 1, 1, 4, 3); g.fillStyle = C.wood; g.fillRect(x + 1, 4, 4, 9); }
}), C.out);
// ---- Objetos novos da praça (referências: carrinho de comida, barracas de feira e placas de madeira)
const LARANJA = [226, 96, 42], AZUL = [58, 90, 154];
// Carrinho de pipoca: toldo em gomos, vitrine cheia de pipoca, balcão, corpo azul e rodas de raios
const carrinhoPipoca = contorno(pintar(46, 58, (x, y) => {
  for (const wx of [11, 34]) { // rodas (na frente do corpo)
    const d = Math.hypot(x - wx, (y - 50) * 1.1);
    if (d <= 6.5) {
      if (d > 5.3) return dk(RED, 0.8);
      if (d < 1.5) return GOLD;
      const ang = Math.atan2(y - 50, x - wx) * 3 / Math.PI;
      if (Math.abs(ang - Math.round(ang)) < 0.22) return dk(RED, 0.8);
      if (y > 46) return null;
    }
  }
  const dx = x - 22.5;
  if (y <= 9) { const half = 12 + y * 1.1; if (Math.abs(dx) > half) return null; return dk(Math.floor((dx / half + 1) * 2.5) % 2 ? LARANJA : RED, 0.85 + 0.02 * y); }
  if (y <= 13) {
    if ((x >= 3 && x <= 4) || (x >= 41 && x <= 42)) return dk(GOLD, 0.85);
    const i = Math.floor((x - 1) / 6), rr = Math.hypot(x - (1 + i * 6 + 3), (y - 9) * 1.3);
    if (x >= 1 && x <= 44 && (y === 10 || rr < 3.6)) return i % 2 ? GOLD : CREAM;
    return null;
  }
  if (y <= 33) {
    if ((x >= 3 && x <= 4) || (x >= 41 && x <= 42)) return dk(GOLD, 0.85);
    if (x >= 7 && x <= 38 && y >= 17) {
      if (x === 7 || x === 38 || y === 17) return METAL;
      if (y >= 24 - (hash(x, 3) > 0.5 ? 1 : 0)) return hash(x * 3, y) > 0.7 ? [214, 186, 124] : hash(x, y * 5) > 0.5 ? CREAM : [250, 236, 190]; // pipoca
      return dk([110, 150, 170], 0.7 + (x === 9 ? 0.4 : 0)); // vidro
    }
    return null;
  }
  if (y <= 36) return y === 34 ? dk(GOLD, 1.08) : GOLD;
  if (y <= 46 && x >= 3 && x <= 42) {
    if (y === 37) return RED;
    if ((x - 3) % 8 === 0) return dk(AZUL, 0.6);
    return dk([86, 140, 196], 0.9 - 0.2 * (y - 37) / 9);
  }
  return null;
}), C.out);
// Barraca de prendas: toldo listrado azul, prateleira de bichinhos de pelúcia, balcão listrado com uma pirâmide
// de latas e bolinhas, e lampadinhas na beira do toldo
const barracaPrendas = (() => {
  const c = contorno(pintar(72, 58, (x, y) => {
    const dx = x - 35.5, poste = (x >= 4 && x <= 6) || (x >= 65 && x <= 67);
    if (y <= 13) { const half = 30 + y * 0.45; if (Math.abs(dx) > half) return null; return dk(Math.floor((dx + 42) / 6) % 2 ? AZUL : CREAM, 0.8 + 0.25 * y / 13); }
    if (y <= 17) {
      const i = Math.floor((x - 1) / 7), rr = Math.hypot(x - (1 + i * 7 + 3.5), (y - 13) * 1.4);
      if (x >= 1 && x <= 70 && rr < 4) return rr > 3.2 ? OUT : (i % 2 ? GOLD : AZUL);
      return poste ? WOODD : null;
    }
    if (y <= 36) {
      if (poste) return (x === 4 || x === 65) ? WOODD : WOOD;
      if (x > 6 && x < 65) { if (y === 27) return WOODL; if (y === 28) return WOODD; return dk([70, 44, 30], 0.75 + 0.15 * (y - 18) / 18); }
      return null;
    }
    if (y <= 54 && x >= 2 && x <= 69) {
      if (y <= 38) return y === 37 ? WOODL : WOOD;
      if (x === 2 || x === 69 || y === 54) return WOODD;
      return dk(Math.floor((x - 2) / 6) % 2 ? RED : CREAM, 0.95 - 0.2 * (y - 39) / 15);
    }
    return null;
  }), C.out);
  const g = c.getContext('2d'), R = (x, y, w, h, cor) => { g.fillStyle = cor; g.fillRect(x + 1, y + 1, w, h); };
  ['#e2602a', '#f0b43c', '#6a3a8a', '#3a8a86', '#e8a0b0'].forEach((cor, i) => { // bichinhos na prateleira (as latas ficam à direita)
    const px = 9 + i * 8;
    R(px - 1, 19, 7, 8, C.out); R(px, 20, 5, 6, cor); R(px - 1, 18, 2, 2, C.out); R(px + 4, 18, 2, 2, C.out); R(px, 19, 1, 1, cor); R(px + 5, 19, 1, 1, cor);
    R(px + 1, 22, 1, 1, C.out); R(px + 3, 22, 1, 1, C.out);
  });
  for (const [lx, ly] of [[44, 31], [49, 31], [54, 31], [46, 26], [51, 26], [48, 21]]) { // latas empilhadas
    R(lx - 1, ly - 1, 6, 6, C.out); R(lx, ly, 4, 4, '#a8a4b0'); R(lx, ly + 1, 4, 1, C.red); R(lx, ly, 1, 4, '#d8d4dc');
  }
  for (const bx of [12, 18]) { R(bx - 1, 32, 5, 5, C.out); R(bx, 33, 3, 3, C.cream); } // bolinhas para arremessar
  g.fillStyle = '#fff2c0'; for (const lx of [9, 27, 45, 63]) g.fillRect(lx, 19, 1, 1); // lampadinhas
  return c;
})();
// Placa de madeira em forma de seta num poste ('esq' ou 'dir'); o poste fica no meio da imagem
function placaSeta(texto, lado) {
  const bw = larguraTexto(texto) + 12, w = bw * 2 + 4;
  return contorno(mk(w, 30, g => {
    g.fillStyle = C.woodD; g.fillRect(bw, 4, 4, 26); g.fillStyle = C.wood; g.fillRect(bw + 1, 4, 2, 26);
    const x0 = lado === 'esq' ? 4 : bw;
    for (let r = 0; r < 11; r++) {
      const enc = 5 - Math.min(r, 10 - r); // ponta da seta
      const xa = lado === 'esq' ? x0 + enc : x0, xb = lado === 'esq' ? x0 + bw : x0 + bw - enc;
      g.fillStyle = (r === 0 || r === 10) ? C.woodD : r === 1 ? C.woodL : C.wood; g.fillRect(xa, 2 + r, xb - xa, 1);
    }
    g.fillStyle = C.woodD; for (const px of lado === 'esq' ? [bw - 2] : [bw + 5]) g.fillRect(px, 6, 1, 1); // prego
    escrever(g, texto, lado === 'esq' ? x0 + 7 : x0 + 4, 5, C.cream);
  }), C.out);
}
// Tabuleta pregada na paliçada (como a placa de madeira em cima do galpão da referência)
function tabuleta(g, texto, cx, y) {
  const w = larguraTexto(texto) + 10, x = Math.round(cx - w / 2);
  g.fillStyle = C.out; g.fillRect(x - 1, y - 1, w + 2, 13);
  g.fillStyle = C.woodD; g.fillRect(x, y, w, 11); g.fillStyle = C.wood; g.fillRect(x + 1, y + 1, w - 2, 9);
  g.fillStyle = C.woodL; g.fillRect(x + 1, y + 1, w - 2, 1);
  g.fillStyle = C.gold; g.fillRect(x + 2, y + 2, 1, 1); g.fillRect(x + w - 3, y + 2, 1, 1); g.fillRect(x + 2, y + 8, 1, 1); g.fillRect(x + w - 3, y + 8, 1, 1);
  escrever(g, texto, x + 5, y + 3, C.cream);
}
// ---- Picadeiro: canhão de estrelas (referência: canhão vermelho com estrelas douradas num suporte)
const canhao = (() => {
  const c = contorno(pintar(46, 36, (x, y) => {
    const ux = 0.8, uy = 0.6, px = x - 9, py = y - 9, t = px * ux + py * uy, s = -px * uy + py * ux; // eixo do cano
    if (t >= -2 && t <= 1.5 && Math.abs(s) <= 7.5) { const e = (t + 0.25) ** 2 / 3.2 + s * s / 56; if (e <= 1) return e < 0.45 ? [40, 44, 52] : [214, 214, 206]; } // boca
    if (t > 1 && t <= 28 && Math.abs(s) <= 6.5) {
      const st = Math.floor(t / 6), ss = Math.floor((s + 7) / 5), lt = t - st * 6, ls = s + 7 - ss * 5;
      if (hash(st, ss + 3) > 0.2 && ((Math.abs(lt - 3) < 0.6 && Math.abs(ls - 2.5) < 1.6) || (Math.abs(ls - 2.5) < 0.6 && Math.abs(lt - 3) < 1.6))) return GOLD;
      return dk(RED, s < -3 ? 1.12 : s > 3 ? 0.7 : 0.92);
    }
    if (t > 28 && t <= 31 && Math.abs(s) <= 4) return dk(RED, 0.6);
    if (y >= 20 && y <= 34) { // suporte em triângulo
      const half = (y - 20) * 0.75 + 2;
      if (Math.abs(x - 27) <= half) { if (Math.abs(x - 27) < half - 3 && y > 25 && y < 32) return null; return y >= 32 ? WOODD : [222, 136, 52]; }
    }
    return null;
  }), C.out);
  const g = c.getContext('2d'); g.fillStyle = C.out; // pavio
  for (const [x, y] of [[36, 22], [37, 21], [38, 20], [39, 20], [40, 21]]) g.fillRect(x, y, 1, 1);
  g.fillStyle = C.gold; g.fillRect(40, 20, 1, 1);
  return c;
})();

// ================================================================ estrutura das áreas
// Cada área: chão estático, objetos ordenados pela base, colisões, saídas, luzes e camada de cima.
function novaArea(id, nome, limites) {
  return { id, nome, limites, chao: null, alto: null, objetos: [], colisoes: [], saidas: [], luzes: [], lampadas: [], bandeiras: [], npcs: [], bolas: [], usaveis: [], antesDaLuz: null };
}
// Coisas usáveis (botão A): sentar ('sentada') ou subir ('em pe'). cx/base = centro e base do objeto;
// dy = quanto os pés sobem em relação à base; larg = meia-largura em que dá para sentar (bancos compridos);
// a jogadora precisa estar até 12 px em volta do objeto.
function uso(a, pose, dir, esquerda, cx, base, dy, hw, larg) {
  // sentada, o quadril dela fica só 3 px acima dos pés (pernas curtinhas): o ponto sobe 3 px para ela ficar no assento
  a.usaveis.push({ pose, dir, esquerda, cx, larg: larg || 0, fy: base - dy - (pose === 'sentada' ? 3 : 0), ordem: base + 0.5, zona: [cx - hw - 12, base - 22, cx + hw + 12, base + 14] });
}
// Coisa usável que dispara uma ação (pular o aro, acender o pavio...) em vez de sentar
function usoAcao(a, cx, base, hw, acao) {
  a.usaveis.push({ acao, cx, larg: 0, fy: base, zona: [cx - hw - 12, base - 22, cx + hw + 12, base + 16] });
}
// Aro no suporte: a Lalai pula através dele, de um lado para o outro (o aro fica de frente para a tela,
// então o pulo atravessa de baixo para cima ou de cima para baixo). Só pula se o outro lado estiver livre.
function usoAro(a, ax, base) {
  usoAcao(a, ax, base, 6, () => {
    const lados = jog.y >= base ? [base + 10, base - 14] : [base - 14, base + 10];
    const para = [ax, lados[1]];
    if (!livreEm(para[0], para[1])) return false;
    jog.acao = { t: 0, dur: 0.75, de: [jog.x, jog.y], para, h: 12, dir: para[1] < jog.y ? 'cima' : 'baixo' };
    return true;
  });
}
// Bancos e fardos de feno espalhados pelas áreas: senta virada para baixo (de frente para a tela)
function usosPadrao(a, props) {
  for (const [t, x, y] of props) {
    if (t === 'banco') uso(a, 'sentada', 'baixo', false, x, y, 2, 17, 12);
    if (t === 'feno') uso(a, 'sentada', 'baixo', false, x, y, 7, 12, 6);
  }
}
// Bola que rola: (x, y) é o ponto de apoio no chão; a "pegada" no chão é BOLA_HW de cada lado e 5 px de fundo.
const BOLA_HW = 8;
function novaBola(a, x, y) { a.bolas.push({ x, y, vx: 0, vy: 0, giro: 0 }); }
function poe(a, img, ax, ay, col) { a.objetos.push({ img, x: Math.round(ax - img.width / 2), y: ay - img.height + 2, base: ay }); if (col) a.colisoes.push(col); }
// Varal de bandeirinhas com lampadinhas (as lâmpadas acendem na camada de luz)
function corda(g, a, ax, ay, bx, by, flecha) {
  const CORES = [C.red, C.gold, C.cream], n = Math.ceil(Math.hypot(bx - ax, by - ay));
  const pt = t => { const mx = (ax + bx) / 2, my = (ay + by) / 2 + flecha; return [(1 - t) * (1 - t) * ax + 2 * (1 - t) * t * mx + t * t * bx, (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * my + t * t * by]; };
  g.fillStyle = C.out;
  for (let i = 0; i <= n; i++) { const [x, y] = pt(i / n); g.fillRect(Math.round(x), Math.round(y), 1, 1); }
  let k = 0;
  for (let s = 6; s < n - 4; s += 10, k++) {
    const [x, y] = pt(s / n), xi = Math.round(x), yi = Math.round(y);
    if (k % 3 === 2) { a.lampadas.push([xi, yi + 2]); g.fillStyle = C.out; g.fillRect(xi - 1, yi + 1, 3, 3); g.fillStyle = '#ffe6a0'; g.fillRect(xi, yi + 2, 1, 1); continue; }
    a.bandeiras.push([xi, yi, CORES[k % 3], hash(xi, yi) * 6.28]); // desenhadas a cada quadro, balançando
  }
}
// Bandeirinhas balançando ao vento: a ponta vai mais longe que a parte presa na corda; rajadas vêm e vão.
function desenharBandeiras(t) {
  const rajada = (1.2 + 0.8 * Math.sin(t * 0.45) + 0.5 * Math.sin(t * 1.3)) * (area.coberta ? 1 : 1 + 0.9 * precip()); // mais vento com chuva/neve
  for (const [x, y, cor, fase] of area.bandeiras) {
    const amp = rajada * Math.sin(t * 2.6 + fase + x * 0.02);
    const off = r => Math.round(amp * r / 5);
    ctx.fillStyle = C.out; for (let r = 0; r < 6; r++) ctx.fillRect(x - 3 + (r >> 1) + off(r), y + r, 7 - 2 * (r >> 1), 1);
    ctx.fillStyle = cor; for (let r = 0; r < 5; r++) ctx.fillRect(x - 2 + (r >> 1) + off(r), y + r, 5 - 2 * (r >> 1), 1);
  }
}
// Paliçada do circo (estacas pontudas) no alto da tela, entre x0 e x1; a base fica em y 96.
function desenharPalicada(g, x0, x1) {
  for (let x = x0; x < x1; x += 8) {
    const w = Math.min(8, x1 - x), tom = ((x >> 3) % 2) ? C.wood : C.woodL;
    g.fillStyle = C.out; g.fillRect(x, 50, w, 47); g.fillRect(x + 2, 45, Math.max(1, w - 4), 5);
    g.fillStyle = tom; g.fillRect(x + 1, 51, Math.max(1, w - 2), 45); g.fillRect(x + 3, 46, Math.max(1, w - 6), 5);
  }
  g.fillStyle = C.woodD; g.fillRect(x0, 62, x1 - x0, 4); g.fillRect(x0, 84, x1 - x0, 4);
  g.fillStyle = 'rgba(20,8,10,0.5)'; g.fillRect(x0, 97, x1 - x0, 5);
}
// Viga em arco entre os dois postes listrados (com lâmpadas)
function vigaArco(g, a, yTopo, x0, x1) {
  const meio = (x0 + x1) / 2, metade = (x1 - x0) / 2;
  for (let x = x0; x <= x1; x++) {
    const t = (x - meio) / metade, y = Math.round(yTopo - 10 * (1 - t * t));
    g.fillStyle = C.out; g.fillRect(x, y - 1, 1, 6);
    g.fillStyle = ((x >> 2) % 2) ? C.red : C.gold; g.fillRect(x, y, 1, 4);
    if (x % 9 === 0) a.lampadas.push([x, y + 6]);
  }
}

// ---------------------------------------------------------------- PRAÇA CENTRAL
function criarPraca() {
  const a = novaArea('praca', 'Praça central', [8, 96, 632, 356]);
  const CAMINHOS = [[320, 360, 320, 210], [320, 210, 320, 96], [320, 222, 640, 222], [320, 222, 0, 222]];
  a.chao = pintar(W, H, (x, y) => {
    const n = hash(x >> 1, y >> 1), v = 0.92 + 0.16 * n;
    let d = Math.min(...CAMINHOS.map(s => distSeg(x, y, s)));
    d = Math.min(d, Math.hypot((x - 320) / 1.25, y - 214) - 52);
    if (d + (hash(x >> 2, y >> 2) - 0.5) * 8 < 15) return hash(x, y) > 0.985 ? COR_SERRAGEM : dk(COR_CAMINHO, v);
    return grama(x, y, v);
  });
  {
    const g = a.chao.getContext('2d');
    g.fillStyle = 'rgba(20,8,10,0.45)'; g.fillRect(140, 94, 360, 6);
    for (const ty of [152, 342]) { g.beginPath(); g.ellipse(565, ty, 50, 6, 0, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.ellipse(320, 210, 22, 7, 0, 0, Math.PI * 2); g.fill();
  }
  // Cercas baixas da praça: desenhadas no chão e de novo numa camada que fica por cima da neve acumulada
  const cercas = g => {
    const cercaV = (y0, y1) => {
      g.fillStyle = C.woodD; g.fillRect(37, y0, 6, y1 - y0);
      g.fillStyle = C.wood; g.fillRect(38, y0, 4, y1 - y0);
      for (let y = y0; y < y1; y += 16) { g.fillStyle = C.out; g.fillRect(35, y, 10, 9); g.fillStyle = C.woodL; g.fillRect(36, y + 1, 8, 3); g.fillStyle = C.wood; g.fillRect(36, y + 4, 8, 4); }
    };
    cercaV(96, 188); cercaV(252, 360);
    g.fillStyle = C.out; g.fillRect(35, 186, 10, 9); g.fillRect(35, 250, 10, 9);
    g.fillStyle = C.wood; g.fillRect(14, 190, 22, 3); g.fillRect(14, 247, 22, 3);
    const cercaH = (x0, x1) => {
      g.fillStyle = C.woodD; g.fillRect(x0, 88, x1 - x0, 5); g.fillStyle = C.wood; g.fillRect(x0, 89, x1 - x0, 2);
      for (let x = x0; x < x1; x += 18) { g.fillStyle = C.out; g.fillRect(x, 82, 6, 12); g.fillStyle = C.woodL; g.fillRect(x + 1, 83, 4, 3); }
    };
    cercaH(0, 140); cercaH(500, 640);
  };
  cercas(a.chao.getContext('2d')); a.sobreNeve = mk(W, H, cercas);
  a.objetos.push({ img: lonaGrande, x: 140, y: -8, base: 94 });
  for (const [x, y] of LONA_LAMPADAS) a.lampadas.push([140 + x, -8 + y]);
  a.colisoes.push([140, 36, 298, 95], [342, 36, 500, 95]);
  for (const ty of [152, 342]) poe(a, tendaImg, 565, ty + 2, [519, ty - 34, 611, ty]);
  a.colisoes.push([612, 96, 640, 188], [612, 252, 640, 360]);
  a.colisoes.push([32, 96, 46, 188], [32, 252, 46, 360], [0, 96, 32, 188], [0, 252, 32, 360]);
  poe(a, mastro, 320, 210, [306, 198, 334, 212]);
  const IMG = { caixote, barril, banco, feno, lanterna }, COL = { caixote: [10, 7], barril: [7, 5], banco: [17, 5], feno: [12, 6], lanterna: [3, 3] };
  const props = [['caixote', 198, 300], ['caixote', 221, 305], ['barril', 430, 282], ['barril', 447, 289], ['barril', 120, 150],
    ['banco', 186, 158], ['banco', 454, 158], ['feno', 92, 316], ['feno', 114, 328],
    ['lanterna', 232, 168], ['lanterna', 408, 168], ['lanterna', 232, 278], ['lanterna', 408, 278]];
  for (const [t, x, y] of props) { const [hw, hh] = COL[t]; poe(a, IMG[t], x, y, [x - hw, y - hh, x + hw, y]); if (t === 'lanterna') a.luzes.push({ x, y: y - 45, r: 48, a: 0.26, tremor: true }); }
  usosPadrao(a, props);
  for (const ax of [286, 354]) poe(a, postoArco, ax, 362, [ax - 5, 348, ax + 5, 362]);
  poe(a, carrinhoPipoca, 480, 340, [460, 332, 500, 340]);
  poe(a, barracaPrendas, 118, 296, [84, 282, 152, 296]);
  for (const lx of [9, 27, 45, 63]) a.lampadas.push([81 + lx, 257]); // lampadinhas do toldo da barraca
  poe(a, placaSeta('JABUTIS', 'esq'), 96, 204, [94, 200, 98, 204]);
  poe(a, placaSeta('TENDAS', 'dir'), 548, 204, [546, 200, 550, 204]);
  a.luzes.push({ x: 320, y: 88, r: 72, a: 0.32 }, { x: 565, y: 138, r: 30, a: 0.22 }, { x: 565, y: 328, r: 30, a: 0.22 },
    { x: 480, y: 306, r: 22, a: 0.22 }, { x: 118, y: 266, r: 30, a: 0.2 }); // vitrine da pipoca e barraca
  a.saidas = [
    { nome: 'Picadeiro', zona: [300, 0, 340, 98], destino: 'picadeiro', chegada: [320, 330, 'cima'] },
    { nome: 'Entrada e bilheteria', zona: [291, 354, 349, 400], destino: 'entrada', chegada: [320, 116, 'baixo'] },
    { nome: 'Tendas', zona: [630, 188, 700, 252], destino: 'tendas', chegada: [30, 222, 'lado', false] },
    { nome: 'Área dos jabutis', zona: [-60, 188, 10, 252], destino: 'jabutis', chegada: [612, 222, 'lado', true] }
  ];
  a.alto = mk(W, H, g => {
    corda(g, a, 320, 104, 60, 122, 26); corda(g, a, 320, 104, 580, 118, 26);
    corda(g, a, 320, 104, 160, 330, 30); corda(g, a, 320, 104, 480, 330, 30);
    vigaArco(g, a, 300, 286, 354);
  });
  a.antesDaLuz = t => { // bandeirola balançando no topo do mastro
    const onda = Math.round(Math.sin(t * 4) * 1.5);
    ctx.fillStyle = C.out; ctx.fillRect(321, 92, 12, 6);
    ctx.fillStyle = C.gold; ctx.fillRect(322, 93 + (onda > 0 ? 1 : 0), 10, 3 - (onda < 0 ? 1 : 0)); ctx.fillRect(322, 92, 2, 6);
  };
  return a;
}

// ---------------------------------------------------------------- ENTRADA E BILHETERIA
// Chegada pela floresta: Lalai e Vigia sobem juntos pelo caminho enquanto a tela clareia, param no começo da
// fila e, depois de uma pausa, o Vigia vira para a Lalai e a jogadora assume. [x, y inicial, y final]
const CHEGADA = { lalai: [334, 384, 318], vigia: [306, 372, 304], vel: 36, pausa: 0.6 };
function criarEntrada() {
  const a = novaArea('entrada', 'Entrada e bilheteria', [8, 100, 632, 344]);
  a.chao = pintar(W, H, (x, y) => {
    const n = hash(x >> 1, y >> 1), v = 0.92 + 0.16 * n;
    if (y < 48) { // além da paliçada: o circo por dentro, com as pontas das lonas ao sol
      const ex = (x - 330) / 160, ey = (y - 62) / 72;
      if (ex * ex + ey * ey <= 1) { const l = Math.floor((Math.atan2(x - 330, y + 20) + Math.PI) * 14 / Math.PI) % 2; return dk(l ? RED : CREAM, 0.95 - 0.2 * Math.abs(ex)); }
      for (const [cx, ap, hw] of [[96, 16, 22], [540, 8, 26], [598, 14, 22]]) {
        const t = (y - ap) / (48 - ap);
        if (t >= 0 && Math.abs(x - cx) <= 3 + t * hw) { const l = Math.floor((Math.atan2(x - cx, y - ap + 4) + Math.PI) * 8 / Math.PI) % 2; return dk(l ? RED : CREAM, 0.88); }
      }
      return dk(COR_TERRA, v * 1.05);
    }
    const naPorta = x >= 291 && x <= 349 && y < 100;
    const borda = (hash(x >> 2, y >> 2) - 0.5) * 8;
    const naPracinha = ((x - 300) / 150) ** 2 + ((y - 128) / 30) ** 2 + borda * 0.02 < 1;
    if (naPorta || naPracinha || distSeg(x, y, [320, 360, 320, 90]) + borda < 15) return hash(x, y) > 0.985 ? COR_SERRAGEM : dk(COR_CAMINHO, v * (naPorta ? 1.08 : 1));
    if (y > 300 + 8 * Math.sin(x * 0.045) + (hash(x >> 3, 7) - 0.5) * 10) return hash(x, y) > 0.95 ? dk([60, 84, 70], v) : dk([34, 52, 50], v); // grama da borda da floresta
    return grama(x, y, v);
  });
  const ARVORES = [[24, 312], [66, 354], [124, 342], [182, 362], [230, 350], [410, 350], [462, 340], [518, 362], [574, 346], [618, 312]];
  {
    const g = a.chao.getContext('2d');
    g.fillStyle = 'rgba(20,8,10,0.45)';
    for (const [x, y, rx] of [[173, 157, 48], [548, 179, 52], ...ARVORES.map(([tx, ty]) => [tx, ty, 20])]) { g.beginPath(); g.ellipse(x, y, rx, 6, 0, 0, Math.PI * 2); g.fill(); }
    desenharPalicada(g, 0, 282); desenharPalicada(g, 358, 640); // abertura do arco no meio
    // Cartazes na paliçada: estrela, aro e um jabuti de cartola (como no ingresso)
    const cartaz = (px, tipo) => {
      const py = 54;
      g.fillStyle = C.out; g.fillRect(px - 1, py - 1, 28, 30);
      g.fillStyle = tipo === 'estrela' ? C.red : tipo === 'aro' ? '#2c3a6a' : C.cream; g.fillRect(px, py, 26, 28);
      g.fillStyle = C.gold; g.fillRect(px, py, 26, 1); g.fillRect(px, py + 27, 26, 1);
      if (tipo === 'estrela') {
        const E = ['.....#.....', '....###....', '....###....', '###########', '.#########.', '..#######..', '..#######..', '.####.####.', '.###...###.', '##.......##'];
        g.fillStyle = C.gold; E.forEach((row, r) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') g.fillRect(px + 7 + i, py + 9 + r, 1, 1); });
      } else if (tipo === 'aro') {
        for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) {
          const d = Math.hypot(dx, dy);
          if (d >= 6 && d <= 8) { g.fillStyle = dy < -4 && ((dx + dy) & 1) ? C.gold : C.cream; g.fillRect(px + 13 + dx, py + 14 + dy, 1, 1); }
        }
      } else {
        for (let dy = -5; dy <= 5; dy++) for (let dx = -8; dx <= 8; dx++) {
          if ((dx / 8) ** 2 + (dy / 5) ** 2 > 1) continue;
          g.fillStyle = ((dx + dy) & 3) === 0 ? '#4a6a34' : '#6a8a44'; g.fillRect(px + 11 + dx, py + 18 + dy, 1, 1);
        }
        g.fillStyle = '#9ab86a'; g.fillRect(px + 19, py + 15, 4, 4); g.fillRect(px + 5, py + 22, 3, 2); g.fillRect(px + 15, py + 22, 3, 2);
        g.fillStyle = C.out; g.fillRect(px + 21, py + 16, 1, 1);
        g.fillStyle = '#1a1418'; g.fillRect(px + 19, py + 9, 4, 4); g.fillRect(px + 18, py + 13, 6, 1);
        g.fillStyle = C.red; g.fillRect(px + 19, py + 12, 4, 1);
      }
    };
    cartaz(44, 'estrela'); cartaz(412, 'aro'); cartaz(592, 'jabuti');
    // Cordas vermelhas da fila (também por cima da neve acumulada)
    const cordasFila = g => { for (const x of [296, 344]) { g.fillStyle = C.out; g.fillRect(x - 1, 161, 3, 92); g.fillStyle = '#b02a30'; g.fillRect(x, 161, 1, 92); } };
    cordasFila(g); a.sobreNeve = mk(W, H, cordasFila);
  }
  for (const ax of [286, 354]) poe(a, postoArco, ax, 104, [ax - 5, 92, ax + 5, 104]);
  a.colisoes.push([0, 40, 282, 100], [358, 40, 640, 100]); // paliçada
  poe(a, bilheteria, 173, 156, [129, 100, 217, 156]); // encostada na paliçada
  poe(a, carroca, 548, 178, [500, 150, 596, 178]);
  for (const y of [172, 202, 232, 262]) for (const x of [296, 344]) poe(a, pilarFila, x, y, [x - 3, y - 3, x + 3, y]);
  const IMG = { caixote, barril, banco, feno, lanterna }, COL = { caixote: [10, 7], barril: [7, 5], banco: [17, 5], feno: [12, 6], lanterna: [3, 3] };
  const props = [['barril', 110, 170], ['barril', 127, 177], ['caixote', 470, 160], ['banco', 460, 252], ['feno', 600, 214],
    ['lanterna', 254, 232], ['lanterna', 386, 232], ['lanterna', 254, 296], ['lanterna', 386, 296]];
  for (const [t, x, y] of props) { const [hw, hh] = COL[t]; poe(a, IMG[t], x, y, [x - hw, y - hh, x + hw, y]); if (t === 'lanterna') a.luzes.push({ x, y: y - 45, r: 48, a: 0.26, tremor: true }); }
  usosPadrao(a, props);
  for (const [x, y] of ARVORES) poe(a, pinheiro, x, y, [x - 7, y - 6, x + 7, y]);
  // O Vigia chega com a Lalai pelo caminho da floresta (saíram juntos da floresta): começa fora da tela,
  // um pouco à frente dela, e fica onde os dois pararem. A colisão dele acompanha a posição (ver livre()).
  a.npcs.push({ x: CHEGADA.vigia[0], y: CHEGADA.vigia[1], sprites: SPR_VIGIA, olhaJogadora: false, dir: 'cima', esquerda: false, andando: false, anim: 0 });
  a.luzes.push(
    { x: 320, y: 70, r: 70, a: 0.32 },  // luz da praça passando pelo arco
    { x: 172, y: 116, r: 44, a: 0.32 }, // janela da bilheteria
    { x: 569, y: 144, r: 26, a: 0.22 }, // janelinha da carroça
    { x: 200, y: 26, r: 50, a: 0.16 }, { x: 470, y: 24, r: 50, a: 0.16 }, { x: 96, y: 30, r: 36, a: 0.14 } // circo por trás da paliçada
  );
  a.saidas = [{ nome: 'Praça central', zona: [291, 0, 349, 101], destino: 'praca', chegada: [320, 338, 'cima'] }];
  a.alto = mk(W, H, g => {
    vigaArco(g, a, 40, 286, 354);
    // Medalhão dourado com estrela no alto do arco
    for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) {
      const d = Math.hypot(dx, dy); if (d > 7) continue;
      g.fillStyle = d > 6 ? C.out : d > 4.5 ? C.gold : C.red; g.fillRect(320 + dx, 18 + dy, 1, 1);
    }
    g.fillStyle = C.gold; g.fillRect(319, 15, 3, 7); g.fillRect(317, 17, 7, 3);
    corda(g, a, 286, 44, 210, 74, 14);
    corda(g, a, 354, 44, 530, 118, 18);
  });
  const nevoa = ctx.createLinearGradient(0, 286, 0, 360);
  nevoa.addColorStop(0, 'rgba(160,150,200,0)'); nevoa.addColorStop(1, 'rgba(170,165,205,0.3)');
  a.antesDaLuz = t => { // névoa da floresta encantada, à deriva
    ctx.fillStyle = nevoa; ctx.fillRect(0, 286, W, 74);
    ctx.fillStyle = 'rgb(170,160,205)';
    for (let i = 0; i < 6; i++) {
      const x = ((i * 137 + t * 8 * (i % 2 ? 1 : -1)) % 760 + 760) % 760 - 60;
      ctx.globalAlpha = 0.1; ctx.beginPath(); ctx.ellipse(x, 328 + (i % 3) * 11, 62, 10, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  return a;
}

// ---------------------------------------------------------------- ÁREA DOS JABUTIS (a oeste da praça)
// Jardim ao pé da paliçada: cercado de madeira com laguinho, casinhas de palha e cocho; os jabutis passeiam
// devagar dentro do cercado e param para olhar a jogadora quando ela chega perto.
const CERCADO = [168, 168, 452, 304]; // onde os jabutis podem andar
const LAGO = { cx: 230, cy: 240, rx: 50, ry: 26, agua: 0.78 }; // laguinho (agua = parte de água dentro da margem de pedras)
// Pedrinhas jogadas no laguinho: voam da mão da Lalai até um ponto na água e fazem ondinhas
const VOO_PEDRA = 0.55, pedrasLago = [];
function jogarPedra() {
  if (relogio - (jog.arremesso || -9) < 0.4) return;
  // Joga para o lado de lá, cada vez num ponto diferente: a mira abre bastante para os lados e a distância
  // varia do meio do lago até perto da margem oposta; se cair muito perto da pedra anterior, sorteia de novo.
  const base = Math.atan2((jog.y - LAGO.cy) / LAGO.ry, (jog.x - LAGO.cx) / LAGO.rx) + Math.PI, ultima = pedrasLago[pedrasLago.length - 1];
  let x1, y1;
  for (let tentativa = 0; tentativa < 8; tentativa++) {
    const ang = base + (Math.random() - 0.5) * 2.2, r = Math.sqrt(LAGO.agua) * (0.05 + 0.85 * Math.random());
    x1 = LAGO.cx + Math.cos(ang) * r * LAGO.rx; y1 = LAGO.cy + Math.sin(ang) * r * LAGO.ry;
    if (!ultima || Math.hypot(x1 - ultima.x1, (y1 - ultima.y1) * 2) > 18) break;
  }
  viraPara(jog, x1 - jog.x, y1 - jog.y); jog.arremesso = relogio;
  const mao = jog.dir === 'lado' ? (jog.esquerda ? -7 : 7) : 0;
  pedrasLago.push({ x0: jog.x + mao, y0: jog.y, x1, y1, t0: relogio });
  if (pedrasLago.length > 6) pedrasLago.shift();
}
// Imagem atual da jogadora em pé (andando, parada ou com o braço esticado logo depois de jogar uma pedra)
function spriteJogadoraAgora() {
  if (relogio - (jog.arremesso || -9) < 0.3 && jog.dir === 'lado') return SPR_MAOS.lado;
  return SPR[jog.dir][jog.andando ? PASSOS[Math.floor(jog.anim * 8) % 4] : 0];
}
function criarJabutis() {
  const a = novaArea('jabutis', 'Área dos jabutis', [8, 100, 632, 340]);
  a.chao = pintar(W, H, (x, y) => {
    const n = hash(x >> 1, y >> 1), v = 0.92 + 0.16 * n;
    if (y < 48) { // além da paliçada: copas das árvores
      const b = Math.sin(x * 0.09) * Math.sin(y * 0.16 + x * 0.021);
      return copaDia(x, y, b, n);
    }
    const ex = (x - 230) / 50, ey = (y - 240) / 26, r = ex * ex + ey * ey;
    if (r <= 1) { // laguinho com margem de pedras e vitórias-régias
      if (r > 0.8) return hash(x >> 1, y >> 1) > 0.5 ? [118, 108, 98] : [92, 84, 78];
      for (const [lx, ly, lr] of [[212, 232, 6], [248, 247, 5], [226, 253, 4]]) if (Math.hypot(x - lx, (y - ly) * 1.3) < lr) return hash(x, y) > 0.85 ? [120, 170, 90] : [70, 122, 60];
      if (hash(x >> 1, y) > 0.975) return [130, 160, 200];
      return dk([40, 72, 112], 0.8 + 0.3 * (1 - r));
    }
    const borda = (hash(x >> 2, y >> 2) - 0.5) * 8;
    if (distSeg(x, y, [640, 222, 466, 222]) + borda < 14) return hash(x, y) > 0.985 ? COR_SERRAGEM : dk(COR_CAMINHO, v);
    if (x > 150 && x < 470 && y > 150 && y < 318) return hash(x * 3, y * 5) > 0.97 ? [84, 130, 60] : dk([44, 80, 38], v); // trevos
    return grama(x, y, v);
  });
  {
    const g = a.chao.getContext('2d');
    desenharPalicada(g, 0, 640);
    // Laterais do cercado (as partes de cima e de baixo são objetos, ordenados pela altura)
    const laterais = g => { // também redesenhadas por cima da neve acumulada
      const cercaV = (x, y0, y1) => {
        g.fillStyle = C.woodD; g.fillRect(x - 3, y0, 6, y1 - y0); g.fillStyle = C.wood; g.fillRect(x - 2, y0, 4, y1 - y0);
        for (let y = y0; y < y1; y += 16) { g.fillStyle = C.out; g.fillRect(x - 5, y, 10, 9); g.fillStyle = C.woodL; g.fillRect(x - 4, y + 1, 8, 3); g.fillStyle = C.wood; g.fillRect(x - 4, y + 4, 8, 4); }
      };
      cercaV(150, 150, 318); cercaV(470, 150, 206); cercaV(470, 238, 318); // abertura do cercado no lado leste
    };
    laterais(g); a.sobreNeve = mk(W, H, laterais);
    tabuleta(g, 'JABUTIS', 236, 67); // placa pregada na paliçada
    g.fillStyle = 'rgba(20,8,10,0.4)';
    for (const [x, y, rx] of [[318, 184, 22], [398, 184, 22], [420, 290, 20]]) { g.beginPath(); g.ellipse(x, y, rx, 5, 0, 0, Math.PI * 2); g.fill(); }
  }
  const cercaLarga = cercaH(328);
  poe(a, cercaLarga, 310, 152); poe(a, cercaLarga, 310, 320);
  a.colisoes.push([146, 144, 474, 152], [146, 312, 474, 320], [146, 150, 154, 318], [466, 150, 474, 206], [466, 238, 474, 318]);
  a.colisoes.push([182, 220, 278, 262]); // laguinho
  poe(a, casinha, 318, 182, [300, 172, 336, 182]); poe(a, casinha, 398, 182, [380, 172, 416, 182]);
  poe(a, cocho, 420, 288, [403, 281, 437, 288]);
  poe(a, pedra, 186, 182, [180, 178, 192, 182]); poe(a, pedra, 446, 252, [440, 248, 452, 252]);
  // Arbustos nas bordas: oeste, sul e dos dois lados da passagem para a praça (leste)
  for (let y = 112; y <= 340; y += 22) poe(a, arbusto, 14, y);
  for (let x = 14; x <= 640; x += 24) poe(a, arbusto, x, 358);
  for (const y of [112, 134, 156, 178, 262, 284, 306, 328]) poe(a, arbusto, 626, y);
  a.colisoes.push([0, 100, 28, 360], [0, 344, 640, 360], [612, 100, 640, 190], [612, 254, 640, 360]);
  const IMG = { barril, banco, feno, lanterna }, COL = { barril: [7, 5], banco: [17, 5], feno: [12, 6], lanterna: [3, 3] };
  const props = [['barril', 96, 128], ['banco', 560, 300], ['feno', 70, 304],
    ['lanterna', 510, 186], ['lanterna', 510, 262], ['lanterna', 110, 196], ['lanterna', 300, 124]];
  for (const [t, x, y] of props) { const [hw, hh] = COL[t]; poe(a, IMG[t], x, y, [x - hw, y - hh, x + hw, y]); if (t === 'lanterna') a.luzes.push({ x, y: y - 45, r: 48, a: 0.26, tremor: true }); }
  usosPadrao(a, props);
  for (const [x, y] of [[300, 250], [362, 282], [404, 232], [196, 296], [330, 214]]) {
    // Cada um já começa com um destino dentro do cercado (e uma pausa curta diferente), para não ficarem parados juntos
    const alvo = [CERCADO[0] + hash(x, 7) * (CERCADO[2] - CERCADO[0]), CERCADO[1] + hash(7, y) * (CERCADO[3] - CERCADO[1])];
    a.npcs.push({ tipo: 'jabuti', abrigo: a.npcs.length, x, y, sprites: SPR_JABUTI, dir: 'lado', esquerda: hash(x, y) > 0.5, andando: false, anim: 0,
      hw: 8, vel: 6, espera: 0.3 + hash(y, x) * 1.5, alvo, ox: 14, oy: 21, rx: 9 });
  }
  a.saidas = [{ nome: 'Praça central', zona: [630, 188, 700, 252], destino: 'praca', chegada: [64, 222, 'lado', false] }];
  a.alto = mk(W, H, g => { corda(g, a, 510, 141, 110, 151, 46); }); // varal de luzes sobre o cercado
  // Laguinho: perto da margem, o A joga uma pedrinha na água (de qualquer lado; com o lago congelado, não)
  a.usoLivre = (x, y) => {
    if (clima.neveChao > 0.5) return null;
    const ex = (x - LAGO.cx) / (LAGO.rx + 24), ey = (y - LAGO.cy) / (LAGO.ry + 22);
    return ex * ex + ey * ey <= 1 ? { acao: jogarPedra, cx: x, fy: y } : null;
  };
  // Na água: reflexos automáticos (a Lalai e os jabutis aparecem de ponta-cabeça a partir dos pés, ondulando,
  // só onde a imagem cai dentro da água) e as ondinhas das pedras
  a.sobreChao = t => {
    if (clima.neveChao > 0.5) return; // lago congelado
    const k = Math.sqrt(LAGO.agua);
    ctx.save(); ctx.beginPath(); ctx.ellipse(LAGO.cx, LAGO.cy, LAGO.rx * k, LAGO.ry * k, 0, 0, Math.PI * 2); ctx.clip();
    const refletir = (img, x, y, esquerda, ox, oy) => {
      if (Math.abs(x - LAGO.cx) > LAGO.rx + 20 || y > LAGO.cy + LAGO.ry || y < LAGO.cy - LAGO.ry - 40) return;
      ctx.save(); ctx.globalAlpha = 0.38;
      if (esquerda) { ctx.translate(x, 0); ctx.scale(-1, 1); x = 0; }
      for (let r = 0; r <= oy; r++) { // linha a linha, de baixo para cima a partir do pé, cada uma com a ondinha
        const off = Math.round(Math.sin(t * 3 + r * 0.7) * 0.9);
        ctx.drawImage(img, 0, r, img.width, 1, x - ox + off, y + (oy - r), img.width, 1);
      }
      ctx.restore();
    };
    if (!jog.uso && !jog.acao) refletir(spriteJogadoraAgora(), Math.round(jog.x), Math.round(jog.y), jog.dir === 'lado' && jog.esquerda, LALAI_OX, LALAI_OY);
    for (const n of a.npcs) {
      const fr = n.andando ? Math.floor(n.anim * 3) % 2 : 0;
      refletir(n.escondido > 0 || n.abrigado ? SPR_JABUTI_CASCO[n.dir] : n.sprites[n.dir][fr], Math.round(n.x), Math.round(n.y), n.dir === 'lado' && n.esquerda, 14, 21);
    }
    for (const p of pedrasLago) { // ondinhas em anéis que crescem e somem, e os pinguinhos do respingo
      const d = t - p.t0 - VOO_PEDRA; if (d < 0 || d > 1.8) continue;
      ctx.fillStyle = '#d4e4f6';
      for (let j = 0; j < 3; j++) {
        const kk = (d - j * 0.25) / 1.4; if (kk <= 0 || kk >= 1) continue;
        ctx.globalAlpha = 0.65 * (1 - kk);
        for (let s = 0; s < 28; s++) { const ang = s / 28 * Math.PI * 2; ctx.fillRect(Math.round(p.x1 + Math.cos(ang) * (2 + 13 * kk)), Math.round(p.y1 + Math.sin(ang) * (1 + 4.5 * kk)), 1, 1); }
      }
      if (d < 0.35) { ctx.globalAlpha = 0.9; const hh = Math.sin(Math.PI * d / 0.35) * 6; for (const dx of [-3, -1, 1, 3]) ctx.fillRect(Math.round(p.x1 + dx * (1 + d * 3)), Math.round(p.y1 - hh * (1 - Math.abs(dx) * 0.15)), 1, 1); }
    }
    ctx.restore();
  };
  // De dia, borboletas voando sobre o jardim e o laguinho; somem à noite e com chuva ou neve
  const CORES_BORBOLETA = ['#f0b43c', '#ffffff', '#e8a0b0', '#7ab8e8', '#e2602a'];
  a.efeitos = t => {
    const qtas = Math.round(6 * (1 - tempo.noite) * (1 - precip()));
    for (let i = 0; i < qtas; i++) {
      const cx = 190 + (i * 53) % 250, cy = 196 + (i * 37) % 100;
      const x = Math.round(cx + Math.sin(t * 0.5 + i * 1.7) * 30 + Math.sin(t * 1.9 + i) * 4);
      const y = Math.round(cy + Math.cos(t * 0.7 + i * 2.3) * 16 - 18 + Math.sin(t * 5 + i) * 2);
      const aberta = Math.floor(t * 9 + i * 3) % 2;
      ctx.fillStyle = 'rgba(20,8,10,0.25)'; ctx.fillRect(x - 1, y + 22, 3, 1); // sombrinha no chão
      ctx.fillStyle = CORES_BORBOLETA[i % CORES_BORBOLETA.length];
      if (aberta) { ctx.fillRect(x - 3, y - 1, 2, 2); ctx.fillRect(x + 2, y - 1, 2, 2); ctx.fillRect(x - 2, y + 1, 1, 1); ctx.fillRect(x + 2, y + 1, 1, 1); }
      else { ctx.fillRect(x - 1, y - 2, 1, 2); ctx.fillRect(x + 1, y - 2, 1, 2); }
      ctx.fillStyle = '#24121a'; ctx.fillRect(x, y - 1, 1, 3); // corpinho
    }
    for (const p of pedrasLago) { // pedrinha voando em arco da mão até a água, com a sombra no chão
      const s = (t - p.t0) / VOO_PEDRA; if (s < 0 || s >= 1) continue;
      const x = Math.round(p.x0 + (p.x1 - p.x0) * s), yc = p.y0 + (p.y1 - p.y0) * s, h = 14 * (1 - s) + 64 * s * (1 - s);
      ctx.fillStyle = 'rgba(20,8,10,0.3)'; ctx.fillRect(x - 1, Math.round(yc), 2, 1);
      ctx.fillStyle = C.out; ctx.fillRect(x - 1, Math.round(yc - h) - 1, 3, 3); ctx.fillStyle = '#9a9298'; ctx.fillRect(x, Math.round(yc - h), 1, 1);
    }
  };
  // À noite, vaga-lumes piscando e flutuando sobre o laguinho e o cercado (como no circo noturno de antes)
  a.luzDinamica = t => {
    const f = tempo.noite * (1 - precip()), v = [];
    if (f < 0.05) return v;
    for (let i = 0; i < 9; i++) {
      const cx = 190 + (i * 53) % 250, cy = 200 + (i * 37) % 100;
      const x = cx + Math.sin(t * 0.6 + i * 1.7) * 18, y = cy + Math.cos(t * 0.8 + i * 2.3) * 10 - 14;
      const a2 = (0.15 + 0.45 * Math.max(0, Math.sin(t * 2 + i * 1.3))) * f;
      v.push([x, y, 7, a2 * 0.6], [x, y, 2, a2]);
    }
    return v;
  };
  return a;
}
function viraPara(n, dx, dy) { if (Math.abs(dx) > Math.abs(dy)) { n.dir = 'lado'; n.esquerda = dx < 0; } else n.dir = dy > 0 ? 'baixo' : 'cima'; }
function jabutiLivre(n, x, y) {
  if (x < CERCADO[0] || x > CERCADO[2] || y < CERCADO[1] || y > CERCADO[3]) return false;
  const b0 = x - n.hw, b1 = y - 4, b2 = x + n.hw, b3 = y, cruza = (c0, c1, c2, c3) => b0 < c2 && b2 > c0 && b1 < c3 && b3 > c1;
  for (const c of area.colisoes) if (cruza(c[0], c[1], c[2], c[3])) return false;
  for (const o of area.npcs) if (o !== n && cruza(o.x - (o.hw || 6), o.y - 5, o.x + (o.hw || 6), o.y)) return false;
  return !cruza(jog.x - 5, jog.y - 4, jog.x + 5, jog.y);
}
// Com chuva ou neve, cada jabuti vai para a frente de uma das casinhas e se encolhe no casco até o tempo abrir
const ABRIGOS = [[306, 198], [330, 198], [386, 198], [410, 198], [358, 204]];
function atualizarJabuti(n, dt) {
  if (precip() > 0.4) {
    const [ax, ay] = ABRIGOS[n.abrigo % ABRIGOS.length], dx = ax - n.x, dy = ay - n.y, d = Math.hypot(dx, dy);
    n.andando = false;
    if (n.abrigado) return;
    n.indoAbrigo = (n.indoAbrigo || 0) + dt;
    if (d < 1.5 || n.indoAbrigo > 12) { n.abrigado = true; n.dir = 'baixo'; return; } // chegou (ou empacou): se encolhe
    const passo = Math.min(d, n.vel * 1.6 * dt), nx = n.x + dx / d * passo, ny = n.y + dy / d * passo;
    if (jabutiLivre(n, nx, ny)) { n.x = nx; n.y = ny; }
    else if (jabutiLivre(n, nx, n.y)) n.x = nx;
    else if (jabutiLivre(n, n.x, ny)) n.y = ny;
    else { n.abrigado = true; return; } // não tem como chegar: se encolhe onde está
    n.andando = true; n.anim += dt; viraPara(n, dx, dy);
    return;
  }
  n.abrigado = false; n.indoAbrigo = 0;
  for (const p of pedrasLago) { // levou um susto com o respingo da pedrinha: se encolhe um pouco
    const d = relogio - p.t0 - VOO_PEDRA;
    if (d >= 0 && d < 0.3 && Math.hypot(n.x - p.x1, n.y - p.y1) < 45) n.escondido = Math.max(n.escondido || 0, 1.6);
  }
  const px = jog.x - n.x, py = jog.y - n.y, dist = Math.hypot(px, py);
  // Se a jogadora vem andando direto para ele, ele se encolhe no casco e só sai um tempinho depois que ela para
  if (jog.andando && !jog.uso && dist < 34 && dist > 0 && (jog.mx * -px + jog.my * -py) / dist > 0.6) n.escondido = 2.2;
  if (n.escondido > 0) { n.escondido -= dt; n.andando = false; return; }
  if (dist < 38) { n.andando = false; viraPara(n, px, py); return; } // para e olha a jogadora
  if (n.espera > 0) { n.espera -= dt; n.andando = false; return; }
  const dx = n.alvo[0] - n.x, dy = n.alvo[1] - n.y, d = Math.hypot(dx, dy);
  const novoAlvo = () => [CERCADO[0] + Math.random() * (CERCADO[2] - CERCADO[0]), CERCADO[1] + Math.random() * (CERCADO[3] - CERCADO[1])];
  if (d < 1) { n.espera = 1.5 + Math.random() * 3; n.alvo = novoAlvo(); n.andando = false; return; }
  const passo = Math.min(d, n.vel * dt), nx = n.x + dx / d * passo, ny = n.y + dy / d * passo;
  if (!jabutiLivre(n, nx, ny)) { n.espera = 0.8; n.alvo = novoAlvo(); n.andando = false; return; }
  n.x = nx; n.y = ny; n.andando = true; n.anim += dt; viraPara(n, dx, dy);
}

// ---------------------------------------------------------------- comportamento do Gêmeo
// Pontos de interesse na área das tendas onde ele pode ir e o que faz lá
const GEMEO_PONTOS = [
  { x: 268, y: 258, acao: 'sentar', dir: 'lado', esq: false, durMin: 4, durMax: 8 },   // toco esquerdo (olha a fogueira)
  { x: 392, y: 258, acao: 'sentar', dir: 'lado', esq: true, durMin: 4, durMax: 8 },     // toco direito
  { x: 330, y: 292, acao: 'sentar', dir: 'cima', esq: false, durMin: 5, durMax: 10 },   // tronco (olha a fogueira)
  { x: 296, y: 258, acao: 'maos', dir: 'lado', esq: false, durMin: 3, durMax: 6 },      // esquentar maos lado esq
  { x: 364, y: 258, acao: 'maos', dir: 'lado', esq: true, durMin: 3, durMax: 6 },       // esquentar maos lado dir
  { x: 200, y: 230, acao: 'parar', dir: 'baixo', esq: false, durMin: 2, durMax: 5 },    // passear perto da iurta
  { x: 440, y: 220, acao: 'parar', dir: 'lado', esq: true, durMin: 2, durMax: 4 },      // perto da tenda remendos
  { x: 500, y: 300, acao: 'parar', dir: 'lado', esq: false, durMin: 2, durMax: 4 },     // perto da carroça
  { x: 160, y: 260, acao: 'parar', dir: 'lado', esq: false, durMin: 1, durMax: 3 },     // passear ao sul
  { x: 330, y: 200, acao: 'parar', dir: 'cima', esq: false, durMin: 2, durMax: 4 },     // olhando as tendas
];
function gemeoLivre(n, x, y) {
  const [lx0, ly0, lx1, ly1] = AREAS.tendas.limites;
  if (x < lx0 + 10 || x > lx1 - 10 || y < ly0 + 10 || y > ly1 - 10) return false;
  const hw = 6, b0 = x - hw, b1 = y - 5, b2 = x + hw, b3 = y;
  const cruza = (c0, c1, c2, c3) => b0 < c2 && b2 > c0 && b1 < c3 && b3 > c1;
  for (const c of AREAS.tendas.colisoes) if (cruza(c[0], c[1], c[2], c[3])) return false;
  for (const o of AREAS.tendas.npcs) if (o !== n && cruza(o.x - (o.hw || 6), o.y - 5, o.x + (o.hw || 6), o.y)) return false;
  if (cruza(jog.x - 5, jog.y - 4, jog.x + 5, jog.y)) return false;
  return true;
}
function atualizarGemeo(n, dt) {
  n.anim += dt;
  if (n.estado === 'parado' || n.estado === 'sentado' || n.estado === 'maos') {
    n.espera -= dt;
    if (n.espera <= 0) {
      // Escolhe um novo ponto de interesse (diferente do atual)
      let p;
      do { p = GEMEO_PONTOS[Math.floor(Math.random() * GEMEO_PONTOS.length)]; }
      while (n.alvo && p.x === n.alvo.x && p.y === n.alvo.y && GEMEO_PONTOS.length > 1);
      n.alvo = p;
      n.estado = 'andando';
      n.pose = null;
      n.andando = true;
    }
    return;
  }
  // Estado 'andando': vai até o ponto de interesse
  if (!n.alvo) { n.estado = 'parado'; n.espera = 1; n.andando = false; return; }
  const dx = n.alvo.x - n.x, dy = n.alvo.y - n.y, d = Math.hypot(dx, dy);
  if (d < 2) {
    // Chegou ao destino
    n.andando = false;
    n.dir = n.alvo.dir; n.esquerda = n.alvo.esq;
    n.espera = n.alvo.durMin + Math.random() * (n.alvo.durMax - n.alvo.durMin);
    if (n.alvo.acao === 'sentar') { n.estado = 'sentado'; n.pose = 'sentada'; }
    else if (n.alvo.acao === 'maos') { n.estado = 'maos'; n.pose = 'maos'; }
    else { n.estado = 'parado'; n.pose = null; }
    return;
  }
  const passo = Math.min(d, n.vel * dt);
  const nx = n.x + dx / d * passo, ny = n.y + dy / d * passo;
  let moveu = false;
  if (gemeoLivre(n, nx, ny)) { n.x = nx; n.y = ny; moveu = true; }
  else if (gemeoLivre(n, nx, n.y)) { n.x = nx; moveu = true; }
  else if (gemeoLivre(n, n.x, ny)) { n.y = ny; moveu = true; }
  if (!moveu) {
    n.preso = (n.preso || 0) + dt;
    if (n.preso > 1.5) { n.estado = 'parado'; n.espera = 0.5; n.andando = false; n.pose = null; n.preso = 0; return; }
  } else n.preso = 0;
  n.andando = true; viraPara(n, dx, dy);
}

// ---------------------------------------------------------------- TENDAS (a leste da praça)
// Tendas dos habitantes, cada uma num estilo (origens variadas), em volta de um espaço de convivência com
// fogueira, troncos, mesa comprida e varal. Moradores entram depois, com visual e falas definidos.
function criarTendas() {
  const a = novaArea('tendas', 'Tendas', [8, 100, 632, 340]);
  const CAM = [[0, 222, 250, 222], [170, 222, 90, 172], [270, 214, 250, 166], [390, 214, 410, 172], [440, 236, 560, 172]];
  a.chao = pintar(W, H, (x, y) => {
    const n = hash(x >> 1, y >> 1), v = 0.92 + 0.16 * n;
    if (y < 48) { const b = Math.sin(x * 0.09) * Math.sin(y * 0.16 + x * 0.021); return copaDia(x, y, b, n); }
    const borda = (hash(x >> 2, y >> 2) - 0.5) * 8;
    const roda = ((x - 330) / 110) ** 2 + ((y - 244) / 50) ** 2 + borda * 0.02 < 1; // terreiro em volta da fogueira
    if (roda || Math.min(...CAM.map(s => distSeg(x, y, s))) + borda < 12) return hash(x, y) > 0.985 ? COR_SERRAGEM : dk(COR_CAMINHO, v);
    return grama(x, y, v);
  });
  {
    const g = a.chao.getContext('2d');
    desenharPalicada(g, 0, 640);
    g.fillStyle = 'rgba(20,8,10,0.45)';
    for (const [x, y, rx] of [[90, 170, 50], [250, 162, 56], [410, 170, 50], [560, 170, 50], [520, 331, 52], [250, 319, 34]]) { g.beginPath(); g.ellipse(x, y, rx, 6, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = 'rgba(20,8,10,0.35)'; g.beginPath(); g.ellipse(330, 246, 26, 9, 0, 0, Math.PI * 2); g.fill(); // chão chamuscado
  }
  poe(a, fazerTenda('listras', [58, 90, 154]), 90, 170, [44, 136, 136, 168]);
  poe(a, iurta, 250, 162, [198, 128, 302, 162]);
  poe(a, fazerTenda('remendos', [200, 144, 42]), 410, 170, [364, 136, 456, 168]);
  poe(a, fazerTenda('estrelas', [92, 52, 128]), 560, 170, [514, 136, 606, 168]);
  poe(a, fazerCarroca([58, 110, 70]), 520, 330, [472, 304, 568, 330]); // carroça-casa
  // Fogueira: pedras e brasas como objeto; as chamas (base logo abaixo) mudam a cada quadro
  poe(a, fogueiraPedras, 330, 248, [314, 238, 346, 248]);
  a.objetos.push({ base: 249, draw: t => {
    for (let i = 0; i < 5; i++) {
      const x = 321 + i * 4, h = 7 + [0, 3, 6, 3, 0][i] + Math.round(4 * Math.abs(Math.sin(t * 9 + i * 1.7)) + 2 * Math.sin(t * 17 + i));
      ctx.fillStyle = '#b02a18'; ctx.fillRect(x - 1, 246 - h, 4, h);
      ctx.fillStyle = '#f08a24'; ctx.fillRect(x, 248 - h, 2, h - 2);
      const hi = Math.max(1, Math.round(h * 0.45)); ctx.fillStyle = '#ffd860'; ctx.fillRect(x, 245 - hi, 2, hi);
    }
  } });
  poe(a, tronco, 330, 286, [310, 279, 350, 286]);
  poe(a, toco, 280, 256, [273, 250, 287, 256]); poe(a, toco, 380, 256, [373, 250, 387, 256]);
  poe(a, mesa, 250, 318, [218, 306, 282, 318]);
  poe(a, banquinho, 208, 322, [203, 318, 213, 322]); poe(a, banquinho, 292, 322, [287, 318, 297, 322]);
  // Sentar em volta da fogueira (virada para o fogo) e à mesa (virada para a mesa)
  uso(a, 'sentada', 'cima', false, 330, 286, 3, 20, 12);
  uso(a, 'sentada', 'lado', false, 280, 256, 3, 7); uso(a, 'sentada', 'lado', true, 380, 256, 3, 7);
  uso(a, 'sentada', 'lado', false, 208, 322, 3, 5); uso(a, 'sentada', 'lado', true, 292, 322, 3, 5);
  // Esquentar as mãos na fogueira, de perfil dos dois lados (pela frente ela taparia o fogo; ali é o tronco)
  uso(a, 'maos', 'lado', false, 302, 252, 0, 6); uso(a, 'maos', 'lado', true, 358, 252, 0, 6);
  poe(a, poste, 64, 298, [61, 295, 67, 298]); poe(a, poste, 156, 298, [153, 295, 159, 298]);
  const IMG = { caixote, barril, lanterna }, COL = { caixote: [10, 7], barril: [7, 5], lanterna: [3, 3] };
  const props = [['caixote', 166, 152], ['caixote', 186, 160], ['barril', 596, 288], ['barril', 582, 296],
    ['lanterna', 36, 200], ['lanterna', 36, 246], ['lanterna', 182, 210], ['lanterna', 476, 206]];
  for (const [t, x, y] of props) { const [hw, hh] = COL[t]; poe(a, IMG[t], x, y, [x - hw, y - hh, x + hw, y]); if (t === 'lanterna') a.luzes.push({ x, y: y - 45, r: 48, a: 0.26, tremor: true }); }
  // Arbustos: oeste (dos dois lados da passagem para a praça), leste e sul
  for (const y of [112, 134, 156, 178, 266, 288, 310, 332]) poe(a, arbusto, 14, y);
  for (let y = 112; y <= 340; y += 22) poe(a, arbusto, 626, y);
  for (let x = 14; x <= 640; x += 24) poe(a, arbusto, x, 358);
  a.colisoes.push([0, 100, 28, 190], [0, 254, 28, 360], [612, 100, 640, 360], [0, 344, 640, 360]);
  a.luzes.push(
    { x: 90, y: 155, r: 34, a: 0.24 }, { x: 410, y: 155, r: 34, a: 0.24 }, { x: 560, y: 155, r: 34, a: 0.24 }, // portas das tendas
    { x: 250, y: 141, r: 30, a: 0.26 }, // janelinha da iurta
    { x: 541, y: 296, r: 26, a: 0.22 }, // janelinha da carroça-casa
    { x: 271, y: 294, r: 14, a: 0.32 }  // vela na mesa
  );
  // Irmão gêmeo do Bobinsky: vive na área das tendas, passeia, senta, esquenta as mãos
  a.npcs.push({ tipo: 'gemeo', x: 360, y: 230, sprites: SPR_GEMEO, sprSent: SPR_GEMEO_SENT, sprMaos: SPR_GEMEO_MAOS,
    olhaJogadora: false, dir: 'baixo', esquerda: false, andando: false, anim: 0,
    ox: GEMEO_OX + 1, oy: GEMEO_OY + 1, rx: 8, vel: 36,
    estado: 'parado', espera: 1 + Math.random() * 2, alvo: null, pose: null });
  a.saidas = [{ nome: 'Praça central', zona: [-60, 188, 10, 252], destino: 'praca', chegada: [596, 222, 'lado', true] }];
  a.alto = mk(W, H, g => {
    corda(g, a, 96, 86, 244, 86, 16); corda(g, a, 256, 86, 404, 86, 16); corda(g, a, 416, 86, 554, 86, 16);
    varal(g, 64, 254, 156, 254);
  });
  a.antesDaLuz = t => { // fumaça da fogueira subindo e se desfazendo
    ctx.fillStyle = 'rgb(120,116,138)';
    for (let i = 0; i < 6; i++) {
      const p = (t * 0.12 + i / 6) % 1, x = 330 + Math.sin(t * 0.5 + i * 2.1) * 6 + p * 18, y = 232 - p * 96, r = 4 + p * 12;
      ctx.globalAlpha = 0.2 * (1 - p); ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  a.luzDinamica = t => { // luz tremulante da fogueira e faíscas subindo
    const v = [[330, 230, 96, 0.34 + 0.05 * Math.sin(t * 11) + 0.03 * Math.sin(t * 23)], [330, 238, 30, 0.45]];
    for (let i = 0; i < 8; i++) { const p = (t * 0.7 + i * 0.137) % 1; v.push([330 + Math.sin(i * 12.9 + t * 2) * 7 * p, 236 - p * 64, 2.5, (1 - p) * 0.9]); }
    return v;
  };
  return a;
}

// ---------------------------------------------------------------- PICADEIRO (dentro da lona grande, norte da praça)
// Picadeiro redondo com estrela no centro, arquibancadas vazias com lampadinhas, mastros, trapézio balançando
// e holofotes. A cortina dos artistas, no fundo, leva aos bastidores (área ainda não construída).
const PIC = { cx: 320, cy: 220, rx: 150, ry: 62 }; // picadeiro
function criarPicadeiro() {
  const a = novaArea('picadeiro', 'Picadeiro', [8, 100, 632, 356]);
  const corredorN = (x, y) => x >= 292 && x <= 348 && y < 140;
  const corredorS = (x, y) => x >= 250 && x <= 390 && y >= 300;
  a.chao = pintar(W, H, (x, y) => {
    const n = hash(x >> 1, y >> 1), v = 0.92 + 0.16 * n;
    if (y < 96 && !corredorN(x, y)) { // por dentro da lona: listras subindo para o teto
      const l = Math.floor((Math.atan2(x - 320, y + 260) + Math.PI) * 40 / Math.PI) % 2;
      return dk(l ? RED : CREAM, 0.58 + 0.27 * (y / 96)); // a luz do dia atravessa a lona
    }
    // Arquibancadas (fileiras de bancos com degrau): fundo, laterais e os dois lados da entrada
    // Arquibancadas em degraus que sobem para longe do picadeiro. Para dar a sensação de altura (3D), o que fica
    // mais alto está mais perto de quem olha de cima: p = 0 no pé da arquibancada e 1 lá em cima; quanto mais alto,
    // mais clara a madeira, mais alto o espelho de cada fileira e mais larga a escadinha.
    const banco = (local, tam, i, p) => {
      const espelho = 2 + Math.round(2 * p);
      return local >= tam - espelho ? dk(WOODD, 0.85 + 0.25 * p) : dk(i % 2 ? WOOD : WOODL, (local === 0 ? 1.1 : 0.95) * (0.86 + 0.24 * p));
    };
    // Escadinhas: dois degraus por fileira, cada um com a quina clara, o piso e o espelho na sombra (espelho mais
    // alto lá em cima); as laterais (longarinas) são de madeira escura e a escada vai se alargando ao subir.
    const degrau = (local, tam, borda, p) => {
      if (borda === 0) return OUT;                                       // contorno de fora da lateral
      if (borda === 1) return WOODD;                                     // longarina
      const meio = Math.ceil(tam / 2), sub = local < meio ? local : local - meio, alt = local < meio ? meio : tam - meio;
      const luz = 0.84 + 0.26 * p, espelho = 1 + Math.round(1.5 * p);
      if (sub === 0) return dk([200, 190, 176], luz);                   // quina pegando luz
      if (sub >= alt - 1 - espelho) return dk(sub === alt - 1 ? [70, 62, 60] : [104, 96, 90], luz); // espelho na sombra
      return dk([160, 150, 138], (1 - 0.05 * sub) * luz);               // piso
    };
    const ESC_N = [[196, 212], [428, 444]], ESC_S = [[116, 132], [508, 524]], ESC_LAT = [212, 228];
    const ALARGA = 5; // quantos px a escada ganha de cada lado lá em cima
    const faixaEm = (v, faixas, p) => { const e = Math.round(ALARGA * p); return faixas.find(([a0, a1]) => v >= a0 - e && v <= a1 + e) && faixas.map(([a0, a1]) => [a0 - e, a1 + e]).find(([a0, a1]) => v >= a0 && v <= a1); };
    const bordaDe = (v, f) => { const d = Math.min(v - f[0], f[1] - v); return d === 0 ? 0 : d <= 2 ? 1 : 2; };
    const arquibancada = (v, faixas, local, tam, fila, p) => { const f = faixaEm(v, faixas, p); return f ? degrau(local, tam, bordaDe(v, f), p) : banco(local, tam, fila, p); };
    if (y < 140 && !corredorN(x, y)) return arquibancada(x, ESC_N, (y - 96) % 11, 11, Math.floor((y - 96) / 11), clamp01((140 - y) / 44));
    if (y >= 140 && y < 300 && x < 110) return arquibancada(y, [ESC_LAT], (x - 8) % 14, 14, Math.floor(x / 14), clamp01((110 - x) / 102));
    if (y >= 140 && y < 300 && x > 530) return arquibancada(y, [ESC_LAT], (639 - x) % 14, 14, Math.floor((639 - x) / 14), clamp01((x - 530) / 109));
    if (y >= 300 && !corredorS(x, y)) return arquibancada(x, ESC_S, (359 - y) % 11, 11, Math.floor((359 - y) / 11), clamp01((y - 300) / 59));
    // Picadeiro: borda vermelha com friso dourado, serragem rastelada e estrela no centro
    const dx = x - PIC.cx, dy = (y - PIC.cy) * PIC.rx / PIC.ry, rr = Math.hypot(dx, dy) / PIC.rx;
    if (rr <= 1) {
      if (rr > 0.95) return dk(RED, 0.9);
      if (rr > 0.92) return GOLD;
      const ang = Math.atan2(dy, dx), k = Math.abs(Math.cos((ang + Math.PI / 2) * 2.5));
      if (Math.hypot(dx, dy) < 10 + 18 * Math.pow(k, 3)) return dk([210, 160, 70], v);
      if (Math.round(rr * 40) % 4 === 0) return dk([150, 116, 78], v); // rastelado
      return hash(x, y) > 0.985 ? COR_SERRAGEM : dk([176, 140, 96], v);
    }
    return hash(x, y) > 0.99 ? [150, 118, 82] : dk([84, 58, 42], v); // chão de terra batida
  });
  // Lampadinhas na frente das arquibancadas
  {
    const g = a.chao.getContext('2d');
    const lamp = (x, y) => { a.lampadas.push([x, y]); g.fillStyle = C.out; g.fillRect(x - 1, y - 1, 3, 3); g.fillStyle = '#ffe6a0'; g.fillRect(x, y, 1, 1); };
    for (let x = 14; x < 640; x += 18) if (x < 288 || x > 352) lamp(x, 138);
    for (let y = 152; y < 296; y += 18) { lamp(108, y); lamp(532, y); }
    for (let x = 14; x < 640; x += 18) if (x < 246 || x > 394) lamp(x, 302);
    g.fillStyle = 'rgba(20,8,10,0.4)';
    for (const [x, y, rx] of [[220, 134, 9], [420, 134, 9]]) { g.beginPath(); g.ellipse(x, y, rx, 3, 0, 0, Math.PI * 2); g.fill(); }
  }
  poe(a, cortinaArtistas, 320, 104);
  poe(a, mastroAlto, 220, 134, [214, 128, 226, 134]); poe(a, mastroAlto, 420, 134, [414, 128, 426, 134]);
  poe(a, cortinaPresa, 282, 362, [276, 346, 290, 360]);
  { const espelho = mk(cortinaPresa.width, cortinaPresa.height, g => { g.translate(cortinaPresa.width, 0); g.scale(-1, 1); g.drawImage(cortinaPresa, 0, 0); }); poe(a, espelho, 358, 362, [350, 346, 364, 360]); }
  poe(a, pedestal, 250, 232, [239, 226, 261, 232]); poe(a, pedestal, 392, 232, [381, 226, 403, 232]);
  uso(a, 'em pe', 'baixo', false, 250, 232, 12, 11); uso(a, 'em pe', 'baixo', false, 392, 232, 12, 11); // subir nos pedestais
  novaBola(a, 300, 270);
  a.limitesBola = [118, 150, 522, 294]; // a bola fica no chão, entre as arquibancadas
  poe(a, aroSuporte, 448, 200, [442, 196, 454, 200]);
  poe(a, caixaClaves, 140, 168, [130, 161, 150, 168]);
  poe(a, canhao, 488, 286, [472, 278, 506, 286]); // canhão de estrelas, apontado para o picadeiro
  usoAro(a, 448, 200);
  // Canhão: o A acende o pavio, que solta faíscas e vai queimando até o cano; no fim sai uma fumacinha da boca
  let pavio = -99; const PAVIO = 1.8, FUMACA = 1.4;
  usoAcao(a, 488, 286, 17, () => { if (relogio - pavio < PAVIO + FUMACA) return false; pavio = relogio; return true; });
  const fogoPavio = d => [504 - Math.round(d / PAVIO * 4), 270 + Math.round(d / PAVIO * 2)];
  a.efeitos = t => {
    const d = t - pavio; if (d < 0 || d > PAVIO + FUMACA) return;
    if (d < PAVIO) {
      const [fx, fy] = fogoPavio(d);
      for (let i = 0; i < 7; i++) {
        const ciclo = d * 3 + i / 7, p = ciclo % 1, ang = hash(i, Math.floor(ciclo)) * 6.28;
        ctx.fillStyle = i % 2 ? '#ffd860' : '#f08a24';
        ctx.fillRect(Math.round(fx + Math.cos(ang) * p * 7), Math.round(fy + Math.sin(ang) * p * 5 - p * 6), 1, 1);
      }
      ctx.fillStyle = '#fff2c0'; ctx.fillRect(fx, fy, 1, 1);
    } else {
      const k = (d - PAVIO) / FUMACA; ctx.fillStyle = 'rgb(200,196,210)';
      for (let i = 0; i < 4; i++) {
        const kk = clamp01(k * 1.3 - i * 0.12);
        ctx.globalAlpha = 0.45 * (1 - kk); ctx.beginPath(); ctx.ellipse(474 - kk * 16 - i * 3, 260 - kk * 14 - i * 2, 2 + kk * 6, 2 + kk * 5, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  };
  a.luzPavio = t => { const d = t - pavio; if (d < 0 || d >= PAVIO) return null; const [fx, fy] = fogoPavio(d); return [fx, fy, 10, 0.5 + 0.15 * Math.sin(t * 40)]; };
  // Arquibancadas acessíveis só pelas escadinhas: lá em cima dá para andar pelas fileiras, mas a passagem
  // entre o chão e os bancos só acontece dentro de uma escadinha (ver livre()).
  a.nivel = (x, y) => ((y < 140 && !corredorN(x, y)) || (y >= 140 && y < 300 && (x < 110 || x > 530)) || (y >= 300 && !corredorS(x, y))) ? 1 : 0;
  a.escada = (x, y) =>
    (y < 146 && ((x >= 196 && x <= 212) || (x >= 428 && x <= 444))) ||
    (y >= 212 && y <= 228 && (x < 116 || x > 524)) ||
    (y >= 294 && ((x >= 116 && x <= 132) || (x >= 508 && x <= 524)));
  // Dá para sentar em qualquer lugar das fileiras (fora das escadinhas), virada para o picadeiro
  a.usoLivre = (x, y) => {
    if (a.nivel(x, y) !== 1 || a.escada(x, y)) return null;
    const [dir, esquerda] = y < 140 ? ['baixo', false] : y >= 300 ? ['cima', false] : ['lado', x > 320];
    return { pose: 'sentada', dir, esquerda, cx: x, larg: 0, fy: y, ordem: y };
  };
  a.luzes.push({ x: 320, y: 86, r: 44, a: 0.3 }); // luz dos bastidores atrás da cortina
  a.saidas = [
    { nome: 'Praça central', zona: [296, 354, 344, 400], destino: 'praca', chegada: [320, 114, 'baixo'] },
    { nome: 'Bastidores', zona: [296, 0, 344, 101], destino: 'bastidores', chegada: [320, 330, 'cima'] }
  ];
  a.alto = mk(W, H, g => {
    corda(g, a, 220, 8, 20, 96, 26); corda(g, a, 420, 8, 620, 96, 26); corda(g, a, 220, 8, 420, 8, 30);
    // Corda bamba entre os dois mastros, com uma plataforma de madeira em cada um
    g.fillStyle = '#d8ccb0'; for (let x = 229; x <= 411; x++) g.fillRect(x, 57 + Math.round(2 * Math.sin(Math.PI * (x - 229) / 182)), 1, 1);
    for (const mx of [220, 420]) { g.fillStyle = C.out; g.fillRect(mx - 9, 54, 19, 6); g.fillStyle = C.woodL; g.fillRect(mx - 8, 55, 17, 1); g.fillStyle = C.wood; g.fillRect(mx - 8, 56, 17, 3); }
  });
  a.antesDaLuz = t => { // trapézio balançando no alto, com a sombra passando pelo picadeiro
    const bx = 320 + Math.sin(t * 1.1) * 40, by = 124 + Math.abs(Math.cos(t * 1.1)) * 6;
    ctx.fillStyle = 'rgba(20,8,10,0.28)'; ctx.beginPath(); ctx.ellipse(bx, 246, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.out;
    for (const [ax, ox] of [[306, -12], [334, 12]]) {
      const x1 = bx + ox, n = Math.ceil(Math.hypot(x1 - ax, by));
      for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(ax + (x1 - ax) * i / n), Math.round(by * i / n), 1, 1);
    }
    ctx.fillRect(Math.round(bx) - 14, Math.round(by) - 1, 28, 4); ctx.fillStyle = C.gold; ctx.fillRect(Math.round(bx) - 13, Math.round(by), 26, 2);
  };
  a.luzDinamica = t => { // holofotes passeando pelo picadeiro (e o brilho do pavio aceso)
    const v = [
      [320 + Math.sin(t * 0.4) * 110, 220 + Math.sin(t * 0.7) * 34, 46, 0.3],
      [320 + Math.sin(t * 0.4 + 2.4) * 110, 220 + Math.sin(t * 0.55 + 1) * 34, 46, 0.3],
      [320, 220, 120, 0.12]
    ];
    const lp = a.luzPavio(t); if (lp) v.push(lp);
    return v;
  };
  return a;
}

// ---------------------------------------------------------------- BASTIDORES (atrás da cortina dos artistas)
// Lona remendada por dentro, penteadeiras com espelho de lampadinhas, canto de costura, araras de figurinos,
// baús e materiais guardados. A Costureira e o Diário dos Habitantes entram depois, com visual definido.
function criarBastidores() {
  const a = novaArea('bastidores', 'Bastidores', [8, 100, 632, 356]);
  const lona = (x, y, k) => dk(Math.floor((Math.atan2(x - 320, y + 200) + Math.PI) * 36 / Math.PI) % 2 ? RED : CREAM, k);
  a.chao = pintar(W, H, (x, y) => {
    const n = hash(x >> 1, y >> 1), v = 0.92 + 0.16 * n;
    if (y < 96) { // lona por dentro, com remendos costurados de várias cores
      const k = 0.58 + 0.27 * (y / 96), px = Math.floor(x / 26), py = Math.floor(y / 18), lx = x % 26, ly = y % 18;
      if (hash(px, py + 50) > 0.72 && lx > 3 && lx < 22 && ly > 2 && ly < 15) {
        const base = RETALHOS[Math.floor(hash(px + 9, py) * RETALHOS.length)];
        if ((lx === 4 || lx === 21 || ly === 3 || ly === 14) && ((x + y) & 1)) return dk(base, 0.2); // pontos da costura
        return dk(base, k + 0.05);
      }
      return lona(x, y, k);
    }
    if (y >= 344 && (x < 290 || x > 350)) return lona(x, y, 0.65); // parede de lona do lado da cortina
    if (x >= 240 && x <= 400 && y >= 206 && y <= 290) { // tapete estampado
      if (x <= 244 || x >= 396 || y <= 210 || y >= 286) return [180, 130, 50];
      if (x <= 250 || x >= 390 || y <= 216 || y >= 280) return [120, 30, 40];
      const mx = ((x - 320) % 16 + 16) % 16, my = ((y - 248) % 16 + 16) % 16;
      return Math.abs(mx - 8) + Math.abs(my - 8) < 5 ? [60, 80, 140] : dk([120, 30, 40], 0.85);
    }
    const fila = Math.floor((y - 96) / 9), desl = (fila * 37) % 60; // assoalho de tábuas
    if ((x + desl) % 60 === 0 || (y - 96) % 9 === 0) return dk([70, 46, 30], v);
    return dk(hash(Math.floor((x + desl) / 60), fila) > 0.5 ? [120, 82, 52] : [108, 74, 48], v);
  });
  for (const cx of [110, 200]) {
    poe(a, penteadeira, cx, 132, [cx - 26, 116, cx + 26, 132]);
    poe(a, banquinho, cx, 152, [cx - 5, 148, cx + 5, 152]);
    uso(a, 'sentada', 'cima', false, cx, 152, 3, 5); // sentar de frente para o espelho
    a.luzes.push({ x: cx, y: 98, r: 40, a: 0.3 });
    for (let x = 10; x <= 46; x += 6) a.lampadas.push([cx - 29 + x, 81, 2]); // canto de cima da lâmpada 2x2 do espelho
  }
  poe(a, mesaCostura, 432, 142, [386, 124, 478, 142]);
  poe(a, banquinho, 432, 162, [427, 158, 437, 162]); // lugar vazio de quem costura
  uso(a, 'sentada', 'cima', false, 432, 162, 3, 5);
  poe(a, manequim, 500, 140, [495, 136, 505, 140]);
  poe(a, rolosTecido, 366, 134, [354, 128, 378, 134]);
  poe(a, arara, 70, 222, [34, 214, 106, 222]); poe(a, arara, 70, 302, [34, 294, 106, 302]);
  poe(a, bau, 560, 206, [543, 198, 577, 206]); poe(a, bau, 596, 216, [579, 208, 613, 216]);
  poe(a, caixote, 548, 296, [538, 289, 558, 296]); poe(a, caixote, 570, 302, [560, 295, 580, 302]);
  poe(a, barril, 612, 262, [605, 257, 619, 262]); poe(a, aroSuporte, 604, 170, [598, 166, 610, 170]); usoAro(a, 604, 170);
  novaBola(a, 520, 252); a.limitesBola = [20, 108, 620, 336];
  poe(a, pedestal, 592, 330, [581, 324, 603, 330]); uso(a, 'em pe', 'baixo', false, 592, 330, 12, 11);
  poe(a, cortinaPresa, 282, 362, [276, 346, 290, 360]);
  { const espelho = mk(cortinaPresa.width, cortinaPresa.height, g => { g.translate(cortinaPresa.width, 0); g.scale(-1, 1); g.drawImage(cortinaPresa, 0, 0); }); poe(a, espelho, 358, 362, [350, 346, 364, 360]); }
  a.colisoes.push([0, 344, 288, 360], [352, 344, 640, 360]);
  a.luzes.push({ x: 432, y: 108, r: 62, a: 0.34 }, { x: 320, y: 162, r: 76, a: 0.3 }, { x: 320, y: 352, r: 50, a: 0.2 });
  a.saidas = [{ nome: 'Picadeiro', zona: [296, 354, 344, 400], destino: 'picadeiro', chegada: [320, 116, 'baixo'] }];
  a.alto = mk(W, H, g => { // lampiões pendurados e um varal de luzinhas junto à lona
    corda(g, a, 16, 100, 624, 100, 18);
    for (const [x, yb] of [[432, 100], [320, 154]]) {
      g.fillStyle = C.out; g.fillRect(x, 0, 1, yb - 6);
      for (let r = 0; r < 7; r++) { g.fillStyle = C.out; g.fillRect(x - 3 - r, yb - 6 + r, 7 + 2 * r, 1); g.fillStyle = r < 6 ? C.gold : C.out; if (r < 6) g.fillRect(x - 2 - r, yb - 6 + r, 5 + 2 * r, 1); }
      g.fillStyle = '#ffe6a0'; g.fillRect(x - 2, yb + 1, 5, 2);
    }
  });
  return a;
}

const AREAS = { praca: criarPraca(), entrada: criarEntrada(), jabutis: criarJabutis(), tendas: criarTendas(), picadeiro: criarPicadeiro(), bastidores: criarBastidores() };
let area = AREAS.entrada;

// ================================================================ luz (entardecer + lanternas)
const brilho = mk(64, 64, g => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,200,120,1)'); gr.addColorStop(0.4, 'rgba(255,160,80,0.45)'); gr.addColorStop(1, 'rgba(255,140,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
// ================================================================ tempo e clima
// O dia do circo dura 10 minutos de verdade e se repete sozinho. A luz de cada hora vem de uma tabela
// (madrugada, amanhecer, dia, entardecer, noite) e muda suavemente entre os pontos; lá fora e debaixo da lona
// a luz é diferente. tinta = cor multiplicada sobre a cena; luzes/lampadas = força do brilho somado;
// vinheta = escurecido das bordas; noite = 0 (dia) a 1 (noite), usado por vaga-lumes, borboletas e relógio.
// A noite é a mesma do circo noturno de antes (mais misteriosa).
const DIA_SEGUNDOS = 600, HORA_INICIAL = 9;
const NOITE_COR = [100, 96, 150]; // um pouco mais escura que a noite antiga, por causa da grama
const LUZ_FORA = [ // [hora, tinta, luzes, lampadas, vinheta, noite]
  [0, NOITE_COR, 1, 0.55, 0.55, 1], [5, NOITE_COR, 1, 0.55, 0.55, 1],
  [6.5, [236, 178, 164], 0.55, 0.4, 0.4, 0.5], [8, [255, 246, 228], 0.3, 0.22, 0.25, 0],
  [16.5, [255, 246, 228], 0.3, 0.22, 0.25, 0], [18, [244, 170, 120], 0.55, 0.4, 0.4, 0.4],
  [19.5, NOITE_COR, 1, 0.55, 0.55, 1], [24, NOITE_COR, 1, 0.55, 0.55, 1]
];
const LUZ_LONA = [
  [0, NOITE_COR, 1, 0.55, 0.55, 1], [5, NOITE_COR, 1, 0.55, 0.55, 1],
  [6.5, [204, 176, 164], 0.85, 0.45, 0.5, 0.5], [8, [228, 214, 200], 0.75, 0.4, 0.55, 0],
  [16.5, [228, 214, 200], 0.75, 0.4, 0.55, 0], [18, [216, 172, 140], 0.85, 0.45, 0.5, 0.4],
  [19.5, NOITE_COR, 1, 0.55, 0.55, 1], [24, NOITE_COR, 1, 0.55, 0.55, 1]
];
AREAS.picadeiro.coberta = AREAS.bastidores.coberta = true; // debaixo da lona: sem chuva nem neve caindo
AREAS.praca.topoChao = 0; // a praça não tem paliçada: o chão vai até o alto da tela
const tempo = { hora: HORA_INICIAL, velocidade: 1, noite: 0 };
// Clima: 'limpo', 'chuva' ou 'neve'. Muda sozinho de tempos em tempos (ou fica preso pelo painel de teste);
// a intensidade sobe e desce devagar, e para trocar de chuva para neve passa antes pelo tempo limpo.
const clima = { atual: 'limpo', alvo: 'limpo', intens: 0, molhado: 0, neveChao: 0, proximo: 90, fixo: null };
const CLIMA_SORTEIO = [['limpo', 0.6], ['chuva', 0.25], ['neve', 0.15]];
function sortearClima() { let r = Math.random(); for (const [c, p] of CLIMA_SORTEIO) if ((r -= p) < 0) return c; return 'limpo'; }
function atualizarTempo(dt) {
  tempo.hora = (tempo.hora + dt * tempo.velocidade * 24 / DIA_SEGUNDOS) % 24;
  const dtc = dt * tempo.velocidade; // o clima acompanha a velocidade do relógio
  if (clima.fixo) clima.alvo = clima.fixo;
  else if ((clima.proximo -= dtc) <= 0) {
    clima.alvo = sortearClima();
    clima.proximo = clima.alvo === 'limpo' ? 90 + Math.random() * 150 : 60 + Math.random() * 90;
  }
  if (clima.alvo !== clima.atual) { clima.intens = Math.max(0, clima.intens - dtc / 10); if (clima.intens === 0) clima.atual = clima.alvo; }
  else if (clima.atual !== 'limpo') clima.intens = Math.min(1, clima.intens + dtc / 10);
  const chove = clima.atual === 'chuva' ? clima.intens : 0, neva = clima.atual === 'neve' ? clima.intens : 0;
  clima.molhado = clamp01(clima.molhado + (chove ? dtc * chove / 30 : -dtc / 90));                 // chão molhado e poças
  clima.neveChao = clamp01(clima.neveChao + (neva ? dtc * neva / 45 : -dtc / (chove ? 30 : 80))); // neve acumulando / derretendo
}
const precip = () => clima.atual === 'limpo' ? 0 : clima.intens;
function ambienteAgora() {
  const T = area.coberta ? LUZ_LONA : LUZ_FORA, h = tempo.hora;
  let i = 0; while (i < T.length - 2 && T[i + 1][0] <= h) i++;
  const [h0, c0, l0, p0, v0, n0] = T[i], [h1, c1, l1, p1, v1, n1] = T[i + 1], k = clamp01((h - h0) / (h1 - h0));
  const mix = (a, b) => a + (b - a) * k;
  let cor = c0.map((v, j) => mix(v, c1[j]));
  // Tempo fechado: o céu nublado puxa a cor para o cinza (com neve, um cinza claro) e as luzes aparecem mais
  const p = precip() * (area.coberta ? 0.4 : 1);
  if (p > 0) { const cinza = clima.atual === 'neve' ? [214, 220, 234] : [168, 174, 192]; cor = cor.map((v, j) => v + (Math.min(v, cinza[j]) - v) * 0.55 * p); }
  return { tinta: `rgb(${cor[0] | 0},${cor[1] | 0},${cor[2] | 0})`, luzes: mix(l0, l1) + 0.15 * p, lampadas: mix(p0, p1) + 0.1 * p, vinheta: mix(v0, v1) + 0.1 * p, noite: mix(n0, n1) };
}
// ---- Chuva, neve e o chão
function desenharChuva(t, k) {
  ctx.fillStyle = 'rgba(200,210,235,0.55)';
  for (let i = 0, n = Math.round(150 * k); i < n; i++) { // riscos inclinados caindo rápido
    const vy = 260 + 80 * hash(i, 5), y = ((hash(i, 6) * (H + 40) + t * vy) % (H + 40)) - 20;
    const x = ((hash(i, 7) * (W + 60) - y * 0.3) % (W + 60) + W + 60) % (W + 60) - 30;
    for (let j = 0; j < 6; j++) ctx.fillRect(Math.round(x + j * 0.3), Math.round(y - j), 1, 1);
  }
  ctx.fillStyle = 'rgba(220,228,245,0.7)';
  const L = area.limites;
  for (let i = 0, n = Math.round(26 * k); i < n; i++) { // respingos no chão
    const ciclo = t * 4 + i * 0.37, c = Math.floor(ciclo), f = ciclo - c;
    if (f > 0.5) continue;
    const x = Math.round(L[0] + hash(i, c) * (L[2] - L[0])), y = Math.round(L[1] + hash(c, i + 9) * (L[3] - L[1])), r = f < 0.25 ? 1 : 2;
    ctx.fillRect(x - r, y - 1, 1, 1); ctx.fillRect(x + r, y - 1, 1, 1); ctx.fillRect(x, y - 1 - r, 1, 1);
  }
}
function desenharNeve(t, k) {
  for (let i = 0, n = Math.round(130 * k); i < n; i++) { // flocos caindo devagar, balançando
    const vy = 16 + 14 * hash(i, 5), y = ((hash(i, 6) * (H + 10) + t * vy) % (H + 10)) - 5;
    const x = ((hash(i, 7) * W + Math.sin(t * 0.9 + i) * 8 + t * 6) % W + W) % W;
    ctx.fillStyle = i % 5 ? '#f4f6ff' : '#dfe6f6';
    const s = hash(i, 8) > 0.7 ? 2 : 1; ctx.fillRect(Math.round(x), Math.round(y), s, s);
  }
}
const neveTex = pintar(W, H, (x, y) => hash(x, y) > 0.97 ? [196, 206, 228] : dk([242, 245, 252], 0.94 + 0.06 * hash(x >> 1, y >> 1)));
const pegadas = []; // marcas dos passos na neve
function desenharChaoClima() {
  if (area.coberta) return;
  // A neve e a água cobrem do chão para baixo; onde tem paliçada no alto, começa logo abaixo dela
  const y0 = area.topoChao !== undefined ? area.topoChao : area.limites[1] - 6, L = area.limites;
  if (clima.molhado > 0.01) { // chão molhado escurece e aparecem poças com reflexo
    ctx.globalAlpha = 0.22 * clima.molhado; ctx.fillStyle = '#283050'; ctx.fillRect(0, y0, W, H - y0);
    ctx.globalAlpha = 0.55 * clima.molhado;
    for (let i = 0; i < 9; i++) {
      const x = L[0] + 30 + hash(i, 31) * (L[2] - L[0] - 60), y = L[1] + 20 + hash(31, i) * (L[3] - L[1] - 40), rx = 8 + 8 * hash(i, 32);
      ctx.fillStyle = '#4a5878'; ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a9ac0'; ctx.fillRect(Math.round(x - rx * 0.4), Math.round(y - 1), Math.round(rx * 0.5), 1);
    }
  }
  if (clima.neveChao > 0.01) {
    ctx.globalAlpha = 0.82 * clima.neveChao; ctx.drawImage(neveTex, 0, y0, W, H - y0, 0, y0, W, H - y0);
    ctx.globalAlpha = 1; if (area.sobreNeve) ctx.drawImage(area.sobreNeve, 0, 0); // cercas e cordas continuam à vista
  }
  ctx.fillStyle = 'rgb(112,122,160)';
  for (const p of pegadas) { ctx.globalAlpha = 0.75 * (1 - p.t / 30) * clima.neveChao; ctx.fillRect(Math.round(p.x), Math.round(p.y) - 1, 2, 2); }
  ctx.globalAlpha = 1;
}
// Fumacinha da respiração no frio (quando neva lá fora)
function desenharHalito(t) {
  if (area.coberta || clima.atual !== 'neve' || clima.intens < 0.4) return;
  const ciclo = (t % 2.4) / 2.4; if (ciclo > 0.35) return;
  const k = ciclo / 0.35, u = jog.uso, dir = u ? u.dir : jog.dir, esq = u ? u.esquerda : jog.esquerda;
  const px = u ? u.cx : jog.x, py = (u ? u.fy : jog.y) - (u && u.pose === 'sentada' ? 3 : 0) - (jog.alt || 0);
  const x = px + (dir === 'lado' ? (esq ? -7 : 7) : 0) + (dir === 'lado' ? (esq ? -4 : 4) * k : 0), y = py - (dir === 'cima' ? 30 : 15) - 3 * k;
  ctx.globalAlpha = 0.5 * (1 - k); ctx.fillStyle = '#eef2fa';
  ctx.beginPath(); ctx.ellipse(x, y, 1.5 + 2.5 * k, 1 + 1.5 * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
}
// ---- Relógio do circo (canto da tela): aro listrado como a lona, lampadinhas que acendem à noite, bandeirinha
// no alto, janelinha do céu com o sol ou a lua passando (e estrelas à noite), ponteiros, e uma plaquinha de
// madeira com a hora e o clima.
const RELOGIO = { cx: 613, cy: 30, r: 20 };
const relogioAro = (() => { const R = RELOGIO.r; return contorno(pintar(2 * R + 1, 2 * R + 1, (x, y) => {
  const dx = x - R, dy = y - R, d = Math.hypot(dx, dy);
  if (d > R) return null;
  if (d > R - 4) { const l = Math.floor((Math.atan2(dy, dx) + Math.PI) * 8 / Math.PI) % 2; return dk(l ? RED : CREAM, d > R - 1 ? 0.8 : 1); }
  if (d > R - 5) return GOLD;
  const mark = Math.abs(((Math.atan2(dy, dx) + Math.PI) * 6 / Math.PI + 0.5) % 1 - 0.5) < 0.12 && d > R - 8;
  return mark ? dk(GOLD, 0.85) : dk(CREAM, 1.02 - 0.08 * (d / R));
}), C.out); })();
function desenharRelogio(t) {
  const { cx, cy, r: R } = RELOGIO, h = tempo.hora, noite = tempo.noite;
  // bandeirinha no alto
  ctx.fillStyle = C.out; ctx.fillRect(cx, cy - R - 8, 1, 8);
  const onda = Math.sin(t * 4) > 0 ? 1 : 0;
  ctx.fillStyle = C.out; ctx.fillRect(cx + 1, cy - R - 9, 7, 5);
  ctx.fillStyle = C.gold; ctx.fillRect(cx + 1, cy - R - 8, 5 + onda, 3); ctx.fillRect(cx + 1, cy - R - 8, 6, 1);
  ctx.drawImage(relogioAro, cx - R - 1, cy - R - 1);
  // janelinha do céu (meia-lua no alto do mostrador)
  const dia = [120, 190, 240], escuro = [30, 36, 80], laranja = [240, 160, 120];
  const crep = Math.max(0, 1 - Math.min(Math.abs(h - 6.5), Math.abs(h - 18)) / 1.5);
  let ceu = dia.map((v, j) => v + (escuro[j] - v) * noite); ceu = ceu.map((v, j) => v + (laranja[j] - v) * crep * 0.7);
  if (precip() > 0) ceu = ceu.map((v, j) => v + ([140, 146, 160][j] - v) * 0.6 * precip());
  const wy = cy - 2, wr = 10;
  ctx.fillStyle = `rgb(${ceu[0] | 0},${ceu[1] | 0},${ceu[2] | 0})`;
  for (let y = -wr; y <= 0; y++) { const w = Math.floor(Math.sqrt(wr * wr - y * y)); ctx.fillRect(cx - w, wy + y, 2 * w + 1, 1); }
  if (noite > 0.5) { ctx.fillStyle = '#f4f0d0'; for (const [sx, sy] of [[-6, -3], [-2, -8], [4, -5], [7, -2], [1, -3]]) if (Math.sin(t * 2 + sx) > -0.3) ctx.fillRect(cx + sx, wy + sy, 1, 1); }
  const astro = (ang, cor, lua) => { // sol ou lua andando no arco da janelinha
    const x = Math.round(cx - 7 * Math.cos(ang)), y = Math.round(wy - 1 - 6 * Math.sin(ang));
    ctx.fillStyle = cor; ctx.fillRect(x - 1, y - 1, 3, 3); ctx.fillRect(x - 2, y, 5, 1); ctx.fillRect(x, y - 2, 1, 5);
    if (lua) { ctx.fillStyle = `rgb(${ceu[0] | 0},${ceu[1] | 0},${ceu[2] | 0})`; ctx.fillRect(x, y - 1, 2, 2); }
  };
  if (h >= 6 && h <= 18) astro((h - 6) / 12 * Math.PI, '#ffd860', false);
  else astro(((h - 18 + 24) % 24) / 12 * Math.PI, '#f4f0d0', true);
  ctx.fillStyle = C.gold; ctx.fillRect(cx - wr, wy + 1, 2 * wr + 1, 1); // horizonte dourado
  // ponteiros (12 horas no mostrador)
  const ponteiro = (ang, L, cor, grosso) => {
    ctx.fillStyle = cor;
    for (let s = 0; s <= L; s += 0.5) { const x = Math.round(cx + Math.cos(ang) * s), y = Math.round(cy + Math.sin(ang) * s); ctx.fillRect(x, y, grosso ? 2 : 1, grosso ? 2 : 1); }
  };
  ponteiro((h % 12) / 12 * Math.PI * 2 - Math.PI / 2, 8, '#3a2418', true);
  ponteiro((h % 1) * Math.PI * 2 - Math.PI / 2, 12, '#b8323a', false);
  ctx.fillStyle = C.gold; ctx.fillRect(cx - 1, cy - 1, 3, 3); ctx.fillStyle = C.out; ctx.fillRect(cx, cy, 1, 1);
  // lampadinhas no aro: apagadas de dia, acesas à noite
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, x = Math.round(cx + Math.cos(a) * (R - 2)), y = Math.round(cy + Math.sin(a) * (R - 2));
    if (noite > 0.4) { ctx.fillStyle = 'rgba(255,220,140,0.35)'; ctx.fillRect(x - 1, y - 1, 3, 3); ctx.fillStyle = '#fff2c0'; }
    else ctx.fillStyle = '#c8a050';
    ctx.fillRect(x, y, 1, 1);
  }
  // plaquinha com a hora e o clima
  const hh = Math.floor(h), mm = Math.floor((h % 1) * 60 / 5) * 5, txt = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  const pw = 34, px = cx - pw / 2, py = cy + R + 3;
  ctx.fillStyle = C.out; ctx.fillRect(px - 1, py - 1, pw + 2, 11);
  ctx.fillStyle = C.wood; ctx.fillRect(px, py, pw, 9); ctx.fillStyle = C.woodL; ctx.fillRect(px, py, pw, 1);
  escrever(ctx, txt, px + 13, py + 2, C.cream);
  const ix = px + 3, iy = py + 2; // ícone do clima
  if (clima.atual === 'chuva' && precip() > 0.2) { ctx.fillStyle = '#d8dce8'; ctx.fillRect(ix, iy, 7, 3); ctx.fillRect(ix + 1, iy - 1, 4, 1); ctx.fillStyle = '#7ab8e8'; ctx.fillRect(ix + 1, iy + 4, 1, 1); ctx.fillRect(ix + 4, iy + 4, 1, 1); }
  else if (clima.atual === 'neve' && precip() > 0.2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(ix + 3, iy - 1, 1, 7); ctx.fillRect(ix, iy + 2, 7, 1); ctx.fillRect(ix + 1, iy, 1, 1); ctx.fillRect(ix + 5, iy, 1, 1); ctx.fillRect(ix + 1, iy + 4, 1, 1); ctx.fillRect(ix + 5, iy + 4, 1, 1); }
  else if (noite > 0.5) { ctx.fillStyle = '#f4f0d0'; ctx.fillRect(ix + 1, iy, 4, 5); ctx.fillRect(ix, iy + 1, 1, 3); ctx.fillStyle = C.wood; ctx.fillRect(ix + 3, iy, 2, 3); }
  else { ctx.fillStyle = '#ffd860'; ctx.fillRect(ix + 1, iy, 5, 5); ctx.fillRect(ix, iy + 1, 7, 3); ctx.fillRect(ix + 2, iy - 1, 3, 7); }
}
const vinheta = mk(W, H, g => {
  const gr = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
  gr.addColorStop(0, 'rgba(10,6,20,0)'); gr.addColorStop(1, 'rgba(10,6,20,0.55)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
});
// Cortina da troca de área (picadeiro e bastidores): metade esquerda; a direita é a mesma espelhada.
// Pregas verticais, beirada escura do lado que encontra a outra metade e barra dourada com franja embaixo.
const CORTINA_DUR = 0.5;
const cortinaMetade = pintar(W / 2 + 4, H, (x, y) => {
  const w = W / 2 + 4;
  if (x >= w - 2) return x === w - 1 ? OUT : dk(RED, 0.4);
  if (y >= H - 12) { if (y === H - 12) return OUT; if (y < H - 5) return dk(GOLD, 0.85); return (x + (y & 1)) % 3 ? dk(GOLD, 0.7) : null; }
  const dobra = 0.5 + 0.5 * Math.abs(Math.sin((x + 3) * Math.PI / 14));
  return dk(RED, dobra * (0.62 + 0.18 * (1 - y / H)));
});
const sanefa = pintar(W, 22, (x, y) => { // bando franzido no alto, que desce junto com a cortina
  if (y < 12) return y === 11 ? OUT : dk(RED, 0.55 + 0.1 * Math.abs(Math.sin(x * Math.PI / 10)));
  const i = Math.floor(x / 20), rr = Math.hypot(x - (i * 20 + 10), (y - 11) * 1.6);
  if (rr < 10) return rr > 8.8 ? OUT : (i % 2 ? dk(GOLD, 0.8) : dk(RED, 0.6));
  return null;
});
function luz(x, y, r, a) { ctx.globalAlpha = a; ctx.drawImage(brilho, x - r, y - r, r * 2, r * 2); }

// ================================================================ jogadora, controles e troca de área
const jog = { x: CHEGADA.lalai[0], y: CHEGADA.lalai[1], dir: 'cima', esquerda: false, anim: 0, andando: false };
const VEL = 72, FADE = 0.35;
// Ao abrir, a tela clareia do preto na entrada (a cena da floresta termina escurecendo) enquanto a Lalai e o
// Vigia chegam andando juntos.
let troca = { fase: 'entrando', t: 0, dur: 1.8 };
let chegada = { pausa: 0 };
const teclas = {};
let verColisoes = false, saidaEspera = 0;
const aviso = document.getElementById('saida');
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'h') { verColisoes = !verColisoes; return; }
  if (k === 'e' || k === ' ' || k === 'enter') { e.preventDefault(); if (!e.repeat) usar(); return; }
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
  teclas[k] = true;
});
addEventListener('keyup', e => { teclas[e.key.toLowerCase()] = false; });

// Joystick flutuante (o mesmo do protótipo da floresta): onde o dedo encosta vira o centro, 8 direções.
const JOY_R = 24, JOY_DEAD = 6, JOY_DIAG = 0.38;
const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0, dx: 0, dy: 0 };
const posJogo = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
canvas.addEventListener('pointerdown', e => {
  if (joy.id !== null) return;
  const [x, y] = posJogo(e); joy.id = e.pointerId; joy.ox = joy.x = x; joy.oy = joy.y = y; joy.dx = joy.dy = 0;
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId !== joy.id) return;
  const [x, y] = posJogo(e); let dx = x - joy.ox, dy = y - joy.oy; const d = Math.hypot(dx, dy);
  if (d > JOY_R) { dx *= JOY_R / d; dy *= JOY_R / d; }
  joy.x = joy.ox + dx; joy.y = joy.oy + dy;
  if (d < JOY_DEAD) { joy.dx = joy.dy = 0; return; }
  const nx = dx / Math.hypot(dx, dy), ny = dy / Math.hypot(dx, dy);
  joy.dx = nx > JOY_DIAG ? 1 : nx < -JOY_DIAG ? -1 : 0; joy.dy = ny > JOY_DIAG ? 1 : ny < -JOY_DIAG ? -1 : 0;
});
['pointerup', 'pointercancel'].forEach(ev => canvas.addEventListener(ev, e => { if (e.pointerId === joy.id) { joy.id = null; joy.dx = joy.dy = 0; } }));

function livre(x, y) {
  const [lx0, ly0, lx1, ly1] = area.limites;
  if (x < lx0 || x > lx1 || y < ly0 || y > ly1) return false;
  const b0 = x - 5, b1 = y - 4, b2 = x + 5, b3 = y;
  for (const c of area.colisoes) if (b0 < c[2] && b2 > c[0] && b1 < c[3] && b3 > c[1]) return false;
  for (const n of area.npcs) { const hw = n.hw || 6; if (b0 < n.x + hw && b2 > n.x - hw && b1 < n.y && b3 > n.y - 5) return false; }
  // Encostar na bola dá um empurrão na direção em que a jogadora anda (ela não atravessa a bola)
  for (const b of area.bolas) if (b0 < b.x + BOLA_HW && b2 > b.x - BOLA_HW && b1 < b.y && b3 > b.y - 5) { chutarBola(b); return false; }
  // Áreas com desnível (arquibancadas do picadeiro): troca de nível só pelas escadinhas
  if (area.nivel && area.nivel(x, y) !== area.nivel(jog.x, jog.y) && !area.escada(x, y) && !area.escada(jog.x, jog.y)) return false;
  return true;
}
// ---- Coisas usáveis: sentar e subir (botão A / E / Espaço / Enter)
// O lugar onde a jogadora estava em pé não muda: sentada, ela só é desenhada no assento; ao levantar, volta ali.
function usoPerto() {
  if (area.usoLivre) { const u = area.usoLivre(jog.x, jog.y); if (u) return u; }
  let melhor = null, dMin = Infinity;
  for (const u of area.usaveis) {
    const [x0, y0, x1, y1] = u.zona;
    if (jog.x < x0 || jog.x > x1 || jog.y < y0 || jog.y > y1) continue;
    const d = Math.hypot(jog.x - u.cx, jog.y - u.fy);
    if (d < dMin) { dMin = d; melhor = u; }
  }
  if (!melhor) return null;
  const x = melhor.larg ? Math.max(melhor.cx - melhor.larg, Math.min(melhor.cx + melhor.larg, Math.round(jog.x))) : melhor.cx;
  return { ...melhor, cx: x };
}
// livre() para um ponto qualquer, sem empurrar bolas (usado para conferir onde a Lalai vai cair)
function livreEm(x, y) {
  const [lx0, ly0, lx1, ly1] = area.limites;
  if (x < lx0 || x > lx1 || y < ly0 || y > ly1) return false;
  const b0 = x - 5, b1 = y - 4, b2 = x + 5, b3 = y, cruza = (c0, c1, c2, c3) => b0 < c2 && b2 > c0 && b1 < c3 && b3 > c1;
  for (const c of area.colisoes) if (cruza(c[0], c[1], c[2], c[3])) return false;
  for (const n of area.npcs) { const hw = n.hw || 6; if (cruza(n.x - hw, n.y - 5, n.x + hw, n.y)) return false; }
  for (const b of area.bolas) if (cruza(b.x - BOLA_HW, b.y - 5, b.x + BOLA_HW, b.y)) return false;
  return !(area.nivel && area.nivel(x, y) !== area.nivel(jog.x, jog.y));
}
function usar() {
  if (chegada || troca || jog.acao) return;
  if (jog.uso) { jog.uso = null; return; }       // apertar de novo levanta
  const u = usoPerto(); if (!u) return;
  if (u.acao) { u.acao(); return; }
  jog.uso = u; jog.usoEspera = true;              // só levanta andando depois de soltar o direcional
  jog.andando = false; jog.anim = 0;
}
const btnA = document.getElementById('btnA');
if (btnA) btnA.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); usar(); });
// ---- Bolas que rolam
const BOLA_VEL = 125, BOLA_ATRITO = 1.8, BOLA_QUIQUE = 0.55;
function chutarBola(b) {
  const vx = jog.mx * BOLA_VEL, vy = jog.my * BOLA_VEL * 0.85; // no chão visto de cima, rola um pouco menos na vertical
  if (Math.hypot(vx, vy) > Math.hypot(b.vx, b.vy)) { b.vx = vx; b.vy = vy; }
}
function bolaLivre(b, x, y) {
  const L = area.limitesBola || area.limites;
  if (x - BOLA_HW < L[0] || x + BOLA_HW > L[2] || y - 5 < L[1] || y > L[3]) return false;
  const b0 = x - BOLA_HW, b1 = y - 5, b2 = x + BOLA_HW, b3 = y, cruza = (c0, c1, c2, c3) => b0 < c2 && b2 > c0 && b1 < c3 && b3 > c1;
  for (const c of area.colisoes) if (cruza(c[0], c[1], c[2], c[3])) return false;
  for (const n of area.npcs) { const hw = n.hw || 6; if (cruza(n.x - hw, n.y - 5, n.x + hw, n.y)) return false; }
  for (const o of area.bolas) if (o !== b && cruza(o.x - BOLA_HW, o.y - 5, o.x + BOLA_HW, o.y)) return false;
  if (cruza(jog.x - 5, jog.y - 4, jog.x + 5, jog.y)) return false;
  if (area.nivel && (area.nivel(b0, y) || area.nivel(b2, y) || area.nivel(x, b1))) return false; // não sobe na arquibancada
  return true;
}
function atualizarBolas(dt) {
  for (const b of area.bolas) {
    const v = Math.hypot(b.vx, b.vy);
    if (v < 3) { b.vx = b.vy = 0; continue; }
    const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
    if (bolaLivre(b, nx, b.y)) b.x = nx; else b.vx *= -BOLA_QUIQUE; // quica
    if (bolaLivre(b, b.x, ny)) b.y = ny; else b.vy *= -BOLA_QUIQUE;
    b.giro += (b.vx + b.vy >= 0 ? 1 : -1) * v * dt / 4; // gomos girando conforme a distância rolada
    const k = Math.exp(-BOLA_ATRITO * dt); b.vx *= k; b.vy *= k;
  }
}
// Chegada: os dois sobem até o começo da fila; a jogadora só assume depois da pausa.
function atualizarChegada(dt) {
  const v = AREAS.entrada.npcs[0], passo = CHEGADA.vel / VEL; // passos no ritmo da velocidade da caminhada
  const anda = (o, alvoY) => {
    if (o.y <= alvoY) { o.andando = false; o.anim = 0; return false; }
    o.y = Math.max(alvoY, o.y - CHEGADA.vel * dt); o.andando = true; o.anim += dt * passo; return true;
  };
  jog.dir = 'cima';
  const andando = anda(jog, CHEGADA.lalai[2]) | anda(v, CHEGADA.vigia[2]);
  if (andando) return;
  chegada.pausa += dt;
  if (chegada.pausa >= CHEGADA.pausa) { v.olhaJogadora = true; chegada = null; }
}
function trocarPara(id, x, y, dir, esquerda) {
  area = AREAS[id]; jog.x = x; jog.y = y; jog.anim = 0; jog.uso = null; poeira.length = 0; pegadas.length = 0;
  if (dir) jog.dir = dir;
  if (esquerda !== undefined) jog.esquerda = esquerda;
  aviso.textContent = 'Área: ' + area.nome;
  saidaEspera = 0.3;
}
function atualizar(dt) {
  atualizarTempo(dt); // o relógio do circo anda sempre, até nas trocas de área
  if (troca) {
    troca.t += dt;
    if (troca.t >= troca.dur) {
      if (troca.fase === 'saindo') { const s = troca.saida, cortina = troca.cortina; trocarPara(s.destino, ...s.chegada); troca = { fase: 'entrando', t: 0, dur: cortina ? CORTINA_DUR : FADE, cortina }; }
      else troca = null;
    }
  }
  if (chegada) { atualizarChegada(dt); return; } // a chegada anda enquanto a tela clareia
  if (troca) { jog.andando = false; return; }    // na troca de área a jogadora não anda
  if (jog.acao) { // pulo (ex.: através do aro): anda em arco do ponto de saída ao de chegada, sem controle
    const ac = jog.acao; ac.t += dt;
    const k = clamp01(ac.t / ac.dur);
    jog.x = ac.de[0] + (ac.para[0] - ac.de[0]) * k; jog.y = ac.de[1] + (ac.para[1] - ac.de[1]) * k;
    jog.alt = 4 * ac.h * k * (1 - k); jog.dir = ac.dir; jog.andando = false;
    if (k >= 1) { jog.acao = null; jog.alt = 0; saidaEspera = 0.2; }
    atualizarBolas(dt); atualizarPoeira(dt);
    for (const n of area.npcs) if (n.tipo === 'jabuti') atualizarJabuti(n, dt);
    return;
  }
  let vx = (teclas.arrowright || teclas.d ? 1 : 0) - (teclas.arrowleft || teclas.a ? 1 : 0) + joy.dx;
  let vy = (teclas.arrowdown || teclas.s ? 1 : 0) - (teclas.arrowup || teclas.w ? 1 : 0) + joy.dy;
  vx = Math.max(-1, Math.min(1, vx)); vy = Math.max(-1, Math.min(1, vy));
  let m = Math.hypot(vx, vy);
  if (jog.uso) { // sentada ou em cima de algo: andar faz levantar
    if (m === 0) jog.usoEspera = false;
    else if (!jog.usoEspera) jog.uso = null;
    if (jog.uso) m = 0;
  }
  jog.andando = m > 0;
  if (jog.andando) {
    jog.mx = vx / m; jog.my = vy / m; // direção do passo (usada para empurrar a bola)
    const nx = vx / m * VEL * dt, ny = vy / m * VEL * dt; // mesma velocidade em reta e diagonal
    if (livre(jog.x + nx, jog.y)) jog.x += nx;
    if (livre(jog.x, jog.y + ny)) jog.y += ny;
    if (Math.abs(vy) > Math.abs(vx)) jog.dir = vy < 0 ? 'cima' : 'baixo';
    else { jog.dir = 'lado'; jog.esquerda = vx < 0; }
    jog.anim += dt;
  } else jog.anim = 0;
  atualizarBolas(dt);
  atualizarPoeira(dt);
  // NPCs: jabutis passeiam, Gêmeo vive a vida dele, Vigia olha a jogadora
  for (const n of area.npcs) {
    if (n.tipo === 'jabuti') { atualizarJabuti(n, dt); continue; }
    if (n.tipo === 'gemeo') { atualizarGemeo(n, dt); continue; }
    if (!n.olhaJogadora) continue;
    const dx = jog.x - n.x, dy = jog.y - n.y;
    if (Math.hypot(dx, dy) > 140) n.dir = 'baixo'; else viraPara(n, dx, dy);
  }
  saidaEspera = Math.max(0, saidaEspera - dt);
  if (saidaEspera > 0) return;
  for (const s of area.saidas) {
    const [x0, y0, x1, y1] = s.zona;
    if (jog.x < x0 || jog.x > x1 || jog.y < y0 || jog.y > y1) continue;
    if (s.destino) { // entrando ou saindo do picadeiro/bastidores, a troca é com a cortina do circo
      const cortina = ['picadeiro', 'bastidores'].includes(s.destino) || ['picadeiro', 'bastidores'].includes(area.id);
      troca = { fase: 'saindo', t: 0, dur: cortina ? CORTINA_DUR : FADE, saida: s, cortina };
    }
    else { aviso.textContent = 'Saída para: ' + s.nome + ' (área ainda não construída).'; jog.x += s.volta[0]; jog.y += s.volta[1]; saidaEspera = 0.6; }
    break;
  }
}

// ================================================================ desenho
function desenharPessoa(img, x, y, esquerda, ox, oy, rx) {
  ctx.fillStyle = 'rgba(20,8,10,0.4)'; ctx.beginPath(); ctx.ellipse(x, y, rx, 2, 0, 0, Math.PI * 2); ctx.fill();
  if (esquerda) { ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(img, -ox, y - oy); ctx.restore(); }
  else ctx.drawImage(img, x - ox, y - oy);
}
// Poeira levantada pelos passos (só em chão de terra/serragem)
const poeira = [];
function atualizarPoeira(dt) {
  for (let i = poeira.length - 1; i >= 0; i--) { poeira[i].t += dt; if (poeira[i].t > 0.6) poeira.splice(i, 1); }
  for (let i = pegadas.length - 1; i >= 0; i--) { pegadas[i].t += dt; if (pegadas[i].t > 30) pegadas.splice(i, 1); }
  const naNeve = !area.coberta && clima.neveChao > 0.3;
  if (naNeve && jog.andando) { // pegadas na neve, alternando os pés
    jog.pegadaT = (jog.pegadaT || 0) - dt;
    if (jog.pegadaT <= 0) { jog.pegadaT = 0.2; jog.pe = !jog.pe; const lado = jog.dir === 'lado'; pegadas.push({ x: jog.x - 1 + (lado ? 0 : jog.pe ? -2 : 2), y: jog.y + (lado ? (jog.pe ? -1 : 1) : 0), t: 0 }); }
  }
  const temPoeira = area.id !== 'bastidores' && !(area.nivel && area.nivel(jog.x, jog.y)) && !naNeve && clima.molhado < 0.3;
  if (!jog.andando || !temPoeira) { jog.poeiraT = 0; return; }
  jog.poeiraT = (jog.poeiraT || 0) - dt;
  if (jog.poeiraT <= 0) { jog.poeiraT = 0.22; poeira.push({ x: jog.x + (Math.random() * 6 - 3), y: jog.y - 1, t: 0 }); }
}
function desenharPoeira() {
  ctx.fillStyle = 'rgb(176,146,110)';
  for (const p of poeira) {
    const k = p.t / 0.6;
    ctx.globalAlpha = 0.35 * (1 - k); ctx.beginPath(); ctx.ellipse(p.x, p.y - 3 * k, 1.5 + 3.5 * k, 1 + 2 * k, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function desenhar(t) {
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  const amb = ambienteAgora(); tempo.noite = amb.noite;
  ctx.drawImage(area.chao, 0, 0);
  desenharChaoClima();                    // chão molhado, poças, neve acumulada e pegadas
  if (area.sobreChao) area.sobreChao(t); // coisas no chão, embaixo de tudo (reflexo no lago)
  desenharPoeira();
  // Objetos, personagens e jogadora ordenados pela base: quem está mais abaixo na tela fica na frente.
  const lista = area.objetos.slice();
  for (const n of area.npcs) lista.push({ npc: n, base: n.y });
  for (const b of area.bolas) lista.push({ bola: b, base: b.y });
  lista.push({ jogadora: true, base: jog.uso ? jog.uso.ordem : jog.y });
  lista.sort((p, q) => p.base - q.base);
  for (const o of lista) {
    if (o.draw) { o.draw(t); continue; } // objetos animados (ex.: chamas da fogueira)
    if (o.bola) {
      const b = o.bola, x = Math.round(b.x), y = Math.round(b.y), k = ((Math.floor(b.giro) % QUADROS_BOLA) + QUADROS_BOLA) % QUADROS_BOLA;
      ctx.fillStyle = 'rgba(20,8,10,0.4)'; ctx.beginPath(); ctx.ellipse(x, y - 1, 8, 2.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(bolaQuadros[k], x - 10, y - 18);
      continue;
    }
    if (o.img) { ctx.drawImage(o.img, o.x, o.y); continue; }
    if (o.npc) {
      const n = o.npc;
      let img;
      if (n.escondido > 0 || n.abrigado) img = SPR_JABUTI_CASCO[n.dir];
      else if (n.pose === 'sentada' && n.sprSent) img = n.sprSent[n.dir];
      else if (n.pose === 'maos' && n.sprMaos) img = n.sprMaos[n.dir] || n.sprites[n.dir][0];
      else { const fr = !n.andando ? 0 : n.tipo === 'jabuti' ? Math.floor(n.anim * 3) % 2 : PASSOS[Math.floor(n.anim * 8) % 4]; img = n.sprites[n.dir][fr]; }
      desenharPessoa(img, Math.round(n.x), Math.round(n.y), n.dir === 'lado' && n.esquerda, n.ox || 12, n.oy || 37, n.rx || 7);
      continue;
    }
    if (jog.acao) { // no ar: a sombra fica no chão e encolhe com a altura
      const x = Math.round(jog.x), y = Math.round(jog.y), h = Math.round(jog.alt || 0);
      ctx.fillStyle = 'rgba(20,8,10,0.4)'; ctx.beginPath(); ctx.ellipse(x, y, 6 - h * 0.2, 2 - h * 0.05, 0, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(SPR[jog.dir][1], x - LALAI_OX, y - LALAI_OY - h);
      continue;
    }
    if (jog.uso) { // sentada (sem sombra própria: o assento já tem), em pé em cima de algo, mãos na fogueira, olhando o lago
      const u = jog.uso, x = Math.round(u.cx), y = Math.round(u.fy);
      const img = u.pose === 'em pe' ? SPR.baixo[0] : u.pose === 'maos' ? SPR_MAOS[u.dir] : SPR_SENTADA[u.dir];
      if (u.pose !== 'sentada') { ctx.fillStyle = 'rgba(20,8,10,0.4)'; ctx.beginPath(); ctx.ellipse(x, y, 5, 1.5, 0, 0, Math.PI * 2); ctx.fill(); }
      if (u.dir === 'lado' && u.esquerda) { ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(img, -LALAI_OX, y - LALAI_OY); ctx.restore(); }
      else ctx.drawImage(img, x - LALAI_OX, y - LALAI_OY);
      continue;
    }
    desenharPessoa(spriteJogadoraAgora(), Math.round(jog.x), Math.round(jog.y), jog.dir === 'lado' && jog.esquerda, LALAI_OX, LALAI_OY, 6);
  }
  ctx.drawImage(area.alto, 0, 0);
  desenharBandeiras(t);
  if (area.antesDaLuz) area.antesDaLuz(t);
  if (area.efeitos) area.efeitos(t); // faíscas, fumacinha etc.
  if (!area.coberta && clima.atual === 'chuva' && clima.intens > 0) desenharChuva(t, clima.intens);
  if (!area.coberta && clima.atual === 'neve' && clima.intens > 0) desenharNeve(t, clima.intens);
  desenharHalito(t);
  // Luz da hora (ambienteAgora): a cor da hora multiplicada sobre a cena; lanternas, lampadinhas e o fogo somam
  // brilho por cima, fraquinho de dia e forte à noite, sem piscar.
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = amb.tinta; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true;
  for (const l of area.luzes) luz(l.x, l.y, l.r, l.a * amb.luzes);
  for (const [x, y, s] of area.lampadas) { const c = s ? 0.5 * s : 0; luz(x + c, y + c, 6, amb.lampadas); }
  if (area.luzDinamica) for (const [x, y, r, a2] of area.luzDinamica(t)) luz(x, y, r, a2 * amb.luzes);
  ctx.imageSmoothingEnabled = false; ctx.globalAlpha = amb.vinheta;
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(vinheta, 0, 0); ctx.globalAlpha = 1;
  desenharRelogio(t);

  if (verColisoes) {
    ctx.lineWidth = 1; ctx.strokeStyle = '#0cf';
    for (const c of area.colisoes) ctx.strokeRect(c[0] + 0.5, c[1] + 0.5, c[2] - c[0], c[3] - c[1]);
    ctx.strokeStyle = '#f80'; for (const b of area.bolas) ctx.strokeRect(Math.round(b.x) - BOLA_HW + 0.5, Math.round(b.y) - 5 + 0.5, BOLA_HW * 2, 5);
    ctx.strokeStyle = '#f0f'; for (const s of area.saidas) { const z = s.zona; ctx.strokeRect(z[0] + 0.5, z[1] + 0.5, z[2] - z[0], z[3] - z[1]); }
    ctx.strokeStyle = '#ff0'; ctx.strokeRect(Math.round(jog.x) - 5 + 0.5, Math.round(jog.y) - 4 + 0.5, 10, 4);
  }
  if (troca && troca.cortina) { // cortina de veludo: as duas metades fecham ao sair e abrem ao chegar
    const k = clamp01(troca.t / troca.dur), f = troca.fase === 'saindo' ? k : 1 - k, e = f * f * (3 - 2 * f);
    const cw = cortinaMetade.width, x = Math.round(-cw + (W / 2 + 2) * e);
    ctx.drawImage(cortinaMetade, x, 0);
    ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1); ctx.drawImage(cortinaMetade, x, 0); ctx.restore();
    ctx.drawImage(sanefa, 0, Math.round(-sanefa.height + sanefa.height * e));
  } else if (troca) { // escurecer ao sair, clarear ao chegar
    const k = clamp01(troca.t / troca.dur);
    ctx.globalAlpha = troca.fase === 'saindo' ? k : 1 - k; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  }
  if (!troca && !chegada && !jog.uso && !jog.acao && relogio - (jog.arremesso || -9) > 1 && usoPerto()) { // balãozinho "A" quando dá para usar algo ali
    const bx = Math.round(jog.x), by = Math.round(jog.y) - 44 + (Math.sin(t * 4) > 0 ? 0 : 1);
    ctx.fillStyle = '#24121a'; ctx.fillRect(bx - 5, by - 1, 11, 9); ctx.fillRect(bx - 6, by, 13, 7); ctx.fillRect(bx - 1, by + 8, 3, 2);
    ctx.fillStyle = '#f0e0b0'; ctx.fillRect(bx - 4, by, 9, 7); ctx.fillRect(bx - 5, by + 1, 11, 5); ctx.fillRect(bx, by + 7, 1, 2);
    escrever(ctx, 'A', bx - 1, by + 1, '#b8323a');
  }
  if (joy.id !== null) { // joystick por cima de tudo, sem a luz da cena
    ctx.beginPath(); ctx.arc(joy.ox, joy.oy, JOY_R, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10,12,30,0.35)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(247,243,232,0.45)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(joy.x, joy.y, 10, 0, Math.PI * 2); ctx.fillStyle = 'rgba(247,243,232,0.6)'; ctx.fill();
  }
}

let ultimo = 0, relogio = 0; // relogio: tempo em segundos (o mesmo t usado no desenho)
function quadro(agora) {
  const dt = Math.min(0.05, (agora - ultimo) / 1000 || 0); ultimo = agora; relogio = agora / 1000;
  atualizar(dt);
  desenhar(agora / 1000);
  requestAnimationFrame(quadro);
}
requestAnimationFrame(quadro);
// Painel de teste do tempo (na página): pular de hora, prender o clima e acelerar o relógio
{
  const hora = document.getElementById('tHora'), horaTxt = document.getElementById('tHoraTxt');
  const fmt = h => String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0');
  let arrastando = false;
  if (hora) {
    hora.addEventListener('input', () => { arrastando = true; tempo.hora = +hora.value; horaTxt.textContent = fmt(tempo.hora); });
    hora.addEventListener('change', () => { arrastando = false; });
    setInterval(() => { if (!arrastando) { hora.value = tempo.hora; horaTxt.textContent = fmt(tempo.hora); } }, 250);
  }
  const marca = (sel, b) => document.querySelectorAll(sel).forEach(x => x.classList.toggle('ativo', x === b));
  document.querySelectorAll('[data-clima]').forEach(b => b.addEventListener('click', () => {
    const c = b.dataset.clima; marca('[data-clima]', b);
    if (c === 'auto') { clima.fixo = null; clima.proximo = 30; return; }
    clima.fixo = clima.alvo = clima.atual = c; clima.intens = c === 'limpo' ? 0 : 1; // no teste, troca na hora
  }));
  document.querySelectorAll('[data-vel]').forEach(b => b.addEventListener('click', () => { tempo.velocidade = +b.dataset.vel; marca('[data-vel]', b); }));
}
// Diagnóstico somente-leitura para testes automatizados
window.__circo = () => {
  const v = AREAS.entrada.npcs[0];
  return { area: area.id, x: jog.x, y: jog.y, dir: jog.dir, andando: jog.andando, trocando: !!troca, chegando: !!chegada, saida: aviso.textContent,
    vigia: v.dir + (v.dir === 'lado' && v.esquerda ? '-esq' : ''), vigiaX: v.x, vigiaY: v.y, vigiaAndando: v.andando,
    bolas: area.bolas.map(b => [Math.round(b.x), Math.round(b.y)]),
    hora: tempo.hora, clima: clima.atual, pegadas: pegadas.length, pedras: pedrasLago.map(p => [Math.round(p.x1), Math.round(p.y1)]), intens: clima.intens, molhado: clima.molhado, neveChao: clima.neveChao,
    uso: jog.uso ? jog.uso.pose + ':' + jog.uso.dir + (jog.uso.esquerda ? '-esq' : '') + '@' + Math.round(jog.uso.cx) + ',' + Math.round(jog.uso.fy) : null, podeUsar: !!usoPerto(),
    jabutis: AREAS.jabutis.npcs.map(n => [Math.round(n.x), Math.round(n.y), n.dir + (n.dir === 'lado' && n.esquerda ? '-esq' : ''), n.escondido > 0 ? 'escondido' : n.andando ? 'andando' : 'parado']), pulando: !!jog.acao, cortina: !!(troca && troca.cortina) };
};
// Só existe se o teste definir window.__testeCirco antes de carregar
if (window.__testeCirco === true) {
  window.__circoTeleporte = (x, y) => { chegada = null; jog.x = x; jog.y = y; jog.uso = null; saidaEspera = 0; };
  window.__circoTempo = (hora, tipo, chao) => { // fixa hora e clima na hora (chao: quanto já molhou/nevou, 0 a 1)
    tempo.hora = hora; tempo.velocidade = 0;
    if (tipo) { clima.fixo = clima.alvo = clima.atual = tipo; clima.intens = tipo === 'limpo' ? 0 : 1; }
    clima.molhado = tipo === 'chuva' ? (chao || 0) : 0; clima.neveChao = tipo === 'neve' ? (chao || 0) : 0;
  };
  window.__circoArea = (id, x, y) => { chegada = null; troca = null; trocarPara(id, x, y); saidaEspera = 0; };
}
})();
