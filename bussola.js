// =====================================================================================
//  BÚSSOLA DAS FENDAS (o "compasso mecânico") — desenho único, usado pelo circo (circo_v2) e pelo Ato IV
//  (ato4_banquete/salao, a fuga pelo compasso). Aprovada em 11/12/2026 (a versão sem os símbolos no aro).
//
//  História (MUNDO_E_NPCS.md, seção 8): objeto antigo, da coleção da viajante; NÃO aponta para o norte
//  (sem N/S/L/O: só marcas gastas), aponta para as fendas, e só funciona enquanto Lalai a segura.
//    - latão velho e escurecido, aro chanfrado com quatro pinos (o de cima é a coroa da argola);
//    - mostrador azul-noite com o reflexo do vidro e um pequeno rasgo (a forma da ruptura) abaixo do eixo;
//    - agulha em losango: frente prata-violeta, cauda de latão; o eixo é uma pedrinha violeta;
//    - brilho (0..1): quando segurada, o rasgo e a ponta da agulha acendem em violeta (a luz da ruptura).
//  Uso: BussolaFendas.desenhar(anguloGraus, brilho, t) -> canvas (W x H, já com o contorno escuro);
//       o centro do mostrador fica em (CX, CY) desse canvas. BussolaFendas.ANG_PARADA: a agulha do ícone.
// =====================================================================================
window.BussolaFendas = (function () {
  'use strict';
  const C = { out: '#24121a' };
  function rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mk(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; if (fn) fn(g, w, h); return c; }
  // contorno escuro de 1 px (o mesmo de circo_v2/circo.js): a imagem cresce 1 px de cada lado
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
  const P = {
    latao: ['#3a2610', '#5c3f17', '#8a6128', '#b98a3a', '#e0b65c', '#f8e3a0'],
    noite: ['#100c26', '#1a1538', '#251e4c', '#342a66'],
    marca: ['#6b5530', '#a8864a'],
    vidro: ['#5a5294', '#b4acec'],
    agulha: ['#7c70b8', '#e6e0ff'], cauda: ['#7a5522', '#d8b05a'],
    joia: ['#3c2a78', '#7a5ad8', '#d6c8ff'],
    fenda: ['#3a3170', '#aa96e6', '#f0ecff']
  };
  const W0 = 25, H0 = 27, CX = 12, CY = 15;
  const RC = 10.2, RI = 7.0;
  const luz = (dx, dy) => { const d = Math.hypot(dx, dy) || 1; return -(dx + dy) / (Math.SQRT2 * d); };
  // rasgo no mostrador (abaixo do eixo): pequeno zigue-zague vertical, a forma da ruptura
  const RACHADURA = [[12, 18], [13, 19], [12, 20], [11, 21]];
  function corpo() {
    return mk(W0, H0, g => {
      const px = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
      for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) {
        const dx = x - CX, dy = y - CY, d = Math.hypot(dx, dy), l = luz(dx, dy);
        if (d > RC) continue;
        if (d > RI + 0.9) {                                   // aro: banda chanfrada, luz em cima à esquerda
          const t = (d - RI - 0.9) / (RC - RI - 0.9);
          let i = t > 0.78 ? (l > 0.2 ? 2 : 1) : t > 0.4 ? (l > 0.5 ? 5 : l > 0 ? 4 : l > -0.5 ? 3 : 2) : (l > 0.3 ? 3 : 2);
          px(x, y, P.latao[i]);
        } else if (d > RI) px(x, y, l > 0 ? P.latao[0] : P.latao[1]);   // degrau escuro do aro para o vidro
        else {                                                 // mostrador: sombra do aro em cima à esquerda
          const borda = d > RI - 1.2;
          px(x, y, borda && l > 0.1 ? P.noite[0] : borda && l < -0.4 ? P.noite[2] : P.noite[1]);
        }
      }
      // marcas: 4 losangos pequenos (sem letras) e 8 pontos gastos
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2 - Math.PI / 2, r = RI - 1.6;
        const x = Math.round(CX + Math.cos(a) * r), y = Math.round(CY + Math.sin(a) * r);
        if (i % 3 === 0) { px(x, y, P.marca[1]); const nx = Math.round(Math.cos(a)), ny = Math.round(Math.sin(a)); px(x + nx, y + ny, P.marca[0]); }
        else if (i !== 5 && i !== 10) px(x, y, P.marca[0]);
      }
      for (const [x, y] of RACHADURA) px(x, y, P.fenda[0]);
      // reflexo do vidro: dois traços diagonais em cima à esquerda (como na referência)
      for (const [x, y, c] of [[8, 13, 0], [9, 12, 1], [10, 11, 0], [8, 15, 0], [9, 14, 0]]) px(x, y, P.vidro[c]);
      // 4 pinos no aro; o de cima vira a coroa
      const pino = (x, y) => { for (const [a, b, c] of [[-1, 0, 2], [1, 0, 1], [0, -1, 4], [0, 1, 1], [0, 0, 5], [-1, -1, 3], [1, -1, 3], [-1, 1, 1], [1, 1, 0]]) px(x + a, y + b, P.latao[c]); };
      pino(CX - 10, CY); pino(CX + 10, CY); pino(CX, CY + 10); pino(CX, CY - 10);
      // haste e argola
      px(CX, CY - 12, P.latao[3]); px(CX - 1, CY - 12, P.latao[2]); px(CX + 1, CY - 12, P.latao[1]);
      for (const [a, b, c] of [[-2, -13, 3], [-2, -14, 4], [-1, -15, 5], [0, -15, 4], [1, -15, 3], [2, -14, 2], [2, -13, 1]]) px(CX + a, CY + b, P.latao[c]);
    });
  }
  const CORPO = corpo();
  function bussola(ang, brilho, t) {
    return contorno(mk(W0, H0, g => {
      g.drawImage(CORPO, 0, 0);
      const px = (x, y, c, a) => { g.globalAlpha = a === undefined ? 1 : a; g.fillStyle = c; g.fillRect(x, y, 1, 1); g.globalAlpha = 1; };
      if (brilho > 0) RACHADURA.forEach(([x, y], i) => { const o = 0.5 + 0.5 * Math.sin(t * 5 - i); px(x, y, o * brilho > 0.5 ? P.fenda[2] : P.fenda[1], Math.min(1, brilho * (0.6 + 0.4 * o))); });
      // agulha em losango: frente prata-violeta, cauda de latão; metade clara / metade escura
      const r = ang * Math.PI / 180, ux = Math.sin(r), uy = -Math.cos(r);
      for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) {
        const dx = x - CX, dy = y - CY, ao = dx * ux + dy * uy, lado = dx * -uy + dy * ux;
        const comp = ao >= 0 ? 5.8 : 3.6, larg = 1.45 * (1 - Math.abs(ao) / comp);
        if (Math.abs(ao) > comp || Math.abs(lado) > larg + 0.15) continue;
        const claro = lado < 0;
        let c = ao >= 0 ? P.agulha[claro ? 1 : 0] : P.cauda[claro ? 1 : 0];
        if (ao > 4.2 && brilho > 0.05) c = P.fenda[2];
        px(x, y, c);
      }
      if (brilho > 0.05) { const tx = Math.round(CX + ux * 6.3), ty = Math.round(CY + uy * 6.3); px(tx, ty, P.fenda[1], 0.8 * brilho); }
      // eixo: uma pedrinha violeta
      px(CX, CY, P.joia[2]); px(CX + 1, CY, P.joia[1]); px(CX, CY + 1, P.joia[1]); px(CX + 1, CY + 1, P.joia[0]);
    }), C.out);
  }

  return { desenhar: bussola, W: W0 + 2, H: H0 + 2, CX: CX + 1, CY: CY + 1, ANG_PARADA: 40, P };
})();
