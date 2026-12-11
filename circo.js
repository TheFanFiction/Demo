// Protótipo v2 do Circo dos Robsons, vista de cima (3/4), tudo desenhado em código.
// Áreas: entrada e bilheteria (chegada pela floresta) e praça central, com troca de área (escurece/clareia).
// Mapa em estrela: da praça saem o picadeiro (norte), as tendas (leste), a área dos jabutis (oeste) e a
// entrada (sul). Picadeiro, tendas e jabutis ainda não existem: essas saídas só avisam o destino no painel.
// A personagem e o Vigia da Entrada são provisórios; depois entram os sprites vistos de cima.
(function () {
'use strict';
// O jogo desenha num quadro de 640×360 fora da tela; a tela visível recebe esse quadro ampliado por um número
// inteiro (cada pixel vira 2×2, 3×3...) e o navegador só reduz um pouco até caber na página. Assim todo pixel sai
// do mesmo tamanho (esticado direto ~1,55×, umas colunas dobravam e outras não, e o texto saía irregular).
const tela = document.getElementById('circo'), telaCtx = tela.getContext('2d');
const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 360;
const ctx = canvas.getContext('2d');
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
// Apontando com um braço: 5 desenhos; os da esquerda são os do lado espelhados (jog.esquerda)
const SPR_APONTA = {}; for (const d of ['lado', 'lado-cima', 'lado-baixo', 'cima', 'baixo']) SPR_APONTA[d] = quadroLalai(d, 0, 'aponta');
// Vira a Lalai para o alvo e escolhe o braço certo pelo ângulo, em 8 direções (setores de 45°)
function apontarPara(alvo) {
  const dx = alvo.x - jog.x, dy = alvo.y - jog.y, d = direcaoApontar(dx, dy);
  jog.dir = d.startsWith('lado') ? 'lado' : d;
  if (jog.dir === 'lado') jog.esquerda = dx < 0;
  jog.apontaDir = d; jog.apontaPara = alvo; jog.aponta = true;
}
function direcaoApontar(dx, dy) {
  const ang = Math.abs(Math.atan2(dy, dx) * 180 / Math.PI);            // 0 = direita, 180 = esquerda
  const horiz = Math.min(ang, 180 - ang);                              // distância (em graus) da horizontal
  let d;
  if (horiz < 22.5) d = 'lado';
  else if (horiz < 67.5) d = dy < 0 ? 'lado-cima' : 'lado-baixo';
  else d = dy < 0 ? 'cima' : 'baixo';
  return d;
}
// Pendurada pelas mãos (de costas): 0 pernas juntas, 1 e 2 balançando. Mãos nas linhas 2–4 do quadro, sola na 38.
const SPR_PENDURADA = [0, 1, 2].map(f => quadroLalai('cima', f, 'pendurada'));
// Carregando um Robson nos braços (anda mais devagar; o jabuti é desenhado por cima, ou atrás quando de costas)
const SPR_CARREGA = {}; for (const d of ['baixo', 'cima', 'lado']) SPR_CARREGA[d] = [0, 1, 2].map(f => quadroLalai(d, f, 'carregando'));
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
// Pescador do deck (PROVISÓRIO, como o Vigia): sentado de perfil no banquinho, chapéu de palha de aba larga,
// barba grisalha e casaco de trabalho, com a vara apontada para a correnteza. Ele ainda não tem ficha no
// Livro dos Habitantes, então isto é só a silhueta — o visual definitivo vem quando o usuário o escrever.
const PE = { hat: '#d2ac5a', hatD: '#a07c30', fita: '#8a5a34', skin: '#e0a878',
  coatL: '#5e8162', coat: '#4c6c50', coatD: '#33503a', cinto: '#6a4a2c',
  pants: '#6a5038', pantsL: '#8a6a4a', pantsD: '#473424', boot: '#2a2018',
  barba: '#c4c0b6', vara: '#8a5a34', varaL: '#b89060', out: '#24121a' };
const PESCADOR_OX = 14, PESCADOR_OY = 45;
// Onde fica a mão que segura o cabo da vara, em cada pose, a partir do apoio dos pés
const PESC_MAO = { parado: [8, -20], puxando: [6, -25], lancando: [10, -16] };
function spritePescador(pose) {
  return contorno(mk(26, 46, g => {
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(13 + x, 44 + y, w, h); };
    const i = pose === 'puxando' ? -1 : pose === 'lancando' ? 1 : 0; // o tronco joga para trás ao puxar
    const [mx, my] = PESC_MAO[pose];
    // De perfil parado as duas pernas ficam juntas, formando uma só: a de trás só aparece como sombra
    R(-3, -12, 4, 10, PE.pantsD); R(-4, -2, 5, 2, PE.boot);
    R(-1, -12, 4, 10, PE.pants); R(-1, -12, 4, 1, PE.pantsL); R(-1, -2, 6, 2, PE.boot);
    R(-5 + i, -24, 10, 13, PE.coat); R(-5 + i, -24, 10, 2, PE.coatL); // ombro pegando a luz de cima
    R(3 + i, -23, 2, 11, PE.coatD);                                    // a frente do casaco, na sombra
    R(-5 + i, -16, 10, 1, PE.cinto); R(-5 + i, -12, 10, 1, PE.coatD);
    R(-1 + i, my + 1, mx - i + 2, 3, PE.coatD);                        // braço de trás
    R(-1 + i, my - 2, mx - i + 2, 3, PE.coatL);                        // braço da frente
    R(mx - 1, my - 2, 3, 4, PE.skin);                                  // as duas mãos no cabo
    R(-3 + i, -33, 7, 9, PE.skin);                                     // rosto de perfil, virado para a direita
    R(-5 + i, -32, 2, 4, PE.barba);                                    // cabelo saindo por trás do chapéu
    R(2 + i, -31, 1, 2, PE.out);                                       // olho
    // A barba fica na FRENTE do rosto, do lado para onde ele olha, e avança além do queixo
    R(0 + i, -29, 5, 2, PE.barba); R(-2 + i, -27, 8, 4, PE.barba); R(1 + i, -23, 4, 1, PE.barba);
    R(-8 + i, -35, 15, 2, PE.hatD); R(-4 + i, -39, 8, 4, PE.hat); R(-4 + i, -36, 8, 1, PE.fita);
  }), PE.out);
}
const SPR_PESCADOR = { parado: spritePescador('parado'), puxando: spritePescador('puxando'), lancando: spritePescador('lancando') };
// Quadros de caminhada, para ele ir do deck à fogueira e da fogueira à tenda (mesma escala do sprite de pesca)
function spritePescadorAnda(dir, f) {
  return contorno(mk(26, 46, g => {
    const bob = f ? -1 : 0;
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(13 + x, 44 + y, w, h); };
    const S = (x, y, w, h, c) => R(x, y + bob, w, h, c); // o corpo sobe no passo
    if (dir !== 'lado') {
      const ly = f === 1 ? -1 : 0, ry = f === 2 ? -1 : 0, la = f === 1 ? 1 : f === 2 ? -1 : 0;
      R(-5, -12 + ly, 4, 10, PE.pants); R(-5, -2 + ly, 4, 2, PE.boot);
      R(1, -12 + ry, 4, 10, PE.pants); R(1, -2 + ry, 4, 2, PE.boot);
      S(-8, -23 + la, 3, 9, PE.coatD); S(-8, -14 + la, 3, 1, PE.skin);
      S(5, -23 - la, 3, 9, PE.coatD); S(5, -14 - la, 3, 1, PE.skin);
      S(-6, -24, 12, 13, PE.coat); S(-6, -24, 12, 2, PE.coatL);
      S(-6, -16, 12, 1, PE.cinto); S(-6, -12, 12, 1, PE.coatD);
      if (dir === 'baixo') {
        S(-4, -33, 8, 9, PE.skin);
        S(-3, -30, 1, 2, PE.out); S(2, -30, 1, 2, PE.out);
        S(-4, -28, 8, 5, PE.barba); S(-2, -23, 4, 1, PE.barba); // barba por cima do queixo
      } else {
        S(-4, -33, 8, 8, PE.skin);
        S(-5, -32, 2, 5, PE.barba); S(3, -32, 2, 5, PE.barba);  // de costas só o cabelo dos lados
      }
      S(-7, -35, 14, 2, PE.hatD); S(-4, -39, 8, 4, PE.hat); S(-4, -36, 8, 1, PE.fita);
    } else {
      const fx = f === 1 ? 1 : f === 2 ? -1 : 0;
      // paradas as pernas se sobrepõem (uma só); no passo elas se abrem para a frente e para trás
      R(-3 - fx, -12, 4, 10, PE.pantsD); R(-4 - fx, -2, 5, 2, PE.boot);
      R(-1 + fx, -12, 4, 10, PE.pants); R(-1 + fx, -12, 4, 1, PE.pantsL); R(-1 + fx, -2, 6, 2, PE.boot);
      S(-5, -24, 10, 13, PE.coat); S(-5, -24, 10, 2, PE.coatL);
      S(3, -23, 2, 11, PE.coatD); S(-5, -16, 10, 1, PE.cinto); S(-5, -12, 10, 1, PE.coatD);
      S(-1 - fx, -22, 4, 8, PE.coatD); S(-1 - fx, -14, 4, 1, PE.skin); // o braço balançando
      S(-3, -33, 7, 9, PE.skin); S(-5, -32, 2, 4, PE.barba);
      S(2, -31, 1, 2, PE.out);
      S(0, -29, 5, 2, PE.barba); S(-2, -27, 8, 4, PE.barba); S(1, -23, 4, 1, PE.barba);
      S(-8, -35, 15, 2, PE.hatD); S(-4, -39, 8, 4, PE.hat); S(-4, -36, 8, 1, PE.fita);
    }
  }), PE.out);
}
const SPR_PESC_ANDA = {}; for (const d of ['baixo', 'cima', 'lado']) SPR_PESC_ANDA[d] = [0, 1, 2].map(f => spritePescadorAnda(d, f));
// Sentado no tronco da fogueira, de costas para a câmera e de frente para o fogo. Como nas outras poses
// sentadas, o tronco e a cabeça descem (drop) e as pernas são redesenhadas curtas, encostando na barra.
const SPR_PESC_SENTADO = { cima: contorno(mk(26, 46, g => {
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(13 + x, 44 + y, w, h); };
  // De costas as pernas se projetam para a frente e somem de vista: fica só o quadril apoiado no assento,
  // um bloco reto da largura do casaco. Ele é desenhado NA FRENTE do tronco (ver PESC_SENTADO).
  R(-6, -7, 12, 4, PE.pants); R(-6, -7, 12, 1, PE.pantsL); R(-6, -4, 12, 1, PE.pantsD);
  R(-8, -19, 3, 9, PE.coatD); R(-8, -10, 3, 2, PE.skin);           // braços com as mãos apoiadas
  R(5, -19, 3, 9, PE.coatD);  R(5, -10, 3, 2, PE.skin);
  R(-6, -20, 12, 13, PE.coat); R(-6, -20, 12, 2, PE.coatL);
  R(-6, -12, 12, 1, PE.cinto); R(-6, -8, 12, 1, PE.coatD);
  R(-4, -29, 8, 8, PE.skin);                                        // a nuca
  R(-5, -28, 2, 5, PE.barba); R(3, -28, 2, 5, PE.barba);           // o cabelo aparecendo dos lados
  R(-7, -31, 14, 2, PE.hatD); R(-4, -35, 8, 4, PE.hat); R(-4, -32, 8, 1, PE.fita);
}), PE.out) };
// O pescador é um só objeto, que troca de área conforme a rotina (ver rotinaPescador)
const PESCADOR = { tipo: 'pescador', x: 368, y: 186, dir: 'lado', esquerda: false, andando: false, anim: 0,
  olhaJogadora: false, ox: PESCADOR_OX, oy: PESCADOR_OY, rx: 8, hw: 7,
  sprPesca: { lado: [SPR_PESCADOR.parado] }, sprites: null, sprSent: SPR_PESC_SENTADO,
  fase: 'esperando', t: 0, dur: 8, pose: 'parado', balde: [352, 181], // boca do balde que fica atrás dele
  local: 'deck', viagem: null, perna: 0, ponto: 0 };
PESCADOR.sprites = PESCADOR.sprPesca;
// ---- A pescaria
// Realista e devagar. Ele lança e espera bastante: o peixe belisca a isca várias vezes antes de morder — ou
// nem morde, e ele recolhe a linha vazia. Quando morde, ele fisga, e começa a briga: o peixe corre de um lado
// para o outro debaixo d'água, a linha fica esticada e a vara enverga, e o peixe pode se soltar do anzol a
// qualquer momento. Só quem vence a briga sai da água e vai para o balde — mais ou menos dois lances em cada
// cinco. O sidequest em que ele entrega um peixe à Lalai entra depois, por cima disto: nada aqui depende de
// fala nem de progresso.
// Depois de tirar o peixe da água ele não o arremessa no balde: tira do anzol ainda virado para o rio
// (tirando), encosta a vara na beira do deck e VIRA para o balde que fica atrás dele (virando), abaixa e
// solta o peixe lá dentro (guardando), e volta a pegar a vara (voltando) antes de lançar de novo.
const PESC_DUR = { lancando: 1.3, fisgada: 0.9, escapou: 2.0, recolhendo: 3.0, puxando: 1.8,
  tirando: 1.6, virando: 0.6, guardando: 1.8, voltando: 0.8 };
const PESC_POSE = { lancando: 'lancando', esperando: 'parado', escapou: 'parado', fisgada: 'puxando',
  brigando: 'puxando', recolhendo: 'puxando', puxando: 'puxando',
  tirando: 'puxando', virando: 'parado', guardando: 'lancando', voltando: 'parado' };
const PESC_DE_COSTAS = { virando: true, guardando: true }; // virado para o balde, de costas para a água
function pescadorFase(n, fase) {
  n.fase = fase; n.t = 0;
  n.dur = fase === 'esperando' ? 10 + Math.random() * 16   // espera longa, como numa pescaria de verdade
        : fase === 'brigando' ? 5 + Math.random() * 5
        : PESC_DUR[fase];
  n.pose = PESC_POSE[fase];
  n.esquerda = !!PESC_DE_COSTAS[fase];
  n.sprites.lado[0] = SPR_PESCADOR[n.pose];
}
// A vara, a linha, a boia e o peixe ficam fora do sprite para poderem girar e viajar pela água.
const PESC_ALVO = [448, 130], PESC_COMP = 31; // onde a isca cai e o comprimento da vara
// Onde o peixe fisgado está durante a briga: corre para os lados debaixo d'água, afunda e volta
const posBriga = (n, t) => [PESC_ALVO[0] + Math.sin(t * 1.6 + n.semente) * 15 + Math.sin(t * 3.3 + n.semente * 2) * 5,
                            PESC_ALVO[1] + 3 + Math.sin(t * 2.2 + n.semente) * 4];
function ondinhas(x, y, t, forca) { // anéis abrindo na água em volta da boia ou do peixe
  ctx.fillStyle = 'rgba(200,228,246,0.5)';
  for (let j = 0; j < 2; j++) {
    const kk = (t * (0.5 + forca) + j * 0.5) % 1, r = 3 + kk * (8 + 6 * forca);
    ctx.globalAlpha = (0.3 + 0.35 * forca) * (1 - kk);
    for (let s = 0; s < 22; s++) { const a2 = s / 22 * Math.PI * 2; ctx.fillRect(Math.round(x + Math.cos(a2) * r), Math.round(y + Math.sin(a2) * r * 0.42), 1, 1); }
  }
  ctx.globalAlpha = 1;
}
function respingos(x, y, t, forca) { // gotinhas pulando da água
  ctx.fillStyle = '#e4f0f8';
  for (let i = 0; i < 6; i++) {
    const ciclo = t * 2.2 + i / 6, p = ciclo % 1, ang = i * 1.05 + Math.floor(ciclo) * 0.7;
    ctx.globalAlpha = forca * (1 - p);
    ctx.fillRect(Math.round(x + Math.cos(ang) * (2 + 6 * p)), Math.round(y - Math.sin(Math.PI * p) * 6 + Math.sin(ang) * 2), 1, 1);
  }
  ctx.globalAlpha = 1;
}
function desenharBoia(x, y) {
  ctx.fillStyle = C.out; ctx.fillRect(x - 2, y - 2, 5, 5);
  ctx.fillStyle = C.red; ctx.fillRect(x - 1, y - 1, 3, 2);
  ctx.fillStyle = C.cream; ctx.fillRect(x - 1, y + 1, 3, 1);
}
function linhaPendurada(x, y, t) { // sem peixe: a linha frouxa caindo da ponta, com a boia balançando
  const bal = Math.round(Math.sin(t * 2) * 1.5);
  ctx.fillStyle = 'rgba(236,236,222,0.72)';
  for (let i = 0; i <= 9; i++) ctx.fillRect(Math.round(x + bal * i / 9), Math.round(y) + i, 1, 1);
  desenharBoia(Math.round(x) + bal, Math.round(y) + 11);
}
// Enquanto guarda o peixe, a vara fica encostada na beira do deck, apontada para a água
const VARA_ENCOSTADA = [[382, 190], [407, 159]];
function desenharVaraEncostada(t) {
  const [[x0, y0], [x1, y1]] = VARA_ENCOSTADA, n = Math.round(Math.hypot(x1 - x0, y1 - y0));
  for (let i = 0; i <= n; i++) {
    const p = i / n;
    ctx.fillStyle = p > 0.78 ? PE.varaL : PE.vara;
    ctx.fillRect(Math.round(x0 + (x1 - x0) * p), Math.round(y0 + (y1 - y0) * p), 1, 1);
  }
  linhaPendurada(x1, y1, t);
}
// Peixe deitado, visto de cima (rabo à esquerda, cabeça à direita), indo do cru (0) ao assado (1).
// Ocupa de (x-1, y-1) a (x+12, y+5), já com o contorno.
// Peixe deitado de lado: rabo à esquerda, cabeça à direita. A cabeça é a parte mais alta; o corpo afina
// até o pedúnculo e termina numa cauda pequena em forquilha. Ocupa (x-1,y-1)..(x+12,y+5) com o contorno.
const PEIXE_COLUNAS = [[1, 1], [1, 3], [2, 2], [1, 3], [0, 4], [0, 4], [0, 4], [0, 4], [0, 4], [0, 4], [0, 4], [1, 4]];
// Folha de bananeira que serve de prato embaixo do peixe deitado em (x, y): oval de pontas finas com a nervura no meio.
function folhaServir(x, y) {
  const cx = x + 5.5, cy = y + 2;
  for (let py = -5; py <= 5; py++) for (let px = -10; px <= 10; px++) {
    const d = (px / 9.5) ** 2 + (py / 4.6) ** 2;
    if (d > 1.25) continue;
    ctx.fillStyle = d > 0.95 ? '#1e3a1c' : py === 0 ? '#8cc068' : py < 0 ? '#5a9a44' : '#478636';
    ctx.fillRect(Math.round(cx + px), Math.round(cy + py), 1, 1);
  }
}
function peixeDeitado(x, y, tostado) {
  const cru = [154, 176, 192], pronto = [196, 132, 56];
  const cor = f => 'rgb(' + cru.map((v, i) => Math.min(255, Math.round((v + (pronto[i] - v) * tostado) * f))).join(',') + ')';
  const px = (dx, r) => dx === 0 ? r === 1 || r === 3 : r >= PEIXE_COLUNAS[dx][0] && r <= PEIXE_COLUNAS[dx][1];
  ctx.fillStyle = C.out;
  PEIXE_COLUNAS.forEach((c, dx) => { for (let r = c[0]; r <= c[1]; r++) if (px(dx, r)) ctx.fillRect(x + dx - 1, y + r - 1, 3, 3); });
  PEIXE_COLUNAS.forEach((c, dx) => {
    for (let r = c[0]; r <= c[1]; r++) {
      if (!px(dx, r)) continue;
      ctx.fillStyle = dx <= 2 ? cor(0.82)                     // rabo
                    : r === c[0] ? cor(1.12)                 // lombo pegando luz
                    : dx >= 9 ? cor(1.05) : cor(1);          // cabeça / corpo
      ctx.fillRect(x + dx, y + r, 1, 1);
    }
  });
  ctx.fillStyle = cor(0.8); ctx.fillRect(x + 9, y + 1, 1, 3);    // guelra
  ctx.fillStyle = C.out; ctx.fillRect(x + 10, y + 1, 1, 1);      // olho
  ctx.fillRect(x + 11, y + 3, 1, 1);                             // boca
  if (tostado > 0.3) {                                            // as marcas da grelha vão escurecendo
    ctx.globalAlpha = Math.min(1, (tostado - 0.3) / 0.4); ctx.fillStyle = '#5a3418';
    for (const dx of [3, 6]) { ctx.fillRect(x + dx, y + 3, 1, 1); ctx.fillRect(x + dx + 1, y + 2, 1, 1); ctx.fillRect(x + dx + 2, y + 1, 1, 1); }
    ctx.globalAlpha = 1;
  }
}
function desenharPeixe(x, y, t) { // peixe pendurado na linha, se debatendo
  const flop = Math.round(Math.sin(t * 13) * 2);
  ctx.fillStyle = C.out; ctx.fillRect(x - 3, y - 2, 6, 11);
  ctx.fillStyle = '#92aec4'; ctx.fillRect(x - 2, y - 1, 4, 9);
  ctx.fillStyle = '#cfe0ea'; ctx.fillRect(x - 2, y - 1, 1, 9);
  ctx.fillStyle = C.out; ctx.fillRect(x - 3 + flop, y + 8, 7, 4);
  ctx.fillStyle = '#7a94ac'; ctx.fillRect(x - 2 + flop, y + 9, 5, 2);
  ctx.fillStyle = C.cream; ctx.fillRect(x - 1, y, 1, 1);
}
function desenharPescaria(n, t) {
  const k = clamp01(n.t / n.dur);
  if (PESC_DE_COSTAS[n.fase]) {
    // Virado para o balde: a vara fica encostada e ele leva o peixe com a mão. A mão é a mesma da pose
    // parada, espelhada, porque agora ele olha para a esquerda.
    desenharVaraEncostada(t);
    const mao = [n.x - PESC_MAO.parado[0] - 1, n.y + PESC_MAO.parado[1] + 1];
    if (n.fase === 'virando') { desenharPeixe(Math.round(mao[0]), Math.round(mao[1]), t); return; }
    // Guardando: abaixa o peixe até a boca do balde e solta — o que passa da borda some lá dentro
    const [bx, by] = n.balde, s = clamp01(k / 0.7);
    if (s < 1) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, by); ctx.clip();
      desenharPeixe(Math.round(mao[0] + (bx - mao[0]) * s), Math.round(mao[1] + (by + 3 - mao[1]) * s), t);
      ctx.restore();
    }
    if (k > 0.55 && k < 0.95) respingos(bx, by, t, 1 - (k - 0.55) / 0.4); // a água do balde espirrando
    return;
  }
  const [mx, my] = PESC_MAO[n.pose], hx = n.x + mx, hy = n.y + my, [AX, AY] = PESC_ALVO;
  // ponta: 'boia', 'peixe' ou 'nada' (isca debaixo d'água); enverga: quanto a ponta da vara cede para a
  // linha; frouxa: quanto a linha cai em arco (0 = esticada); onda/gotas: força das ondinhas e respingos;
  // pendurada: a linha só cai solta da ponta, com a boia balançando (o peixe já saiu do anzol)
  let ang = -0.62, ix = AX, iy = AY, ponta = 'boia', enverga = 0, frouxa = 3, agua = true, onda = 0.15, gotas = 0,
    pendurada = false;
  if (n.fase === 'lancando') {             // a vara varre de trás para a frente e a boia voa em arco
    ang = -1.5 + 1.25 * k;
    const px = hx + Math.cos(ang) * PESC_COMP, py = hy + Math.sin(ang) * PESC_COMP, s = clamp01((k - 0.45) / 0.55);
    ix = px + (AX - px) * s; iy = py + (AY - py) * s - 28 * Math.sin(Math.PI * s);
    agua = s >= 0.98; onda = 0;
  } else if (n.fase === 'esperando') {     // a boia boiando; de vez em quando o peixe belisca sem morder
    const b = n.belisco > 0 ? Math.sin((0.4 - n.belisco) / 0.4 * Math.PI) : 0;
    ang = -0.62 + 0.015 * Math.sin(t * 0.6) - 0.05 * b;   // a ponta da vara acusa a beliscada
    iy = AY + Math.round(Math.sin(t * 1.1) * 1.5 + 2 * b);
    onda = 0.15 + 0.5 * b;
    if (n.t < 0.6) gotas = 1 - n.t / 0.6;                  // o respingo de quando a boia caiu
  } else if (n.fase === 'fisgada') {       // mordeu de verdade: a boia afunda e ele dá o tranco na vara
    ang = -0.62 - 0.4 * Math.sin(Math.PI * Math.min(1, k * 1.4));
    ix = AX + Math.round(Math.sin(t * 20) * 1.5); iy = AY + 1 + 4 * k;
    ponta = k > 0.35 ? 'nada' : 'boia'; enverga = 5 * k; frouxa = 3 * (1 - k); onda = 0.6; gotas = 0.8;
  } else if (n.fase === 'brigando') {      // a briga: o peixe corre debaixo d'água e a vara enverga
    [ix, iy] = posBriga(n, t);
    ang = -0.95 + 0.12 * Math.sin(t * 2.6);
    enverga = 7 + 3 * Math.sin(t * 4.1); frouxa = 0; ponta = 'nada';
    onda = 0.7; gotas = 0.35 + 0.5 * Math.max(0, Math.sin(t * 5.3));
  } else if (n.fase === 'escapou') {       // o anzol solta: a linha afrouxa de uma vez e a boia volta à tona
    ang = -0.95 + 0.35 * k;
    ix = n.fugaX; iy = n.fugaY - 3 * k;
    frouxa = 12 - 6 * k; onda = 0.5 * (1 - k); gotas = k < 0.2 ? 1 - k / 0.2 : 0;
  } else if (n.fase === 'recolhendo') {    // recolhe a linha vazia devagar, a boia vindo pela água
    const [x0, y0] = n.de, s = k * k;
    ang = -0.62 - 0.5 * k;
    ix = x0 + (hx + 14 - x0) * s; iy = y0 + (hy - 12 - y0) * s;
    agua = s < 0.55; onda = 0.25; frouxa = 2;
  } else if (n.fase === 'puxando') {       // venceu a briga: o peixe rompe a água se debatendo e sobe pelo ar
    const [x0, y0] = n.de, s = k * k;
    ang = -0.4 - 0.9 * k; enverga = 4 * (1 - k);
    ix = x0 + (hx + 12 - x0) * s; iy = y0 + (hy - 12 - y0) * s;
    agua = s < 0.15; ponta = agua ? 'nada' : 'peixe'; gotas = s < 0.3 ? 1 : 0; onda = 0.6; frouxa = 1;
  } else if (n.fase === 'tirando') {       // ainda virado para a água: traz o peixe para perto e tira do anzol
    ang = -1.25 + 0.15 * k;
    const s = clamp01(k / 0.7), de = [hx + 12, hy - 12], para = [n.x + 9, n.y - 19];
    ix = de[0] + (para[0] - de[0]) * s; iy = de[1] + (para[1] - de[1]) * s;
    agua = false; ponta = 'peixe'; frouxa = 1;
    pendurada = k > 0.7;                    // já está na mão dele: a boia fica balançando na ponta da vara
  } else {                                  // voltando: pega a vara de volta, ainda com a boia pendurada
    ang = -1.35 + 0.73 * k; agua = false; ponta = 'nada'; pendurada = true;
  }
  // A vara: uma curva da mão até a ponta, que cede na direção da linha quando o peixe puxa
  const tx0 = hx + Math.cos(ang) * PESC_COMP, ty0 = hy + Math.sin(ang) * PESC_COMP;
  const lx = ix - tx0, ly = iy - ty0, ld = Math.hypot(lx, ly) || 1;
  const tx = tx0 + lx / ld * enverga, ty = ty0 + ly / ld * enverga;
  const cx = hx + Math.cos(ang) * PESC_COMP * 0.55, cy = hy + Math.sin(ang) * PESC_COMP * 0.55;
  for (let i = 0; i <= PESC_COMP; i++) {
    const p = i / PESC_COMP, q = 1 - p;
    ctx.fillStyle = p > 0.78 ? PE.varaL : PE.vara;
    ctx.fillRect(Math.round(q * q * hx + 2 * q * p * cx + p * p * tx), Math.round(q * q * hy + 2 * q * p * cy + p * p * ty), 1, 1);
  }
  if (n.fase === 'brigando') { // a sombra do peixe fisgado, se debatendo debaixo d'água
    const rabo = Math.sin(t * 9) > 0 ? -1 : 0;
    ctx.fillStyle = 'rgba(14,32,50,0.5)';
    ctx.fillRect(Math.round(ix) - 4, Math.round(iy) + 2, 8, 3); ctx.fillRect(Math.round(ix) + 4, Math.round(iy) + 2 + rabo, 3, 2);
  }
  if (pendurada) linhaPendurada(tx, ty, t);
  else { // a linha, da ponta da vara até a boia ou o peixe
    const passos = Math.max(2, Math.round(Math.hypot(ix - tx, iy - ty)));
    ctx.fillStyle = frouxa === 0 ? 'rgba(246,246,234,0.9)' : 'rgba(236,236,222,0.72)'; // esticada brilha mais
    for (let i = 0; i <= passos; i++) {
      const p = i / passos;
      ctx.fillRect(Math.round(tx + (ix - tx) * p), Math.round(ty + (iy - ty) * p + Math.sin(p * Math.PI) * frouxa), 1, 1);
    }
  }
  if (agua && onda > 0) ondinhas(ix, iy, t, onda);
  if (gotas > 0) respingos(ix, iy, t, gotas);
  if (ponta === 'peixe') desenharPeixe(Math.round(ix), Math.round(iy), t);
  else if (ponta === 'boia') desenharBoia(Math.round(ix), Math.round(iy));
}
function atualizarPescador(n, dt) {
  n.t += dt;
  if (n.fase === 'esperando') { // beliscadas: o peixe mexe na isca sem morder
    n.belisco = Math.max(0, (n.belisco || 0) - dt);
    if (n.belisco === 0 && Math.random() < dt / 3.5) n.belisco = 0.4;
  }
  if (n.fase === 'brigando' && Math.random() < dt * n.fuga) { // o anzol solta e o peixe vai embora
    [n.fugaX, n.fugaY] = posBriga(n, relogio);
    pescadorFase(n, 'escapou');
    return;
  }
  if (n.t < n.dur) return;
  switch (n.fase) {
    case 'lancando': pescadorFase(n, 'esperando'); break;
    case 'esperando':                                      // às vezes nada morde e ele recolhe a linha vazia
      if (Math.random() < 0.72) pescadorFase(n, 'fisgada');
      else { n.de = PESC_ALVO.slice(); pescadorFase(n, 'recolhendo'); }
      break;
    case 'fisgada': n.fuga = 0.05 + Math.random() * 0.06; n.semente = Math.random() * 6.28; pescadorFase(n, 'brigando'); break;
    case 'brigando': n.de = posBriga(n, relogio); pescadorFase(n, 'puxando'); break;   // venceu a briga
    case 'escapou': n.de = [n.fugaX, n.fugaY - 3]; pescadorFase(n, 'recolhendo'); break;
    case 'puxando': pescadorFase(n, 'tirando'); break;
    case 'tirando': pescadorFase(n, 'virando'); break;     // encosta a vara e vira para o balde
    case 'virando': pescadorFase(n, 'guardando'); break;
    case 'guardando': pescadorFase(n, 'voltando'); break;  // vira de novo para a água e pega a vara
    default: pescadorFase(n, 'lancando');                  // voltando ou recolhendo: lança de novo
  }
}

// ---- Rotina do dia do pescador
// Ele pesca de dia, ao entardecer passa um tempo junto da fogueira das tendas e à noite recolhe-se na
// terceira tenda (a de remendos) para dormir — de noite não pesca. A travessia é feita andando de verdade:
// ele sai pelo portão do deck e aparece no portão das tendas, e some porta adentro quando vai dormir.
const PESC_HORA = h => (h >= 7 && h < 17) ? 'deck' : (h >= 17 && h < 20.5) ? 'fogueira' : 'tenda';
const PESC_ORDEM = ['deck', 'fogueira', 'tenda'], PESC_VEL = 34;
// Sentar no tronco segue a mesma geometria da Lalai no mesmo tronco (uso(..., 330, 286, 3, 20, 12)):
// ele para em pé na frente da madeira e, ao sentar, o ponto de apoio sobe para a altura do assento e a
// ordem de desenho passa a ser a da madeira + 0,5, para o corpo dele ficar NA FRENTE do tronco.
const PESC_TRONCO = [330, 293];           // onde ele para em pé, na frente do tronco
// Ordem NA FRENTE da madeira (286,5 > 286): é a calça apoiada em cima do tronco que mostra que ele sentou
const PESC_SENTADO = [330, 282, 286.5];   // x, apoio no assento, ordem de desenho
const PESC_VIAGENS = {
  // No deck ele só anda em cima da madeira: sobe um pouco na cabeça do deck (por cima do balde), vai até
  // a passarela, desce por ela até a margem e só então segue pela grama — nunca corta pela água.
  'deck>fogueira': [
    { area: 'deck', pts: [[368, 170], [330, 170], [330, 256], [332, 352]] },
    { troca: 'tendas', em: [332, 110] },
    // contorna a fogueira pela direita e chega ao tronco por baixo, sem atravessar nem o fogo nem o tronco
    { area: 'tendas', pts: [[330, 160], [356, 214], [360, 266], [358, 292], PESC_TRONCO] }
  ],
  'fogueira>deck': [
    { area: 'tendas', pts: [[358, 292], [360, 266], [356, 214], [330, 160], [332, 104]] },
    { troca: 'deck', em: [332, 346] },
    { area: 'deck', pts: [[332, 300], [330, 256], [330, 170], [368, 170], [368, 186]] }
  ],
  'fogueira>tenda': [
    { area: 'tendas', pts: [[368, 290], [398, 212], [410, 176]] },
    { some: true }
  ],
  'tenda>fogueira': [
    { aparece: 'tendas', em: [410, 176] },
    { area: 'tendas', pts: [[398, 212], [368, 290], PESC_TRONCO] }
  ]
};
function pescadorNaArea(n, id) { // tira ele de onde estiver e põe na área pedida (null = dentro da tenda)
  for (const a of Object.values(AREAS)) { const i = a.npcs.indexOf(n); if (i >= 0) a.npcs.splice(i, 1); }
  if (id) AREAS[id].npcs.push(n);
}
function rotinaPescador(n, dt) {
  const alvo = PESC_HORA(tempo.hora);
  if (!n.viagem && n.local !== alvo) { // monta o trajeto passando pelos pontos intermediários
    const de = PESC_ORDEM.indexOf(n.local), para = PESC_ORDEM.indexOf(alvo), passo = de < para ? 1 : -1;
    const pernas = [];
    for (let i = de; i !== para; i += passo) pernas.push(...PESC_VIAGENS[PESC_ORDEM[i] + '>' + PESC_ORDEM[i + passo]]);
    if (n.local === 'fogueira') { n.x = PESC_TRONCO[0]; n.y = PESC_TRONCO[1]; n.ordem = undefined; } // levanta
    n.viagem = pernas; n.perna = 0; n.ponto = 0; n.destino = alvo;
    n.sprites = SPR_PESC_ANDA; n.pose = null; // andando, nem sentado nem com a vara
  }
  if (!n.viagem) { // chegou: pesca no deck, fica olhando a fogueira, ou está dormindo
    if (n.local === 'deck') atualizarPescador(n, dt);
    return;
  }
  const perna = n.viagem[n.perna];
  if (!perna) { // fim da viagem
    n.viagem = null; n.local = n.destino; n.andando = false; n.anim = 0;
    if (n.local === 'deck') { n.sprites = n.sprPesca; n.dir = 'lado'; n.esquerda = false; pescadorFase(n, 'lancando'); }
    else if (n.local === 'fogueira') { // senta no tronco, de frente para o fogo
      n.x = PESC_SENTADO[0]; n.y = PESC_SENTADO[1]; n.ordem = PESC_SENTADO[2];
      n.dir = 'cima'; n.pose = 'sentada';
    }
    return;
  }
  if (perna.troca || perna.aparece) { pescadorNaArea(n, perna.troca || perna.aparece); n.x = perna.em[0]; n.y = perna.em[1]; n.perna++; n.ponto = 0; return; }
  if (perna.some) { pescadorNaArea(n, null); n.perna++; n.ponto = 0; return; }
  const pt = perna.pts[n.ponto];
  if (!pt) { n.perna++; n.ponto = 0; return; }
  const dx = pt[0] - n.x, dy = pt[1] - n.y, d = Math.hypot(dx, dy);
  if (d < 2) { n.x = pt[0]; n.y = pt[1]; n.ponto++; return; }
  const passo = Math.min(d, PESC_VEL * dt);
  n.x += dx / d * passo; n.y += dy / d * passo;
  n.andando = true; n.anim += dt; viraPara(n, dx, dy);
}
// Irmão gêmeo do Bobinsky (gemeo.js): idêntico ao Bobinsky, faixa azul na cartola. Aparece antes dele.
const GEMEO = window.GemeoTopDown, GEMEO_OX = GEMEO.OX || 12, GEMEO_OY = GEMEO.OY || 43;
const quadroGemeo = (dir, passo, pose) => contorno(GEMEO.quadro(dir, passo, pose), GEMEO.CONTORNO || C.out);
const SPR_GEMEO = {}; for (const d of ['baixo', 'cima', 'lado']) SPR_GEMEO[d] = [0, 1, 2].map(f => quadroGemeo(d, f));
const SPR_GEMEO_SENT = {}; for (const d of ['baixo', 'cima', 'lado']) SPR_GEMEO_SENT[d] = quadroGemeo(d, 0, 'sentada');
const SPR_GEMEO_MAOS = { cima: quadroGemeo('cima', 0, 'maos'), lado: quadroGemeo('lado', 0, 'maos') };
// Gestos teatrais de frente (encontro na área dos jabutis): braços abertos e reverência
const SPR_GEMEO_GESTO = { bracos: quadroGemeo('baixo', 0, 'bracos'), reverencia: quadroGemeo('baixo', 0, 'reverencia'), surpresa: quadroGemeo('baixo', 0, 'surpresa') };
// Bobinsky VERDADEIRO: idêntico ao irmão, só a faixa da cartola é vermelha (o gêmeo usa azul)
const quadroBobinsky = (dir, passo, pose) => contorno(GEMEO.quadro(dir, passo, pose, true), GEMEO.CONTORNO || C.out);
const SPR_BOBINSKY = {}; for (const d of ['baixo', 'cima', 'lado']) SPR_BOBINSKY[d] = [0, 1, 2].map(f => quadroBobinsky(d, f));
// Viajante colecionadora (viajante.js): cabelo branco com trança, vestido cor de vinho, cajado no ombro e mochila.
const VIAJANTE = window.ViajanteTopDown, VIAJANTE_OX = VIAJANTE.OX || 15, VIAJANTE_OY = VIAJANTE.OY || 47;
const quadroViajante = (dir, passo) => contorno(VIAJANTE.quadro(dir, passo), VIAJANTE.CONTORNO || C.out);
const SPR_VIAJANTE = {}; for (const d of ['baixo', 'cima', 'lado']) SPR_VIAJANTE[d] = [0, 1, 2].map(f => quadroViajante(d, f));
// Depois que ela põe a mochila no chão, os quadros dela saem sem a mochila
const SPR_VIAJANTE_SEM = {}; for (const d of ['baixo', 'cima', 'lado']) SPR_VIAJANTE_SEM[d] = [0, 1, 2].map(f => contorno(VIAJANTE.quadro(d, f, true), VIAJANTE.CONTORNO || C.out));
// Sentada no banco (sem a mochila, que fica ao lado) e correndo (quadros 1, 3, 2, 3), também sem a mochila
const SPR_VIAJANTE_SENT = {}; for (const d of ['baixo', 'cima', 'lado', 'cima-dir', 'cima-esq']) SPR_VIAJANTE_SENT[d] = contorno(VIAJANTE.quadro(d, 0, true, 'sentada'), VIAJANTE.CONTORNO || C.out);
const SPR_VIAJANTE_CORRE = {}; for (const d of ['baixo', 'cima', 'lado']) SPR_VIAJANTE_CORRE[d] = [0, 1, 2, 3].map(f => contorno(VIAJANTE.quadro(d, f, true, 'corre'), VIAJANTE.CONTORNO || C.out));
// A mochila de couro pousada no chão, vista de cima: aba, duas correias com fivela e os bolsos dos lados
const COURO_M = { luz: rgb('#8a5e40'), base: rgb('#6a4632'), sombra: rgb('#4a2e20'), fundo: rgb('#33201a'), fivela: rgb('#b49ab4') };
const mochilaChao = contorno(pintar(20, 15, (x, y) => {
  if (x < 1 || x > 18 || y < 1 || y > 13) return null;
  if (x <= 2 || x >= 17) return y > 10 ? COURO_M.fundo : COURO_M.sombra;            // bolsos dos lados
  if (y <= 6) return y === 1 ? COURO_M.luz : y === 6 ? COURO_M.fundo : COURO_M.base; // aba fechada por cima
  if (y >= 12) return COURO_M.fundo;
  if (x === 6 || x === 13) return y === 8 ? COURO_M.fivela : COURO_M.sombra;        // correias e fivelas
  return COURO_M.base;
}), C.out);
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
  // vela: base encosta na borda da frente da mesa (linha 9, antes do friso escuro); chama maior, com ponta
  g.fillStyle = C.out; g.fillRect(13, 3, 5, 7); g.fillStyle = C.cream; g.fillRect(14, 4, 3, 5);
  g.fillStyle = C.woodD; g.fillRect(15, 1, 1, 2);
  g.fillStyle = '#f08a24'; g.fillRect(14, 1, 3, 1); g.fillRect(15, 0, 1, 1); g.fillStyle = '#ffd860'; g.fillRect(15, 1, 1, 1);
  // pão: também encosta na borda da frente; talhos esticados até lá
  g.fillStyle = C.out; g.fillRect(25, 3, 10, 7); g.fillStyle = C.straw; g.fillRect(26, 4, 8, 5);
  g.fillStyle = C.strawD; g.fillRect(27, 4, 1, 5); g.fillRect(30, 4, 1, 5); g.fillRect(33, 4, 1, 5);
  // caneca: corpo contornado e alça fechada com o próprio contorno (em vez de um bloco solto sem borda)
  g.fillStyle = C.out; g.fillRect(38, 1, 8, 7); g.fillStyle = '#3a5a9a'; g.fillRect(39, 2, 6, 5);
  g.fillStyle = C.out; g.fillRect(45, 2, 3, 1); g.fillRect(45, 6, 3, 1); g.fillRect(47, 3, 1, 3);
  g.fillStyle = '#3a5a9a'; g.fillRect(46, 3, 1, 3);
  g.fillStyle = C.out; g.fillRect(56, 1, 8, 8); // bolo
  g.fillStyle = C.cream; g.fillRect(57, 2, 6, 3); g.fillStyle = C.strawD; g.fillRect(57, 5, 6, 3); g.fillStyle = C.red; g.fillRect(59, 0, 2, 2);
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
// Os mesmos pinos derrubados: o caixote vazio e um pino deitado no chão (cabeça para a direita; espelha para a esquerda)
const caixaSemClaves = mk(26, 36, g => g.drawImage(caixote, 1, 10));
const pinoDeitado = mk(14, 5, g => {
  g.fillStyle = C.out; g.fillRect(0, 0, 14, 5);
  g.fillStyle = C.cream; g.fillRect(1, 1, 12, 3);
  g.fillStyle = C.red; g.fillRect(8, 1, 2, 3); g.fillRect(1, 2, 2, 1);
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(1, 3, 12, 1);            // sombra embaixo do pino
});
const pinoEmPe = mk(5, 14, g => {
  g.fillStyle = C.out; g.fillRect(0, 0, 5, 14);
  g.fillStyle = C.cream; g.fillRect(1, 1, 3, 12);
  g.fillStyle = C.red; g.fillRect(1, 4, 3, 2); g.fillRect(2, 11, 1, 2);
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
// ---- Objetos do depósito
// Pano encardido jogado por cima de alguma coisa, com uma quina empurrando o tecido de um lado.
// PLACEHOLDER: é o que ocupa as vagas dos experimentos desativados até eles terem sprite. Não é personagem.
function panoCobertura(w, h, semente) {
  const lado = semente % 2 ? 1 : -1, cx = (w - 1) / 2;
  const pontaX = cx + 0.26 * cx * lado, pontaY = -1;            // de onde as dobras descem
  const DOBRAS = [0.5, 1.05, 1.62, 2.2, 2.72];                  // ângulos das dobras, a partir da ponta
  return contorno(pintar(w, h, (x, y) => {
    const dx = (x - cx) / cx;
    if (Math.abs(dx) > 1) return null;
    const quina = Math.max(0, 1 - Math.abs((dx + 0.66 * lado) * 3.4)) * 0.17;  // a quina do que está embaixo
    const alt = Math.min(0.97, Math.pow(Math.max(0, 1 - dx * dx), 0.4) * (0.78 + 0.18 * dx * lado) + quina);
    if (alt <= 0.04) return null;
    const topo = Math.round(h - 1 - (h - 1) * alt);
    if (y < topo) return null;
    let c = dx * lado < 0 ? [138, 132, 124] : [176, 170, 158];                 // um lado do pano fica na sombra
    if (y <= topo + 1) c = [210, 204, 188];                                    // a luz bate em cima
    const ang = Math.atan2(y - pontaY, x - pontaX);                            // linhas finas das dobras
    for (let i = 0; i < DOBRAS.length; i++) if (Math.abs(ang - DOBRAS[i]) * (y - pontaY) < 0.9) {
      c = (i + semente) % 2 ? [102, 96, 90] : [202, 196, 182]; break;
    }
    if (y >= h - 3) c = dk(c, 0.62);                                           // barra amontoada no chão
    if (hash(x + semente, y) > 0.95) c = dk(c, 1.12);                           // pó
    return dk(c, 1 - 0.1 * Math.abs(dx) - 0.1 * (y - topo) / h);
  }), C.out);
}
// Estante de tábuas com as prateleiras quase vazias (o fundo escuro aparece entre elas)
const estante = (() => {
  const c = contorno(pintar(46, 60, (x, y) => {
    if (y >= 56) return (x >= 3 && x <= 8) || (x >= 37 && x <= 42) ? WOODD : null; // pés
    if (x <= 2 || x >= 43) return WOODD;
    for (const sy of [2, 18, 34, 50]) if (y >= sy && y <= sy + 2) return y === sy ? dk(WOODL, 0.8) : WOODD;
    return dk([34, 28, 26], 0.9 + 0.2 * hash(x, y));
  }), C.out);
  const g = c.getContext('2d'), R = (x, y, w, h, cor) => { g.fillStyle = cor; g.fillRect(x + 1, y + 1, w, h); };
  R(6, 9, 8, 9, C.out); R(7, 10, 6, 8, '#6e6a72');      // lata sem rótulo
  R(31, 8, 7, 10, C.out); R(32, 9, 5, 9, '#2c4a6a');    // vidro escuro
  R(8, 27, 15, 7, C.out); R(9, 28, 13, 6, C.woodL);     // tábuas empilhadas
  R(26, 43, 13, 7, C.out); R(27, 44, 11, 6, '#8a8494'); // rolo de arame
  return c;
})();
// ---- Objetos do deck de pesca
// Touceira de juncos da beira d'água: talos finos abrindo em leque, alguns com a espiga marrom. Sem
// contorno, senão cada talo de 1 px viraria um traço grosso.
const junco = pintar(18, 26, (x, y) => {
  for (let i = 0; i < 6; i++) {
    const topo = 2 + ((i * 7) % 5) * 3, t = clamp01((y - topo) / (25 - topo));
    const d = x - (9 + (i - 2.5) * 1.6 * (1 - t));
    if (y >= topo - 3 && y < topo && Math.abs(d) <= 1) return [148, 120, 64];      // espiga
    if (y < topo) continue;
    if (d >= -1 && d <= 0) return i % 2 ? [118, 150, 72] : [86, 122, 58];
    if (d > 0 && d <= 1) return [52, 84, 44];                                       // lado na sombra
  }
  return null;
});
const varaPesca = contorno(pintar(12, 44, (x, y) => { // vara encostada, com os passadores
  const px = 2 + (1 - y / 43) * 7;
  if (Math.abs(x - px) < 0.9) return y < 12 ? dk(WOODL, 1.08) : dk(WOOD, 1.05 - 0.2 * (y / 43));
  if (y < 26 && y % 8 === 2 && Math.abs(x - px - 1.6) < 0.9) return METAL;          // passadores
  return null;
}), C.out);
// Fogareiro de pedra empilhada, na margem do rio: em cima, a grelha sobre o fundo de brasas; na frente,
// a boca do fogo em arco. As brasas, a grelha, as chamas baixas e a fumaça são desenhadas a cada quadro.
const fogareiro = contorno(pintar(34, 18, (x, y) => {
  const PF = [128, 122, 116], PFD = [92, 86, 82], PFL = [160, 154, 146];
  if (y <= 1) return (x + y) % 5 === 0 ? PFD : PFL;                    // borda de cima, pegando luz
  if (y <= 7) return (x <= 2 || x >= 31) ? dk(PF, 1.05) : [38, 30, 28]; // o fundo de cinza, por dentro
  const bx = x - 16.5;                                                  // a boca do fogo, em arco
  if (y >= 10 && Math.abs(bx) <= 4.5 - Math.max(0, 11 - y) * 1.2) return [26, 18, 16];
  const fiada = Math.floor((y - 8) / 3);                                // pedras em fiadas desencontradas
  if ((y - 8) % 3 === 2 || (x + fiada * 4) % 7 === 0) return PFD;
  return dk(PF, 0.95 + 0.1 * hash(Math.floor((x + fiada * 4) / 7), fiada));
}), C.out);
// Mesa rústica de tábuas sobre dois cavaletes, ao lado do fogareiro, para comer o peixe: em cima, uma
// tábua de servir e uma caneca (os peixes assados são desenhados por cima, conforme a hora)
const mesaRio = (() => {
  // Mesa quadrada para quatro: tampo 52x36 (quadrado visto de cima, encurtado pela perspectiva), saia e dois pés na frente.
  const c = contorno(pintar(52, 46, (x, y) => {
    if (y <= 35) return x % 13 === 12 ? dk(WOODL, 0.82) : y === 0 ? WOODL : y === 35 ? dk(WOODL, 0.86) : dk(WOODL, 0.94);
    if (y <= 38) return WOODD;
    if ((x >= 2 && x <= 5) || (x >= 46 && x <= 49)) return y === 45 ? WOODD : dk(WOOD, 0.9);
    return null;
  }), C.out);
  return c;
})();
const lenha = contorno(pintar(16, 10, (x, y) => { // lenha empilhada ao lado: as pontas dos toros
  for (const [cx, cy] of [[3.5, 6.5], [8, 6.5], [12.5, 6.5], [5.8, 2.8], [10.2, 2.8]]) {
    const d = Math.hypot(x - cx, (y - cy) * 1.1);
    if (d <= 2.6) return d > 1.9 ? WOODD : d < 0.8 ? dk(WOODL, 0.85) : WOODL;
  }
  return null;
}), C.out);
const balde = contorno(pintar(14, 17, (x, y) => { // balde de água com arcos de metal e alça
  if (y <= 3) { const d = Math.hypot(x - 6.5, (y - 4) * 0.85); return (d > 5 && d < 6.2) ? METAL : null; }
  const half = 6 - (y - 4) / 13 * 1.8;
  if (Math.abs(x - 6.5) > half) return null;
  if (y === 4) return dk([154, 150, 160], 1.05);
  if (y === 8 || y === 14) return METAL;
  return dk(WOOD, 1.08 - 0.4 * Math.abs(x - 6.5) / half);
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
  // sentada, o quadril dela fica só 3 px acima dos pés (pernas curtinhas): o ponto sobe 3 px para ela ficar no assento.
  // Ela sempre vem NA FRENTE do móvel: sentada de costas é a calça apoiada em cima da madeira que mostra
  // que ela está sentada (as pernas se projetam para a frente e nem são desenhadas — ver lalai.js).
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
    distrair('aro', ax, base, 3, 0.3);   // distração curta: ela olha o pulo e volta
    const lados = jog.y >= base ? [base + 10, base - 14] : [base - 14, base + 10];
    const para = [ax, lados[1]];
    if (!livreEm(para[0], para[1])) return false;
    jog.acao = { t: 0, dur: 0.75, de: [jog.x, jog.y], para, h: 12, dir: para[1] < jog.y ? 'cima' : 'baixo' };
    return true;
  });
}
// ---- Pinos no caixote do picadeiro (interação livre e, na missão, distração curta: a Viajante vira a cabeça).
// A: derruba os três no chão; A de novo: põe de volta no caixote. Se a Lalai sair do picadeiro com eles no chão,
// eles CONTINUAM no chão até ela arrumar (pedido do usuário, 2026-12-06).
const PINOS = { caidos: false, t: -9 };
const PINOS_DUR = 0.4;                                             // tempo da queda (ou da volta)
const PINOS_CAIXA = { x: 140, base: 168 };
// de onde cada pino sai (canto de cima, em pé no caixote) e onde deita no chão (centro do pino, espelhado?)
const PINOS_POS = [
  { de: [131, 134], chao: [122, 181], esp: true },
  { de: [138, 134], chao: [141, 185], esp: false },
  { de: [145, 134], chao: [160, 180], esp: false }
];
function criarPinos(a) {
  const { x, base } = PINOS_CAIXA;
  const ox = x - 13, oy = base - 34;                               // canto de cima do caixote (como o poe() faria)
  a.colisoes.push([130, 161, 150, 168]);
  const k = () => clamp01((relogio - PINOS.t) / PINOS_DUR);       // 0 → 1 durante a animação
  // caixote (com os pinos em pé, ou vazio) e os pinos no meio do caminho
  a.objetos.push({ base, draw: () => {
    const anim = k() < 1;
    if (!PINOS.caidos && !anim) { ctx.drawImage(caixaClaves, ox, oy); return; }
    ctx.drawImage(caixaSemClaves, ox, oy);
    if (!anim) return;
    const q = PINOS.caidos ? k() : 1 - k();                        // q: 0 em pé no caixote, 1 deitado no chão
    PINOS_POS.forEach((p, i) => {
      const cx = p.de[0] + 2.5 + (p.chao[0] - p.de[0] - 2.5) * q, cy = p.de[1] + 7 + (p.chao[1] - 2 - p.de[1] - 7) * q - Math.sin(Math.PI * q) * 8;
      ctx.save(); ctx.translate(Math.round(cx), Math.round(cy)); ctx.rotate((p.esp ? -1 : 1) * q * Math.PI / 2 * (1 + i * 0.15));
      ctx.drawImage(pinoEmPe, -2, -7); ctx.restore();
    });
  } });
  // pinos deitados no chão (desenhados pela base deles, para a Lalai poder passar na frente ou atrás)
  a.objetos.push({ base: 185, draw: () => {
    if (!PINOS.caidos || k() < 1) return;
    for (const p of PINOS_POS) {
      const px = p.chao[0] - 7, py = p.chao[1] - 4;
      if (p.esp) { ctx.save(); ctx.translate(px + 14, py); ctx.scale(-1, 1); ctx.drawImage(pinoDeitado, 0, 0); ctx.restore(); }
      else ctx.drawImage(pinoDeitado, px, py);
    }
  } });
  usoAcao(a, x, base, 13, () => {
    if (k() < 1) return false;                                     // ainda caindo ou voltando
    PINOS.caidos = !PINOS.caidos; PINOS.t = relogio;
    viraPara(jog, x - jog.x, base - 6 - jog.y);
    if (PINOS.caidos) distrair('pinos', x, base + 10, 3, 0.15);    // o barulho dos pinos: distração curta
    return true;
  });
  a.usaveis[a.usaveis.length - 1].zona[3] = base + 26;            // alcança os pinos caídos também por baixo deles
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
  const rajada = (1.2 + 0.8 * Math.sin(t * 0.45) + 0.5 * Math.sin(t * 1.3)) * (area.coberta ? 1 : 1 + 0.9 * precip()); // mais vento com chuva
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
  // Cercas baixas da praça, desenhadas no chão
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
  cercas(a.chao.getContext('2d'));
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
  // Viajante colecionadora: lugar PROVISÓRIO (na grama, perto da placa dos Jabutis), parada e olhando a Lalai
  // quando ela chega perto. O lugar e a rotina dela entram junto com o projeto da missão dos jabutis.
  a.npcs.push({ tipo: 'viajante', x: 172, y: 200, sprites: SPR_VIAJANTE, olhaJogadora: true, dir: 'baixo', esquerda: false,
    andando: false, anim: 0, ox: VIAJANTE_OX, oy: VIAJANTE_OY, rx: 8, hw: 7, sprSent: SPR_VIAJANTE_SENT, sprCorre: SPR_VIAJANTE_CORRE,
    area: 'praca', livres: [], vel: 20 });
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
    // Cordas vermelhas da fila
    const cordasFila = g => { for (const x of [296, 344]) { g.fillStyle = C.out; g.fillRect(x - 1, 161, 3, 92); g.fillStyle = '#b02a30'; g.fillRect(x, 161, 1, 92); } };
    cordasFila(g);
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
  if (jog.carrega) return SPR_CARREGA[jog.dir][jog.andando ? PASSOS[Math.floor(jog.anim * 8) % 4] : 0];
  if (jog.aponta && jog.apontaDir && SPR_APONTA[jog.apontaDir]) return SPR_APONTA[jog.apontaDir]; // apontando com um braço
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
    const laterais = g => {
      const cercaV = (x, y0, y1) => {
        g.fillStyle = C.woodD; g.fillRect(x - 3, y0, 6, y1 - y0); g.fillStyle = C.wood; g.fillRect(x - 2, y0, 4, y1 - y0);
        for (let y = y0; y < y1; y += 16) { g.fillStyle = C.out; g.fillRect(x - 5, y, 10, 9); g.fillStyle = C.woodL; g.fillRect(x - 4, y + 1, 8, 3); g.fillStyle = C.wood; g.fillRect(x - 4, y + 4, 8, 4); }
      };
      cercaV(150, 150, 318); cercaV(470, 150, 206); cercaV(470, 238, 318); // abertura do cercado no lado leste
    };
    laterais(g);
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
  // Laguinho: perto da margem, o A joga uma pedrinha na água (de qualquer lado)
  a.usoLivre = (x, y) => {
    const ex = (x - LAGO.cx) / (LAGO.rx + 24), ey = (y - LAGO.cy) / (LAGO.ry + 22);
    return ex * ex + ey * ey <= 1 ? { acao: jogarPedra, cx: x, fy: y } : null;
  };
  // Na água: reflexos automáticos (a Lalai e os jabutis aparecem de ponta-cabeça a partir dos pés, ondulando,
  // só onde a imagem cai dentro da água) e as ondinhas das pedras
  a.sobreChao = t => {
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
  // De dia, borboletas voando sobre o jardim e o laguinho; somem à noite e com chuva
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
// Com chuva, cada jabuti vai para a frente de uma das casinhas e se encolhe no casco até o tempo abrir
const ABRIGOS = [[306, 198], [330, 198], [386, 198], [410, 198], [358, 204]];
function atualizarJabuti(n, dt) {
  if (n.voltando) return;                 // voltando para o cercado: anda reto, sem se encolher (rotinaJabutisVoltando)
  if (n.parado) { n.andando = false; n.escondido = 0; return; } // posto no chão durante a missão: espera ali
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
  // Nos pontos de sentar, x/y é o próprio assento. `movel` é a colisão da peça, que ele atravessa
  // enquanto vai sentar e enquanto sai dali — sem isso, o andar por eixos nunca dá a volta no toco e ele
  // fica contornando a peça para sempre, parado ao lado dela. `ordem` é a ordem de desenho sentado: de
  // costas no tronco ela fica atrás da madeira, para o tronco cobrir as pernas.
  { x: 280, y: 250, acao: 'sentar', dir: 'lado', esq: false, movel: [273, 250, 287, 256], ordem: 256.5, durMin: 4, durMax: 8 }, // toco esquerdo
  { x: 380, y: 250, acao: 'sentar', dir: 'lado', esq: true, movel: [373, 250, 387, 256], ordem: 256.5, durMin: 4, durMax: 8 },  // toco direito
  { x: 330, y: 282, acao: 'sentar', dir: 'cima', esq: false, movel: [310, 279, 350, 286], ordem: 286.5, durMin: 5, durMax: 10 }, // tronco
  { x: 296, y: 258, acao: 'maos', dir: 'lado', esq: false, durMin: 3, durMax: 6 },      // esquentar maos lado esq
  { x: 364, y: 258, acao: 'maos', dir: 'lado', esq: true, durMin: 3, durMax: 6 },       // esquentar maos lado dir
  { x: 200, y: 230, acao: 'parar', dir: 'baixo', esq: false, durMin: 2, durMax: 5 },    // passear perto da iurta
  { x: 440, y: 220, acao: 'parar', dir: 'lado', esq: true, durMin: 2, durMax: 4 },      // perto da tenda remendos
  { x: 500, y: 300, acao: 'parar', dir: 'lado', esq: false, durMin: 2, durMax: 4 },     // perto da carroça
  { x: 160, y: 260, acao: 'parar', dir: 'lado', esq: false, durMin: 1, durMax: 3 },     // passear ao sul
  { x: 330, y: 200, acao: 'parar', dir: 'cima', esq: false, durMin: 2, durMax: 4 },     // olhando as tendas
];
// Um ponto de parada está tomado se alguém já está nele OU já está indo para ele (pedido do usuário, 2026-12-11: no
// picadeiro o gêmeo e a Viajante escolhiam o mesmo lugar, se trombavam e ficavam presos alguns segundos)
function destinoDe(o) {
  if (o === VIAJANTE_NPC) return VIAJ_LIVRE.alvo;
  if (o === BOBINSKY_NPC) return o.passeio;
  return o === GEMEO_NPC && o.estado === 'andando' ? o.alvo : null;
}
function pontoTomado(n, p, gente) {
  return gente.some(o => {
    if (o === n) return false;
    if (Math.hypot(o.x - p.x, o.y - p.y) < 18) return true;
    const t = destinoDe(o);
    return !!(t && Math.hypot(t.x - p.x, t.y - p.y) < 18);
  });
}
// Quando dois que estão andando se trombam, um dá passagem: sai um pouco para o lado do caminho do outro e espera.
// Quem cede: a Viajante para o gêmeo, o gêmeo para o Bobinsky verdadeiro (os outros cedem para todos)
const prioridadeAndar = o => o === BOBINSKY_NPC ? 3 : o === GEMEO_NPC ? 2 : o === VIAJANTE_NPC ? 1 : 0;
function darPassagem(n, dt) {
  const o = n.cedeA; n.cede -= dt; n.progT = 0;
  const alvo = o.trilha && o.trilha[o.trilhaI];
  let mx = alvo ? alvo[0] - o.x : n.x - o.x, my = alvo ? alvo[1] - o.y : n.y - o.y;
  const md = Math.hypot(mx, my) || 1; mx /= md; my /= md;
  const lado = (-my * (n.x - o.x) + mx * (n.y - o.y)) >= 0 ? 1 : -1;            // fica do lado onde já está
  const px = -my * lado, py = mx * lado, passo = n.vel * dt * 0.8;
  const nx = n.x + px * passo, ny = n.y + py * passo;
  const longe = Math.abs(-my * (n.x - o.x) + mx * (n.y - o.y)) > 16;              // já saiu da frente: só espera
  if (!longe && gemeoLivre(n, nx, ny)) { n.x = nx; n.y = ny; n.andando = true; n.anim += dt; }
  else n.andando = false;
  viraPara(n, o.x - n.x, o.y - n.y);
  if (n.cede <= 0) { n.cedeA = null; n.contornaDe = null; }
}
// Quem está fechando a passagem no ponto (x, y), se for outra pessoa
function genteNaFrente(n, x, y) {
  const A = AREAS[n.area || 'tendas'];
  return A.npcs.find(o => o !== n && x - 6 < o.x + (o.hw || 6) && x + 6 > o.x - (o.hw || 6) && y - 5 < o.y && y > o.y - 5) || null;
}
function gemeoLivre(n, x, y) {
  const A = AREAS[n.area || 'tendas'];
  const [lx0, ly0, lx1, ly1] = A.limites;
  if (A.nivel && A.nivel(x, y) !== 0) return false;   // no picadeiro ele fica no chão, fora das arquibancadas
  if (x < lx0 + 10 || x > lx1 - 10 || y < ly0 + 10 || y > ly1 - 10) return false;
  const hw = 6, b0 = x - hw, b1 = y - 5, b2 = x + hw, b3 = y;
  const cruza = (c0, c1, c2, c3) => b0 < c2 && b2 > c0 && b1 < c3 && b3 > c1;
  // n.livres: móveis que ele pode atravessar agora (o assento de onde sai e o assento aonde vai)
  const livres = n.livres;
  for (const c of A.colisoes) {
    if (livres.length && livres.some(m => c[0] === m[0] && c[1] === m[1] && c[2] === m[2] && c[3] === m[3])) continue;
    if (cruza(c[0], c[1], c[2], c[3])) return false;
  }
  for (const o of A.npcs) {
    if (o === n || !cruza(o.x - (o.hw || 6), o.y - 5, o.x + (o.hw || 6), o.y)) continue;
    // já estão um em cima do outro (ex.: os dois entraram na área pelo mesmo ponto): o passo que os AFASTA vale,
    // senão nenhum dos dois consegue sair do lugar nunca mais
    const juntos = Math.abs(o.x - n.x) < (o.hw || 6) + hw && Math.abs(o.y - n.y) < 5;
    if (!(juntos && Math.hypot(x - o.x, y - o.y) > Math.hypot(n.x - o.x, n.y - o.y))) return false;
  }
  if (A === area && !corte && cruza(jog.x - 5, jog.y - 4, jog.x + 5, jog.y)) return false;
  return true;
}
// ---- Caminhos dos NPCs (gêmeo, Bobinsky, Viajante, Robsons voltando): busca A* numa grade de 6 px, desviando do
// cenário (colisões, limites, arquibancadas). Só atravessam o que estiver em n.livres (o assento onde vão sentar).
// Quem anda (Lalai, jabutis, outros NPCs) não entra no cálculo; no caminho, se alguém fecha a passagem, o NPC espera
// um instante, dá um passo de lado e, se continuar preso, refaz o caminho contando quem está ali como obstáculo.
const GRADE = 6, GRADE_C = Math.ceil(W / GRADE) + 1, GRADE_L = Math.ceil(H / GRADE) + 1;
function cenarioLivre(n, A, x, y, comGente) {
  const [lx0, ly0, lx1, ly1] = A.limites;
  if (A.nivel && A.nivel(x, y) !== 0) return false;
  if (x < lx0 + 10 || x > lx1 - 10 || y < ly0 + 10 || y > ly1 - 10) return false;
  const b0 = x - 6, b1 = y - 5, b2 = x + 6, b3 = y;
  const cruza = (c0, c1, c2, c3) => b0 < c2 && b2 > c0 && b1 < c3 && b3 > c1;
  const livres = n.livres || [];
  for (const c of A.colisoes) {
    if (livres.length && livres.some(m => c[0] === m[0] && c[1] === m[1] && c[2] === m[2] && c[3] === m[3])) continue;
    if (cruza(c[0] - 1, c[1] - 1, c[2] + 1, c[3] + 1)) return false;   // 1 px de folga para não raspar nas quinas
  }
  if (comGente) {
    for (const o of A.npcs) if (o !== n && cruza(o.x - (o.hw || 6) - 3, o.y - 8, o.x + (o.hw || 6) + 3, o.y + 3)) return false;
    if (A === area && !corte && cruza(jog.x - 8, jog.y - 7, jog.x + 8, jog.y + 3)) return false;
  }
  return true;
}
const VIZ = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
// ok(x, y): o personagem cabe ali. Devolve a lista de pontos até (x1, y1) — ou até o lugar livre mais perto dele,
// se o destino estiver dentro de alguma coisa — ou null se não houver caminho.
function acharCaminho(ok, x0, y0, x1, y1) {
  const N = GRADE_C * GRADE_L, est = new Int8Array(N);
  const livreC = (cx, cy) => {
    if (cx < 0 || cy < 0 || cx >= GRADE_C || cy >= GRADE_L) return false;
    const i = cy * GRADE_C + cx; if (!est[i]) est[i] = ok(cx * GRADE, cy * GRADE) ? 1 : 2;
    return est[i] === 1;
  };
  const s = [Math.round(x0 / GRADE), Math.round(y0 / GRADE)];
  let g = [Math.round(x1 / GRADE), Math.round(y1 / GRADE)];
  const alvoLivre = ok(x1, y1);
  if (!livreC(g[0], g[1])) {
    let melhor = null, dm = Infinity;
    for (let r = 1; r <= 6 && !melhor; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !livreC(g[0] + dx, g[1] + dy)) continue;
      const d = Math.hypot(dx, dy); if (d < dm) { dm = d; melhor = [g[0] + dx, g[1] + dy]; }
    }
    if (!melhor) return null;
    g = melhor;
  }
  const si = s[1] * GRADE_C + s[0], gi = g[1] * GRADE_C + g[0];
  const custo = new Float32Array(N).fill(Infinity), de = new Int32Array(N).fill(-1), fechado = new Uint8Array(N);
  const h = i => Math.hypot(i % GRADE_C - g[0], ((i / GRADE_C) | 0) - g[1]);
  const heap = [];
  const pus = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const tira = () => { const top = heap[0], ult = heap.pop(); if (heap.length) { heap[0] = ult; let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let m = k; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top[1]; };
  custo[si] = 0; pus(h(si), si);
  let voltas = 0;
  while (heap.length && voltas++ < 9000) {
    const i = tira(); if (fechado[i]) continue; fechado[i] = 1;
    if (i === gi) break;
    const cx = i % GRADE_C, cy = (i / GRADE_C) | 0;
    for (const [dx, dy, k] of VIZ) {
      const nx = cx + dx, ny = cy + dy; if (!livreC(nx, ny)) continue;
      if (dx && dy && (!livreC(cx + dx, cy) || !livreC(cx, cy + dy))) continue;
      const j = ny * GRADE_C + nx, cc = custo[i] + k;
      if (cc < custo[j]) { custo[j] = cc; de[j] = i; pus(cc + h(j), j); }
    }
  }
  if (gi !== si && de[gi] < 0) return null;
  const celulas = []; for (let i = gi; i !== -1 && i !== si; i = de[i]) celulas.push(i);
  celulas.reverse();
  const pts = celulas.map(i => [(i % GRADE_C) * GRADE, ((i / GRADE_C) | 0) * GRADE]);
  if (alvoLivre) { if (pts.length) pts[pts.length - 1] = [x1, y1]; else pts.push([x1, y1]); }
  else if (!pts.length) pts.push([g[0] * GRADE, g[1] * GRADE]);
  // alisa: de cada ponto vai direto ao mais distante que ainda dá para ver em linha reta
  const reta = (ax, ay, bx, by) => { const k = Math.ceil(Math.hypot(bx - ax, by - ay) / 2); for (let t = 1; t <= k; t++) if (!ok(ax + (bx - ax) * t / k, ay + (by - ay) * t / k)) return false; return true; };
  const saida = []; let ax = x0, ay = y0, i = 0;
  while (i < pts.length) {
    let j = i;
    for (let q = i + 1; q < pts.length; q++) { if (reta(ax, ay, pts[q][0], pts[q][1])) j = q; else break; }
    saida.push(pts[j]); [ax, ay] = pts[j]; i = j + 1;
  }
  return saida;
}
// Anda até (x, y) pelo caminho calculado (refeito quando o destino muda); devolve true ao chegar.
// Contra o "andar infinito": o que conta é chegar MAIS PERTO do destino. Se em 1,2 s a menor distância não diminuiu
// (empurrando, dando passo de lado para lá e para cá...), refaz o caminho contando quem está no meio; depois de 3
// tentativas sem melhora, desiste e para onde está (devolve true, como se tivesse chegado).
function andarPara(n, x, y, dt) {
  const A = AREAS[n.area || 'tendas'];
  if (!n.trilha || n.trilhaX !== x || n.trilhaY !== y || n.trilhaA !== A) {
    n.trilha = acharCaminho((px, py) => cenarioLivre(n, A, px, py, false), n.x, n.y, x, y) || [[x, y]];
    n.trilhaX = x; n.trilhaY = y; n.trilhaA = A; n.trilhaI = 0; n.preso = 0; n.contorna = 0; n.refez = 0;
    n.progD = Infinity; n.progI = 0; n.progT = 0;
  }
  const pt = n.trilha[n.trilhaI];
  if (!pt) { n.trilha = null; return true; }
  const dx = pt[0] - n.x, dy = pt[1] - n.y, d = Math.hypot(dx, dy);
  // avanço pela trilha: passou para o ponto seguinte, ou chegou mais perto do ponto atual
  if (n.trilhaI !== n.progI || d < n.progD - 2) { n.progI = n.trilhaI; n.progD = d; n.progT = 0; }
  else if ((n.progT += dt) > 1.2) {
    n.refez = (n.refez || 0) + 1;
    if (n.refez > 3) { n.trilha = null; n.andando = false; return true; }   // desiste: fica onde está
    const novo = acharCaminho((px, py) => cenarioLivre(n, A, px, py, true), n.x, n.y, x, y);
    if (novo) { n.trilha = novo; n.trilhaI = 0; }
    n.contorna = -(n.contorna || 1); n.progI = -1; n.progD = Infinity; n.progT = 0;
    return false;
  }
  if (d < 1.5) { n.trilhaI++; if (n.trilhaI >= n.trilha.length) { n.trilha = null; return true; } return false; }
  if (n.cede > 0 && n.cedeA) { darPassagem(n, dt); return false; }
  const passo = Math.min(d, n.vel * dt), x0 = n.x, y0 = n.y;
  if (gemeoLivre(n, n.x + dx / d * passo, n.y + dy / d * passo)) { n.x += dx / d * passo; n.y += dy / d * passo; n.contornaDe = null; }
  else if ((n.preso || 0) > 0.25) {                      // alguém parado na frente: passo de lado
    const o = genteNaFrente(n, n.x + dx / d * passo, n.y + dy / d * passo);
    if (o && o.trilha && prioridadeAndar(n) < prioridadeAndar(o) && !(o.cede > 0)) { n.cede = 0.9; n.cedeA = o; n.preso = 0; return false; }
    if (o && n.contornaDe !== o) { n.contornaDe = o; n.contorna = (-dy * (o.x - n.x) + dx * (o.y - n.y)) > 0 ? -1 : 1; }  // uma vez por trombada
    const lado = n.contorna || (n.contorna = Math.random() < 0.5 ? 1 : -1);
    const sx = -dy / d * lado * passo, sy = dx / d * lado * passo;
    if (gemeoLivre(n, n.x + sx, n.y + sy)) { n.x += sx; n.y += sy; } else n.contorna = -lado;
  }
  const andou = Math.abs(n.x - x0) + Math.abs(n.y - y0) > 0.01;
  if (!andou) n.preso = (n.preso || 0) + dt; else n.preso = 0;   // (só decide quando dar o passo de lado)
  n.andando = andou; if (andou) n.anim += dt;
  viraPara(n, dx, dy);
  return false;
}
function atualizarGemeo(n, dt) {
  // Larga a licença de atravessar um móvel assim que sai de cima dele (a do destino atual continua valendo)
  if (n.livres.length) {
    const indo = n.alvo && n.alvo.movel;
    n.livres = n.livres.filter(m => m === indo || (n.x - 6 < m[2] && n.x + 6 > m[0] && n.y - 5 < m[3] && n.y > m[1]));
  }
  if (n.estado === 'parado' || n.estado === 'sentado' || n.estado === 'maos') {
    n.espera -= dt;
    if (n.espera <= 0) {
      // Escolhe um novo ponto de interesse: diferente do atual e sem ninguém já ocupando (o pescador
      // senta no tronco ao entardecer, então o Gêmeo procura outro lugar nessas horas)
      let p, tentativas = 0;
      const pontos = n.pontos || GEMEO_PONTOS, gente = AREAS[n.area || 'tendas'].npcs;
      do { p = pontos[Math.floor(Math.random() * pontos.length)]; tentativas++; }
      while (tentativas < 10 && ((n.alvo && p.x === n.alvo.x && p.y === n.alvo.y)
        || pontoTomado(n, p, gente)
        || (n.ignoraJabutis && gente.some(o => o.tipo === 'jabuti' && Math.hypot(o.x - p.x, o.y - p.y) < 40))));
      n.ordem = undefined;                                        // levanta: volta a ser desenhado pelos pés
      n.livres = [];
      if (n.alvo && n.alvo.movel) n.livres.push(n.alvo.movel);     // sai de cima do assento atual
      if (p.movel) n.livres.push(p.movel);                         // e pode entrar no próximo
      n.contorna = 0;                                              // lado de contornar obstáculo: sorteia de novo
      n.alvo = p;
      n.estado = 'andando';
      n.pose = null;
      n.andando = true;
    }
    return;
  }
  // Estado 'andando': vai até o ponto de interesse
  if (!n.alvo) { n.estado = 'parado'; n.espera = 1; n.andando = false; return; }
  if (andarPara(n, n.alvo.x, n.alvo.y, dt)) {
    // Chegou ao destino
    n.andando = false;
    n.dir = n.alvo.dir; n.esquerda = n.alvo.esq;
    n.espera = n.alvo.durMin + Math.random() * (n.alvo.durMax - n.alvo.durMin);
    if (n.alvo.acao === 'sentar') { n.estado = 'sentado'; n.pose = 'sentada'; n.ordem = n.alvo.ordem; }
    else if (n.alvo.acao === 'maos') { n.estado = 'maos'; n.pose = 'maos'; }
    else { n.estado = 'parado'; n.pose = null; }
    return;
  }
}

// ---- Rotina do dia do Gêmeo (decisão do usuário, 2026-12-02): de manhã ele cuida dos jabutis, à tarde anda pelo
// mapa, no fim da tarde (18h) fica no picadeiro e das 21h às 7h dorme (pedido do usuário, 2026-12-03): entra na
// tenda listrada azul das tendas e some porta adentro, como o pescador na de remendos; de manhã sai pela mesma
// cortina. (A tenda listrada foi confirmada pelo usuário em 2026-12-03.) Como o pescador, ele
// atravessa as áreas andando de verdade, sempre passando pela praça, e a rotina roda mesmo com a Lalai longe.
const GEMEO_HORA = h => (h >= 7 && h < 12) ? 'jabutis' : (h >= 12 && h < 18) ? 'passeio' : (h >= 18 && h < 21) ? 'picadeiro' : 'dormir';
const GEMEO_PORTA = [90, 178];                                   // cortina da tenda listrada azul (tendas)
const GEMEO_ATE_PORTA = [[70, 214], [90, 196], GEMEO_PORTA];
const POSTO_JABUTIS = { x: 430, y: 238, acao: 'parar', dir: 'lado', esq: true, durMin: 3, durMax: 3 }; // ponta direita do cercado, perto da pedra
const PONTOS_GEMEO = {
  tendas: GEMEO_PONTOS,
  // de manhã ele fica parado num posto só, observando os jabutis (pedido do usuário, 2026-12-06): assim se sabe
  // sempre onde ele está, a Lalai tem espaço para ficar na frente dele e o Bobinsky, ao lado
  jabutis: [POSTO_JABUTIS],
  praca: [
    { x: 200, y: 236, acao: 'parar', dir: 'baixo', esq: false, durMin: 2, durMax: 5 },
    { x: 440, y: 236, acao: 'parar', dir: 'baixo', esq: false, durMin: 2, durMax: 5 },
    { x: 280, y: 252, acao: 'parar', dir: 'lado', esq: false, durMin: 2, durMax: 4 },
    { x: 360, y: 252, acao: 'parar', dir: 'lado', esq: true, durMin: 2, durMax: 4 },
    { x: 262, y: 130, acao: 'parar', dir: 'cima', esq: false, durMin: 2, durMax: 4 },   // olhando a lona grande
    { x: 380, y: 130, acao: 'parar', dir: 'cima', esq: false, durMin: 2, durMax: 4 }
  ],
  // no picadeiro, no chão do picadeiro e de frente para a plateia (mestre de picadeiro)
  picadeiro: [
    { x: 320, y: 226, acao: 'parar', dir: 'baixo', esq: false, durMin: 4, durMax: 8 },
    { x: 250, y: 262, acao: 'parar', dir: 'baixo', esq: false, durMin: 2, durMax: 5 },
    { x: 392, y: 262, acao: 'parar', dir: 'baixo', esq: false, durMin: 2, durMax: 5 },
    { x: 320, y: 268, acao: 'parar', dir: 'baixo', esq: false, durMin: 3, durMax: 6 },
    { x: 200, y: 220, acao: 'parar', dir: 'lado', esq: false, durMin: 2, durMax: 4 },
    { x: 440, y: 236, acao: 'parar', dir: 'lado', esq: true, durMin: 2, durMax: 4 }
  ]
};
// À tarde, de passeio, ele anda pelo cercado como antes: cocho, casinhas, beira do laguinho
PONTOS_GEMEO.jabutisPasseio = [
  { x: 420, y: 276, acao: 'parar', dir: 'baixo', esq: false, durMin: 3, durMax: 6 },
  { x: 318, y: 196, acao: 'parar', dir: 'cima', esq: false, durMin: 2, durMax: 5 },
  { x: 398, y: 196, acao: 'parar', dir: 'cima', esq: false, durMin: 2, durMax: 5 },
  { x: 230, y: 274, acao: 'parar', dir: 'cima', esq: false, durMin: 3, durMax: 6 },
  { x: 300, y: 240, acao: 'parar', dir: 'lado', esq: true, durMin: 2, durMax: 5 },
  { x: 360, y: 300, acao: 'parar', dir: 'baixo', esq: false, durMin: 2, durMax: 4 },
  { x: 200, y: 186, acao: 'parar', dir: 'baixo', esq: false, durMin: 2, durMax: 4 }
].concat([{ x: 540, y: 222, acao: 'parar', dir: 'lado', esq: true, durMin: 2, durMax: 4 }]);
// Caminhos até a saída de cada área (todo trecho sobre chão livre) e onde ele aparece na área seguinte
const GEMEO_CAMINHO = {
  // (o último ponto de cada caminho fica dentro da margem de 10 px que ele respeita nas bordas da área)
  'jabutis>praca': [[460, 222], [500, 222], [620, 222]],          // sai do cercado pela abertura do lado leste
  'praca>jabutis': [[200, 236], [60, 222], [20, 222]],
  'praca>tendas': [[440, 236], [600, 222], [620, 222]],
  'tendas>praca': [[200, 230], [120, 222], [20, 222]],
  'praca>picadeiro': [[296, 236], [296, 130], [320, 108]],         // pelo lado do mastro, sem passar por ele
  'picadeiro>praca': [[320, 300], [320, 344]]
};
const GEMEO_CHEGA = {
  'praca>jabutis': [606, 222], 'jabutis>praca': [40, 222], 'praca>tendas': [30, 222], 'tendas>praca': [600, 222],
  'praca>picadeiro': [320, 338], 'picadeiro>praca': [320, 112]
};
const GEMEO_PASSEIO = ['praca', 'tendas', 'jabutis', 'picadeiro'];
function gemeoRota(de, para) {
  if (de === null) { // acordando: sai pela cortina da tenda e segue das tendas
    const sai = [{ aparece: 'tendas', em: GEMEO_PORTA }, { pts: [[90, 196], [70, 214]] }];
    return para === 'tendas' ? sai : sai.concat(gemeoRota('tendas', para));
  }
  const saltos = de === para ? [] : (de === 'praca' || para === 'praca') ? [[de, para]] : [[de, 'praca'], ['praca', para]];
  const pernas = [];
  for (const [a, b] of saltos) pernas.push({ pts: GEMEO_CAMINHO[a + '>' + b] }, { troca: b, em: GEMEO_CHEGA[a + '>' + b] });
  if (para === 'jabutis') pernas.push({ pts: [[500, 222], [456, 222]] }); // entra no cercado pela abertura do lado leste
  return pernas;
}
function gemeoPontosDe(atividade, areaId) {
  if (atividade === 'passeio') return areaId === 'jabutis' ? PONTOS_GEMEO.jabutisPasseio : PONTOS_GEMEO[areaId];
  return PONTOS_GEMEO[areaId];
}
function gemeoComeca(n, atividade) { // já está na área certa: começa a atividade dali
  n.atividade = atividade;
  n.ignoraJabutis = (atividade === 'jabutis');  // não trava nos jabutis quando cuida deles
  if (atividade === 'dormir') { n.pontos = null; n.estado = 'dormindo'; n.andando = false; n.pose = null; n.alvo = null; return; }
  n.pontos = gemeoPontosDe(atividade, n.area);
  n.estado = 'parado'; n.espera = 0.5; n.alvo = null; n.livres = []; n.andando = false; n.pose = null; n.ordem = undefined;
  n.passeioT = 35 + Math.random() * 30; // no passeio, troca de área a cada 35–65 s (1,5 a 2,5 h do relógio do circo)
}
function gemeoParte(n, areaId, atividade) {
  const dormir = atividade === 'dormir';
  if (dormir && n.area === null) { gemeoComeca(n, atividade); return; }
  if (!dormir && areaId === n.area) { gemeoComeca(n, atividade); return; }
  if (n.estado === 'sentado' && n.alvo) { n.livres = n.alvo.movel ? [n.alvo.movel] : []; } // levanta do assento
  n.ordem = undefined; n.pose = null; n.estado = 'viajando'; n.alvo = null; n.preso = 0;
  n.rota = dormir ? (n.area === 'tendas' ? [] : gemeoRota(n.area, 'tendas')).concat([{ pts: GEMEO_ATE_PORTA }, { some: true }])
                  : gemeoRota(n.area, areaId);
  n.perna = 0; n.ponto = 0; n.destino = atividade;
}
// Anda até um ponto desviando dos obstáculos (como no atualizarGemeo); se empacar, passa para o ponto
function gemeoAnda(n, pt, dt) { return andarPara(n, pt[0], pt[1], dt); }
function rotinaGemeo(n, dt) {
  if (!n) return;
  if (n.conversa) { n.andando = false; n.anim = 0; return; } // conversando com a Lalai: fica parado
  if (n.noPortao) return;                                     // no arco da entrada, esperando a despedida (ver gemeoNoPortao)
  const quer = GEMEO_HORA(tempo.hora);
  if (!n.rota) {
    if (quer !== n.atividade) {
      const destino = quer === 'passeio' ? GEMEO_PASSEIO[Math.floor(Math.random() * GEMEO_PASSEIO.length)] : quer === 'dormir' ? 'tendas' : quer;
      gemeoParte(n, destino, quer);
    } else if (quer === 'passeio') {
      n.passeioT -= dt;
      if (n.passeioT <= 0 && n.estado !== 'andando') {
        const outras = GEMEO_PASSEIO.filter(id => id !== n.area);
        gemeoParte(n, outras[Math.floor(Math.random() * outras.length)], 'passeio');
      }
    }
  }
  if (n.rota) {
    const perna = n.rota[n.perna];
    if (!perna) { n.rota = null; gemeoComeca(n, n.destino); return; }
    if (perna.troca || perna.aparece) { const id = perna.troca || perna.aparece; pescadorNaArea(n, id); n.area = id; n.x = perna.em[0]; n.y = perna.em[1]; n.perna++; n.ponto = 0; n.livres = []; return; }
    if (perna.some) { pescadorNaArea(n, null); n.area = null; n.andando = false; n.perna++; n.ponto = 0; return; } // entrou na tenda
    const pt = perna.pts[n.ponto];
    if (!pt) { n.perna++; n.ponto = 0; return; }
    if (gemeoAnda(n, pt, dt)) n.ponto++;
    return;
  }
  if (n.atividade === 'dormir') return; // dormindo dentro da tenda
  if (n.atividade === 'jabutis' && n.area === 'jabutis' && Math.hypot(n.x - POSTO_JABUTIS.x, n.y - POSTO_JABUTIS.y) < 2) {
    // no posto: parado, de vez em quando vira para o Robson mais perto
    n.andando = false; n.estado = 'parado'; n.pose = null; n.gesto = null;
    n.olharT = (n.olharT || 0) - dt;
    if (n.olharT <= 0) {
      n.olharT = 1.5 + Math.random() * 2.5;
      let j = null, dm = Infinity;
      for (const o of AREAS.jabutis.npcs) if (o.tipo === 'jabuti') { const d = Math.hypot(o.x - n.x, o.y - n.y); if (d < dm) { dm = d; j = o; } }
      if (j) viraPara(n, j.x - n.x, j.y - n.y);
    }
    return;
  }
  atualizarGemeo(n, dt);
}
function gemeoColoca(n, atividade, areaPasseio) { // põe o Gêmeo direto no lugar da atividade (início do jogo e testes)
  if (atividade === 'dormir') { pescadorNaArea(n, null); n.area = null; n.rota = null; gemeoComeca(n, 'dormir'); return; }
  const areaId = atividade === 'passeio' ? (areaPasseio || 'praca') : atividade;
  pescadorNaArea(n, areaId); n.area = areaId; n.rota = null;
  const p = gemeoPontosDe(atividade, areaId)[0];
  n.x = p.x; n.y = p.y; n.dir = p.dir; n.esquerda = p.esq;
  gemeoComeca(n, atividade);
}

// ---------------------------------------------------------------- TENDAS (a leste da praça)
// Tendas dos habitantes, cada uma num estilo (origens variadas), em volta de um espaço de convivência com
// fogueira, troncos, mesa comprida e varal. Moradores entram depois, com visual e falas definidos.
function criarTendas() {
  const a = novaArea('tendas', 'Tendas', [8, 100, 632, 340]);
  // O último caminho sobe da roda da fogueira até o portão do norte, que leva ao rio
  const CAM = [[0, 222, 250, 222], [170, 222, 90, 172], [270, 214, 250, 166], [390, 214, 410, 172], [440, 236, 560, 172], [332, 100, 330, 212]];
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
    desenharPalicada(g, 0, 312); desenharPalicada(g, 352, 640); // o vão do portão que leva ao rio
    g.fillStyle = 'rgba(20,8,10,0.45)';
    for (const [x, y, rx] of [[90, 170, 50], [250, 162, 56], [410, 170, 50], [560, 170, 50], [520, 331, 52], [250, 319, 34]]) { g.beginPath(); g.ellipse(x, y, rx, 6, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = 'rgba(20,8,10,0.35)'; g.beginPath(); g.ellipse(330, 246, 26, 9, 0, 0, Math.PI * 2); g.fill(); // chão chamuscado
  }
  poe(a, fazerTenda('listras', [58, 90, 154]), 90, 170, [44, 136, 136, 168]);
  poe(a, iurta, 250, 162, [198, 128, 302, 162]);
  poe(a, fazerTenda('remendos', [200, 144, 42]), 410, 170, [364, 136, 456, 168]);
  poe(a, fazerTenda('estrelas', [92, 52, 128]), 560, 170, [514, 136, 606, 168]);
  poe(a, fazerCarroca([58, 110, 70]), 520, 330, [472, 304, 568, 330]); // carroça-casa
  // Dormir: na porta de qualquer uma das quatro tendas o A abre a moldura para escolher a hora de acordar
  for (const [x, y] of [[90, 176], [250, 170], [410, 176], [560, 176]]) usoAcao(a, x, y, 14, abrirEscolhaHora);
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
  // Bolo em cima da mesa: mesma fala de antes, só a imagem muda (desenhada por código, sem PNG)
  usoAcao(a, 278, 305, 5, () => {
    DialogoCirco.iniciar([
      { fala: 'lalai', texto: 'Bolo? Parece ótimo... mas ainda estou me recuperando da última vez.' }
    ], { posicao: posicaoDe });
  });
  // Sentar em volta da fogueira (virada para o fogo) e à mesa (virada para a mesa)
  uso(a, 'sentada', 'cima', false, 330, 286, 1, 20, 12);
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
  a.npcs.push({ tipo: 'gemeo', x: 360, y: 230, sprites: SPR_GEMEO, sprSent: SPR_GEMEO_SENT, sprMaos: SPR_GEMEO_MAOS, sprGesto: SPR_GEMEO_GESTO,
    area: 'tendas', atividade: 'tendas', pontos: GEMEO_PONTOS, gesto: null, conversa: false,
    olhaJogadora: false, dir: 'baixo', esquerda: false, andando: false, anim: 0,
    ox: GEMEO_OX + 1, oy: GEMEO_OY + 1, rx: 8, vel: 36,
    estado: 'parado', espera: 1 + Math.random() * 2, alvo: null, pose: null, livres: [] });
  poe(a, poste, 308, 114, [305, 111, 311, 114]); poe(a, poste, 356, 114, [353, 111, 359, 114]); // batentes do portão
  a.saidas = [
    { nome: 'Praça central', zona: [-60, 188, 10, 252], destino: 'praca', chegada: [596, 222, 'lado', true] },
    { nome: 'Deck de pesca', zona: [312, 0, 352, 102], destino: 'deck', chegada: [332, 330, 'cima'] }
  ];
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
// Pórtico do trapézio de treino da Trapezista: dois postes com pezinho e uma trave em cima. A barra e as cordas
// são desenhadas a cada quadro (balançam); o colchonete fica pintado no chão. É alto porque a trapezista fica
// pendurada de cabeça para baixo: a barra fica acima da altura de um adulto (uns 50 px do chão).
// Degrau de madeira para alcançar a barra do treino (tampo claro de 4 linhas, frente de 8 = altura do degrau)
const degrauTreino = contorno(pintar(16, 12, (x, y) => {
  if (y <= 3) return y === 0 ? WOODL : dk(WOODL, 0.92);
  if (x === 0 || x === 15 || y === 11) return WOODD;
  return y === 4 ? WOODD : WOOD;
}), C.out);
const porticoTreino = contorno(pintar(52, 76, (x, y) => {
  if (y <= 3) return y === 0 ? WOODL : y === 3 ? WOODD : WOOD;                        // trave
  const poste = x >= 2 && x <= 4 ? x - 2 : x >= 47 && x <= 49 ? x - 47 : -1;
  if (poste >= 0) return poste === 0 ? WOODL : poste === 2 ? WOODD : WOOD;
  if (y >= 73 && (x <= 6 || x >= 45)) return y === 73 ? WOODL : WOODD;                // pezinhos
  return null;
}), C.out);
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
  criarPinos(a);
  poe(a, canhao, 488, 286, [472, 278, 506, 286]); // canhão de estrelas, apontado para o picadeiro
  usoAro(a, 448, 200);
  // Canhão: o A acende o pavio, que solta faíscas e vai queimando até o cano; no fim sai uma fumacinha da boca
  let pavio = -99; const PAVIO = 1.8, FUMACA = 1.4;
  // Acender o canhão é a distração LONGA: a Viajante vira para o estouro e fica olhando a fumaça
  usoAcao(a, 488, 286, 17, () => { if (relogio - pavio < PAVIO + FUMACA) return false; pavio = relogio; distrair('canhao', 488, 278, 14, PAVIO); return true; });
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
    // Escada de corda da plataforma da esquerda até o chão, por onde a Trapezista sobe para o trapézio alto
    for (const lx of [225, 231]) { g.fillStyle = C.out; g.fillRect(lx - 1, 60, 3, 76); g.fillStyle = '#d8ccb0'; g.fillRect(lx, 60, 1, 76); }
    for (let y = 64; y <= 132; y += 5) { g.fillStyle = C.out; g.fillRect(225, y - 1, 7, 3); g.fillStyle = C.woodL; g.fillRect(226, y, 5, 1); }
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
    uso(a, 'sentada', 'cima', false, cx, 152, 1, 5); // sentar de frente para o espelho
    a.luzes.push({ x: cx, y: 98, r: 40, a: 0.3 });
    for (let x = 10; x <= 46; x += 6) a.lampadas.push([cx - 29 + x, 81, 2]); // canto de cima da lâmpada 2x2 do espelho
  }
  poe(a, mesaCostura, 432, 142, [386, 124, 478, 142]);
  poe(a, banquinho, 432, 162, [427, 158, 437, 162]); // lugar vazio de quem costura
  uso(a, 'sentada', 'cima', false, 432, 162, 1, 5);
  poe(a, manequim, 500, 140, [495, 136, 505, 140]);
  poe(a, rolosTecido, 366, 134, [354, 128, 378, 134]);
  poe(a, arara, 70, 222, [34, 214, 106, 222]); poe(a, arara, 70, 302, [34, 294, 106, 302]);
  poe(a, bau, 560, 206, [543, 198, 577, 206]); poe(a, bau, 596, 216, [579, 208, 613, 216]);
  poe(a, caixote, 548, 296, [538, 289, 558, 296]); poe(a, caixote, 570, 302, [560, 295, 580, 302]);
  poe(a, barril, 612, 262, [605, 257, 619, 262]); poe(a, aroSuporte, 604, 170, [598, 166, 610, 170]); usoAro(a, 604, 170);
  novaBola(a, 520, 252); a.limitesBola = [20, 108, 620, 336];
  // Canto de treino da Trapezista: trapézio baixo num pórtico, com colchonete embaixo. Fica nos bastidores (e não
  // no picadeiro) para não tapar a plateia nem ocupar o chão em volta do picadeiro na hora da apresentação.
  // A barra balança de leve sozinha. Com o A, a Lalai sobe no degrau, dá um pulinho e fica pendurada pelas mãos
  // alguns segundos (é criança: não aguenta o peso por muito tempo, os braços tremem e ela solta no colchonete).
  const TREINO = { x: 164, base: 326 };                       // no canto de baixo à esquerda, ao lado da arara
  {
    const g = a.chao.getContext('2d'), x0 = TREINO.x - 19, x1 = TREINO.x + 19, y0 = TREINO.base - 14, y1 = TREINO.base + 12;
    g.fillStyle = 'rgba(20,8,10,0.35)'; g.fillRect(x0 + 1, y1 + 1, x1 - x0 + 1, 2);             // sombrinha no chão
    g.fillStyle = C.out; g.fillRect(x0 - 1, y0 - 1, x1 - x0 + 3, y1 - y0 + 3);
    g.fillStyle = '#3a5a8c'; g.fillRect(x0, y0, x1 - x0 + 1, y1 - y0 - 2);                        // tampo do colchonete
    g.fillStyle = '#5276ac'; g.fillRect(x0, y0, x1 - x0 + 1, 1);
    g.fillStyle = '#28406a'; g.fillRect(x0, y1 - 2, x1 - x0 + 1, 3);                               // espessura, de frente
    g.fillStyle = '#9ab4d8'; for (let x = x0 + 2; x <= x1 - 2; x += 3) { g.fillRect(x, y0 + 1, 1, 1); g.fillRect(x, y1 - 4, 1, 1); } // pesponto
    for (const yy of [y0 + 8, y0 + 16]) { g.fillStyle = '#304e7e'; g.fillRect(x0, yy, x1 - x0 + 1, 1); }       // gomos
  }
  poe(a, porticoTreino, TREINO.x, TREINO.base, [TREINO.x - 26, TREINO.base - 3, TREINO.x - 20, TREINO.base]);
  a.colisoes.push([TREINO.x + 19, TREINO.base - 3, TREINO.x + 25, TREINO.base]);
  const BALANCO = 2.4, TRAVE_Y = TREINO.base - 71, BARRA_Y = TREINO.base - 50, CORDA = BARRA_Y - TRAVE_Y;
  // Degrau no colchonete, um pouco à frente da barra: ela sobe nele, pula para trás e para cima até a barra e,
  // quando solta, cai no colchonete atrás do degrau (embaixo da barra), não em cima dele.
  const DEGRAU_BASE = TREINO.base + 8, DEGRAU_ALT = 10, NO_DEGRAU_Y = DEGRAU_BASE + 1, CAI_Y = TREINO.base - 2;
  poe(a, degrauTreino, TREINO.x, DEGRAU_BASE, [TREINO.x - 7, DEGRAU_BASE - 4, TREINO.x + 7, DEGRAU_BASE]);
  let pend = null, solta = { t: -99, th: 0 };                     // pendurada agora / quando soltou (a barra segue balançando)
  const anguloBarra = t => {
    if (pend && pend.fase === 'pendurada') return pend.th;
    const d = t - solta.t;
    return 0.05 * Math.sin(t * 1.3) + (d >= 0 && d < 12 ? solta.th * Math.exp(-d / 2.5) * Math.cos(d * BALANCO) : 0);
  };
  const barraEm = th => Math.round(BARRA_Y + CORDA * Math.sin(th) * 0.5 - CORDA * (1 - Math.cos(th)));
  const FASES = [['sobe', 0.45], ['pronta', 0.25], ['pulo', 0.3], ['pendurada', 3.2], ['cai', 0.35]];
  const PEND_DUR = 3.2, PEND_CANSADA = 1.0;                       // último segundo pendurada: braços tremendo
  const sombra = (x, y, rx) => { ctx.fillStyle = 'rgba(20,8,10,0.35)'; ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.3, 0, 0, Math.PI * 2); ctx.fill(); };
  // desenha com a sola na linha yPes da tela (sola na linha 30 do quadro normal e na 38 do pendurado)
  const pes = (img, x, yPes) => ctx.drawImage(img, x - LALAI_OX, yPes - (img.height > 36 ? 38 : 30));
  // Pendurada ela é desenhada NA FRENTE da barra (FRENTE_BARRA), com as mãos fechadas por cima da madeira e
  // viradas para a câmera: a mão começa 2 px acima do topo da barra; a sola fica SOLA_PEND abaixo do topo.
  const MAO_TOPO = 2, SOLA_PEND = 38 - MAO_TOPO - 2, FRENTE_BARRA = TREINO.base + 0.5;
  usoAcao(a, TREINO.x, TREINO.base, 18, () => {
    const de = [jog.x, jog.y];
    const ac = { t: 0, fase: 'sobe', k: 0, u: 0, th: 0, fim: false };
    ac.passo = dt => {
      ac.t += dt;
      let tt = ac.t; ac.fase = null;
      for (const [nome, dur] of FASES) { if (tt < dur) { ac.fase = nome; ac.k = tt / dur; ac.u = tt; break; } tt -= dur; }
      jog.dir = 'cima';
      if (!ac.fase) { ac.fim = true; pend = null; jog.x = TREINO.x; jog.y = CAI_Y; return; }
      if (ac.fase === 'sobe') { jog.x = de[0] + (TREINO.x - de[0]) * ac.k; jog.y = de[1] + (NO_DEGRAU_Y - de[1]) * ac.k; }
      else if (ac.fase === 'pronta') { jog.x = TREINO.x; jog.y = NO_DEGRAU_Y; }
      else if (ac.fase === 'pulo') { jog.x = TREINO.x; jog.y = NO_DEGRAU_Y + (FRENTE_BARRA - NO_DEGRAU_Y) * ac.k; }
      else if (ac.fase === 'pendurada') {
        // ela balança as pernas para ir e vir; o balanço vai morrendo e no fim ela só aguenta
        ac.th = 0.16 * Math.sin(ac.u * BALANCO) * Math.exp(-ac.u / 2.5); pend = ac; jog.y = FRENTE_BARRA;
      } else {
        if (pend) { solta = { t: relogio, th: ac.th }; pend = null; }
        jog.y = TREINO.base + (CAI_Y - TREINO.base) * ac.k;
      }
    };
    ac.desenhar = () => {
      const x = TREINO.x, k = ac.k;
      if (ac.fase === 'sobe') {                                    // um passo para cima do degrau
        const alt = DEGRAU_ALT * k * k;
        sombra(Math.round(jog.x), Math.round(jog.y), 5); pes(SPR.cima[k < 0.5 ? 1 : 2], Math.round(jog.x), Math.round(jog.y - alt));
      } else if (ac.fase === 'pronta') {                           // dobra um pouquinho os joelhos antes do pulo
        pes(SPR.cima[0], x, Math.round(NO_DEGRAU_Y - DEGRAU_ALT + Math.sin(Math.PI * k)));
      } else if (ac.fase === 'pulo') {                             // pula com os braços para cima até a barra
        const fim = barraEm(anguloBarra(relogio)) + SOLA_PEND, ini = NO_DEGRAU_Y - DEGRAU_ALT;
        pes(SPR_PENDURADA[0], x, Math.round(ini + (fim - ini) * k - 4 * Math.sin(Math.PI * k)));
      } else if (ac.fase === 'pendurada') {
        const u = ac.u, cansada = u > PEND_DUR - PEND_CANSADA;
        const f = !cansada && u < 2 ? [0, 1, 0, 2][Math.floor(u * 4) % 4] : 0;
        const treme = cansada ? (Math.floor(u * 14) % 2 ? 1 : -1) : 0;
        const escorrega = u > PEND_DUR - 0.4 ? 1 : 0;              // as mãos já escorregando
        sombra(x, Math.round(TREINO.base - 1 + CORDA * Math.sin(ac.th) * 0.5), 4);
        ctx.drawImage(SPR_PENDURADA[f], x - LALAI_OX + treme, barraEm(ac.th) - 2 - MAO_TOPO + escorrega);
      } else if (ac.fase === 'cai') {                              // solta e cai de pé no colchonete
        const ini = barraEm(solta.th) + SOLA_PEND, yPes = Math.round(ini + (CAI_Y - ini) * k * k);
        sombra(x, Math.round(jog.y), 3 + 2 * k);
        pes(k < 0.4 ? SPR_PENDURADA[0] : SPR.cima[1], x, yPes);
      }
    };
    jog.acao = ac; jog.uso = null;
    return true;
  });
  a.objetos.push({ base: TREINO.base + 0.2, draw: t => {
    // A barra vai para a frente e para trás (na direção de quem olha): para a frente ela desce na tela e sobe no ar.
    const th = anguloBarra(t), by = barraEm(th), sy = Math.round(TREINO.base - 4 + CORDA * Math.sin(th) * 0.5);
    ctx.fillStyle = 'rgba(20,8,10,0.3)'; ctx.beginPath(); ctx.ellipse(TREINO.x, sy, 12, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d8ccb0';
    for (const ox of [-11, 11]) ctx.fillRect(TREINO.x + ox, TRAVE_Y, 1, by - TRAVE_Y);   // cordas
    ctx.fillStyle = C.out; ctx.fillRect(TREINO.x - 13, by - 1, 27, 4);
    ctx.fillStyle = C.gold; ctx.fillRect(TREINO.x - 12, by, 25, 2);
    ctx.fillStyle = '#f0dc9a'; ctx.fillRect(TREINO.x - 12, by, 25, 1);
  } });
  poe(a, pedestal, 592, 330, [581, 324, 603, 330]); uso(a, 'em pe', 'baixo', false, 592, 330, 12, 11);
  poe(a, cortinaPresa, 282, 362, [276, 346, 290, 360]);
  { const espelho = mk(cortinaPresa.width, cortinaPresa.height, g => { g.translate(cortinaPresa.width, 0); g.scale(-1, 1); g.drawImage(cortinaPresa, 0, 0); }); poe(a, espelho, 358, 362, [350, 346, 364, 360]); }
  a.colisoes.push([0, 344, 288, 360], [352, 344, 640, 360]);
  a.luzes.push({ x: 432, y: 108, r: 62, a: 0.34 }, { x: 320, y: 162, r: 76, a: 0.3 }, { x: 320, y: 352, r: 50, a: 0.2 });
  // O depósito fica atrás desta lona, mas NÃO tem entrada aqui: os habitantes evitam falar do lugar e a
  // Lalai só chega lá quando a menina a levar (Livro dos Habitantes, ficha da Menina do depósito).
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

// ---------------------------------------------------------------- DEPÓSITO (atrás dos bastidores)
// Barracão de tábuas onde o circo guarda o que saiu de cena. O telhado tem furos, o pó cobriu tudo e as
// marcas de arrasto no assoalho vão todas da porta para dentro: as coisas chegam aqui e param. Não tem
// lampadinha, bandeirinha nem fogueira — a única luz morna é o vão por onde se volta para os bastidores.
// SEM ENTRADA NO MAPA, de propósito: nenhuma área leva até aqui e não há pista, placa nem fala apontando
// o lugar. A descoberta é um acontecimento narrativo — a menina leva a Lalai (Livro dos Habitantes, ficha
// da Menina do depósito), cena ainda não implementada. Para avaliar o cenário durante o desenvolvimento,
// use o atalho de teste no fim do arquivo (bloco marcado para remoção).
const DEP_FUROS = [[170, 250], [330, 288], [522, 196]]; // furos no telhado, por onde entra a luz e cai o pó
const DEP_ARRASTO = [[292, 344, 148, 262], [328, 342, 246, 256], [308, 338, 300, 206], [344, 344, 414, 236], [338, 340, 492, 272]];
const DEP_VAZIOS = [[352, 258, 30, 22], [138, 282, 26, 18], [560, 290, 24, 18]]; // quadrados sem pó, de caixas que saíram do lugar
// Vagas dos experimentos desativados: [centro x, base y, largura, altura, semente do pano].
// PLACEHOLDER: por enquanto cada vaga tem um pano encardido por cima. Quando os experimentos tiverem sprite,
// troca-se o pano pelo sprite aqui mesmo — lugar, tamanho e colisão já ficam reservados.
const DEP_VAGAS = [
  [206, 158, 30, 26, 1], [372, 156, 36, 30, 2],
  [76, 222, 32, 28, 3], [236, 232, 26, 22, 4], [336, 210, 24, 20, 5], [492, 224, 34, 30, 6],
  [104, 306, 30, 26, 7], [400, 312, 28, 24, 8]
];
function criarDeposito() {
  const a = novaArea('deposito', 'Depósito', [32, 118, 608, 356]);
  a.coberta = true;      // barracão fechado: não entra chuva
  a.escuro = 0.56;       // a luz da hora chega abafada aqui dentro
  a.vinhetaExtra = 0.18; // e as beiradas ficam mais fechadas
  const PAREDE = [66, 52, 42], PAREDE_D = [40, 32, 26], TABUA = [80, 62, 46], TABUA_D = [50, 38, 30], PO = [152, 144, 128];
  a.chao = pintar(W, H, (x, y) => {
    const n = hash(x >> 1, y >> 1), v = 0.9 + 0.2 * n;
    if (y < 108) { // parede do fundo: tábuas em pé, uma travessa e frestas por onde entra um fio de luz
      if (y >= 100) return dk(PAREDE_D, 0.72);
      if (hash(Math.floor(x / 27), 3) > 0.84 && x % 27 < 2) return dk([200, 196, 176], 0.3 + 0.5 * (y / 108));
      if (x % 27 === 0 || x % 27 === 26) return PAREDE_D;
      if (y >= 44 && y <= 48) return dk(PAREDE_D, 1.15); // travessa
      return dk(PAREDE, v * (0.6 + 0.3 * (y / 108)));
    }
    if (y >= 338) { // parede da frente, com o vão que volta para os bastidores
      if (x >= 294 && x <= 346) {
        if (x <= 295 || x >= 345) return dk(PAREDE_D, 0.5);
        return dk([150, 70, 34], 0.38 + 0.45 * ((y - 338) / 22)); // a lona dos bastidores do outro lado
      }
      if (y <= 339) return dk(PAREDE_D, 1.15);
      return dk(PAREDE, v * 0.5);
    }
    if (x < 24 || x > 615) { // paredes laterais
      const d = x < 24 ? x : 639 - x;
      return d >= 22 ? dk(PAREDE_D, 0.8) : dk(PAREDE, v * (0.46 + 0.02 * d) * (y % 13 === 0 ? 0.72 : 1));
    }
    // Assoalho velho: tábuas largas, pó por cima e as marcas de arrasto saindo da porta
    const fila = Math.floor((y - 108) / 12);
    let c = (y - 108) % 12 === 0 ? dk(TABUA_D, v)
      : dk(hash(Math.floor((x + fila * 29) / 74), fila) > 0.5 ? TABUA : [68, 52, 40], v);
    const risco = Math.min(...DEP_ARRASTO.map(s => distSeg(x, y, s))) + (hash(x >> 1, y >> 1) - 0.5) * 2.5; // beirada esfarrapada
    const raspado = 0.85 * clamp01(1 - (risco - 1.5) / 3.5);
    let po = clamp01(0.28 + 0.6 * hash(x >> 3, y >> 3)) * (1 - raspado);
    for (const [rx, ry, rw, rh] of DEP_VAZIOS) {
      if (x < rx || x >= rx + rw || y < ry || y >= ry + rh) continue;
      po = (x === rx || x === rx + rw - 1 || y === ry || y === ry + rh - 1) ? 0.95 : 0.05; // beirada com o pó empurrado
    }
    c = c.map((vv, j) => vv + (PO[j] - vv) * 0.33 * po);
    if (hash(x * 3, y * 5) > 0.994) c = dk(c, 1.2); // cisco
    return c.map(vv => vv | 0);
  });
  { // embaixo de cada furo do telhado o pó caiu em monte e a água manchou a tábua
    const g = a.chao.getContext('2d');
    for (const [fx, fy] of DEP_FUROS) {
      g.fillStyle = 'rgba(22,14,12,0.3)'; g.beginPath(); g.ellipse(fx, fy, 21, 8, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(178,170,148,0.28)'; g.beginPath(); g.ellipse(fx, fy, 13, 5, 0, 0, Math.PI * 2); g.fill();
    }
  }
  // Estantes e coisas guardadas, encostadas nas paredes
  for (const [ex, ey] of [[68, 162], [302, 156], [548, 160]]) poe(a, estante, ex, ey, [ex - 21, ey - 8, ex + 21, ey]);
  poe(a, caixote, 124, 152, [114, 145, 134, 152]); poe(a, caixote, 142, 160, [132, 153, 152, 160]);
  poe(a, bau, 444, 156, [427, 148, 461, 156]);
  poe(a, barril, 596, 154, [589, 149, 603, 154]);
  poe(a, manequim, 146, 218, [141, 214, 151, 218]);
  poe(a, aroSuporte, 420, 214, [414, 210, 426, 214]);
  poe(a, rolosTecido, 568, 228, [556, 222, 580, 228]);
  poe(a, caixote, 164, 312, [154, 305, 174, 312]); poe(a, caixote, 182, 320, [172, 313, 192, 320]);
  poe(a, bau, 222, 312, [205, 304, 239, 312]);
  poe(a, caixote, 466, 318, [456, 311, 476, 318]);
  poe(a, barril, 522, 310, [515, 305, 529, 310]);
  poe(a, banco, 268, 328, [251, 323, 285, 328]); // banco guardado junto da porta
  uso(a, 'sentada', 'baixo', false, 268, 328, 2, 17, 12);
  poe(a, lanterna, 364, 336, [361, 333, 367, 336]); // o único lampião aceso, junto da porta
  poe(a, lanterna, 92, 262, [89, 259, 95, 262]);    // e um apagado lá no fundo
  // PLACEHOLDER: panos cobrindo as vagas dos experimentos desativados (ver DEP_VAGAS)
  for (const [cx, base, w, h, s] of DEP_VAGAS) poe(a, panoCobertura(w, h, s), cx, base, [cx - (w >> 1) + 2, base - 6, cx + (w >> 1) - 2, base]);
  a.colisoes.push([0, 338, 292, 360], [348, 338, 640, 360]); // parede da frente, dos dois lados do vão
  a.luzes.push({ x: 320, y: 344, r: 44, a: 0.36 });          // o vão da porta
  // Só de saída: do lado dos bastidores não existe zona de entrada, então ninguém volta por aqui sozinho
  a.saidas = [{ nome: 'Bastidores', zona: [296, 348, 344, 400], destino: 'bastidores', chegada: [270, 118, 'baixo'], semCortina: true }];
  a.alto = mk(W, H, g => { // teias nos cantos de cima: o barracão está parado há tempo
    const teia = (cx, cy, sx) => {
      g.fillStyle = 'rgba(206,202,188,0.45)';
      for (let i = 0; i <= 5; i++) { // fios saindo do canto
        const ang = i / 5 * Math.PI / 2;
        for (let s = 0; s <= 34; s++) g.fillRect(Math.round(cx + sx * Math.cos(ang) * s), Math.round(cy + Math.sin(ang) * s), 1, 1);
      }
      for (const r of [13, 24, 34]) for (let k = 0; k <= 40; k++) { // arcos entre os fios
        const ang = k / 40 * Math.PI / 2, rr = r * (0.94 + 0.06 * Math.cos(k / 4 * Math.PI));
        g.fillRect(Math.round(cx + sx * Math.cos(ang) * rr), Math.round(cy + Math.sin(ang) * rr), 1, 1);
      }
    };
    teia(26, 110, 1); teia(613, 110, -1);
  });
  a.antesDaLuz = t => { // pó flutuando na luz que entra pelos furos do telhado
    const dia = 1 - tempo.noite;
    if (dia < 0.05) return;
    ctx.fillStyle = '#e4ddc6';
    for (let i = 0; i < 30; i++) {
      const [fx, fy] = DEP_FUROS[i % DEP_FUROS.length], p = (t * 0.055 + i * 0.137) % 1;
      const x = Math.round(fx + (hash(i, 3) - 0.5) * 30 + Math.sin(t * 0.3 + i * 2.1) * 6);
      const y = Math.round(fy - 4 - p * 52);
      ctx.globalAlpha = 0.4 * dia * Math.sin(Math.PI * p);
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.globalAlpha = 1;
  };
  // Aqui dentro é escuro de propósito, então a sala é lida em manchas. A luz que cai dos furos do telhado
  // é fria (é o dia lá fora); a única luz morna é o lampião da porta. O fiapo espalhado existe só para
  // nada virar breu: dá para ver o que tem no barracão, mesmo que custe a enxergar.
  a.luzDinamica = t => {
    const dia = 1 - tempo.noite, v = [[320, 246, 200, 0.05 + 0.07 * dia, true]];
    for (const [fx, fy] of DEP_FUROS) v.push([fx, fy, 52, 0.3 * dia, true], [fx, fy, 20, 0.22 * dia, true]);
    v.push([364, 292, 40, 0.3 + 0.04 * Math.sin(t * 6.3) + 0.03 * Math.sin(t * 14.7)]);
    return v;
  };
  return a;
}

// ---------------------------------------------------------------- DECK DE PESCA (ao norte das tendas)
// Rio largo correndo dentro do terreno protegido: a paliçada contorna a água e volta, mas fica longe demais
// para caber na câmera — daqui a água sai pela borda de cima e some, sem outra margem à vista. Um deck de
// tábuas avança sobre a correnteza; na margem de cá ficam os juncos e os barris de água. A cerca do circo e
// o portão de volta para as tendas também estão logo abaixo da borda de baixo, fora do quadro.
const RIO = { y0: 0, y1: 252 };                                              // a água, do alto da tela à margem
const DECK = { x0: 272, x1: 388, y0: 148, y1: 196, px0: 306, px1: 354, py1: 256 }; // cabeça e passarela
const PORTAO = [312, 352];                                                   // por onde se desce de volta
const noDeck = (x, y) => (y >= DECK.y0 && y < DECK.y1 && x >= DECK.x0 && x < DECK.x1)
  || (y >= DECK.y1 && y < DECK.py1 && x >= DECK.px0 && x < DECK.px1);
function criarDeck() {
  const a = novaArea('deck', 'Deck de pesca', [20, 140, 620, 352]);
  a.topoChao = 0; // não tem paliçada: com chuva, o chão molhado começa no alto da tela
  const CAM = [[332, 360, 330, 256]];
  a.chao = pintar(W, H, (x, y) => {
    const n = hash(x >> 1, y >> 1), v = 0.92 + 0.16 * n;
    if (noDeck(x, y)) { // tábuas atravessadas, como num píer
      if ((y - DECK.y0) % 5 === 0) return dk(WOODD, v);
      const linha = Math.floor((y - DECK.y0) / 5);
      return dk(hash(Math.floor(x / 54) + linha * 11, linha) > 0.5 ? WOOD : WOODL, v * 0.96);
    }
    if (y < RIO.y1) { // a água toma a tela toda e sai por cima: a outra margem fica longe demais para caber
      if (y > RIO.y1 - 7) return hash(x >> 1, y >> 1) > 0.5 ? [118, 108, 98] : [92, 84, 78]; // pedregulho do raso
      // Vai ficando funda ao se afastar da margem, mas nunca chapa: faixas de correnteza por cima de um
      // bojo largo e lento mantêm a água viva até o alto da tela. O brilho mexido fica em sobreChao.
      const k = clamp01((RIO.y1 - 7 - y) / 110);
      const onda = 0.06 * Math.sin(y * 0.42 + Math.sin(x * 0.009) * 2.6) + 0.045 * Math.sin(y * 0.12 + x * 0.004);
      const prof = clamp01(k * 0.86 + 0.1 + onda);
      return dk([66 - 42 * prof, 112 - 58 * prof, 128 - 36 * prof], 0.97 + 0.06 * hash(x >> 1, y >> 1));
    }
    const borda = (hash(x >> 2, y >> 2) - 0.5) * 8; // margem de cá: grama com o caminho que desce para as tendas
    if (Math.min(...CAM.map(s => distSeg(x, y, s))) + borda < 14) return hash(x, y) > 0.985 ? COR_SERRAGEM : dk(COR_CAMINHO, v);
    return grama(x, y, v);
  });
  {
    const g = a.chao.getContext('2d');
    // A cerca do circo passa logo abaixo da borda de baixo: daqui só se vê a sombra dela caindo na grama,
    // com a falha por onde se desce de volta às tendas.
    for (const [y0, alt, op] of [[346, 4, 0.25], [350, 10, 0.45]]) {
      g.fillStyle = 'rgba(20,8,10,' + op + ')';
      g.fillRect(0, y0, PORTAO[0], alt); g.fillRect(PORTAO[1], y0, 640 - PORTAO[1], alt);
    }
    g.fillStyle = 'rgba(10,24,40,0.4)'; // a sombra do deck caindo na água
    g.fillRect(DECK.x0 - 3, DECK.y0, 3, DECK.y1 - DECK.y0); g.fillRect(DECK.x1, DECK.y0, 3, DECK.y1 - DECK.y0);
    g.fillRect(DECK.x0, DECK.y1, DECK.px0 - DECK.x0, 3); g.fillRect(DECK.px1, DECK.y1, DECK.x1 - DECK.px1, 3);
    g.fillRect(DECK.px0 - 3, DECK.y1, 3, RIO.y1 - DECK.y1); g.fillRect(DECK.px1, DECK.y1, 3, RIO.y1 - DECK.y1);
    g.fillStyle = C.out; // a beirada das tábuas
    g.fillRect(DECK.x0, DECK.y0, DECK.x1 - DECK.x0, 1);
    g.fillRect(DECK.x0, DECK.y0, 1, DECK.y1 - DECK.y0); g.fillRect(DECK.x1 - 1, DECK.y0, 1, DECK.y1 - DECK.y0);
    g.fillRect(DECK.px0, DECK.y1, 1, DECK.py1 - DECK.y1); g.fillRect(DECK.px1 - 1, DECK.y1, 1, DECK.py1 - DECK.y1);
    for (const [px, py] of [[DECK.x0 + 3, DECK.y0 + 3], [DECK.x1 - 8, DECK.y0 + 3], [DECK.x0 + 3, DECK.y1 - 10], [DECK.x1 - 8, DECK.y1 - 10]]) {
      g.fillStyle = C.out; g.fillRect(px - 1, py - 1, 7, 9);   // o alto das estacas que seguram o deck
      g.fillStyle = C.woodD; g.fillRect(px, py, 5, 7); g.fillStyle = C.woodL; g.fillRect(px, py, 5, 1);
    }
  }
  // A água e a margem de lá não se atravessam; só o deck avança sobre o rio
  a.colisoes.push([0, 0, 640, DECK.y0],
    [0, DECK.y0, DECK.x0, DECK.y1], [DECK.x1, DECK.y0, 640, DECK.y1],
    [0, DECK.y1, DECK.px0, RIO.y1], [DECK.px1, DECK.y1, 640, RIO.y1],
    [0, 346, PORTAO[0], 360], [PORTAO[1], 346, 640, 360]);
  // Juncos saindo do raso da margem de cá (sem colisão: são só mato)
  for (const x of [44, 88, 132, 178, 222, 252, 410, 444, 490, 534, 578, 612]) poe(a, junco, x, 254);
  // No deck, do lado de cá: a tralha, uma vara sobrando e o banquinho livre para a Lalai
  poe(a, caixote, 282, 170, [272, 163, 292, 170]);
  poe(a, varaPesca, 298, 172, [295, 169, 301, 172]);
  poe(a, balde, 278, 184, [272, 180, 284, 184]);
  poe(a, banquinho, 296, 190, [291, 186, 301, 190]);
  uso(a, 'sentada', 'cima', false, 296, 190, 1, 5); // sentar olhando a correnteza
  // Do lado de lá, o pescador em pé pescando (ver spritePescador: provisório, sem falas) e o balde dele.
  // Ele é o mesmo objeto o dia todo e muda de área conforme a rotina (ver rotinaPescador).
  poe(a, balde, 352, 192, [346, 188, 358, 192]); // bem atrás dele: para guardar o peixe é só virar e abaixar
  a.npcs.push(PESCADOR);
  // Na margem de cá: os barris de água, o balde de carregar e um toco para sentar
  poe(a, barril, 248, 288, [241, 283, 255, 288]); poe(a, barril, 264, 296, [257, 291, 271, 296]);
  poe(a, balde, 232, 306, [226, 302, 238, 306]);
  poe(a, caixote, 206, 318, [196, 311, 216, 318]);
  poe(a, toco, 404, 292, [397, 286, 411, 292]); uso(a, 'sentada', 'cima', false, 404, 292, 1, 7);
  poe(a, banco, 440, 322, [423, 317, 457, 322]); uso(a, 'sentada', 'baixo', false, 440, 322, 2, 17, 12);
  for (const [x, y] of [[172, 268], [466, 262], [612, 290], [112, 300]]) poe(a, pedra, x, y, [x - 6, y - 4, x + 6, y]);
  for (const [x, y] of [[272, 268], [396, 268], [150, 330]]) {
    poe(a, lanterna, x, y, [x - 3, y - 3, x + 3, y]);
    a.luzes.push({ x, y: y - 45, r: 48, a: 0.26 });
  }
  // ---- Fogareiro da margem, onde se esquenta o peixe. Fica aceso enquanto o pescador trabalha no deck:
  // ele acende quando chega de manhã e, quando vai embora no fim da tarde, as brasas vão morrendo sozinhas.
  // De noite é só cinza. (Ainda ninguém cozinha nele — isso entra com as rotinas.)
  const FOG = { x: 480, base: 296 };
  const fogo = () => { const h = tempo.hora; // 0 apagado, 1 aceso
    return h >= 7.5 && h < 17 ? 1 : h >= 7 && h < 7.5 ? (h - 7) / 0.5 : h >= 17 && h < 18.5 ? 1 - (h - 17) / 1.5 : 0; };
  poe(a, fogareiro, FOG.x, FOG.base, [FOG.x - 16, FOG.base - 8, FOG.x + 16, FOG.base]);
  poe(a, lenha, 458, 284, [451, 280, 465, 284]);         // encostada atrás do fogareiro, fora da passagem
  // ---- Mesa para comer, logo ao lado do fogareiro, com um banquinho em cada ponta (senta virada para a mesa,
  // como na mesa das tendas). Os peixes já assados ficam na tábua do fim da manhã até a noite; depois que
  // todos vão dormir, a mesa fica limpa.
  // Mesa quadrada com um banquinho no meio de cada lado: atrás (sentada de frente, a mesa esconde o colo),
  // nas laterais (de lado, virada para a mesa) e na frente (de costas).
  const MESA = { x: 560, base: 326 };
  poe(a, mesaRio, MESA.x, MESA.base, [MESA.x - 26, MESA.base - 34, MESA.x + 26, MESA.base]);
  // o de trás é desenhado 4 px acima de onde ela senta, para o assento aparecer atrás do tampo quando está vazio
  poe(a, banquinho, MESA.x, MESA.base - 39, [MESA.x - 5, MESA.base - 39, MESA.x + 5, MESA.base - 35]);
  // Cada lugar tem o seu peixe. Sentada ali, ela vai comendo: depois de COMER_METADE segundos sobra a metade
  // da cabeça, depois de COMER_TUDO só a folha. O tempo sentada soma mesmo se levantar e voltar. Os peixes
  // são repostos no dia seguinte (quando a mesa é recolhida ou o dia vira).
  const COMER_METADE = 4, COMER_TUDO = 10;
  const lugares = [];
  const lugar = (x, y, giro) => { lugares.push({ x, y, giro, uso: a.usaveis[a.usaveis.length - 1], comido: 0 }); };
  uso(a, 'sentada', 'baixo', false, MESA.x, MESA.base - 35, 3, 5); lugar(20, 4, 0);
  for (const lado of [-1, 1]) {
    const bx = MESA.x + lado * 35, bb = MESA.base - 17;
    poe(a, banquinho, bx, bb, [bx - 5, bb - 4, bx + 5, bb]);
    uso(a, 'sentada', 'lado', lado > 0, bx, bb, 3, 5); lugar(lado < 0 ? 6 : 46, 18, lado * -Math.PI / 2);
  }
  poe(a, banquinho, MESA.x, MESA.base + 14, [MESA.x - 5, MESA.base + 10, MESA.x + 5, MESA.base + 14]);
  uso(a, 'sentada', 'cima', false, MESA.x, MESA.base + 14, 1, 5); lugar(20, 28, 0);
  // Um peixe na frente de cada lugar, em cruz, cada um numa folha de bananeira. Os dos lados ficam em pé
  // (girados 90°), acompanhando a beirada da mesa de frente para quem senta ali.
  const servido = (x, y, comido) => {
    folhaServir(x, y);
    if (comido >= COMER_TUDO) return;                            // só a folha
    if (comido < COMER_METADE) { peixeDeitado(x, y, 1); return; }
    ctx.save(); ctx.beginPath(); ctx.rect(x + 5, y - 2, 9, 9); ctx.clip(); // metade: fica a parte da cabeça
    peixeDeitado(x, y, 1); ctx.restore();
    ctx.fillStyle = C.out; ctx.fillRect(x + 4, y, 1, 5);          // beirada da mordida, com dentadas
    ctx.fillRect(x + 5, y + 1, 1, 1); ctx.fillRect(x + 5, y + 3, 1, 1);
  };
  let ultimoT = null, ultimaHora = 0;
  a.objetos.push({ base: MESA.base + 0.1, draw: t => {
    const h = tempo.hora, dt = ultimoT === null ? 0 : Math.min(0.1, Math.max(0, t - ultimoT));
    ultimoT = t;
    const servindo = h >= 8.5 && h < 20.5;
    if (!servindo || h < ultimaHora) for (const l of lugares) l.comido = 0; // mesa recolhida ou dia novo: peixe novo
    ultimaHora = h;
    if (!servindo) return;
    const ox = MESA.x - 26, oy = MESA.base - 45;                // canto de cima do tampo, no mundo
    for (const l of lugares) {
      const u = jog.uso;                                        // (o jogo guarda uma cópia do lugar, então compara pela posição)
      if (u && u.dir === l.uso.dir && u.cx === l.uso.cx && u.fy === l.uso.fy) l.comido += dt;
      if (!l.giro) { servido(ox + l.x, oy + l.y, l.comido); continue; }
      ctx.save(); ctx.translate(ox + l.x, oy + l.y); ctx.rotate(l.giro); servido(-6, -3, l.comido); ctx.restore();
    }
  } });
  a.objetos.push({ base: FOG.base + 0.1, draw: t => {
    const f = fogo(), ox = FOG.x - 17, oy = FOG.base - 17; // canto do desenho do fogareiro, sem o contorno
    if (f > 0) {
      for (let y = 2; y <= 7; y++) for (let x = 3; x <= 30; x++) { // brasas piscando no fundo
        const h = hash(x * 3 + Math.floor(t * 3), y * 7 + Math.floor(t * 2.3));
        if (h <= 1 - 0.55 * f) continue;
        ctx.fillStyle = h > 1 - 0.12 * f ? '#ffd860' : h > 1 - 0.3 * f ? '#f08a24' : '#b02a18';
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
      for (let y = 10; y <= 17; y++) for (let x = 12; x <= 21; x++) { // o brilho na boca do fogo
        if (Math.abs(x - 16.5) > 4.5 - Math.max(0, 11 - y) * 1.2) continue;
        const k = (y - 10) / 7;
        ctx.globalAlpha = f * (0.35 + 0.55 * k) * (0.85 + 0.15 * Math.sin(t * 9 + x));
        ctx.fillStyle = k > 0.6 ? '#f08a24' : '#b02a18'; ctx.fillRect(ox + x, oy + y, 1, 1);
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 4; i++) { // chamas baixas, de fogo de cozinhar, subindo pela grelha
        const x = ox + 7 + i * 6, h = Math.round(f * (2 + 2 * Math.abs(Math.sin(t * 7 + i * 1.9))));
        if (h <= 0) continue;
        ctx.fillStyle = '#f08a24'; ctx.fillRect(x, oy + 2 - h, 2, h);
        ctx.fillStyle = '#ffd860'; ctx.fillRect(x, oy + 3 - h, 1, Math.max(1, h - 1));
      }
    }
    ctx.fillStyle = C.metal; ctx.fillRect(ox + 3, oy + 2, 28, 1);  // o aro da grelha
    ctx.fillStyle = '#5a5462'; for (const gy of [3, 5, 7]) ctx.fillRect(ox + 3, oy + gy, 28, 1); // as barras
    if (f > 0.5) {
      // Dois peixes assando em cima da grelha: vão tostando devagar (cada um num ponto) e soltando vapor.
      // Quando um fica pronto, outro cru toma o lugar — é uma leva atrás da outra.
      peixeDeitado(ox + 4, oy + 2, 0.15 + 0.8 * ((t / 45) % 1));
      peixeDeitado(ox + 18, oy + 3, 0.15 + 0.8 * ((t / 45 + 0.45) % 1));
      ctx.fillStyle = '#ece8f0';
      for (let i = 0; i < 5; i++) {
        const p = (t * 0.55 + i / 5) % 1;
        ctx.globalAlpha = 0.55 * (1 - p);
        ctx.fillRect(Math.round(ox + 6 + i * 5 + Math.sin(t * 2 + i * 1.7) * 2), Math.round(oy + 1 - p * 13), 1, 1);
      }
      ctx.globalAlpha = 1;
    }
  } });
  // Esquentar as mãos no fogareiro, de um lado ou do outro — só com ele aceso
  a.usoLivre = (x, y) => {
    if (fogo() < 0.4) return null;
    for (const [cx, esq] of [[FOG.x - 25, false], [FOG.x + 26, true]]) {
      if (Math.abs(x - cx) <= 12 && y >= FOG.base - 14 && y <= FOG.base + 10)
        return { pose: 'maos', dir: 'lado', esquerda: esq, cx, larg: 0, fy: FOG.base, ordem: FOG.base + 0.5 };
    }
    return null;
  };
  a.antesDaLuz = t => { // a fumaça subindo do fogareiro e se desfazendo sobre a água
    const f = fogo(); if (f <= 0.02) return;
    ctx.fillStyle = 'rgb(150,146,160)';
    for (let i = 0; i < 5; i++) {
      const p = (t * 0.1 + i / 5) % 1, x = FOG.x + Math.sin(t * 0.5 + i * 2.1) * 4 + p * 14, y = FOG.base - 20 - p * 70, r = 2 + p * 9;
      ctx.globalAlpha = 0.18 * f * (1 - p); ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  a.luzDinamica = t => { // a luz das brasas, tremendo
    const f = fogo(); if (f <= 0) return [];
    return [[FOG.x, FOG.base - 12, 46, f * (0.26 + 0.04 * Math.sin(t * 11) + 0.03 * Math.sin(t * 23))],
            [FOG.x, FOG.base - 4, 14, f * 0.4]];
  };
  a.saidas = [{ nome: 'Tendas', zona: [PORTAO[0], 348, PORTAO[1], 400], destino: 'tendas', chegada: [332, 112, 'baixo'] }];
  a.alto = mk(W, H);
  // A correnteza e os peixes ficam embaixo de tudo, na água
  a.sobreChao = t => {
    const foraDoDeck = (x0, x1, y) => {
      if (y < DECK.y0 || y >= DECK.py1) return true;
      const [d0, d1] = y < DECK.y1 ? [DECK.x0, DECK.x1] : [DECK.px0, DECK.px1];
      return x1 <= d0 || x0 >= d1;
    };
    ctx.fillStyle = 'rgba(196,224,244,0.34)'; // riscos de correnteza, indo para a direita
    for (let i = 0; i < 70; i++) {
      const y = RIO.y0 + 5 + (i * 71) % (RIO.y1 - RIO.y0 - 12), comp = 5 + Math.round(9 * hash(i, 4));
      const x = ((hash(i, 3) * (W + 90) + t * (9 + 16 * hash(i, 2))) % (W + 90)) - 45;
      if (foraDoDeck(x, x + comp, y)) ctx.fillRect(Math.round(x), y, comp, 1);
    }
    for (let i = 0; i < 5; i++) { // peixes passando por baixo d'água, devagar
      const p = (t * (0.03 + 0.022 * hash(i, 9)) + i * 0.21) % 1;
      const y = Math.round(RIO.y0 + 22 + (i * 53) % (RIO.y1 - RIO.y0 - 46) + Math.sin(t * 0.6 + i * 2.1) * 5);
      const x = Math.round(-18 + p * (W + 36));
      if (!foraDoDeck(x - 5, x + 6, y)) continue;
      ctx.fillStyle = 'rgba(14,32,50,0.45)';
      ctx.fillRect(x - 3, y, 7, 2); ctx.fillRect(x - 1, y - 1, 4, 4);
      const rabo = Math.sin(t * 7 + i) > 0 ? -1 : 0;
      ctx.fillRect(x - 6, y + rabo, 3, 2);
    }
  };
  // A pescaria (vara, linha, boia e peixe) e, de dia, libélulas rasantes sobre a água
  // a vara só aparece quando ele está de fato pescando (de noite ele nem está aqui)
  a.efeitos = t => { if (PESCADOR.local === 'deck' && !PESCADOR.viagem) desenharPescaria(PESCADOR, t); efeitosDoRio(t); };
  const efeitosDoRio = t => {
    const quantas = Math.round(5 * (1 - tempo.noite) * (1 - precip()));
    for (let i = 0; i < quantas; i++) {
      const x = Math.round(130 + (i * 97) % 380 + Math.sin(t * 0.8 + i * 1.9) * 42);
      const y = Math.round(RIO.y1 - 96 + (i * 41) % 74 + Math.cos(t * 1.1 + i * 2.3) * 12);
      if (noDeck(x, y) || noDeck(x, y + 7)) continue;                          // libélula é bicho de água, não de tabuado
      ctx.fillStyle = 'rgba(10,26,40,0.2)'; ctx.fillRect(x - 1, y + 7, 3, 1); // a sombrinha na água
      ctx.fillStyle = Math.floor(t * 11 + i) % 2 ? 'rgba(190,230,245,0.75)' : 'rgba(150,200,230,0.55)';
      ctx.fillRect(x - 3, y - 1, 3, 1); ctx.fillRect(x + 1, y - 1, 3, 1);       // as asas batendo
      ctx.fillStyle = '#3a6a8a'; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y + 1, 1, 2);
    }
  };
  return a;
}

const AREAS = { praca: criarPraca(), entrada: criarEntrada(), jabutis: criarJabutis(), tendas: criarTendas(), picadeiro: criarPicadeiro(), bastidores: criarBastidores(), deposito: criarDeposito(), deck: criarDeck() };
let area = AREAS.entrada;

// ================================================================ Ato III — encontro com o "Bobinsky" (o Gêmeo)
// Primeira parte apenas (texto do usuário, 2026-12-02): apresentação, os jabutis chamados Robson e a promessa de
// ajudar a Lalai a voltar para casa. Termina em "precisarei de uma pequena ajuda sua..."; a explicação da
// tarefa, a pegadinha e as escolhas de aceitar entram depois. Só acontece na área dos jabutis, de manhã (rotina
// dele). O Gêmeo se passa pelo irmão: nada no roteiro denuncia que ele está fingindo.
const GEMEO_NPC = AREAS.tendas.npcs.find(n => n.tipo === 'gemeo');
const VIAJANTE_NPC = AREAS.praca.npcs.find(n => n.tipo === 'viajante');
// ---- Corte de câmera: durante uma conversa, a tela mostra OUTRA área por alguns instantes (a jogadora some e
// continua onde estava). Usado na cena da teoria dos Robsons, para mostrar a Viajante andando com a bolsa na praça.
// Entra e sai com um escurecer rápido. Quem está falando fica fora de quadro: o balão vai para um ponto fixo.
let corte = null;
// Transição suave: escurece (CORTE_FADE), fica um instante no escuro (CORTE_PRETO), troca a área e clareia
// (CORTE_FADE) — na ida e na volta. A curva é "suave nas pontas" (smoothstep), sem tranco no começo e no fim.
const CORTE_FADE = 0.5, CORTE_PRETO = 0.15, CORTE_BALAO = { x: 320, topo: 300 };
let corteClareando = 0;                                   // depois da volta: segundos que ainda faltam para clarear
const suave = k => { k = clamp01(k); return k * k * (3 - 2 * k); };
function iniciarCorte(idArea) {
  if (corte) return;
  corte = { fase: 'entrando', t: 0, destino: idArea, areaAnterior: area, guardado: null };
}
// Passeio da Viajante pela praça durante a cena da câmera: atravessa a praça e volta, sem ficar parando; só dá
// uma pausa curta nas duas pontas, sem olhar em volta (continua virada para onde vai)
const PASSEIO_CORTE = [[230, 250], [330, 258], [432, 238], [330, 226], [196, 238]];
const PAUSA_CORTE = { 2: 0.7, 4: 0.7 };                   // índice do ponto -> pausa ao chegar nele
function terminarCorte() { if (corte && corte.fase === 'mostrando') { corte.fase = 'saindo'; corte.t = 0; } }
function atualizarCorte(dt) {
  if (corteClareando > 0) corteClareando = Math.max(0, corteClareando - dt);
  if (!corte) return;
  corte.t += dt;
  if (corte.fase === 'entrando' && corte.t >= CORTE_FADE + CORTE_PRETO) {
    corte.fase = 'mostrando'; corte.t = 0; area = AREAS[corte.destino];
    const v = VIAJANTE_NPC;                               // ela atravessa a praça andando, com a mochila nas costas
    if (v && corte.destino === 'praca') {
      corte.guardado = { x: v.x, y: v.y, dir: v.dir, esquerda: v.esquerda, andando: v.andando, anim: v.anim, vel: v.vel, trilha: null, area: v.area };
      v.x = 150; v.y = 228; v.dir = 'lado'; v.esquerda = false; v.andando = true; v.anim = 0; v.vel = 20; v.trilha = null;
      pescadorNaArea(v, 'praca'); v.area = 'praca'; v.livres = v.livres || [];   // esteja onde estiver no passeio
    }
  } else if (corte.fase === 'saindo' && corte.t >= CORTE_FADE + CORTE_PRETO) {
    const g = corte.guardado, v = VIAJANTE_NPC;
    if (g && v) { Object.assign(v, g); if (g.area) pescadorNaArea(v, g.area); }   // volta para onde estava passeando
    area = corte.areaAnterior; corte = null; corteClareando = CORTE_FADE; return;
  }
  if (corte && corte.fase !== 'entrando') {               // a Viajante caminha pela praça enquanto ele fala
    const v = VIAJANTE_NPC;
    if (v && corte.guardado) {
      const p = corte.passeio || (corte.passeio = { i: 0, para: 0 });
      if (p.para > 0) { p.para -= dt; v.andando = false; }
      else if (andarPara(v, PASSEIO_CORTE[p.i][0], PASSEIO_CORTE[p.i][1], dt)) {
        p.para = PAUSA_CORTE[p.i] || 0; v.andando = p.para === 0 ? v.andando : false;
        p.i = (p.i + 1) % PASSEIO_CORTE.length;
      }
    }
  }
}
function corteEscuro() { // 0 = nada, 1 = tela preta
  if (!corte) return corteClareando > 0 ? suave(corteClareando / CORTE_FADE) : 0;
  if (corte.fase === 'entrando' || corte.fase === 'saindo') return suave(corte.t / CORTE_FADE);
  return 1 - suave(corte.t / CORTE_FADE);                 // 'mostrando': clareia já na outra área
}
// Cenas 4 e 5 (texto do usuário, 2026-12-04): a teoria dos Robsons e a explicação da tarefa. A história do
// "mecanismo" da bolsa é MENTIRA do gêmeo — ele não sabe da bússola nem do compartimento secreto, e nada disso
// vira mecânica de jogo. Ao fim, a missão começa e a jogadora volta a andar.
function passosDaMissao(G) {
  const olha = olharNaConversa;
  const gesto = nome => { G.gesto = nome; if (!nome) olha(G, jog); };
  return [
    // Cena 4 — A teoria científica dos Robsons
    { fala: 'gemeo', texto: 'Magnífico! Sabia que poderia contar com você! Vamos começar nossa aventura!' },
    { fala: 'gemeo', texto: 'Sabe, existe uma característica dos Robsons que ainda não foi devidamente estudada!' },
    { fala: 'gemeo', texto: 'Tenho motivos para acreditar que eles possuem um extraordinário senso de orientação. Dizem que conseguem encontrar o caminho de volta mesmo quando são levados para lugares desconhecidos!' },
    { espera: 0.5 },                                      // ele se aproxima um pouco, em tom confidencial
    { fala: 'gemeo', texto: 'E se essa habilidade pudesse nos ajudar a encontrar os caminhos entre mundos?' },
    { acao: () => iniciarCorte('praca'), ate: () => corte && corte.fase === 'mostrando' },  // câmera na praça
    { espera: 0.8 },
    { fala: 'gemeo', texto: 'Está vendo aquela visitante? A Viajante?' },
    { fala: 'gemeo', texto: 'Ouvi dizer que aquela bolsa guarda um mecanismo bastante peculiar... Dizem que ele é capaz de fazer qualquer pessoa que entre nela retornar ao seu local de origem!' },
    { espera: 0.5 },
    { acao: () => terminarCorte(), ate: () => !corte },   // câmera volta para os jabutis
    { espera: 0.5 },                                      // enquanto a tela clareia
    { fala: 'gemeo', texto: 'Imagine só! Se os Robsons realmente possuem esse extraordinário senso de orientação, talvez consigam interagir com esse mecanismo!' },
    { fala: 'gemeo', texto: 'Precisamos realizar um pequeno experimento! Gostaria que colocasse um dos nossos magníficos Robsons na bolsa da Viajante. Depois, poderemos observar seu comportamento!' },
    { fala: 'gemeo', texto: 'Se minha teoria estiver correta, talvez encontremos uma pista que nos ajude a descobrir o caminho de volta para sua casa!' },
    { espera: 0.8 },                                                                        // sorri, satisfeito
    // Cena 5 — Explicação prática da tarefa
    { espera: 0.4 },
    { fala: 'gemeo', texto: 'Porém, não podemos deixar que ela interfira no nosso experimento. Precisamos conduzi-lo com um pouquinho de discrição!' },
    { fala: 'gemeo', texto: 'Afinal, aquela bolsa é um pertence pessoal da nossa visitante. Não podemos simplesmente pegá-la ou sair mexendo!' },
    { fala: 'gemeo', texto: 'Sua tarefa será escolher um dos nossos Robsons e colocá-lo dentro da bolsa dela, sem que ela perceba!' },
    { espera: 0.5 },                                      // expressão séria, de procedimento científico
    { fala: 'gemeo', texto: 'Precisaremos observar o comportamento do pequeno explorador e verificar se minha hipótese está correta!' },
    { fala: 'gemeo', texto: 'Mas não será uma tarefa tão simples. Ela parece ter um apego bastante especial à sua bolsa e dificilmente a deixa desacompanhada.' },
    { fala: 'gemeo', texto: 'Portanto, você precisará encontrar uma maneira de distraí-la antes de realizar o experimento!' },
    { acao: () => gesto('bracos') },                      // gesto grandioso, encerrando a apresentação
    { fala: 'gemeo', texto: 'Escolha seu Robson com sabedoria! Afinal, estamos prestes a fazer história na ciência!' },
    { acao: () => gesto(null) }
  ];
}
// Começo da missão: a Lalai volta a andar e o objetivo passa a ser a tarefa. Depois de aceita, não há como
// desistir (regra do usuário), então o Bobinsky não oferece mais conversa.
function comecarMissaoJabutis() {
  historia.missaoJabutis = 'aceita';
  // descoberta aprovada pelo usuário (2026-12-04): sai da fala dele sobre o apego dela à bolsa
  Objetivos.descoberta({ id: 'bolsa', texto: 'A Viajante quase não larga a bolsa.' });
  Objetivos.concluir('ajuda'); Objetivos.remover('voltar');
  Objetivos.definir({ id: 'tarefa', texto: 'Ponha um Robson na bolsa da Viajante',
    detalhe: 'Sem que ela perceba. A mochila fica bem na frente dela: só dá para mexer se alguma coisa prender a atenção dela por bastante tempo.' });
  Objetivos.definir({ id: 'seguir', texto: 'Siga a Viajante e descubra uma distração',
    detalhe: 'Ela está na praça, com a bolsa nas costas. Alguma coisa do circo precisa prender a atenção dela por bastante tempo.' });
  VIAJ.rota = VIAJ_ROTA; VIAJ.perna = 0; VIAJ.ponto = 0; VIAJ.chegou = false;   // ela vai ver o picadeiro...
  VIAJ.aguardaLalai = true; VIAJ.estado = null; VIAJ.trajeto = null;             // ...quando a Lalai chegar na praça
  // o passeio livre acaba aqui: ela fica na praça (onde a cena da câmera a mostrou), esperando a Lalai chegar
  const v = VIAJANTE_NPC; Object.assign(VIAJ_LIVRE, { rota: null, alvo: null, dormindo: false, indoDormir: false });
  if (v.area !== 'praca') { pescadorNaArea(v, 'praca'); v.area = 'praca'; v.x = 200; v.y = 236; }
  v.andando = false; v.dir = 'baixo'; v.esquerda = false;
  VIAJANTE_NPC.area = 'praca'; VIAJANTE_NPC.livres = []; VIAJANTE_NPC.vel = VEL_VIAJANTE; VIAJANTE_NPC.trilha = null; // devagar: dá para seguir
}
// Progresso só desta sessão (o protótipo do circo não tem save; o save entra quando floresta e circo forem para o
// jogo principal). missaoJabutis: null (ainda não falou com ele) → 'apresentada' (parte 1 vista) → 'recusada' ou
// 'aceita'. A recusa acontece na parte 2 (ainda não escrita): recusando, a Lalai fica livre pelo circo e, para voltar
// à história, procura o Bobinsky de manhã nos jabutis (regra do usuário, 2026-12-03).
const historia = { encontroGemeo: false, missaoJabutis: null, bussola: false, contou: false, despedida: false };
// ---- Missão dos Robsons (parte jogável). A Viajante sai da praça e vai ver o picadeiro; lá a Lalai precisa
// prender a atenção dela por tempo suficiente para pôr um Robson na mochila sem que ela perceba.
// estado (depois de chegar): 'sentada' | 'descendo' (banco → escadinha) | 'indo' (correndo até o canhão) |
// 'olhando' (no canhão) | 'voltando' (correndo até o pé da escadinha) | 'subindo' (escadinha → banco)
const VIAJ = { area: 'praca', atencao: null, pendente: null, rota: null, perna: 0, ponto: 0, chegou: false, reagindo: 0, bolsa: null, sentada: false,
  estado: null, trajeto: null, aguardaLalai: false, partida: 0 };
const ASSENTO_VIAJANTE = [200, 311];                     // sentada no primeiro banco, virada para o picadeiro
const PONTO_MOCHILA = [220, 311];                        // a bolsa no banco, ao lado dela (a Lalai alcança do chão)
// Escadinha da arquibancada da frente, à esquerda da entrada (x 116–132): é por ela que a Viajante sobe e desce
const ESCADA_PE = [124, 291], ESCADA_BANCO = [124, 311];
const PONTO_VIAJANTE = ESCADA_PE;                        // (nome antigo) no chão, ao pé da escadinha
const VEL_VIAJANTE = 20, VEL_CORRIDA = 72;
const PONTO_CANHAO = [462, 282];                         // onde ela para, correndo, para ver o canhão
// Ela vê quem mexe na bolsa se estiver sentada, andando pela fileira do banco ou a menos de 90 px dela
const viajanteVeABolsa = () => VIAJ.sentada || !!VIAJ.trajeto || Math.hypot(VIAJANTE_NPC.x - VIAJ.bolsa[0], VIAJANTE_NPC.y - VIAJ.bolsa[1]) < 90;
const MOCHILA_PERTO = 20;                                // distância para a Lalai alcançar a mochila no chão
const VIAJ_ROTA = [
  { pts: [[200, 236], [300, 236], [300, 150], [320, 100]] },
  { troca: 'picadeiro', em: [320, 338] },
  { pts: [[320, 320], [280, 295], ESCADA_PE] }       // desce pelo corredor e vai até o pé da escadinha da esquerda
];
const CARREGA_VEL = 0.6;                                 // ela anda a 60% da velocidade com um jabuti no colo
const MOCHILA_DUR = 3;                                   // tempo da ação de pôr o Robson na mochila
// Uma distração vira "atenção" da Viajante por um tempo. Só a do canhão dura o bastante para a ação inteira.
// As curtas (aro, bola, pedestal, pinos) ela só olha, sentada, virando a cabeça; o canhão funciona sempre, quantas
// vezes a Lalai quiser (sentada ela levanta; se já estiver indo ou voltando, corre de novo para ver).
function distrair(id, x, y, dur, atraso) {
  if (historia.missaoJabutis !== 'aceita' || historia.bussola) return;
  if (VIAJ.area !== area.id || !VIAJ.chegou || VIAJ.reagindo > 0) return;
  if (id !== 'canhao' && !VIAJ.sentada) return;
  VIAJ.pendente = { id, x, y, dur, em: relogio + (atraso || 0) };
}
const atencaoAtiva = () => !!(VIAJ.atencao && relogio < VIAJ.atencao.ate);
// (n.area também: é por ela que o caminho é calculado — sem isso, no picadeiro ela usava as colisões da praça e travava)
function viajanteNaArea(id) { pescadorNaArea(VIAJANTE_NPC, id); VIAJ.area = id; VIAJANTE_NPC.area = id; VIAJANTE_NPC.trilha = null; }
// Trajeto fixo (pela escadinha e pela fileira do banco): anda em linha reta de ponto em ponto, sem desviar
function viajanteTrajeto(n, pts, correndo, fim) {
  n.correndo = correndo; n.vel = correndo ? VEL_CORRIDA : VEL_VIAJANTE; n.pose = null; n.olhar = null; n.trilha = null;
  VIAJ.trajeto = { pts, i: 0, fim };
}
function passoTrajeto(n, dt) {
  const tj = VIAJ.trajeto, pt = tj.pts[tj.i];
  if (!pt) { VIAJ.trajeto = null; n.andando = false; tj.fim(); return; }
  const dx = pt[0] - n.x, dy = pt[1] - n.y, d = Math.hypot(dx, dy);
  if (d < 1) { n.x = pt[0]; n.y = pt[1]; tj.i++; return; }
  const passo = Math.min(d, n.vel * dt);
  n.x += dx / d * passo; n.y += dy / d * passo;
  n.andando = true; n.anim += dt; viraPara(n, dx, dy);
}
// Correndo pelo chão até (x, y), desviando de tudo; se ficar presa tempo demais (alguém parado no caminho), passa
// direto para não empacar
function viajanteCorre(n, x, y, dt) {
  if (!n.correAlvo || n.correAlvo[0] !== x || n.correAlvo[1] !== y) {
    n.correAlvo = [x, y]; n.tCorre = 0; n.tLimite = Math.hypot(x - n.x, y - n.y) / n.vel * 1.8 + 2.5;
  }
  n.tCorre += dt;
  if (n.tCorre > n.tLimite) {
    const dx = x - n.x, dy = y - n.y, d = Math.hypot(dx, dy);
    if (d < 1.5) { n.correAlvo = null; n.trilha = null; return true; }
    const passo = Math.min(d, n.vel * dt); n.x += dx / d * passo; n.y += dy / d * passo;
    n.andando = true; n.anim += dt; viraPara(n, dx, dy); return false;
  }
  if (andarPara(n, x, y, dt)) { n.correAlvo = null; return true; }
  return false;
}
function viajanteSenta(n) {
  VIAJ.sentada = true; VIAJ.estado = 'sentada'; n.pose = 'sentada'; n.dir = 'cima'; n.esquerda = false;
  n.andando = false; n.correndo = false; n.vel = VEL_VIAJANTE; n.olhar = null;
  n.x = ASSENTO_VIAJANTE[0]; n.y = ASSENTO_VIAJANTE[1];
}
// Viu a Lalai pondo o Robson na bolsa enquanto voltava: para e dá a bronca (depois termina de voltar)
function viajantePegaNoFlagra(n) {
  if (!(jog.acao && jog.acao.jabuti && Math.hypot(n.x - VIAJ.bolsa[0], n.y - VIAJ.bolsa[1]) < 90)) return false;
  const jabuti = jog.acao.jabuti; jog.acao.fim = true; jog.acao = null;
  n.andando = false; terminarMochila(jabuti, false); return true;
}
// Na missão ela fica no roteiro (sentada no picadeiro, mesmo à noite). A missão dela acaba quando a Lalai acha a
// bússola: aí, com ela já sentada e a Lalai fora do picadeiro (sem ninguém ver a troca), ela põe a mochila de volta
// e volta à vida livre — passeia pelo circo e dorme na tenda.
const viajanteNaMissao = () => historia.missaoJabutis === 'aceita' && !VIAJ.liberada;
function viajanteLibera(n) {
  VIAJ.liberada = true; VIAJ.bolsa = null; VIAJ.sentada = false; VIAJ.estado = null; VIAJ.trajeto = null; VIAJ.atencao = null; VIAJ.pendente = null;
  n.sprites = SPR_VIAJANTE; n.pose = null; n.olhar = null; n.correndo = false; n.vel = VEL_VIAJANTE; n.andando = false; n.trilha = null;
  n.x = ESCADA_PE[0]; n.y = ESCADA_PE[1]; n.dir = 'baixo'; n.esquerda = false;          // já no chão, ao pé da escadinha
  Object.assign(VIAJ_LIVRE, { rota: null, alvo: null, dormindo: false, indoDormir: false, trocaT: 10 + Math.random() * 20 });
}
function atualizarViajante(n, dt) {
  if (historia.bussola && VIAJ.estado === 'sentada' && area.id !== VIAJ.area && !DialogoCirco.ativo()) { viajanteLibera(n); return; }
  if (VIAJ.reagindo > 0) { n.andando = false; return; }   // falando com a Lalai depois de perceber o Robson
  if (VIAJ.rota) {                                           // indo da praça para o picadeiro
    // só sai quando a Lalai chega na praça, para ela ver para onde a Viajante vai e poder segui-la
    if (VIAJ.aguardaLalai) {
      n.andando = false;
      if (area.id !== 'praca' || corte) return;
      VIAJ.aguardaLalai = false; VIAJ.partida = relogio + 0.8;
    }
    if (relogio < VIAJ.partida) { n.andando = false; return; }
    const perna = VIAJ.rota[VIAJ.perna];
    if (!perna) {                                            // no pé da escadinha: sobe, anda pela fileira e senta
      VIAJ.rota = null;
      viajanteTrajeto(n, [ESCADA_BANCO, ASSENTO_VIAJANTE], false, () => {
        VIAJ.chegou = true; n.sprites = SPR_VIAJANTE_SEM; VIAJ.bolsa = PONTO_MOCHILA.slice();   // tira a mochila e deixa no banco
        viajanteSenta(n);
        Objetivos.definir({ id: 'seguir', texto: 'Siga a Viajante e descubra uma distração',
          detalhe: 'Ela se sentou no primeiro banco da arquibancada, à esquerda da entrada, com a bolsa ao lado.' });
      });
      return;
    }
    if (perna.troca) { viajanteNaArea(perna.troca); n.x = perna.em[0]; n.y = perna.em[1]; n.trilha = null; VIAJ.perna++; VIAJ.ponto = 0; return; }
    const pt = perna.pts[VIAJ.ponto];
    if (!pt) { VIAJ.perna++; VIAJ.ponto = 0; return; }
    if (gemeoAnda(n, pt, dt)) VIAJ.ponto++;
    return;
  }
  if (VIAJ.trajeto) {                                        // na escadinha ou na fileira do banco
    if (VIAJ.estado === 'subindo' && viajantePegaNoFlagra(n)) return;
    passoTrajeto(n, dt); return;
  }
  // distração nova chegando (o canhão estoura depois do pavio)
  if (VIAJ.pendente && relogio >= VIAJ.pendente.em) {
    const p = VIAJ.pendente; VIAJ.pendente = null;
    VIAJ.atencao = { id: p.id, x: p.x, y: p.y, ate: relogio + p.dur };
    if (p.id === 'canhao') {
      if (VIAJ.sentada) {                                    // levanta, larga a bolsa e corre pela fileira até a escadinha
        VIAJ.sentada = false; VIAJ.estado = 'descendo';
        viajanteTrajeto(n, [ESCADA_BANCO, ESCADA_PE], true, () => { VIAJ.estado = 'indo'; n.correndo = true; n.vel = VEL_CORRIDA; });
        return;
      }
      if (VIAJ.estado === 'voltando' || VIAJ.estado === 'olhando') { VIAJ.estado = 'indo'; n.correndo = true; n.vel = VEL_CORRIDA; }
    }
  }
  if (VIAJ.sentada) {                                        // sentada: o corpo fica parado, só a cabeça vira
    n.andando = false; n.pose = 'sentada'; n.dir = 'cima'; n.esquerda = false;
    n.olhar = atencaoAtiva() && Math.abs(VIAJ.atencao.x - n.x) > 6 ? (VIAJ.atencao.x < n.x ? 'esq' : 'dir') : null;
    return;
  }
  if (VIAJ.estado === 'indo' || VIAJ.estado === 'olhando') {  // correndo até o canhão; lá para e fica olhando
    if (!atencaoAtiva()) { VIAJ.estado = 'voltando'; n.correndo = true; n.vel = VEL_CORRIDA; return; }   // acabou: volta
    if (VIAJ.estado === 'olhando') { n.andando = false; viraPara(n, 488 - n.x, 278 - n.y); return; }
    if (viajanteCorre(n, PONTO_CANHAO[0], PONTO_CANHAO[1], dt)) { VIAJ.estado = 'olhando'; n.andando = false; n.correndo = false; }
    return;
  }
  // 'voltando': corre até o pé da escadinha, sobe e volta pela fileira até o lugar dela
  if (viajantePegaNoFlagra(n)) return;
  if (viajanteCorre(n, ESCADA_PE[0], ESCADA_PE[1], dt)) {
    VIAJ.estado = 'subindo';
    viajanteTrajeto(n, [ESCADA_PE, ESCADA_BANCO, ASSENTO_VIAJANTE], true, () => viajanteSenta(n));
  }
}
// ---- Antes da missão: a Viajante passeia pelo circo (praça, tendas, jabutis e picadeiro), andando de verdade
// entre as áreas pelos mesmos caminhos do gêmeo e desviando do cenário de cada uma. Não fica parada "olhando em
// volta": chega num ponto e já segue para o próximo; de tempos em tempos (35 a 65 s) vai para outra área.
// À noite (21h30 às 7h) se recolhe na tenda roxa estrelada das tendas (a da direita) e sai por ela de manhã.
// Quando a missão começa, isso para e vale só o roteiro da missão (atualizarViajante).
const VIAJ_LIVRE = { rota: null, perna: 0, ponto: 0, alvo: null, trocaT: 40, dormindo: false, indoDormir: false };
const VIAJ_AREAS = ['praca', 'tendas', 'jabutis', 'picadeiro'];
const VIAJ_PORTA = [560, 178];                                 // cortina da tenda roxa estrelada (tendas)
const VIAJ_ATE_PORTA = [[440, 236], [560, 200], VIAJ_PORTA];
const viajanteNoite = h => h >= 21.5 || h < 7;                // meia hora depois do gêmeo: não chegam juntos às tendas
function pontosViajante(id) {
  const p = id === 'jabutis' ? PONTOS_GEMEO.jabutisPasseio : id === 'tendas' ? GEMEO_PONTOS : PONTOS_GEMEO[id];
  return (p || []).filter(q => q.acao === 'parar' || q.acao === 'maos');   // só pontos em pé (sentar exige o móvel)
}
const sorteia = lista => lista[Math.floor(Math.random() * lista.length)];
// De manhã a Viajante não vai à área dos jabutis: é quando o gêmeo fica lá e as conversas com a Lalai acontecem
// (pedido do usuário, 2026-12-11: ela entrava no meio do diálogo). Também não entra enquanto houver conversa lá.
const viajanteEvitaJabutis = () => ehManha() || !!(GEMEO_NPC && GEMEO_NPC.conversa && GEMEO_NPC.area === 'jabutis');
const VIAJ_SEM_JABUTIS = ['praca', 'tendas', 'picadeiro'];
function viajanteSaiDosJabutis(n, L) {                       // está lá (ou indo para lá) quando não pode: vai embora
  if (n.area === 'jabutis') {
    L.destino = sorteia(VIAJ_SEM_JABUTIS); L.rota = gemeoRota('jabutis', L.destino); L.perna = 0; L.ponto = 0; L.alvo = null; n.trilha = null;
  } else { L.rota = null; L.destino = null; L.alvo = null; n.trilha = null; }  // estava a caminho: fica onde está
}
function viajanteDorme(n) {                                    // entrou na tenda: some até de manhã
  pescadorNaArea(n, null); n.area = null; n.andando = false; n.trilha = null;
  Object.assign(VIAJ_LIVRE, { rota: null, alvo: null, dormindo: true, indoDormir: false });
}
function viajanteAcorda(n) {                                   // sai pela cortina da tenda
  pescadorNaArea(n, 'tendas'); n.area = 'tendas'; n.x = VIAJ_PORTA[0]; n.y = VIAJ_PORTA[1] + 14;
  n.dir = 'baixo'; n.esquerda = false; n.andando = false; n.trilha = null;
  Object.assign(VIAJ_LIVRE, { rota: null, alvo: null, dormindo: false, indoDormir: false, trocaT: 20 + Math.random() * 20 });
}
// Quando a Lalai dorme e pula as horas, a Viajante já aparece onde estaria (dormindo ou fora da tenda)
function viajanteNaHora(hora) {
  const n = VIAJANTE_NPC; if (!n || viajanteNaMissao()) return;
  if (viajanteNoite(hora)) { if (!VIAJ_LIVRE.dormindo) viajanteDorme(n); }
  else if (VIAJ_LIVRE.dormindo) viajanteAcorda(n);
  else if (VIAJ_LIVRE.indoDormir) { VIAJ_LIVRE.indoDormir = false; VIAJ_LIVRE.rota = null; }
  if (!viajanteNoite(hora) && hora >= 7 && hora < 12 && !VIAJ_LIVRE.dormindo && (n.area === 'jabutis' || VIAJ_LIVRE.destino === 'jabutis')) {
    const p = sorteia(pontosViajante('praca'));
    pescadorNaArea(n, 'praca'); n.area = 'praca'; n.x = p.x; n.y = p.y; n.andando = false; n.trilha = null;
    Object.assign(VIAJ_LIVRE, { rota: null, alvo: null, destino: null });
  }
}
function rotinaViajanteLivre(n, dt) {
  if (!n || viajanteNaMissao() || corte) return;
  const L = VIAJ_LIVRE, noite = viajanteNoite(tempo.hora);
  if (L.dormindo) { if (!noite) viajanteAcorda(n); return; }
  if (noite && !L.indoDormir) {                                // anoiteceu: vai para a tenda
    L.indoDormir = true; L.alvo = null; L.destino = null; L.perna = 0; L.ponto = 0; n.trilha = null;
    L.rota = (n.area === 'tendas' ? [] : gemeoRota(n.area, 'tendas')).concat([{ pts: VIAJ_ATE_PORTA }, { some: true }]);
  } else if (!noite && L.indoDormir) { L.indoDormir = false; L.rota = null; }   // amanheceu antes de chegar
  if (!L.indoDormir && viajanteEvitaJabutis() && (L.destino === 'jabutis' || (n.area === 'jabutis' && !(L.rota && L.destino !== 'jabutis'))))
    viajanteSaiDosJabutis(n, L);
  if (L.rota) {                                              // indo para outra área (ou para a tenda)
    const perna = L.rota[L.perna];
    if (!perna) { L.rota = null; L.alvo = null; L.destino = null; L.trocaT = 35 + Math.random() * 30; return; }
    if (perna.some) { viajanteDorme(n); return; }
    if (perna.troca) { pescadorNaArea(n, perna.troca); n.area = perna.troca; n.x = perna.em[0]; n.y = perna.em[1]; n.trilha = null; L.perna++; L.ponto = 0; return; }
    const pt = perna.pts[L.ponto];
    if (!pt) { L.perna++; L.ponto = 0; return; }
    if (andarPara(n, pt[0], pt[1], dt)) L.ponto++;
    return;
  }
  L.trocaT -= dt;
  if (L.alvo) {                                              // indo até um ponto da área; chegando, já segue
    if (andarPara(n, L.alvo.x, L.alvo.y, dt)) L.alvo = null;
    else return;
  }
  if (L.trocaT <= 0) {                                       // hora de ir para outra área
    L.destino = sorteia(VIAJ_AREAS.filter(id => id !== n.area && !(id === 'jabutis' && viajanteEvitaJabutis())));
    L.rota = gemeoRota(n.area, L.destino); L.perna = 0; L.ponto = 0; n.trilha = null;
    return;
  }
  const gente = AREAS[n.area].npcs;
  const pts = pontosViajante(n.area).filter(q => Math.hypot(q.x - n.x, q.y - n.y) > 30 && !pontoTomado(n, q, gente));
  if (pts.length) L.alvo = sorteia(pts); else n.andando = false;
}
// Onde fica o balão de cada um que fala nas cenas da missão
function posicaoDe(quem) {
  if (quem === 'lalai') {
    const G = GEMEO_NPC, naFrente = !!(G && G.conversa && G.area === area.id && jog.y - G.y > 14 && Math.abs(jog.x - G.x) < 40);
    return { x: jog.x, topo: jog.y - 32, base: jog.y + 2, abaixo: naFrente };
  }
  if (quem === 'viajante') return { x: VIAJANTE_NPC.x, topo: VIAJANTE_NPC.y - 48 };
  if (quem === 'bobinsky') return BOBINSKY_NPC ? { x: BOBINSKY_NPC.x, topo: BOBINSKY_NPC.y - 46 } : null;
  return { x: GEMEO_NPC.x, topo: GEMEO_NPC.y - 46 };
}
let BOBINSKY_NPC = null;
// ---- Pegar, carregar e largar um Robson
function pegarJabuti(n) {
  pescadorNaArea(n, null); n.parado = false; n.escondido = 0; n.abrigado = false;
  const i = jabutisVoltando.indexOf(n); if (i >= 0) jabutisVoltando.splice(i, 1);
  jog.carrega = n;
}
function porNoChao() {
  const n = jog.carrega; if (!n) return;
  jog.carrega = null;
  n.x = jog.x + (jog.dir === 'lado' ? (jog.esquerda ? -14 : 14) : 0);
  n.y = jog.y + (jog.dir === 'cima' ? -8 : jog.dir === 'baixo' ? 10 : 2);
  n.dir = jog.dir; n.esquerda = jog.esquerda; n.andando = false; n.anim = 0; n.espera = 0.5;
  pescadorNaArea(n, area.id);
  const dentroDoCercado = area.id === 'jabutis' && n.x > CERCADO[0] && n.x < CERCADO[2] && n.y > CERCADO[1] && n.y < CERCADO[3];
  // Com a missão em andamento ele fica imóvel, esperando ela voltar. Fora disso, volta andando para a área dele.
  if (historia.missaoJabutis === 'aceita' && !historia.bussola) { n.parado = true; return; }
  n.parado = false;
  if (!dentroDoCercado) voltarParaOCercado(n, area.id);
}
// ---- Volta do Robson para a área dele (andando de verdade, atravessando as áreas; não se encolhe no caminho)
const jabutisVoltando = [];
// Caminho de volta ao cercado a partir de uma área. Onde não há caminho conhecido (entrada, bastidores, deck),
// ele sai de cena e reaparece no cercado — o jogador não acompanha o trajeto nessas áreas.
function rotaAteOCercado(id) {
  if (id === 'jabutis' || id === 'praca') return gemeoRota(id, 'jabutis');
  if (GEMEO_CAMINHO[id + '>praca']) return gemeoRota(id, 'jabutis');
  return null;
}
function voltarParaOCercado(n, idArea) {
  n.parado = false; n.escondido = 0; n.abrigado = false; n.indoAbrigo = 0;
  n.area = idArea; n.livres = []; n.vel = 18; n.contorna = 0; n.preso = 0; n.ptAtual = null;
  const rota = rotaAteOCercado(idArea);
  n.voltando = rota && rota.length ? rota : [{ atalho: true }];
  n.perna = 0; n.ponto = 0;
  if (!jabutisVoltando.includes(n)) jabutisVoltando.push(n);
}
function soltarJabutiDevolvido(n) {                        // a Viajante tira o jabuti da mochila e põe no chão
  const v = VIAJANTE_NPC;
  n.x = (VIAJ.bolsa ? VIAJ.bolsa[0] : v.x) + 18; n.y = (VIAJ.bolsa ? VIAJ.bolsa[1] : v.y) + 4; n.dir = 'lado'; n.esquerda = false;
  if (VIAJ.area === 'picadeiro') n.y = Math.min(n.y, 294);
  pescadorNaArea(n, VIAJ.area);
  voltarParaOCercado(n, VIAJ.area);
}
function rotinaJabutisVoltando(dt) {
  for (let i = jabutisVoltando.length - 1; i >= 0; i--) {
    const n = jabutisVoltando[i];
    const perna = n.voltando && n.voltando[n.perna];
    if (!perna) {                                          // chegou: volta a viver no cercado
      jabutisVoltando.splice(i, 1); n.voltando = null; n.vel = 6; n.andando = false;
      n.alvo = [CERCADO[0] + Math.random() * (CERCADO[2] - CERCADO[0]), CERCADO[1] + Math.random() * (CERCADO[3] - CERCADO[1])];
      n.espera = 0.5 + Math.random(); n.preso = 0;
      if (!AREAS.jabutis.npcs.includes(n)) { pescadorNaArea(n, 'jabutis'); n.x = 448; n.y = 222; n.area = 'jabutis'; }
      continue;
    }
    if (perna.atalho) { pescadorNaArea(n, 'jabutis'); n.area = 'jabutis'; n.x = 448; n.y = 222; n.perna++; n.ponto = 0; continue; }
    if (perna.troca || perna.aparece) { const id = perna.troca || perna.aparece; pescadorNaArea(n, id); n.area = id; n.x = perna.em[0]; n.y = perna.em[1]; n.perna++; n.ponto = 0; continue; }
    const pt = perna.pts[n.ponto];
    if (!pt) { n.perna++; n.ponto = 0; continue; }
    if (gemeoAnda(n, pt, dt)) n.ponto++;
  }
}
// ---- Pôr o Robson na mochila: 3 segundos. Dá certo só se a distração durar até o fim.
function porNaMochila() {
  const n = jog.carrega; if (!n) return;
  const alvo = VIAJ.bolsa;
  jog.carrega = null;
  const de = [jog.x, jog.y];
  const ac = { t: 0, fim: false };
  ac.passo = dt => {
    ac.t += dt; jog.x = de[0]; jog.y = de[1];
    viraPara(jog, alvo[0] - jog.x, alvo[1] - jog.y);
    if (ac.t >= MOCHILA_DUR) { ac.fim = true; terminarMochila(n, !viajanteVeABolsa()); }
  };
  ac.desenhar = () => {
    const k = clamp01(ac.t / MOCHILA_DUR);
    desenharPessoa(SPR_CARREGA[jog.dir][0], Math.round(jog.x), Math.round(jog.y), jog.dir === 'lado' && jog.esquerda, LALAI_OX, LALAI_OY, 6);
    if (k < 0.8) { // o jabuti desce da mão dela para dentro da mochila
      const jx = Math.round(jog.x + (alvo[0] - jog.x) * k), jy = Math.round(jog.y - 14 + (alvo[1] - 6 - (jog.y - 14)) * k);
      const im = SPR_JABUTI.baixo[0]; ctx.drawImage(im, jx - 14, jy - 21);
    }
  };
  jog.acao = ac; ac.jabuti = n;                                    // referência para interceptação pelo caminhoVolta
  jog.uso = null; jog.andando = false;
}
function terminarMochila(n, deuCerto) {
  if (deuCerto) { acharBussola(n); return; }
  // Ela percebe (falas do usuário): vira para a Lalai, tira o Robson, põe no chão e ele volta andando sozinho
  VIAJ.atencao = null; VIAJ.pendente = null; VIAJ.exclamou = relogio; VIAJ.reagindo = 99;
  const v = VIAJANTE_NPC;
  DialogoCirco.iniciar([
    { acao: () => { viraPara(v, jog.x - v.x, jog.y - v.y); viraPara(jog, v.x - jog.x, v.y - jog.y); } },
    { espera: 0.3 },
    { fala: 'viajante', texto: 'Ei! O que você está fazendo com a minha bolsa?!' },
    { acao: () => { soltarJabutiDevolvido(n); } },                       // tira o Robson e põe no chão
    { espera: 0.5 },
    { fala: 'viajante', texto: 'De onde saiu esse pequeno sujeito? Aqui não é lugar para você ficar!' },
    { espera: 0.4 },                                                      // ele começa a caminhar de volta
    { fala: 'viajante', texto: 'E você, mocinha, tenha mais cuidado com os pertences dos outros!' }
  ], {
    manual: true,
    posicao: posicaoDe, outro: quem => quem === 'viajante' ? 'lalai' : 'viajante', quemResponde: 'lalai',
    aoTerminar: () => { VIAJ.reagindo = 0; VIAJ.devolver = null; saidaEspera = 0.3; }
  });
}
function acharBussola(n) {
  historia.bussola = true;
  mostraBussola = { t: 0 };                                 // animação de descoberta, acima da Lalai
  pescadorNaArea(n, null); n.parado = false; n.voltando = null;   // o Robson fica na mochila (fim do experimento)
  const i = jabutisVoltando.indexOf(n); if (i >= 0) jabutisVoltando.splice(i, 1);
  Objetivos.adicionarObjeto({ id: 'bussola', nome: 'Bússola mecânica', img: imgBussola });
  Objetivos.concluir('tarefa'); Objetivos.concluir('seguir');
  Objetivos.definir({ id: 'contar', texto: 'Volte e conte ao Bobinsky o que aconteceu',
    detalhe: () => 'Ele fica na área dos jabutis de manhã.' });
}
// Com a bússola e o Bobinsky fora dos jabutis (não é manhã): dormir numa tenda até a hora que quiser
function vigiarHoraDeContar() {
  if (!historia.bussola || historia.contou) { if (historia.pedeDormir) { historia.pedeDormir = false; Objetivos.remover('dormir'); } return; }
  if (!ehManha() && !historia.pedeDormir) {
    historia.pedeDormir = true;
    Objetivos.definir({ id: 'dormir', texto: 'Espere amanhecer ou durma em uma das tendas',
      detalhe: 'O Bobinsky só fica com os jabutis de manhã. Dá para esperar o tempo passar ou dormir: na porta de qualquer tenda, escolha a hora de acordar.' });
  } else if (ehManha() && historia.pedeDormir) { historia.pedeDormir = false; Objetivos.concluir('dormir'); }
}
// Bússola das fendas (aprovada em 11/12): o desenho fica em ../comum/bussola.js, o mesmo do Ato IV. Parada (o
// ícone de "Objetos") fica apagada; na mão da Lalai ela acorda (a agulha procura e trava; o rasgo e a ponta acendem).
const bussolaSprite = BussolaFendas.desenhar(BussolaFendas.ANG_PARADA, 0, 0);
const bussolaViva = { ang: 70, vel: 0 };
function desenharBussolaViva(bx, by, t) {
  // a agulha é uma mola: procura nos primeiros segundos e depois trava na direção da fenda
  const alvo = t < 1.6 ? BussolaFendas.ANG_PARADA + 70 * Math.sin(t * 2.3) + 30 * Math.sin(t * 5.1) : BussolaFendas.ANG_PARADA;
  bussolaViva.vel += ((alvo - bussolaViva.ang) * 30 - bussolaViva.vel * 6) / 60; bussolaViva.ang += bussolaViva.vel / 60;
  const brilho = Math.min(1, t / 0.6) * (0.7 + 0.3 * Math.sin(t * 3.2));
  ctx.drawImage(BussolaFendas.desenhar(bussolaViva.ang, brilho, t), bx - BussolaFendas.CX, by - BussolaFendas.CY);
}
const imgBussola = bussolaSprite.toDataURL();
// Ícone do ingresso no quadro "Objetos": a arte grande (assets/images/ticket.png) vira borrão nesse tamanho, então o
// ícone é um ingresso simples em pixel art — vermelho, recortes redondos nas laterais, borda creme, picote, canhoto
// creme e uma estrela dourada no meio
const imgIngresso = mk(26, 14, g => {
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const OUT = '#24121a', VERM = '#b8323a', VERM_E = '#8a2230', CREME = '#f0e0b0', OURO = '#f0b43c';
  R(0, 0, 26, 14, OUT); R(1, 1, 24, 12, VERM); R(1, 11, 24, 2, VERM_E);              // corpo, com sombra embaixo
  for (const [x, y] of [[0, 5], [0, 6], [0, 7], [0, 8], [1, 6], [1, 7], [25, 5], [25, 6], [25, 7], [25, 8], [24, 6], [24, 7]]) g.clearRect(x, y, 1, 1);
  R(1, 5, 1, 1, OUT); R(1, 8, 1, 1, OUT); R(2, 6, 1, 2, OUT); R(24, 5, 1, 1, OUT); R(24, 8, 1, 1, OUT); R(23, 6, 1, 2, OUT); // contorno dos recortes
  R(3, 2, 15, 1, CREME); R(3, 11, 15, 1, CREME); R(3, 2, 1, 3, CREME); R(3, 9, 1, 3, CREME); R(17, 2, 1, 10, CREME); // borda creme
  for (let y = 1; y < 13; y += 2) R(19, y, 1, 1, OUT);                                  // picote
  R(20, 1, 3, 12, CREME); R(20, 4, 3, 1, VERM); R(20, 9, 3, 1, VERM);                   // canhoto
  R(10, 4, 1, 1, OURO); R(8, 6, 5, 1, OURO); R(9, 7, 3, 1, OURO); R(9, 8, 1, 1, OURO); R(11, 8, 1, 1, OURO); R(10, 5, 1, 1, OURO); // estrela
}).toDataURL();
let mostraBussola = null;   // animação de descoberta: a bússola sobe acima da Lalai com brilhos
// ---- Objetos e Objetivos (objetivos.js) — PROTÓTIPO; os TEXTOS dos objetivos são PROPOSTA minha.
// Os objetivos ficam sempre na tela, resumidos, e mudam conforme a Lalai explora e descobre coisas. Ela conhece
// o gêmeo como "Bobinsky", então é esse o nome que aparece.
Objetivos.montar(document.querySelector('.stage'));
Objetivos.adicionarObjeto({ id: 'ingresso', nome: 'Ingresso do circo', img: imgIngresso }); // ganho do Vigia na floresta
const ehManha = () => tempo.hora >= 7 && tempo.hora < 12;
// Objetivos que nascem ao CHEGAR numa área (cada um só aparece uma vez). Ao conhecer o Bobinsky, o objetivo da
// área dos jabutis passa a ser a conversa com ele; fora da manhã, o detalhe lembra o horário dele.
const OBJ_AREA = {
  jabutis: () => ({ id: 'bobinsky', texto: 'Fale com o Bobinsky',
    detalhe: () => historia.encontroGemeo
      ? (ehManha() ? 'Ele está aqui, com os jabutis.' : 'Ele só fica na área dos jabutis de manhã.')
      : (ehManha() ? 'O homem de cartola está aqui, com os jabutis.' : 'Tem um homem de cartola que cuida dos jabutis. Ele só aparece de manhã.') }),
  deck: () => ({ id: 'deck', tipo: 'opcional', texto: 'Converse com o pescador', detalhe: 'Ele passa o dia pescando no deck e sobe para a fogueira ao entardecer.' }),
  tendas: () => ({ id: 'tendas', tipo: 'opcional', texto: 'Conheça as tendas dos habitantes', detalhe: 'Quatro tendas em volta de uma fogueira. Alguém mora em cada uma.' })
};
const areasVistas = {};
function objetivosDaArea(id) {
  if (areasVistas[id]) return;
  areasVistas[id] = true;
  const f = OBJ_AREA[id]; if (f) Objetivos.definir(f());
}
Objetivos.definir({ id: 'explorar', texto: 'Explore o circo', detalhe: 'O Vigia disse que aqui haveria um caminho e respostas.' });
// ---- Conversa com o Bobinsky (o gêmeo): os dois um na frente do outro — ele de frente para a câmera (o jogador vê
// o rosto e as expressões) e a Lalai logo abaixo, de costas, olhando para ele. Se onde ele está não sobra espaço
// embaixo (laguinho, cerca, cocho), ele dá uns passos até um lugar que sobre.
const CONVERSA_DY = 34;
function lalaiCenarioLivre(A, x, y) {                    // a Lalai cabe ali (só o cenário)
  const [lx0, ly0, lx1, ly1] = A.limites;
  if (x < lx0 || x > lx1 || y < ly0 || y > ly1) return false;
  for (const c of A.colisoes) if (x - 6 < c[2] && x + 6 > c[0] && y - 5 < c[3] && y + 1 > c[1]) return false;
  return !(A.nivel && A.nivel(x, y) !== 0);
}
function lugarDaConversa(G) {
  const A = AREAS[G.area];
  const cabe = (x, y) => cenarioLivre(G, A, x, y, false) && lalaiCenarioLivre(A, x, y + CONVERSA_DY) && lalaiCenarioLivre(A, x, y + CONVERSA_DY / 2);
  if (cabe(G.x, G.y)) return [G.x, G.y];
  for (let r = 6; r <= 78; r += 6) for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2, x = Math.round(G.x + Math.cos(a) * r), y = Math.round(G.y + Math.sin(a) * r);
    if (cabe(x, y)) return [x, y];
  }
  return [G.x, G.y];
}
// Na conversa o gêmeo e o Bobinsky ficam sempre de frente para a câmera; só a Lalai vira para os lados
const olharNaConversa = (a, b) => {
  if (a === GEMEO_NPC || (BOBINSKY_NPC && a === BOBINSKY_NPC)) { a.dir = 'baixo'; a.esquerda = false; return; }
  viraPara(a, b.x - a.x, b.y - a.y);
};
// A Lalai anda sozinha até (tx, ty) pelo caminho calculado, desviando dos Robsons (se um fecha a passagem, ela
// refaz o caminho); ao mesmo tempo o gêmeo vai para (gx, gy). Quando os dois chegam, começa a conversa.
function andaLalaiAte(tx, ty, aoChegar, G, gx, gy) {
  jog.andando = false; jog.uso = null; jog.anim = 0;
  const VEL_AUTO = 55;
  const alguemAli = (x, y) => area.npcs.some(o => x - 7 < o.x + (o.hw || 6) && x + 7 > o.x - (o.hw || 6) && y - 6 < o.y + 2 && y + 2 > o.y - 7);
  const ok = comGente => (x, y) => lalaiCenarioLivre(area, x, y) && (!comGente || !alguemAli(x, y));
  let trilha = acharCaminho(ok(true), jog.x, jog.y, tx, ty) || acharCaminho(ok(false), jog.x, jog.y, tx, ty) || [[tx, ty]];
  let i = 0, preso = 0, refez = 0, lalaiOk = false, gemeoOk = !G;
  const a = {
    fim: false, anda: false,
    passo(dt) {
      if (G && !gemeoOk) { gemeoOk = andarPara(G, gx, gy, dt); if (gemeoOk) { G.andando = false; G.dir = 'baixo'; G.esquerda = false; } }
      a.anda = false;
      if (!lalaiOk) {
        const pt = trilha[i];
        if (!pt) lalaiOk = true;
        else {
          const dx = pt[0] - jog.x, dy = pt[1] - jog.y, d = Math.hypot(dx, dy);
          if (d < 1.5) i++;
          else {
            const passo = Math.min(d, VEL_AUTO * dt), nx = jog.x + dx / d * passo, ny = jog.y + dy / d * passo;
            if (livreEm(nx, ny)) { jog.x = nx; jog.y = ny; preso = 0; jog.anim += dt; a.anda = true; }
            else if ((preso += dt) > 0.4) {                // um Robson parou na frente: outro caminho
              preso = 0; i = 0;
              trilha = acharCaminho(ok(true), jog.x, jog.y, tx, ty) || trilha;
              if (++refez > 10) lalaiOk = true;
            }
            viraPara(jog, dx, dy);
          }
        }
      }
      if (lalaiOk && G) viraPara(jog, G.x - jog.x, G.y - jog.y);
      if (lalaiOk && gemeoOk) { if (G) { G.dir = 'baixo'; G.esquerda = false; } a.fim = true; aoChegar(); }
    },
    desenhar() {
      const fr = a.anda ? PASSOS[Math.floor(jog.anim * 8) % 4] : 0;
      desenharPessoa(SPR[jog.dir][fr], Math.round(jog.x), Math.round(jog.y), jog.dir === 'lado' && jog.esquerda, LALAI_OX, LALAI_OY, 6);
    }
  };
  jog.acao = a;
}
// O Bobinsky verdadeiro vem da praça pela trilha do leste (de fora da tela), entra pela abertura do cercado e para ao
// lado do irmão, de frente para a câmera
// O lugar precisa estar livre do cenário E de gente (nenhum Robson em cima) e ter caminho desde a trilha do leste
// (pedido do usuário, 2026-12-11: ele não pode ficar preso antes de chegar ao lado do irmão)
const ENTRADA_BOBINSKY = [600, 222];
function lugarDoBobinsky(G) {
  const A = AREAS.jabutis, B = { livres: [] };
  const cabe = (x, y, gente) => cenarioLivre(B, A, x, y, gente) && cenarioLivre(G, A, x, y, false);
  const candidatos = [[30, 0], [-30, 0], [32, -8], [-32, -8], [36, 6], [-36, 6], [26, -16], [-26, -16], [44, 0], [-44, 0]]
    .map(([dx, dy]) => [G.x + dx, G.y + dy]).filter(([x, y]) => Math.hypot(x - jog.x, y - jog.y) > 22);
  for (const [x, y] of candidatos)
    if (cabe(x, y, true) && acharCaminho((px, py) => cabe(px, py, false), ENTRADA_BOBINSKY[0], ENTRADA_BOBINSKY[1], x, y)) return [x, y];
  const so = candidatos.find(([x, y]) => cabe(x, y, false));
  return so || [G.x + 30, G.y];
}
// Enquanto ele vem, o lugar fica guardado: os Robsons desviam dele (é uma colisão só para os outros; ele a atravessa)
function reservarLugarBobinsky(b) {
  const r = [b.lugar[0] - 8, b.lugar[1] - 6, b.lugar[0] + 8, b.lugar[1] + 1];
  AREAS.jabutis.colisoes.push(r); b.reserva = r; b.livres = [r];
}
function soltarReservaBobinsky(b) {
  if (!b || !b.reserva) return;
  const i = AREAS.jabutis.colisoes.indexOf(b.reserva); if (i >= 0) AREAS.jabutis.colisoes.splice(i, 1);
  b.reserva = null; b.livres = [];
}
function bobinskyChegou(b) {
  b.x = b.lugar[0]; b.y = b.lugar[1]; b.chegou = true; b.andando = false; b.dir = 'baixo'; b.esquerda = false;
  b.trilha = null; b.passagem = null; soltarReservaBobinsky(b);
}
function andarBobinsky(dt) {
  const b = BOBINSKY_NPC; if (!b) return;
  if (b.chegou) {
    if (!historia.contou || DialogoCirco.ativo() || b.area !== 'jabutis') return;
    if (b.passeio) {
      if (andarPara(b, b.passeio.x, b.passeio.y, dt)) { b.andando = false; b.dir = b.passeio.dir; b.esquerda = b.passeio.esq; b.passeio = null; b.espera = 2.5 + Math.random() * 3.5; }
      return;
    }
    b.andando = false;
    if (area.id === 'jabutis' && Math.hypot(jog.x - b.x, jog.y - b.y) < 46) { viraPara(b, jog.x - b.x, jog.y - b.y); b.espera = Math.max(b.espera || 0, 1); return; }
    if ((b.espera = (b.espera || 0) - dt) > 0) return;
    const pts = PONTOS_GEMEO.jabutisPasseio.filter(q => Math.hypot(q.x - POSTO_JABUTIS.x, q.y - POSTO_JABUTIS.y) > 24 && Math.hypot(q.x - b.x, q.y - b.y) > 10);
    b.passeio = pts[Math.floor(Math.random() * pts.length)];
    return;
  }
  if (b.x > ENTRADA_BOBINSKY[0]) { b.x -= b.vel * dt; b.andando = true; b.anim += dt; b.dir = 'lado'; b.esquerda = true; return; } // ainda na trilha
  if (b.passagem) {                                       // passando por quem fechou o caminho: só o cenário conta
    const pt = b.passagem[0];
    if (!pt) { bobinskyChegou(b); return; }
    const dx = pt[0] - b.x, dy = pt[1] - b.y, d = Math.hypot(dx, dy);
    if (d < 1.5) { b.passagem.shift(); return; }
    const passo = Math.min(d, b.vel * dt);
    b.x += dx / d * passo; b.y += dy / d * passo; b.andando = true; b.anim += dt; viraPara(b, dx, dy);
    return;
  }
  // anda desviando de quem estiver no caminho (andarPara); se em 1,6 s não chegar mais perto do lugar — um Robson
  // parado olhando a Lalai, alguém na passagem —, segue mesmo assim pelo caminho do cenário, em vez de travar
  const chegou = andarPara(b, b.lugar[0], b.lugar[1], dt), dist = Math.hypot(b.x - b.lugar[0], b.y - b.lugar[1]);
  if (dist < (b.melhor === undefined ? Infinity : b.melhor) - 0.5) { b.melhor = dist; b.semAvanco = 0; } else b.semAvanco = (b.semAvanco || 0) + dt;
  if (chegou && dist < 3) { bobinskyChegou(b); return; }
  if (chegou || b.semAvanco > 1.6) {
    const A = AREAS.jabutis, de = [b.x, b.y];
    const caminho = acharCaminho((x, y) => cenarioLivre(b, A, x, y, true), de[0], de[1], b.lugar[0], b.lugar[1])
      || acharCaminho((x, y) => cenarioLivre(b, A, x, y, false), de[0], de[1], b.lugar[0], b.lugar[1]) || [];
    const u = caminho[caminho.length - 1];
    if (!u || u[0] !== b.lugar[0] || u[1] !== b.lugar[1]) caminho.push(b.lugar.slice());
    b.passagem = caminho; b.trilha = null;
  }
}
function gemeoConversaPerto() {
  const G = GEMEO_NPC;
  if (DialogoCirco.ativo() || jog.acao || area.id !== 'jabutis' || G.area !== 'jabutis') return null;
  if (G.atividade !== 'jabutis' || G.rota || G.estado === 'sentado') return null;
  if (Math.hypot(jog.x - G.x, jog.y - G.y) > 80) return null;
  const acao = !historia.encontroGemeo ? iniciarEncontroGemeo
             : historia.missaoJabutis === 'recusada' ? voltarAoGemeo
             : (historia.bussola && !historia.contou) ? contarAoGemeo
             : null;
  if (!acao) return null;
  return { acao: () => {
    const f = lugarDaConversa(G);
    G.conversa = true; G.andando = false; G.estado = 'parado'; G.pose = null; G.gesto = null; G.espera = 2; G.alvo = null; G.livres = []; G.ordem = undefined;
    andaLalaiAte(f[0], f[1] + CONVERSA_DY, acao, G, f[0], f[1]);
  }, cx: G.x, fy: G.y };
}
// Volta ao gêmeo depois de achar a bússola: o resultado do "experimento", a surpresa dele, a entrada do Bobinsky
// verdadeiro e a explicação da bússola (texto do usuário, 2026-12-04). O gêmeo NÃO conhece a bússola.
function contarAoGemeo() {
  const G = GEMEO_NPC;
  G.conversa = true; G.andando = false; G.estado = 'parado'; G.pose = null; G.gesto = null; G.espera = 2; G.alvo = null;
  jog.andando = false; jog.uso = null;
  const olha = olharNaConversa;
  const encara = (a, b) => { a.dir = 'lado'; a.esquerda = b.x < a.x; };   // os irmãos falando entre si: sempre de perfil, um para o outro
  // O Bobinsky verdadeiro vem da praça andando (ver andarBobinsky) e para ao lado do irmão
  const entraBobinsky = () => {
    BOBINSKY_NPC = { tipo: 'bobinsky', x: 662, y: 222, sprites: SPR_BOBINSKY, olhaJogadora: false, dir: 'lado', esquerda: true,
      andando: true, anim: 0, ox: GEMEO_OX + 1, oy: GEMEO_OY + 1, rx: 8, vel: 40, area: 'jabutis', livres: [], hw: 7,
      chegou: false, lugar: lugarDoBobinsky(G) };
    AREAS.jabutis.npcs.push(BOBINSKY_NPC);
    reservarLugarBobinsky(BOBINSKY_NPC);
  };
  DialogoCirco.iniciar([
    { acao: () => { olha(G, jog); olha(jog, G); } },
    { espera: 0.3 },
    { fala: 'lalai', texto: 'Bobinsky! Acho que consegui fazer o experimento!' },
    { fala: 'gemeo', texto: 'Magnífico! E então? O que aconteceu com nosso pequeno explorador?' },
    { fala: 'lalai', texto: 'Eu consegui colocar um dos Robsons na bolsa dela. Mas encontrei uma coisa lá dentro...' },
    { acao: () => { mostraBussola = { t: 0, segura: true }; G.gesto = 'surpresa'; } },   // Lalai mostra a bússola; ele se espanta
    { espera: 0.8 },
    { fala: 'lalai', texto: 'Você sabe o que é?' },
    { espera: 0.8 },                                                      // ele observa, surpreso de verdade
    { fala: 'gemeo', texto: 'Mas... mas o que é isso?' },
    // --- entrada do Bobinsky verdadeiro
    { acao: entraBobinsky },
    { ate: () => BOBINSKY_NPC.x < 600 },                                  // aparece na trilha antes de falar
    { fala: 'bobinsky', texto: 'O que está aprontando desta vez?' },
    { ate: () => BOBINSKY_NPC.chegou },
    // entre eles: um vira para o outro (de perfil)
    { acao: () => { G.gesto = null; encara(G, BOBINSKY_NPC); olha(jog, BOBINSKY_NPC); } },
    { espera: 0.25 },
    { acao: () => { encara(BOBINSKY_NPC, G); } },
    { fala: 'gemeo', texto: 'Ah! Meu irmão! Que surpresa agradável!' },
    { fala: 'bobinsky', texto: 'Não tente mudar de assunto. Estou vendo que voltou a se passar por mim!' },
    { acao: () => { olha(jog, G); } }, { espera: 0.5 }, { acao: () => { olha(jog, BOBINSKY_NPC); } },  // ela olha de um para o outro
    { fala: 'lalai', texto: 'Espera... Vocês são...?' },
    // com a Lalai: os dois viram para ela (de frente para a câmera), um depois do outro
    { acao: () => { olha(BOBINSKY_NPC, jog); } },
    { espera: 0.3 },
    { acao: () => { olha(G, jog); } },
    { fala: 'bobinsky', texto: 'Ah! Perdoe-me. Acho que devemos começar pelas apresentações. Eu sou o verdadeiro Bobinsky.' },
    { acao: () => { encara(BOBINSKY_NPC, G); } }, { espera: 0.45 },    // olha de relance para o irmão ao apresentá-lo...
    { acao: () => { olha(BOBINSKY_NPC, jog); } },                        // ...e volta para a Lalai
    { fala: 'bobinsky', texto: 'E este é meu irmão gêmeo. Pelo visto, ele resolveu se divertir um pouco às suas custas.' },
    { acao: () => Objetivos.descoberta({ id: 'gemeo', texto: 'Bobinsky tem um irmão gêmeo que se passa por ele.' }) },
    { acao: () => { encara(G, BOBINSKY_NPC); } }, { espera: 0.25 },    // o gêmeo se vira para se defender...
    { acao: () => { encara(BOBINSKY_NPC, G); } },                        // ...e o irmão vira para ouvi-lo
    { fala: 'gemeo', texto: 'Não seja tão severo! Foi apenas uma experiência científica!' },
    { fala: 'bobinsky', texto: 'Experiência científica? Sei muito bem como são as suas experiências...' },
    { acao: () => Objetivos.descoberta({ id: 'missao_falsa', texto: 'A missão era falsa: o gêmeo inventou o experimento dos Robsons.' }) },
    { acao: () => { olha(BOBINSKY_NPC, jog); } },                        // volta a atenção para a bússola
    { espera: 0.3 },
    { acao: () => { olha(G, jog); } },
    { fala: 'bobinsky', texto: 'O que é isso nas suas mãos?' },
    { fala: 'bobinsky', texto: 'Você encontrou uma bússola de fendas?' },
    // --- explicação da bússola
    { fala: 'bobinsky', texto: 'Este não é um instrumento comum. Essa bússola é capaz de apontar para as fendas que conectam os diferentes mundos.' },
    { fala: 'bobinsky', texto: 'Ela poderá ajudá-la a encontrar caminhos entre os territórios e, quem sabe, descobrir uma maneira de voltar para casa.' },
    { acao: () => Objetivos.descoberta({ id: 'bussola', texto: 'A bússola aponta para as fendas entre os mundos.' }) },
    { fala: 'lalai', texto: 'Então ela pode me mostrar o caminho?' },
    { fala: 'bobinsky', texto: 'Exatamente! Mas tenha cuidado. A bússola indica onde estão as fendas, não garante que todos os caminhos sejam seguros.' },
    { espera: 0.6 },                                                      // ele observa o instrumento
    { fala: 'bobinsky', texto: 'Parece que ela já está reagindo... Creio que está tentando indicar alguma coisa!' }
  ], {
    manual: true,
    posicao: posicaoDe,
    outro: quem => quem === 'lalai' ? 'gemeo' : 'lalai',
    quemResponde: 'lalai',
    aoTerminar: () => {
      G.conversa = false; G.gesto = null; G.espera = 2; saidaEspera = 0.3;
      historia.contou = true; mostraBussola = null;
      if (BOBINSKY_NPC) { soltarReservaBobinsky(BOBINSKY_NPC); BOBINSKY_NPC.passagem = null; BOBINSKY_NPC.chegou = true; BOBINSKY_NPC.trilha = null; BOBINSKY_NPC.andando = false; BOBINSKY_NPC.espera = 1.5; }
      Objetivos.concluir('contar');
      Objetivos.definir({ id: 'fenda', texto: 'Siga a direção que a bússola aponta',
        detalhe: 'Ela aponta para as fendas entre os mundos. Nem toda fenda é segura. Segure B (no tablet, o botão da bússola) para ver para onde ela aponta.' });
    }
  });
}
// Conversa de volta depois de recusar (texto do usuário, 2026-12-03). Pode se repetir quantas vezes ela quiser.
function voltarAoGemeo() {
  const G = GEMEO_NPC;
  G.conversa = true; G.andando = false; G.estado = 'parado'; G.pose = null; G.gesto = null; G.espera = 2; G.alvo = null;
  jog.andando = false; jog.uso = null;
  const olha = olharNaConversa;
  let aceitou = false;
  DialogoCirco.iniciar([
    { acao: () => { olha(G, jog); olha(jog, G); } },
    { espera: 0.3 },
    { fala: 'gemeo', texto: 'Você voltou, que bom te ver! Está pronta para me ajudar agora?' },
    { opcoes: [
      { texto: 'Estou pronta!', acao: () => { aceitou = true; } },
      { texto: 'Ainda quero explorar um pouco.', acao: () => { aceitou = false; } }
    ] },
    { se: () => !aceitou, fala: 'gemeo', texto: 'Certo, me procure depois, estou sempre por aqui de manhã.' },
    ...passosDaMissao(G).map(p => ({ ...p, se: () => aceitou }))
  ], {
    manual: true,
    posicao: quem => corte ? CORTE_BALAO : posicaoDe(quem),
    outro: quem => corte ? null : quem === 'gemeo' ? 'lalai' : 'gemeo',
    quemResponde: 'lalai',
    aoTerminar: () => {
      G.conversa = false; G.gesto = null; G.espera = 2; saidaEspera = 0.3;
      if (corte) { area = corte.areaAnterior; corte = null; }
      if (aceitou) { comecarMissaoJabutis(); } else {
        Objetivos.definir({ id: 'voltar', texto: 'Procure o Bobinsky quando estiver pronta',
          detalhe: () => ehManha() ? 'Ele está na área dos jabutis agora.' : 'Ele fica na área dos jabutis de manhã.' });
      }
    }
  });
}
// ================================================================ SAÍDA DO ATO III: A FENDA (2026-12-11)
// Onde (o usuário deixou a escolha comigo, 2026-12-11): FORA do portão de entrada, entre os pinheiros escuros do sul.
// A Outra Mãe não alcança o lado de dentro do circo, então a fenda para o território dela não abre lá dentro; e o
// gêmeo não consegue sair do perímetro: ele acompanha a Lalai até o arco da entrada e fica na linha do portão.
// Ali os dois se despedem (falas aprovadas pelo usuário em 2026-12-11; só o gêmeo, o Bobinsky fica nos jabutis).
// Depois: a bússola gira forte na mão dela, o rasgo de luz abre entre as árvores (o mesmo da ruptura do Ato IV,
// territorio.js), ela entra, clarão violeta e preto. Retorno do usuário (2026-12-11): SEM letreiro de fim de ato e SEM
// abrir o Ato IV — alguns instantes de preto em silêncio e só o texto de abertura do Ato IV (a chamada da Outra Mãe);
// o ato não começa sozinho.
const FENDA = { area: 'entrada', x: 366, y: 334 };      // pé do rasgo: à direita do caminho, junto dos pinheiros
const PORTAO_GEMEO = [320, 102];                        // o gêmeo na linha do arco: daqui ele não passa
let fenda = null;                                       // { t, chama }: o rasgo aberto (chama: a Lalai entrando)
let fimDoAto = null;                                    // { t, chamada }: clarão, preto em silêncio e a chamada
// Com a bússola explicada, ao chegar na entrada o gêmeo já está no arco: veio acompanhando a Lalai até o portão
function gemeoNoPortao() {
  const G = GEMEO_NPC;
  pescadorNaArea(G, FENDA.area); G.area = FENDA.area; G.rota = null; G.noPortao = true; G.conversa = false;
  G.x = PORTAO_GEMEO[0]; G.y = PORTAO_GEMEO[1]; G.dir = 'baixo'; G.esquerda = false;
  G.andando = false; G.estado = 'parado'; G.pose = null; G.gesto = null; G.alvo = null; G.livres = []; G.ordem = undefined; G.trilha = null;
  // ela chega uns passos à frente dele (senão o balãozinho do A e a bússola erguida ficam em cima do rosto dele)
  if (area.id === FENDA.area && Math.abs(jog.x - G.x) < 30 && jog.y < G.y + 30) jog.y = G.y + 30;
}
// Perto dele, o A começa a despedida (como as outras conversas com o gêmeo): não dispara sozinha, para ninguém
// terminar o ato sem querer só por passar pela entrada
function despedidaPerto() {
  const G = GEMEO_NPC;
  if (!G.noPortao || historia.despedida || area.id !== FENDA.area || G.area !== FENDA.area) return null;
  if (DialogoCirco.ativo() || jog.acao || jog.carrega || Math.hypot(jog.x - G.x, jog.y - G.y) > 70) return null;
  return { acao: () => {
    G.conversa = true;
    andaLalaiAte(G.x, G.y + CONVERSA_DY, despedirDoGemeo, G, G.x, G.y);
  }, cx: G.x, fy: G.y };
}
// A despedida (falas do usuário, 2026-12-11). A resposta da Lalai é um ingresso, como nas outras conversas.
function despedirDoGemeo() {
  const G = GEMEO_NPC;
  G.conversa = true; G.andando = false; G.estado = 'parado'; G.pose = null; G.gesto = null;
  jog.andando = false; jog.uso = null;
  const olha = olharNaConversa;
  DialogoCirco.iniciar([
    { acao: () => { olha(G, jog); olha(jog, G); } },
    { espera: 0.4 },
    { fala: 'gemeo', texto: 'Ei... Vim para me despedir e dizer que sinto muito.' },
    { fala: 'gemeo', texto: 'Eu não posso sair daqui, então sei que como é sentir saudades de casa.' },
    { fala: 'gemeo', texto: 'Cuida dessa bússola. E não deixa ela te enganar: ela mostra a fenda, não o que tem do outro lado.' },
    { opcoes: [{ texto: 'Obrigada... Sei que você não fez por mal' }] },
    { espera: 0.3 },
    { fala: 'gemeo', texto: 'Volta pra casa... e não esquece da gente.' }
  ], {
    manual: true,
    posicao: posicaoDe,
    outro: quem => quem === 'lalai' ? 'gemeo' : 'lalai',
    quemResponde: 'lalai',
    aoTerminar: partirPelaFenda
  });
}
// Depois da última fala: ela ainda olha para ele um instante e se vira para o sul; a bússola sobe girando forte, o
// rasgo abre entre as árvores e ela anda sozinha até ele. O gêmeo fica no arco (faz uma reverência quando ela
// parte) e o Vigia vira para olhar a luz. Ao chegar, ela some na luz e vem o fim do ato.
function partirPelaFenda() {
  const G = GEMEO_NPC, V = AREAS[FENDA.area].npcs.find(n => n.sprites === SPR_VIGIA);
  historia.despedida = true; G.conversa = false; G.gesto = null; G.dir = 'baixo'; G.esquerda = false;
  const palco = document.querySelector('.stage'); if (palco) palco.classList.add('sem-hud');   // a cena fica sem o HUD
  const VEL_SAIDA = 42, alvo = [FENDA.x, FENDA.y + 2];
  let fase = 'olha', t = 0, trilha = null, i = 0, reverencia = 0;
  const a = {
    fim: false, anda: false, some: 0,
    passo(dt) {
      t += dt; a.anda = false;
      if (reverencia > 0 && (reverencia -= dt) <= 0) G.gesto = null;
      if (fase === 'olha') {                                  // um instante ainda olhando para ele
        if (t >= 0.9) { fase = 'gira'; t = 0; jog.dir = 'baixo'; bussolaMao.mostra = true; bussolaMao.t = 0; }
        return;
      }
      if (fase === 'gira') {                                  // a bússola gira forte; o rasgo abre entre as árvores
        bussolaMao.forte = t < 1.3 ? 1 : Math.max(0, 1 - (t - 1.3) / 0.7);
        if (t >= 0.5 && !fenda) fenda = { t: 0, chama: 0 };
        if (V && t >= 0.8) { V.olhaJogadora = false; viraPara(V, FENDA.x - V.x, FENDA.y - 20 - V.y); }
        if (t >= 2.3) {
          fase = 'anda'; t = 0; bussolaMao.forte = 0;
          G.gesto = 'reverencia'; reverencia = 1.6;
          const ok = (x, y) => lalaiCenarioLivre(area, x, y)
            && !area.npcs.some(o => x - 7 < o.x + (o.hw || 6) && x + 7 > o.x - (o.hw || 6) && y - 6 < o.y + 2 && y + 2 > o.y - 7);
          trilha = acharCaminho(ok, jog.x, jog.y, alvo[0], alvo[1]) || [alvo]; i = 0;
        }
        return;
      }
      if (fase === 'anda') {
        const pt = trilha[i];
        if (!pt) { fase = 'entra'; t = 0; jog.dir = 'baixo'; return; }
        const dx = pt[0] - jog.x, dy = pt[1] - jog.y, d = Math.hypot(dx, dy);
        if (d < 1.5) { i++; return; }
        const p = Math.min(d, VEL_SAIDA * dt);
        jog.x += dx / d * p; jog.y += dy / d * p; jog.anim += dt; a.anda = true;
        viraPara(jog, dx, dy);
        if (V) viraPara(V, jog.x - V.x, jog.y - V.y);          // o Vigia acompanha com os olhos
        return;
      }
      // fase 'entra': ela entra na luz; o rasgo se acende inteiro e vem o clarão
      a.some = clamp01(t / 0.8);
      if (fenda) fenda.chama = clamp01(t / 0.6);
      if (V) viraPara(V, FENDA.x - V.x, FENDA.y - 20 - V.y);
      if (t >= 0.45 && !fimDoAto) fimDoAto = { t: 0 };
    },
    desenhar() {
      const fr = a.anda ? PASSOS[Math.floor(jog.anim * 8) % 4] : 0;
      ctx.globalAlpha = 1 - a.some;
      desenharPessoa(SPR[jog.dir][fr], Math.round(jog.x), Math.round(jog.y), jog.dir === 'lado' && jog.esquerda, LALAI_OX, LALAI_OY, 6);
      ctx.globalAlpha = 1;
    }
  };
  jog.acao = a; jog.andando = false; jog.uso = null;
}
// O rasgo de luz: o mesmo desenho da ruptura do Ato IV (ato4_banquete/salao/js/ato4/territorio.js) — vertical,
// borda em zigue-zague, borda violeta, miolo lavanda e o fio branco no meio. Abre do meio para as pontas, solta
// faíscas e ilumina o chão em volta (luzDinamica da entrada). É desenhado por cima da luz da hora: brilha de dia e de noite.
const FENDA_ALT = 46;
function desenharFenda(t) {
  if (!fenda || area.id !== FENDA.area) return;
  const abre = suave(fenda.t / 1.4), ch = fenda.chama || 0, cx = FENDA.x, cy = FENDA.y - FENDA_ALT / 2 - 1;
  const meia = Math.round(FENDA_ALT / 2 * abre);
  ctx.fillStyle = 'rgba(170,150,230,' + (0.10 + 0.04 * Math.sin(t * 2.6) + 0.25 * ch).toFixed(3) + ')';
  ctx.beginPath(); ctx.ellipse(cx, cy, (26 + 20 * ch) * abre, (FENDA_ALT * 0.8 + 10 * ch) * abre, 0, 0, Math.PI * 2); ctx.fill();
  for (let y = -meia; y <= meia; y++) {
    const k = 1 - Math.pow(Math.abs(y) / (FENDA_ALT / 2), 1.6), zig = Math.round(Math.sin(y * 0.9 + 1.3) * 1.5 + Math.sin(y * 0.37) * 1.5);
    const lw = Math.max(0, Math.round((5 + 4 * ch) * k * abre + (hash(y + 64, Math.floor(t * 6)) > 0.6 ? 1 : 0)));
    if (!lw) continue;
    ctx.fillStyle = '#6a58a8'; ctx.fillRect(cx + zig - lw - 1, cy + y, lw * 2 + 2, 1);
    ctx.fillStyle = '#d8d0ff'; ctx.fillRect(cx + zig - lw + 1, cy + y, Math.max(1, lw * 2 - 2), 1);
    if (lw > 2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(cx + zig - 1, cy + y, 2, 1); }
  }
  // faíscas soltas que sobem devagar em volta do rasgo
  for (let i = 0; i < 10; i++) {
    const vida = 2.2 + (i % 3) * 0.6, s = ((t + i * 0.73) % vida) / vida;
    const x = Math.round(cx + (hash(i, 7) - 0.5) * 34 * abre + Math.sin(t * 1.7 + i) * 2);
    const y = Math.round(cy + FENDA_ALT * 0.45 - s * FENDA_ALT * 1.1);
    ctx.globalAlpha = abre * Math.sin(Math.PI * s) * 0.9;
    ctx.fillStyle = i % 3 ? '#c8b8ff' : '#f0ecff'; ctx.fillRect(x, y, 1, 1);
  }
  ctx.globalAlpha = 1;
}
AREAS[FENDA.area].luzDinamica = () => {
  if (!fenda) return [];
  const abre = suave(fenda.t / 1.4), ch = fenda.chama || 0;
  return [[FENDA.x, FENDA.y - 18, 64 + 40 * ch, (0.55 + 0.4 * ch) * abre, true], [FENDA.x, FENDA.y - 2, 26, 0.5 * abre, true]];
};
// Fim do ato: clarão violeta que nasce no rasgo e cobre a tela, o violeta apaga no preto, alguns instantes de preto
// em silêncio e então só o texto de abertura do Ato IV: a chamada da Outra Mãe, escrita letra a letra como na
// página do Ato IV (ato4_banquete/salao/js/ato4/pagina.js — mesmo texto, fonte, cor, quebra de linhas, ritmo e clique
// de tecla). Escrita a frase, ela fica na tela e nada mais acontece: o Ato IV não começa sozinho.
const FIM = { clarao: 0.4, apaga: 1.0, silencio: 3.0 };
// o texto e o ritmo: cópias de Ato4.Roteiro.CHAMADA.texto (roteiro.js) e de CHAMADA_RITMO (pagina.js); o preto em
// silêncio (FIM.silencio) faz o papel do "antes" de lá. Lá o nome é escrito devagar e fica sozinho no preto ~3,4 s.
const CHAMADA_TXT = 'Lalai? É você, querida? Estávamos esperando por você. Venha jantar conosco.';
const CHAMADA_RITMO = { nome: 6, letraNome: 230, depoisDoNome: 3400, letra: 125, acaso: 35,
  pausa: { '?': 1500, '!': 1150, '.': 1250, ',': 550, '…': 1600 } };
const atrasoLetra = (ch, i) => (i === CHAMADA_RITMO.nome - 1 ? CHAMADA_RITMO.depoisDoNome : 0) || CHAMADA_RITMO.pausa[ch] ||
  (i < CHAMADA_RITMO.nome ? CHAMADA_RITMO.letraNome : CHAMADA_RITMO.letra) + Math.floor(Math.random() * CHAMADA_RITMO.acaso);
function atualizarFimDoAto(dt) {
  if (!fimDoAto) return;
  fimDoAto.t += dt;
  if (fimDoAto.t < FIM.clarao + FIM.apaga + FIM.silencio) return;
  const c = fimDoAto.chamada || (fimDoAto.chamada = { t: 0, n: 0, prox: 0, completo: -1 });
  c.t += dt;
  let tocou = false;
  while (c.completo < 0 && c.t >= c.prox) {
    const ch = CHAMADA_TXT[c.n]; c.n++;
    if (!tocou && /[^\s.,!?;:\-—]/.test(ch)) { tocarTecla(); tocou = true; }
    if (c.n >= CHAMADA_TXT.length) c.completo = c.t; else c.prox += atrasoLetra(ch, c.n - 1) / 1000;
  }
}
// toque, clique, A, E, Espaço ou Enter durante a escrita: mostra o resto da frase de uma vez (como no Ato IV). Depois
// disso não faz mais nada (lá o toque seguinte começaria o banquete).
function avancarChamadaFinal() {
  const c = fimDoAto && fimDoAto.chamada;
  if (!c || c.t < 0.3 || c.completo >= 0) return;
  c.n = CHAMADA_TXT.length; c.completo = c.t;
}
// o clique de cada letra: a receita do jogo (tocarTeclaIntro de js/game.js), a mesma da chamada do Ato IV — 25 ms de
// ruído num passa-banda de 2,5 kHz. O circo não tem sistema de som: um contexto de áudio só para isso, ligado num
// gesto do jogador (o tablet só deixa tocar som assim) — ver prepararSomTecla.
let somTecla = null;
function prepararSomTecla() {
  try {
    if (!somTecla) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; somTecla = new AC(); }
    if (somTecla.state === 'suspended') somTecla.resume();
  } catch (_) {}
}
['pointerup', 'keydown'].forEach(ev => addEventListener(ev, () => { if (historia.contou) prepararSomTecla(); }, true));
function tocarTecla() {
  const c = somTecla; if (!c) return;
  try {
    const sr = c.sampleRate, dur = 0.025, buf = c.createBuffer(1, Math.floor(sr * dur), sr), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2500; f.Q.value = 1.0;
    const g = c.createGain(); g.gain.setValueAtTime(0.1, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    src.connect(f); f.connect(g); g.connect(c.destination); src.start();
  } catch (_) {}
}
// a chamada na tela preta (a fonte dos balões, centralizada), até a letra de agora; as quebras de linha são as da
// frase inteira e cada linha fica centrada no que já foi escrito dela (desenharChamada de pagina.js)
let linhasChamada = null;
function desenharChamadaFinal() {
  const F = DialogoCirco, c = fimDoAto.chamada;
  if (!c || !c.n) return;
  if (!linhasChamada) {
    linhasChamada = [];
    let atual = '';
    for (const p of CHAMADA_TXT.split(' ')) { const tenta = atual ? atual + ' ' + p : p; if (atual && F.larguraTexto(tenta) > 220) { linhasChamada.push(atual); atual = p; } else atual = tenta; }
    if (atual) linhasChamada.push(atual);
  }
  const y0 = Math.round(H / 2 - linhasChamada.length * 12 / 2);
  let ini = 0;
  linhasChamada.forEach((l, i) => {
    const parte = l.slice(0, Math.max(0, c.n - ini));
    ini += l.length + 1;
    if (parte) F.texto(parte, Math.round(W / 2 - F.larguraTexto(parte) / 2), y0 + i * 12, '#ecdfc8', ctx);
  });
}
function desenharFimDoAto() {
  if (!fimDoAto) return;
  const t = fimDoAto.t, c1 = FIM.clarao, c2 = c1 + FIM.apaga;
  if (t < c1) {                                           // o clarão cresce a partir do rasgo
    const k = suave(t / c1), r = 30 + 760 * k, cy = FENDA.y - FENDA_ALT / 2;
    const g = ctx.createRadialGradient(FENDA.x, cy, 0, FENDA.x, cy, r);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(240,236,255,' + (0.6 + 0.4 * k).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(170,150,230,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = k * k; ctx.fillStyle = '#f0ecff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    return;
  }
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  if (t < c2) {                                           // o clarão escurece para o violeta do rasgo e apaga no preto
    const k = (t - c1) / FIM.apaga, mistura = (a, b, s) => a.map((v, i) => Math.round(v + (b[i] - v) * s));
    const cor = k < 0.35 ? mistura([240, 236, 255], [106, 88, 168], suave(k / 0.35)) : mistura([106, 88, 168], [0, 0, 0], suave((k - 0.35) / 0.65));
    ctx.fillStyle = 'rgb(' + cor.join(',') + ')'; ctx.fillRect(0, 0, W, H);
    return;
  }
  desenharChamadaFinal();                                 // preto em silêncio e, depois, a chamada
}
// ---- A bússola na mão: segurar B (teclado) ou o botão da bússola (toque). Ela só funciona enquanto é segurada
// (MUNDO_E_NPCS, seção 8): a Lalai a ergue acima da cabeça, a agulha procura e trava na direção da fenda — de
// qualquer área, apontando a saída que leva até ela. Dá para andar segurando. Na despedida, a cena a segura sozinha.
const bussolaMao = { t: 0, ang: 0, vel: 0, mostra: false, forte: 0 };
let botaoBussola = false;                               // o botão da bússola apertado (toque)
const podeUsarBussola = () => historia.contou && !historia.despedida;
function seguraBussolaAgora() {
  if (historia.despedida) return bussolaMao.mostra && !!jog.acao;
  return podeUsarBussola() && !!(teclas.b || botaoBussola) && !DialogoCirco.ativo() && !troca && !chegada && !escolhaHora
    && !corte && !jog.acao && !jog.uso && !Objetivos.expandido();
}
// Para onde a agulha aponta: na entrada, o rasgo; nas outras áreas, a saída do caminho mais curto até a entrada
function anguloDaFenda() {
  let alvo = null;
  if (area.id === FENDA.area) alvo = [FENDA.x, FENDA.y - FENDA_ALT / 2];
  else {
    const veio = { [area.id]: null }, fila = [area.id];
    while (fila.length && !(FENDA.area in veio)) {
      const id = fila.shift();
      for (const s of AREAS[id].saidas) if (s.destino && !(s.destino in veio)) { veio[s.destino] = id; fila.push(s.destino); }
    }
    if (FENDA.area in veio) {
      let id = FENDA.area; while (veio[id] !== area.id) id = veio[id];
      const z = area.saidas.find(s => s.destino === id).zona;
      alvo = [(z[0] + z[2]) / 2, (z[1] + z[3]) / 2];
    }
  }
  if (!alvo) return null;
  return Math.atan2(alvo[0] - jog.x, -(alvo[1] - (jog.y - 44))) * 180 / Math.PI;
}
function atualizarBussolaMao(dt) {
  const B = bussolaMao;
  if (!seguraBussolaAgora()) { B.t = 0; return; }
  if (B.t === 0) { B.ang = BussolaFendas.ANG_PARADA; B.vel = 0; }
  B.t += dt;
  if (B.forte > 0) { B.vel = 1100 * B.forte; B.ang = (B.ang + B.vel * dt) % 360; return; }  // gira forte
  const dir = anguloDaFenda();
  let alvo = dir === null ? B.ang + 30 * Math.sin(B.t * 2) : dir;                 // sem caminho: só procura
  if (B.t < 1.1) alvo += 60 * Math.sin(B.t * 6.5) * (1 - B.t / 1.1);             // procura...
  alvo += 2.5 * Math.sin(B.t * 7.3) + 1.5 * Math.sin(B.t * 12.1);                // ...e trava, tremendo de leve
  const dif = ((alvo - B.ang) % 360 + 540) % 360 - 180;                          // pelo lado mais curto
  B.vel += (dif * 30 - B.vel * 6) * dt; B.ang += B.vel * dt;
}
function desenharBussolaNaMao(t) {
  const B = bussolaMao;
  if (B.t <= 0 || !seguraBussolaAgora()) return;
  const k = clamp01(B.t / 0.25), some = (jog.acao && jog.acao.some) || 0;
  const bx = Math.round(jog.x), by = Math.round(jog.y) - 38 - Math.round(k * 6) + (Math.sin(relogio * 2.5) > 0 ? 0 : 1);
  const perto = area.id === FENDA.area ? clamp01(1 - Math.hypot(jog.x - FENDA.x, jog.y - FENDA.y) / 260) : 0;
  const brilho = Math.min(1, B.t / 0.6) * (fenda ? 0.8 + 0.2 * Math.sin(t * 9) : 0.6 + 0.25 * perto + 0.15 * Math.sin(t * (3.2 + 4 * perto)));
  ctx.globalAlpha = 1 - some;
  for (let i = 0; i < 4; i++) {                                                   // estrelinhas em volta, como na descoberta
    const a = relogio * 1.6 + i * 1.57, r = 15 + Math.sin(relogio * 3 + i) * 2;
    const sx = Math.round(bx + Math.cos(a) * r), sy = Math.round(by + Math.sin(a) * r * 0.7);
    ctx.fillStyle = '#c8b8ff'; ctx.fillRect(sx, sy, 1, 1); ctx.fillRect(sx - 1, sy, 3, 1); ctx.fillRect(sx, sy - 1, 1, 3);
  }
  ctx.drawImage(BussolaFendas.desenhar(B.ang, brilho, B.t), bx - BussolaFendas.CX, by - BussolaFendas.CY);
  ctx.globalAlpha = 1;
}
// Botão da bússola (toque): aparece só depois que a bússola é explicada; segurar = erguer a bússola
const btnB = document.getElementById('btnB');
let btnBVisivel = false;
if (btnB) {
  const img = btnB.querySelector('img'); if (img) img.src = imgBussola;
  const solta = () => { botaoBussola = false; btnB.classList.remove('apertado'); };
  btnB.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); botaoBussola = true; btnB.classList.add('apertado');
    try { btnB.setPointerCapture(e.pointerId); } catch (_) {}
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => btnB.addEventListener(ev, solta));
}
function atualizarBotaoBussola() {
  const v = podeUsarBussola();
  if (!btnB || v === btnBVisivel) return;
  btnBVisivel = v; btnB.classList.toggle('disponivel', v);
  if (!v) { botaoBussola = false; btnB.classList.remove('apertado'); }
}
function iniciarEncontroGemeo() {
  const G = GEMEO_NPC;
  let aceitou = false;
  G.conversa = true; G.andando = false; G.estado = 'parado'; G.pose = null; G.gesto = null; G.espera = 2; G.alvo = null;
  jog.andando = false; jog.uso = null;
  const olha = olharNaConversa;
  // "Aquele", "aquele" e "o outro": na hora de cada pergunta ela procura onde os Robsons estão e escolhe um que ainda
  // não perguntou, de preferência numa direção diferente da dos anteriores (assim o braço aponta para lugares
  // diferentes). O escolhido para de andar enquanto ela pergunta, para ela apontar certinho para ele.
  const perguntados = [], dirsUsadas = [];
  const dirDe = j => { const dx = j.x - jog.x, d = direcaoApontar(dx, j.y - jog.y); return d.startsWith('lado') ? d + (dx < 0 ? '-esq' : '') : d; };
  const proximoRobson = () => {
    const livres = AREAS.jabutis.npcs.filter(n => n.tipo === 'jabuti' && !n.voltando && !n.parado && !perguntados.includes(n))
      .sort((p, q) => Math.hypot(p.x - jog.x, p.y - jog.y) - Math.hypot(q.x - jog.x, q.y - jog.y));
    const j = livres.find(n => !dirsUsadas.includes(dirDe(n))) || livres[0] || perguntados[perguntados.length - 1];
    if (!j) return null;
    perguntados.push(j); dirsUsadas.push(dirDe(j));
    j.espera = Math.max(j.espera || 0, 10); j.andando = false;
    return j;
  };
  let robson = null;
  const lalaiOlha = () => { robson = proximoRobson(); jog.aponta = false; if (robson) olha(jog, robson); };
  const lalaiAponta = novo => { if (novo || !robson) robson = proximoRobson(); if (robson) apontarPara(robson); };
  const gesto = nome => { G.gesto = nome; if (!nome) olha(G, jog); };
  const roteiro = [
    { acao: () => { olha(G, jog); olha(jog, G); } },
    { espera: 0.4 },
    // Cena 1 — Apresentação
    { acao: () => gesto('bracos') },                                                           // braços abertos nas boas-vindas
    { fala: 'gemeo', texto: 'Ah! Uma visitante! Seja muito bem-vinda!' },
    { acao: () => gesto(null) },                                                               // e abaixa
    { fala: 'gemeo', texto: 'Imagino que ainda não tenhamos sido devidamente apresentados. Bobinsky, ao seu dispor!' },
    { acao: () => gesto('reverencia') }, { espera: 1.2 }, { acao: () => gesto(null) },        // pequena reverência
    { fala: 'gemeo', texto: 'E estes, naturalmente, são meus magníficos companheiros!' },
    // Cena 2 — Conhecendo os Robsons
    { acao: () => lalaiOlha() }, { espera: 1.0 },                                               // Lalai observa os jabutis
    { opcoes: [{ texto: 'Como se chama aquele?', acao: () => lalaiAponta(false) }] },
    { acao: () => { jog.aponta = false; } },
    { fala: 'gemeo', texto: 'Robson.' },
    { opcoes: [{ texto: 'E aquele?', acao: () => lalaiAponta(true) }] },                         // aponta para outro
    { acao: () => { jog.aponta = false; } },
    { fala: 'gemeo', texto: 'Robson.' },
    { acao: () => lalaiOlha() }, { espera: 0.8 },                                               // olha para um terceiro
    { opcoes: [{ texto: 'E o outro?' }] },
    { fala: 'gemeo', texto: 'Robson.' },
    { espera: 1.2 },                                                                           // completamente sério
    { acao: () => olha(jog, G) },
    { opcoes: [{ texto: '...Todos se chamam Robson?' }] },
    { fala: 'gemeo', texto: 'Naturalmente!' },
    // Cena 3 — Uma maneira de voltar para casa
    { acao: () => olha(G, jog) }, { espera: 0.6 },                                             // volta a atenção para ela
    { fala: 'gemeo', texto: 'Mas, não são apenas os meus magníficos companheiros que merecem atenção por aqui!' },
    { espera: 1.4 },                                                                           // observa a Lalai
    { fala: 'gemeo', texto: 'Sei que você está tentando encontrar o caminho de volta para casa.' },
    { espera: 0.8 },                                                                           // pequena pausa
    { fala: 'gemeo', texto: 'E, por acaso, acredito que conheço uma maneira de ajudá-la!' },
    { fala: 'gemeo', texto: 'Não seria justo deixar uma visitante perdida por aí, seria?' },
    { fala: 'gemeo', texto: 'Mas, para isso, precisarei de uma pequena ajuda sua...' },
    // A escolha usa as mesmas duas falas aprovadas para a conversa de volta (o usuário não escreveu outras aqui)
    { opcoes: [
      { texto: 'Estou pronta!', acao: () => { aceitou = true; } },
      { texto: 'Ainda quero explorar um pouco.', acao: () => { aceitou = false; } }
    ] },
    { se: () => !aceitou, fala: 'gemeo', texto: 'Certo, me procure depois, estou sempre por aqui de manhã.' },
    ...passosDaMissao(G).map(p => ({ ...p, se: () => aceitou }))
  ];
  DialogoCirco.iniciar(roteiro, {
    manual: true,
    posicao: quem => corte ? CORTE_BALAO : posicaoDe(quem),
    outro: quem => corte ? null : quem === 'gemeo' ? 'lalai' : 'gemeo',
    quemResponde: 'lalai',
    aoTerminar: () => { G.conversa = false; G.gesto = null; G.espera = 2; jog.aponta = false;
      if (corte) { area = corte.areaAnterior; corte = null; }
      historia.encontroGemeo = true; saidaEspera = 0.3;
      Objetivos.concluir('explorar'); Objetivos.concluir('bobinsky');
      // descoberta vinda da própria conversa aprovada pelo usuário (a piada dos Robsons)
      Objetivos.descoberta({ id: 'robsons', texto: 'Todos os jabutis do circo se chamam Robson.' });
      if (aceitou) { comecarMissaoJabutis(); return; }
      historia.missaoJabutis = 'recusada';
      Objetivos.definir({ id: 'ajuda', texto: 'Descubra que ajuda o Bobinsky precisa',
        detalhe: () => 'Ele disse que conhece uma maneira de você voltar para casa.' + (ehManha() ? '' : ' Procure-o de manhã, na área dos jabutis.') }); }
  });
}

// ================================================================ luz (entardecer + lanternas)
const brilho = mk(64, 64, g => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,200,120,1)'); gr.addColorStop(0.4, 'rgba(255,160,80,0.45)'); gr.addColorStop(1, 'rgba(255,140,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
// Luz fria: a do dia entrando por um furo no telhado ou por uma fresta, sem o amarelo do fogo
const brilhoFrio = mk(64, 64, g => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(210,216,226,1)'); gr.addColorStop(0.4, 'rgba(164,174,190,0.42)'); gr.addColorStop(1, 'rgba(142,152,174,0)');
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
AREAS.picadeiro.coberta = AREAS.bastidores.coberta = true; // debaixo da lona: sem chuva caindo
AREAS.praca.topoChao = 0; // a praça não tem paliçada: o chão vai até o alto da tela
const tempo = { hora: HORA_INICIAL, velocidade: 1, noite: 0 };
gemeoColoca(GEMEO_NPC, GEMEO_HORA(tempo.hora)); // o Gêmeo começa onde a hora manda (dormindo, se for noite)
// Clima: 'limpo' ou 'chuva' (sem neve: pedido de 08/12/2026). Muda sozinho de tempos em tempos (ou fica preso
// pelo painel de teste); a intensidade sobe e desce devagar.
const clima = { atual: 'limpo', alvo: 'limpo', intens: 0, molhado: 0, proximo: 90, fixo: null };
const CLIMA_SORTEIO = [['limpo', 0.6], ['chuva', 0.4]];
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
  const chove = clima.atual === 'chuva' ? clima.intens : 0;
  clima.molhado = clamp01(clima.molhado + (chove ? dtc * chove / 30 : -dtc / 90)); // chão molhado e poças
}
const precip = () => clima.atual === 'limpo' ? 0 : clima.intens;
function ambienteAgora() {
  const T = area.coberta ? LUZ_LONA : LUZ_FORA, h = tempo.hora;
  let i = 0; while (i < T.length - 2 && T[i + 1][0] <= h) i++;
  const [h0, c0, l0, p0, v0, n0] = T[i], [h1, c1, l1, p1, v1, n1] = T[i + 1], k = clamp01((h - h0) / (h1 - h0));
  const mix = (a, b) => a + (b - a) * k;
  let cor = c0.map((v, j) => mix(v, c1[j]));
  // Tempo fechado: o céu nublado puxa a cor para o cinza e as luzes aparecem mais
  const p = precip() * (area.coberta ? 0.4 : 1);
  if (p > 0) { const cinza = [168, 174, 192]; cor = cor.map((v, j) => v + (Math.min(v, cinza[j]) - v) * 0.55 * p); }
  if (area.escuro) cor = cor.map(v => v * area.escuro); // áreas fechadas e sem luz própria (depósito)
  return { tinta: `rgb(${cor[0] | 0},${cor[1] | 0},${cor[2] | 0})`, luzes: mix(l0, l1) + 0.15 * p, lampadas: mix(p0, p1) + 0.1 * p, vinheta: mix(v0, v1) + 0.1 * p + (area.vinhetaExtra || 0), noite: mix(n0, n1) };
}
// ---- Chuva e o chão molhado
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
function desenharChaoClima() {
  if (area.coberta) return;
  // A água cobre do chão para baixo; onde tem paliçada no alto, começa logo abaixo dela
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
  ctx.globalAlpha = 1;
}
// ---- Relógio do circo (canto da tela): aro listrado como a lona, lampadinhas que acendem à noite, bandeirinha
// no alto, janelinha do céu com o sol ou a lua passando (e estrelas à noite), ponteiros, e uma plaquinha de
// madeira com a hora e o clima.
const RELOGIO = { cx: 589, cy: 27, r: 17 };   // à esquerda dos botões de tela cheia/configurações (borda direita)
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
  const wy = cy - 2, wr = R - 9;   // janelinha, ponteiros e astros acompanham o tamanho do relógio
  ctx.fillStyle = `rgb(${ceu[0] | 0},${ceu[1] | 0},${ceu[2] | 0})`;
  for (let y = -wr; y <= 0; y++) { const w = Math.floor(Math.sqrt(wr * wr - y * y)); ctx.fillRect(cx - w, wy + y, 2 * w + 1, 1); }
  if (noite > 0.5) { ctx.fillStyle = '#f4f0d0'; for (const [sx, sy] of [[-6, -3], [-2, -8], [4, -5], [7, -2], [1, -3]]) if (Math.sin(t * 2 + sx) > -0.3) ctx.fillRect(cx + Math.round(sx * wr / 10), wy + Math.round(sy * wr / 10), 1, 1); }
  const astro = (ang, cor, lua) => { // sol ou lua andando no arco da janelinha
    const x = Math.round(cx - wr * 0.7 * Math.cos(ang)), y = Math.round(wy - 1 - wr * 0.6 * Math.sin(ang));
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
  ponteiro((h % 12) / 12 * Math.PI * 2 - Math.PI / 2, Math.round(R * 0.38), '#3a2418', true);
  ponteiro((h % 1) * Math.PI * 2 - Math.PI / 2, Math.round(R * 0.56), '#b8323a', false);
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
function luz(x, y, r, a, frio) { ctx.globalAlpha = a; ctx.drawImage(frio ? brilhoFrio : brilho, x - r, y - r, r * 2, r * 2); }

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
  if (k === 'escape' && Objetivos.expandido()) { Objetivos.recolher(); return; }
  if (k === 'e' || k === ' ' || k === 'enter') { e.preventDefault(); if (!e.repeat) usar(); return; }
  if (escolhaHora) { // moldura da hora de acordar: cima/baixo escolhem, Esc fecha
    const n = HORAS_ACORDAR.length + 1, m = { arrowup: -1, w: -1, arrowdown: 1, s: 1 }[k];
    if (m) { e.preventDefault(); escolhaHora.foco = (escolhaHora.foco + m + n) % n; return; }
    if (k === 'escape') { escolhaHora = null; return; }
    if (['arrowleft', 'arrowright', 'a', 'd'].includes(k)) { e.preventDefault(); return; }
  }
  if (DialogoCirco.escolhendo()) { // setas/WASD escolhem o ingresso: cima/baixo no conjunto, lados trocam de conjunto
    const dir = { arrowup: 'cima', w: 'cima', arrowdown: 'baixo', s: 'baixo', arrowleft: 'esq', a: 'esq', arrowright: 'dir', d: 'dir' }[k];
    if (dir) { e.preventDefault(); DialogoCirco.moverFocoDir(dir); return; }
  }
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
  teclas[k] = true;
});
addEventListener('keyup', e => { teclas[e.key.toLowerCase()] = false; });

// Joystick flutuante (o mesmo do protótipo da floresta): onde o dedo encosta vira o centro, 8 direções.
const JOY_R = 24, JOY_DEAD = 6, JOY_DIAG = 0.38;
const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0, dx: 0, dy: 0 };
const posJogo = e => { const r = tela.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
tela.addEventListener('pointerdown', e => {
  if (fimDoAto) { avancarChamadaFinal(); return; }   // na tela preta do fim: só adianta a chamada
  if (Objetivos.expandido()) { Objetivos.recolher(); return; }
  if (DialogoCirco.ativo()) { const [tx, ty] = posJogo(e); DialogoCirco.tocar(tx, ty); return; } // ingresso ou balão
  if (escolhaHora) { const [tx, ty] = posJogo(e); const r = escolhaHora.rets.find(([rx, ry, rw, rh]) => tx >= rx && tx < rx + rw && ty >= ry && ty < ry + rh); if (r) escolherHora(r[4]); return; }
  if (joy.id !== null) return;
  const [x, y] = posJogo(e); joy.id = e.pointerId; joy.ox = joy.x = x; joy.oy = joy.y = y; joy.dx = joy.dy = 0;
  try { tela.setPointerCapture(e.pointerId); } catch (_) {}
});
tela.addEventListener('pointermove', e => {
  if (e.pointerId !== joy.id) return;
  const [x, y] = posJogo(e); let dx = x - joy.ox, dy = y - joy.oy; const d = Math.hypot(dx, dy);
  if (d > JOY_R) { dx *= JOY_R / d; dy *= JOY_R / d; }
  joy.x = joy.ox + dx; joy.y = joy.oy + dy;
  if (d < JOY_DEAD) { joy.dx = joy.dy = 0; return; }
  const nx = dx / Math.hypot(dx, dy), ny = dy / Math.hypot(dx, dy);
  joy.dx = nx > JOY_DIAG ? 1 : nx < -JOY_DIAG ? -1 : 0; joy.dy = ny > JOY_DIAG ? 1 : ny < -JOY_DIAG ? -1 : 0;
});
['pointerup', 'pointercancel'].forEach(ev => tela.addEventListener(ev, e => { if (e.pointerId === joy.id) { joy.id = null; joy.dx = joy.dy = 0; } }));
// Aviso "Gire o aparelho" (../comum/aviso_girar.js, o mesmo do jogo): com o aparelho na vertical,
// solta as teclas e o joystick e congela o circo (quadro() não atualiza); na horizontal, segue de onde parou.
let pausaGirar = false;
if (window.Orientacao) Orientacao.aoMudar(b => { pausaGirar = b; for (const k in teclas) teclas[k] = false; joy.id = null; joy.dx = joy.dy = 0; });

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
// O Robson que a Lalai carrega: encolhido no casco, como qualquer jabuti pego no colo — fica menor e não
// esconde a Lalai. Vai na altura da barriga, apoiado nos braços dela.
function desenharRobsonNoColo() {
  const d = jog.dir, im = SPR_JABUTI_CASCO[d === 'cima' ? 'baixo' : d];
  const ox = d === 'lado' ? (jog.esquerda ? -6 : 6) : 0, oy = -5;
  const x = Math.round(jog.x + ox), y = Math.round(jog.y + oy);
  if (d === 'lado' && jog.esquerda) { ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(im, -14, y - 21); ctx.restore(); }
  else ctx.drawImage(im, x - 14, y - 21);
}
// ---- Coisas usáveis: sentar e subir (botão A / E / Espaço / Enter)
// O lugar onde a jogadora estava em pé não muda: sentada, ela só é desenhada no assento; ao levantar, volta ali.
function usoPerto() {
  const despedida = despedidaPerto(); if (despedida) return despedida;
  const conversa = gemeoConversaPerto(); if (conversa) return conversa;
  const m = missaoPerto(); if (m) return m;
  const carregando = !!jog.carrega;                  // carregando o Robson ela não senta nem sobe em nada
  // com o Robson no colo ela também não joga pedrinha nem esquenta as mãos: o A fica para o Robson
  if (area.usoLivre && !carregando) { const u = area.usoLivre(jog.x, jog.y); if (u) return u; }
  let melhor = null, dMin = Infinity;
  for (const u of area.usaveis) {
    if (carregando && !u.acao) continue;
    const [x0, y0, x1, y1] = u.zona;
    if (jog.x < x0 || jog.x > x1 || jog.y < y0 || jog.y > y1) continue;
    const d = Math.hypot(jog.x - u.cx, jog.y - u.fy);
    if (d < dMin) { dMin = d; melhor = u; }
  }
  if (!melhor) return carregando ? { acao: porNoChao, cx: jog.x, fy: jog.y } : null;
  const x = melhor.larg ? Math.max(melhor.cx - melhor.larg, Math.min(melhor.cx + melhor.larg, Math.round(jog.x))) : melhor.cx;
  return { ...melhor, cx: x };
}
// Interações da missão dos Robsons: pegar um jabuti, largar, e pôr na mochila da Viajante
function missaoPerto() {
  if (jog.carrega) {
    // com o Robson no colo, o A é primeiro a mochila; o resto (acender o canhão, pular o aro...) continua valendo,
    // e largar o Robson fica por último, quando não há mais nada ali — ver usoPerto()
    if (historia.missaoJabutis === 'aceita' && !historia.bussola && VIAJ.area === area.id && VIAJ.bolsa && VIAJ.reagindo <= 0
        && Math.hypot(jog.x - VIAJ.bolsa[0], jog.y - VIAJ.bolsa[1]) <= MOCHILA_PERTO) return { acao: porNaMochila, cx: VIAJ.bolsa[0], fy: VIAJ.bolsa[1] };
    return null;
  }
  let melhor = null, dMin = 22;   // pega o Robson onde ele estiver (pode estar esperando no picadeiro)
  for (const n of area.npcs) {
    if (n.tipo !== 'jabuti' || n.voltando) continue;
    const d = Math.hypot(jog.x - n.x, jog.y - n.y);
    if (d < dMin) { dMin = d; melhor = n; }
  }
  return melhor ? { acao: () => pegarJabuti(melhor), cx: melhor.x, fy: melhor.y } : null;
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
  if (fimDoAto) { avancarChamadaFinal(); return; }    // na tela preta do fim: só adianta a chamada
  if (Objetivos.expandido()) { Objetivos.recolher(); return; }
  if (escolhaHora) { escolherHora(escolhaHora.foco); return; }
  if (DialogoCirco.ativo()) { DialogoCirco.avancar(); return; }
  if (chegada || troca || jog.acao) return;
  if (jog.uso) { jog.uso = null; return; }       // apertar de novo levanta
  const u = usoPerto(); if (!u) return;
  if (u.acao) { u.acao(); return; }
  if (u.pose === 'em pe') distrair('pedestal', u.cx, u.fy, 3, 0.2); // subir no pedestal: distração curta
  jog.uso = u; jog.usoEspera = true;              // só levanta andando depois de soltar o direcional
  jog.andando = false; jog.anim = 0;
}
const btnA = document.getElementById('btnA');
if (btnA) btnA.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); usar(); });
// ---- Bolas que rolam
const BOLA_VEL = 125, BOLA_ATRITO = 1.8, BOLA_QUIQUE = 0.55;
function chutarBola(b) {
  const vx = jog.mx * BOLA_VEL, vy = jog.my * BOLA_VEL * 0.85; // no chão visto de cima, rola um pouco menos na vertical
  if (Math.hypot(vx, vy) > Math.hypot(b.vx, b.vy)) { b.vx = vx; b.vy = vy; distrair('bola', b.x, b.y, 4, 0); } // distração curta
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
// ---- Dormir numa das tendas: a moldura pergunta a hora de acordar; a tela escurece e o relógio pula para ela
const HORAS_ACORDAR = [[7, 'Amanhecer'], [12, 'Meio-dia'], [15, 'Tarde'], [18, 'Fim da tarde'], [21, 'Noite']];
let escolhaHora = null;                                  // { foco, rets } enquanto a moldura está aberta
function abrirEscolhaHora() {
  if (troca || DialogoCirco.ativo() || jog.acao) return false;
  escolhaHora = { foco: 0, rets: [] }; jog.andando = false; jog.uso = null;
  return true;
}
function escolherHora(i) {
  if (!escolhaHora) return;
  const h = HORAS_ACORDAR[i];
  escolhaHora = null; saidaEspera = 0.3;
  if (!h) return;                                        // "Não dormir agora"
  troca = { fase: 'saindo', t: 0, dur: DORMIR_FADE_SAI, dormir: true, para: h[0] };
  jog.andando = false; jog.uso = null;
}
// Dormir: escurece devagar, fica um tempo no escuro com o relógio (por cima da tela preta) avançando hora a hora
// até a hora escolhida, e clareia bem devagar — a sensação é de o tempo passar aos poucos, e não num corte
const DORMIR_FADE_SAI = 1.4, DORMIR_POR_HORA = 0.2, DORMIR_FADE_ENTRA = 3.2;
function comecarEscuroDoSono() {                              // fim do escurecer: começa a contagem das horas
  const de = tempo.hora, horas = ((troca.para - Math.floor(de)) % 24 + 24) % 24;
  troca = { fase: 'escuro', t: 0, dur: 0.7 + DORMIR_POR_HORA * horas, dormir: true, de, para: troca.para, horas };
}
// Hora mostrada no relógio enquanto ela dorme (null = a hora de verdade)
function horaNoSono() {
  if (!troca || !troca.dormir || troca.fase !== 'escuro') return null;
  const passo = Math.min(troca.horas, Math.floor(clamp01(troca.t / troca.dur) * (troca.horas + 1)));
  return passo === 0 ? troca.de : (Math.floor(troca.de) + passo) % 24;
}
// O relógio por cima da tela escura, enquanto dorme (com o céu e a lua/sol da hora mostrada)
function desenharRelogioNoSono(t) {
  if (!troca || !troca.dormir) return;
  const h = horaNoSono(), real = tempo.hora, noiteReal = tempo.noite;
  if (h !== null) { tempo.hora = h; tempo.noite = ambienteAgora().noite; }
  desenharRelogio(t);
  tempo.hora = real; tempo.noite = noiteReal;
}
function acordar(hora) {
  tempo.hora = hora;
  gemeoColoca(GEMEO_NPC, GEMEO_HORA(hora));              // ele já está onde estaria a essa hora (não atravessa o mapa)
  if (BOBINSKY_NPC) { BOBINSKY_NPC.chegou = true; BOBINSKY_NPC.andando = false; }
  viajanteNaHora(hora);                                   // a Viajante também: dormindo na tenda ou já fora dela
}
function desenharEscolhaHora() {
  if (!escolhaHora) return;
  const T = DialogoCirco.texto, L = DialogoCirco.larguraTexto;
  const titulo = 'Acordar a que horas?';
  const ops = HORAS_ACORDAR.map(([h, nome]) => (h < 10 ? '0' : '') + h + 'h - ' + nome).concat('Não dormir agora');
  const lh = 14, w = Math.max(L(titulo) + 24, ...ops.map(o => L(o) + 40)), h = 32 + ops.length * lh;
  const x = Math.round((W - w) / 2), y = Math.round((H - h) / 2);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x + 3, y + 3, w, h);
  ctx.fillStyle = '#24121a'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#b8323a'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = '#f3e3c0'; ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
  ctx.fillStyle = '#f0b43c'; for (const [cx, cy] of [[x + 5, y + 5], [x + w - 7, y + 5], [x + 5, y + h - 7], [x + w - 7, y + h - 7]]) ctx.fillRect(cx, cy, 2, 2);
  T(titulo, x + Math.floor((w - L(titulo)) / 2), y + 8, '#6a1a26', ctx);
  ctx.fillStyle = '#b8323a'; ctx.fillRect(x + 10, y + 21, w - 20, 1);
  escolhaHora.rets = [];
  ops.forEach((o, i) => {
    const oy = y + 26 + i * lh, foco = i === escolhaHora.foco;
    if (foco) {
      ctx.fillStyle = '#ffe9a8'; ctx.fillRect(x + 6, oy - 2, w - 12, lh - 1);
      if (Math.floor(relogio * 2.5) % 2 === 0) { ctx.fillStyle = '#b8323a'; ['..#..', '.###.', '#####', '.###.', '.#.#.'].forEach((l, r) => { for (let k = 0; k < 5; k++) if (l[k] === '#') ctx.fillRect(x + 11 + k, oy + 2 + r, 1, 1); }); }
    }
    T(o, x + 22, oy, foco ? '#24121a' : '#6a1a26', ctx);
    escolhaHora.rets.push([x + 6, oy - 2, w - 12, lh - 1, i]);
  });
}
function trocarPara(id, x, y, dir, esquerda) {
  area = AREAS[id]; jog.x = x; jog.y = y; jog.anim = 0; jog.uso = null; poeira.length = 0;
  if (dir) jog.dir = dir;
  if (esquerda !== undefined) jog.esquerda = esquerda;
  aviso.textContent = 'Área: ' + area.nome;
  saidaEspera = 0.3;
  if (window.Objetivos) objetivosDaArea(id); // chegar numa área pode revelar um objetivo novo
  if (id === FENDA.area && historia.contou && !historia.despedida) gemeoNoPortao(); // ele acompanhou a Lalai até o portão
  if (historia.missaoJabutis === 'aceita' && VIAJ.chegou && id === VIAJ.area) Objetivos.concluir('seguir');
}
function atualizar(dt) {
  atualizarTempo(dt); // o relógio do circo anda sempre, até nas trocas de área
  rotinaPescador(PESCADOR, dt); // a rotina dele também: ele atravessa as áreas com a jogadora em qualquer uma
  rotinaGemeo(GEMEO_NPC, dt);   // idem para o Gêmeo (jabutis de manhã, passeio à tarde, picadeiro, tendas à noite)
  andarBobinsky(dt);            // o Bobinsky verdadeiro chegando da praça (anda também durante a conversa)
  atualizarBussolaMao(dt); atualizarBotaoBussola();   // a bússola erguida (B / botão da bússola)
  if (fenda) fenda.t += dt; atualizarFimDoAto(dt);    // o rasgo aberto e o fim do Ato III
  vigiarHoraDeContar();
  if (viajanteNaMissao()) { if (!DialogoCirco.ativo()) atualizarViajante(VIAJANTE_NPC, dt); }
  else rotinaViajanteLivre(VIAJANTE_NPC, dt);   // antes da missão ela passeia pelo circo
  if (!DialogoCirco.ativo() && corteClareando > 0) corteClareando = Math.max(0, corteClareando - dt);  rotinaJabutisVoltando(dt);    // Robsons soltos voltando para o cercado, atravessando as áreas
  if (troca) {
    troca.t += dt;
    if (troca.t >= troca.dur) {
      if (troca.fase === 'saindo') {
        if (troca.dormir) comecarEscuroDoSono();
        else { const s = troca.saida, cortina = troca.cortina; trocarPara(s.destino, ...s.chegada); troca = { fase: 'entrando', t: 0, dur: cortina ? CORTINA_DUR : FADE, cortina }; }
      }
      else if (troca.fase === 'escuro') { acordar(troca.para); troca = { fase: 'entrando', t: 0, dur: DORMIR_FADE_ENTRA, dormir: true }; }
      else troca = null;
    }
  }
  if (chegada) { atualizarChegada(dt); return; } // a chegada anda enquanto a tela clareia
  if (troca) { jog.andando = false; return; }    // na troca de área a jogadora não anda
  if (escolhaHora) { // escolhendo a hora de acordar: a Lalai fica parada; o mundo segue
    jog.andando = false; atualizarBolas(dt); atualizarPoeira(dt);
    for (const n of area.npcs) if (n.tipo === 'jabuti') atualizarJabuti(n, dt);
    return;
  }
  if (Objetivos.expandido()) { // lendo os objetivos: a Lalai fica parada; o mundo segue
    jog.andando = false; atualizarBolas(dt); atualizarPoeira(dt);
    for (const n of area.npcs) if (n.tipo === 'jabuti') atualizarJabuti(n, dt);
    return;
  }
  if (DialogoCirco.ativo()) { // conversa: a Lalai fica parada; os jabutis continuam vivendo
    DialogoCirco.atualizar(dt); jog.andando = false;
    atualizarCorte(dt);
    atualizarBolas(dt); atualizarPoeira(dt);
    for (const n of area.npcs) if (n.tipo === 'jabuti') atualizarJabuti(n, dt);
    return;
  }
  if (jog.acao && jog.acao.passo) { // ação com roteiro próprio (ex.: pendurar no trapézio de treino)
    jog.acao.passo(dt); jog.andando = false;
    if (jog.acao.fim) { jog.acao = null; jog.alt = 0; saidaEspera = 0.2; }
    atualizarBolas(dt); atualizarPoeira(dt);
    return;
  }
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
    const vel = VEL * (jog.carrega ? CARREGA_VEL : 1);   // com um Robson no colo ela anda bem mais devagar
    const nx = vx / m * vel * dt, ny = vy / m * vel * dt; // mesma velocidade em reta e diagonal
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
    if (n.tipo === 'gemeo') continue; // a rotina dele roda fora daqui (rotinaGemeo), em qualquer área
    if (n.tipo === 'pescador') continue; // a rotina dele roda fora daqui, para andar mesmo sem a jogadora por perto
    if (n.tipo === 'viajante') continue; // rotina própria: passeio livre (rotinaViajanteLivre) ou a missão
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
      const cortina = !s.semCortina && (['picadeiro', 'bastidores'].includes(s.destino) || ['picadeiro', 'bastidores'].includes(area.id));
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
  const temPoeira = area.id !== 'bastidores' && !(area.nivel && area.nivel(jog.x, jog.y)) && clima.molhado < 0.3;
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
  desenharChaoClima();                    // chão molhado e poças
  if (area.sobreChao) area.sobreChao(t); // coisas no chão, embaixo de tudo (reflexo no lago)
  desenharPoeira();
  // Objetos, personagens e jogadora ordenados pela base: quem está mais abaixo na tela fica na frente.
  const lista = area.objetos.slice();
  // n.ordem permite desenhar um NPC na frente do móvel em que ele senta, como já acontece com a jogadora
  for (const n of area.npcs) lista.push({ npc: n, base: n.ordem !== undefined ? n.ordem : n.y });
  for (const b of area.bolas) lista.push({ bola: b, base: b.y });
  if (VIAJ.bolsa && VIAJ.area === area.id) // a mochila pousada no chão, ao lado da Viajante
    lista.push({ img: mochilaChao, x: Math.round(VIAJ.bolsa[0] - mochilaChao.width / 2), y: VIAJ.bolsa[1] - mochilaChao.height + 2, base: VIAJ.bolsa[1] });
  if (!corte) lista.push({ jogadora: true, base: jog.uso ? jog.uso.ordem : jog.y }); // no corte de câmera ela não está em quadro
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
      else if (n.pose === 'sentada' && n.sprSent) img = (n.olhar && n.sprSent[n.dir + '-' + n.olhar]) || n.sprSent[n.dir];
      else if (n.pose === 'maos' && n.sprMaos) img = n.sprMaos[n.dir] || n.sprites[n.dir][0];
      else if (n.gesto && n.sprGesto && n.sprGesto[n.gesto]) img = n.sprGesto[n.gesto];
      else if (n.correndo && n.andando && n.sprCorre) img = n.sprCorre[n.dir][[1, 3, 2, 3][Math.floor(n.anim * 11) % 4]];
      else { const fr = !n.andando ? 0 : n.tipo === 'jabuti' ? Math.floor(n.anim * 3) % 2 : PASSOS[Math.floor(n.anim * 8) % 4]; img = n.sprites[n.dir][fr]; }
      desenharPessoa(img, Math.round(n.x), Math.round(n.y), n.dir === 'lado' && n.esquerda, n.ox || 12, n.oy || 37, n.rx || 7);
      continue;
    }
    if (jog.acao && jog.acao.desenhar) { jog.acao.desenhar(t); continue; }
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
    if (jog.carrega && jog.dir === 'cima') desenharRobsonNoColo();   // de costas, o jabuti fica atrás dela
    desenharPessoa(spriteJogadoraAgora(), Math.round(jog.x), Math.round(jog.y), jog.dir === 'lado' && jog.esquerda, LALAI_OX, LALAI_OY, 6);
    if (jog.carrega && jog.dir !== 'cima') desenharRobsonNoColo();
  }
  ctx.drawImage(area.alto, 0, 0);
  desenharBandeiras(t);
  if (area.antesDaLuz) area.antesDaLuz(t);
  if (area.efeitos) area.efeitos(t); // faíscas, fumacinha etc.
  if (!area.coberta && clima.atual === 'chuva' && clima.intens > 0) desenharChuva(t, clima.intens);
  // Luz da hora (ambienteAgora): a cor da hora multiplicada sobre a cena; lanternas, lampadinhas e o fogo somam
  // brilho por cima, fraquinho de dia e forte à noite, sem piscar.
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = amb.tinta; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true;
  for (const l of area.luzes) luz(l.x, l.y, l.r, l.a * amb.luzes);
  for (const [x, y, s] of area.lampadas) { const c = s ? 0.5 * s : 0; luz(x + c, y + c, 6, amb.lampadas); }
  if (area.luzDinamica) for (const [x, y, r, a2, frio] of area.luzDinamica(t)) luz(x, y, r, a2 * amb.luzes, frio);
  ctx.imageSmoothingEnabled = false; ctx.globalAlpha = amb.vinheta;
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(vinheta, 0, 0); ctx.globalAlpha = 1;
  desenharFenda(t);                       // o rasgo de luz da saída (brilha de dia e de noite)
  if (!historia.despedida) desenharRelogio(t); // na cena da partida, sem relógio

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
  } else if (troca) { // escurecer ao sair, clarear ao chegar (dormindo: curva suave e um tempo no escuro)
    const k = clamp01(troca.t / troca.dur);
    let a = troca.fase === 'escuro' ? 1 : troca.fase === 'saindo' ? k : 1 - k;
    if (troca.dormir && troca.fase !== 'escuro') a = suave(a);
    ctx.globalAlpha = a; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    desenharRelogioNoSono(t);                                      // dormindo: o relógio fica à vista, avançando
  }
  const escuro = corteEscuro();
  if (escuro > 0) { ctx.globalAlpha = escuro; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  if (mostraBussola) { // descoberta: a bússola sobe acima da Lalai, com brilhos
    if (mostraBussola.t === 0) { bussolaViva.ang = BussolaFendas.ANG_PARADA + 80; bussolaViva.vel = 0; }
    mostraBussola.t += 1 / 60;
    const k = mostraBussola.segura ? 1 : clamp01(mostraBussola.t / 0.5);
    const bx = Math.round(jog.x) + (mostraBussola.segura ? 17 : 0), by = mostraBussola.segura
      ? Math.round(jog.y) - 22 + Math.round(Math.sin(relogio * 2.5))
      : Math.round(jog.y) - 38 - Math.round(k * 6);
    for (let i = 0; i < 4; i++) {  // estrelinhas em volta
      const a = relogio * 1.6 + i * 1.57, r = 15 + Math.sin(relogio * 3 + i) * 2;
      const sx = Math.round(bx + Math.cos(a) * r), sy = Math.round(by + Math.sin(a) * r * 0.7);
      ctx.fillStyle = '#c8b8ff'; ctx.fillRect(sx, sy, 1, 1); ctx.fillRect(sx - 1, sy, 3, 1); ctx.fillRect(sx, sy - 1, 1, 3);
    }
    desenharBussolaViva(bx, by, mostraBussola.t);
    if (!mostraBussola.segura && mostraBussola.t > 2.4) mostraBussola = null;
  }
  desenharBussolaNaMao(t);                // erguida acima da cabeça, apontando a fenda
  if (VIAJ.exclamou && relogio - VIAJ.exclamou < 1.8 && VIAJ.area === area.id) { // "!" quando ela percebe o Robson
    const v = VIAJANTE_NPC, bx = Math.round(v.x), by = Math.round(v.y) - 54;
    ctx.fillStyle = '#24121a'; ctx.fillRect(bx - 5, by - 1, 11, 9); ctx.fillRect(bx - 6, by, 13, 7); ctx.fillRect(bx - 1, by + 8, 3, 2);
    ctx.fillStyle = '#f0e0b0'; ctx.fillRect(bx - 4, by, 9, 7); ctx.fillRect(bx - 5, by + 1, 11, 5); ctx.fillRect(bx, by + 7, 1, 2);
    escrever(ctx, '!', bx - 1, by + 1, '#b8323a');
  }
  desenharEscolhaHora();
  DialogoCirco.desenhar(ctx, W, H); // ingressos de resposta e balões de fala por cima da cena (fora da luz da hora, como o balãozinho A)
  if (!troca && !chegada && !escolhaHora && !jog.uso && !jog.acao && !DialogoCirco.ativo() && !seguraBussolaAgora() && relogio - (jog.arremesso || -9) > 1 && usoPerto()) { // balãozinho "A" quando dá para usar algo ali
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
  desenharFimDoAto();                     // clarão, preto em silêncio e a chamada do Ato IV
}

let ultimo = 0, relogio = 0; // relogio: tempo em segundos (o mesmo t usado no desenho)
let tempoParado = 0;         // ms passados com o aviso "Gire o aparelho": o relogio não anda nesse tempo
function mostrarNaTela() {
  const r = tela.getBoundingClientRect(), px = r.width * (window.devicePixelRatio || 1);
  const k = Math.max(1, Math.ceil(px / W - 0.01));
  if (tela.width !== W * k) { tela.width = W * k; tela.height = H * k; }
  telaCtx.imageSmoothingEnabled = false;
  telaCtx.drawImage(canvas, 0, 0, tela.width, tela.height);
}
function quadro(agora) {
  if (pausaGirar) {   // aviso "Gire o aparelho" na tela: tudo parado, e ao deitar segue de onde parou
    if (ultimo) tempoParado += agora - ultimo;
    ultimo = agora; requestAnimationFrame(quadro); return;
  }
  const dt = Math.min(0.05, (agora - ultimo) / 1000 || 0); ultimo = agora; relogio = (agora - tempoParado) / 1000;
  atualizar(dt);
  desenhar(relogio);
  mostrarNaTela();
  requestAnimationFrame(quadro);
}
requestAnimationFrame(quadro);
// Botões do canto de cima, como no jogo (pedido do usuário, 2026-12-11): tela cheia (mesma função alternarTelaCheia
// de js/game.js, a página inteira) e configurações, que por enquanto não faz nada. Em tela cheia a página de testes
// some e fica só o palco. O foco sai do botão logo depois do clique, senão Espaço/Enter (que são "usar") o apertariam.
{
  const emTelaCheia = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  function alternarTelaCheia() {
    if (!emTelaCheia()) {
      const elem = document.documentElement;
      if (elem.requestFullscreen) elem.requestFullscreen().catch(err => console.log(err));
      else if (elem.webkitRequestFullscreen) elem.webkitRequestFullscreen();
    } else {
      if (document.exitFullscreen) document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    }
  }
  const marcar = () => document.body.classList.toggle('tela-cheia', emTelaCheia());
  document.addEventListener('fullscreenchange', marcar);
  document.addEventListener('webkitfullscreenchange', marcar);
  const btnTela = document.getElementById('btnTelaCheia'), btnConfig = document.getElementById('btnConfig');
  for (const b of [btnTela, btnConfig]) if (b) b.addEventListener('pointerdown', e => e.preventDefault());   // não pega o foco
  if (btnTela) btnTela.addEventListener('click', () => { alternarTelaCheia(); btnTela.blur(); });
  if (btnConfig) btnConfig.addEventListener('click', () => btnConfig.blur());                                  // sem função por enquanto
}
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
    hora: tempo.hora, clima: clima.atual, pedras: pedrasLago.map(p => [Math.round(p.x1), Math.round(p.y1)]), intens: clima.intens, molhado: clima.molhado,
    uso: jog.uso ? jog.uso.pose + ':' + jog.uso.dir + (jog.uso.esquerda ? '-esq' : '') + '@' + Math.round(jog.uso.cx) + ',' + Math.round(jog.uso.fy) : null, podeUsar: !!usoPerto(),
    jabutis: AREAS.jabutis.npcs.map(n => [Math.round(n.x), Math.round(n.y), n.dir + (n.dir === 'lado' && n.esquerda ? '-esq' : ''), n.escondido > 0 ? 'escondido' : n.andando ? 'andando' : 'parado']), pulando: !!jog.acao, cortina: !!(troca && troca.cortina),
    gemeo: (() => { const g = GEMEO_NPC, naArea = g.area === null ? true : AREAS[g.area] && AREAS[g.area].npcs.includes(g);
      return { estado: g.estado, pose: g.pose || 'em pe', x: Math.round(g.x), y: Math.round(g.y), preso: Math.round((g.preso || 0) * 10) / 10,
        alvo: g.alvo ? g.alvo.acao + '@' + g.alvo.x + ',' + g.alvo.y : null, area: g.area === null ? 'dormindo' : naArea ? g.area : '?', atividade: g.atividade,
        viajando: !!g.rota, conversa: !!g.conversa, gesto: g.gesto, dir: g.dir + (g.dir === 'lado' && g.esquerda ? '-esq' : '') }; })(),
    dialogo: DialogoCirco.estado(), encontroGemeo: historia.encontroGemeo, missaoJabutis: historia.missaoJabutis, corte: corte ? corte.fase + ':' + area.id : null,
    viajante: { x: Math.round(VIAJANTE_NPC.x), y: Math.round(VIAJANTE_NPC.y), andando: !!VIAJANTE_NPC.andando, dir: VIAJANTE_NPC.dir,
      area: VIAJ.area, chegou: VIAJ.chegou, andandoRota: !!VIAJ.rota, bolsa: VIAJ.bolsa ? VIAJ.bolsa.slice() : null, atencao: atencaoAtiva() ? VIAJ.atencao.id : null,
      resta: atencaoAtiva() ? Math.round((VIAJ.atencao.ate - relogio) * 10) / 10 : 0, reagindo: VIAJ.reagindo > 0 },
    carrega: !!jog.carrega, bussola: historia.bussola, contou: historia.contou, bobinsky: !!BOBINSKY_NPC,
    jabutisVoltando: jabutisVoltando.length,
    jabutisParados: Object.values(AREAS).reduce((s, a) => s + a.npcs.filter(n => n.tipo === 'jabuti' && n.parado).length, 0), hud: Objetivos.estado(), lalaiDir: jog.dir + (jog.dir === 'lado' && jog.esquerda ? '-esq' : ''), aponta: !!jog.aponta,
    pescador: { local: PESCADOR.local, fase: PESCADOR.fase, viajando: !!PESCADOR.viagem,
      x: Math.round(PESCADOR.x), y: Math.round(PESCADOR.y),
      area: (Object.entries(AREAS).find(([, a]) => a.npcs.includes(PESCADOR)) || ['dentro da tenda'])[0] } };
};
// =================================================================================================
// ACESSO TEMPORÁRIO DE DESENVOLVIMENTO — REMOVER ESTE BLOCO INTEIRO ANTES DE PUBLICAR O JOGO
// =================================================================================================
// O depósito não tem entrada no mapa e não deve ter: a Lalai só chega lá quando a menina a levar, e
// essa cena ainda não existe. Isto aqui serve apenas para avaliar o cenário enquanto ele é feito.
// NÃO é lógica narrativa: não marca progresso, não fala com NPC nenhum, não mexe no save e não deixa
// rastro no estado do jogo — só teleporta e desteleporta. Apagar deste comentário até o fim do bloco
// remove o atalho, o botão e todo o resto de uma vez.
//   Ctrl+Alt+D — entra no depósito; aperte de novo para voltar exatamente de onde saiu.
//   Botão "Depósito (teste)" no painel de testes — o mesmo, para tablet, que não tem teclado.
{
  let origem = null, botaoDeposito = null;
  const alternarDeposito = () => {
    chegada = null; troca = null;
    if (area.id === 'deposito') {
      const o = origem || { id: 'bastidores', x: 320, y: 220, dir: 'baixo', esquerda: false };
      origem = null;
      trocarPara(o.id, o.x, o.y, o.dir, o.esquerda);
    } else {
      origem = { id: area.id, x: jog.x, y: jog.y, dir: jog.dir, esquerda: jog.esquerda };
      trocarPara('deposito', 320, 330, 'cima', false);
    }
    aviso.textContent = 'Área: ' + area.nome + ' (atalho de desenvolvimento)';
    if (botaoDeposito) botaoDeposito.classList.toggle('ativo', area.id === 'deposito');
  };
  addEventListener('keydown', e => {
    if (!e.ctrlKey || !e.altKey || e.code !== 'KeyD') return;
    e.preventDefault(); teclas.d = false; // o D também é "andar para a direita": não deixar grudado
    if (!e.repeat) alternarDeposito();
  });
  const painel = document.querySelector('.tempo');
  if (painel) {
    const grupo = document.createElement('span'); grupo.className = 'grupo';
    botaoDeposito = document.createElement('button'); botaoDeposito.type = 'button';
    botaoDeposito.textContent = 'Depósito (teste)';
    botaoDeposito.title = 'Acesso temporário de desenvolvimento (Ctrl+Alt+D) — o cenário não tem entrada no jogo';
    botaoDeposito.addEventListener('click', alternarDeposito);
    grupo.append('Cenário em obras: ', botaoDeposito); painel.appendChild(grupo);
  }
}
// ============================= fim do acesso temporário de desenvolvimento =======================

// Só existe se o teste definir window.__testeCirco antes de carregar
if (window.__testeCirco === true) {
  window.__circoTeleporte = (x, y) => { chegada = null; jog.x = x; jog.y = y; jog.uso = null; saidaEspera = 0; };
  window.__circoTempo = (hora, tipo, chao) => { // fixa hora e clima na hora (chao: quanto já molhou, 0 a 1)
    tempo.hora = hora; tempo.velocidade = 0;
    if (tipo) { clima.fixo = clima.alvo = clima.atual = tipo; clima.intens = tipo === 'limpo' ? 0 : 1; }
    clima.molhado = tipo === 'chuva' ? (chao || 0) : 0;
  };
  window.__circoArea = (id, x, y) => { chegada = null; troca = null; trocarPara(id, x, y); saidaEspera = 0; };
  window.__circoHistoria = muda => Object.assign(historia, muda); // pular etapas da história nos testes
  window.__circoEval = s => eval(s);                               // ler/mexer no estado interno nos testes
  window.__circoGemeo = (atividade, x, y, areaPasseio, fica) => { // fica: no passeio, não troca de área (teste)
    gemeoColoca(GEMEO_NPC, atividade, areaPasseio); if (x !== undefined && x !== null) { GEMEO_NPC.x = x; GEMEO_NPC.y = y; }
    if (fica) GEMEO_NPC.passeioT = 1e9;
  };
}
})();
