// Viajante colecionadora — aparência APROVADA pelo usuário (2026-12-02) + mochila de couro (pedido dele).
// Aparência física da referência final (assets/characters/viajante/topdown/referencia_viajante_final.png),
// desenhada no estilo do Bobinsky (por código, luz do alto à esquerda, vários tons por material, contorno escuro):
//   cabelo branco com franja de lado e uma trança caindo pela frente do ombro esquerdo dela; pele clara; olhos
//   azuis; vestido longo cor de vinho com decote em V, ombreiras escuras e cinto escuro com fivela, aberto na
//   frente mostrando a legging escura (com um rasgo na coxa); luvas escuras; botas cor de vinho de cano alto;
//   cajado escuro apoiado no ombro esquerdo, com o ornato lilás e a lâmina azul para trás.
// O usuário disse que ela NÃO precisa parecer com ele (a Viajante representa a criadora só na história).
// Aparência aprovada guardada (de frente, sem a mochila) em versoes_anteriores/viajante_aparencia_aprovada.js.
// Mochila de couro (a referência não tem; é nela o compartimento secreto do compasso): de frente aparecem as
// alças; de costas, a mochila inteira (aba com duas correias e fivelas, bolsos dos lados); de lado, nas costas.
// Direções: 'baixo' (de frente), 'cima' (de costas) e 'lado' (virada para a direita; o jogo espelha para a
// esquerda). Quadros: 0 parada, 1 e 2 os dois passos do andar.
// Exporta via ViajanteTopDown (mesmo formato do GemeoTopDown/LalaiTopDown: o jogo põe o contorno).
window.ViajanteTopDown = (function () {
  'use strict';
  const W = 29, H = 46;
  // cada material: [luz, base, sombra, fundo]
  const CABELO = ['#fbfaff', '#e6e4f2', '#bcbad0', '#8e8ca8'];
  const PELE = ['#ecc6b4', '#dcae99', '#b8857c', '#9a6a66'];
  const VINHO = ['#7a4250', '#5a2437', '#411628', '#2a0f1e'];
  const ESCURO = ['#3e3450', '#2f2a3b', '#1f1a2a', '#141019'];   // ombreiras, luvas, legging
  const BOTA = ['#8a4a5a', '#6a2e40', '#4a1a2c', '#33101f'];
  const CAJADO = ['#6a2c40', '#4a1a2c', '#2e0e1c'];
  const OLHO = '#3e64b0', OLHO_FUNDO = '#26407e', CILIO = '#1a1030', BOCA = '#a8606a';
  const FIVELA = ['#b49ab4', '#8a7088', '#5e4a60'], CINTO = '#2e1426';
  const ORNATO = ['#a888aa', '#8a6a8e', '#6a506e'], LAMINA = ['#8cc8f0', '#5aa8e0', '#2f6aa8'];
  const COURO = ['#8a5e40', '#6a4632', '#4a2e20', '#33201a'];      // mochila (proposta; a referência não tem)
  let comMochila = true;   // quando ela põe a mochila no chão, os quadros saem sem ela
  let correndo = false;    // quadros da corrida (passo maior, pé mais alto, braços balançando mais, corpo inclinado)

  function novo() { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }

  // Ferramentas de pintura com deslocamento vertical (para o corpo subir 1 px no passo e cada perna levantar)
  function pintor(g) {
    const T = { dy: 0, dx: 0 };
    T.p = (x, y, cor) => { g.fillStyle = cor; g.fillRect(x + T.dx, y + T.dy, 1, 1); };
    // faixa de um material com relevo: luz na beirada da esquerda, sombra na da direita (luz do alto à esquerda)
    T.faixa = (y, a, b, m) => {
      for (let x = a; x <= b; x++) { const t = b === a ? 0.5 : (x - a) / (b - a); T.p(x, y, m[t < 0.22 ? 0 : t > 0.78 ? 2 : 1]); }
    };
    // cabelo com a luz calculada pela posição (alto à esquerda mais claro)
    T.cabelo = (y, a, b, cx, cy) => {
      for (let x = a; x <= b; x++) {
        const luz = -0.55 * (x - cx) / 7 - 0.6 * (y - cy) / 3;
        T.p(x, y, CABELO[luz > 0.45 ? 0 : luz > -0.2 ? 1 : luz > -0.7 ? 2 : 3]);
      }
    };
    return T;
  }

  // ======================================================================== DE FRENTE
  function frente(f) {
    const c = novo(), T = pintor(c.getContext('2d')), { p, faixa } = T;
    const bob = correndo ? (f === 3 ? -2 : -1) : f ? -1 : 0;
    const ly = correndo ? (f === 1 ? -3 : f === 3 ? -1 : 0) : f === 1 ? -1 : 0, ry = correndo ? (f === 2 ? -3 : f === 3 ? -1 : 0) : f === 2 ? -1 : 0;
    const la = correndo ? (f === 1 ? 2 : f === 2 ? -2 : 0) : f === 1 ? 1 : f === 2 ? -1 : 0;
    const yCajado = x => 5 + 0.5 * (x - 1);
    const cajado = (x0, x1) => { for (let x = x0; x <= x1; x++) { const y = Math.round(yCajado(x)); p(x, y, CAJADO[0]); p(x, y + 1, x % 3 === 0 ? CAJADO[2] : CAJADO[1]); } };

    // ---- botas e legging (cada perna com o seu passo)
    const perna = (a, b, dy) => {
      T.dy = dy;
      for (let y = 26; y <= 35; y++) faixa(y, a + 1, b, ESCURO);
      for (let y = 36; y <= 44; y++) faixa(y, a, b, BOTA);
      faixa(36, a, b, [BOTA[0], BOTA[0], BOTA[1]]);                                 // borda do cano
      faixa(45, a - (a < 14 ? 1 : 0), b + (b > 14 ? 1 : 0), [BOTA[1], BOTA[2], BOTA[3]]); // bico para fora
    };
    perna(11, 13, ly); perna(15, 17, ry);
    T.dy = ly; p(12, 31, PELE[1]); p(13, 31, PELE[2]); p(12, 32, PELE[2]);          // rasgo na coxa
    T.dy = bob;
    for (let y = 26; y <= 35; y++) p(14, y, y < 31 ? ESCURO[2] : ESCURO[3]);        // entre as pernas

    // ---- cajado (atrás de tudo): da ponta, atrás da cabeça à esquerda, até depois do ombro dela
    cajado(5, 28);
    for (let y = 2; y <= 8; y++) { p(4, y, ORNATO[y < 4 ? 0 : y > 6 ? 2 : 1]); if (y >= 3 && y <= 7) p(6, y, ORNATO[y < 5 ? 1 : 2]); }
    p(5, 5, ORNATO[1]); p(5, 6, ORNATO[2]);
    for (let x = 0; x <= 3; x++) { p(x, 4, LAMINA[x === 0 ? 1 : 0]); p(x, 5, LAMINA[x === 0 ? 2 : 1]); }
    p(1, 6, LAMINA[2]); p(2, 6, LAMINA[2]);

    // ---- vestido longo cor de vinho: tronco, cinto e as duas abas abrindo na frente (a da esquerda mais comprida)
    for (let y = 17; y <= 24; y++) faixa(y, y === 17 ? 12 : 10, y === 17 ? 16 : 18, VINHO);
    for (let y = 19; y <= 23; y++) p(14, y, VINHO[2]);                             // costura do meio
    p(14, 17, PELE[1]); p(14, 18, PELE[2]);                                         // decote em V
    for (let x = 10; x <= 18; x++) p(x, 25, CINTO);
    p(13, 25, FIVELA[2]); p(14, 25, FIVELA[0]); p(15, 25, FIVELA[1]);
    for (let y = 26; y <= 38; y++) {
      const abre = Math.min(3, Math.floor((y - 26) / 3));                           // as abas se afastam e alargam
      faixa(y, 10 - abre, 11, VINHO); if (y > 27) p(11, y, VINHO[3]);
      if (y <= 36) { faixa(y, 17, 18 + abre, VINHO); if (y > 27) p(17, y, VINHO[3]); }
      if (y === 26) { faixa(y, 12, 16, VINHO); p(14, y, ESCURO[2]); }
    }
    for (const [x, y] of [[8, 30], [7, 33], [8, 35], [20, 31], [21, 34]]) p(x, y, VINHO[2]); // dobras

    // ---- mochila: de frente só aparece um pedaço atrás dos braços
    if (comMochila) {
      for (let y = 18; y <= 27; y++) p(5, y, y === 18 ? COURO[1] : COURO[2]);
      for (let y = 23; y <= 28; y++) p(22, y, y === 23 ? COURO[1] : COURO[2]);
    }
    // ---- braço de fora caído (à esquerda de quem olha; balança no passo) e o outro segurando o cajado
    T.dy = bob;
    for (let y = 19; y <= 22; y++) faixa(y, 6, 7, PELE);
    // no passo o braço vai para a frente/para trás: sobe ou desce 1 px e chega 1 px para perto do corpo (pack)
    const ax = f ? 1 : 0;
    T.dy = bob + la;
    for (let y = 23; y <= 28; y++) faixa(y, 6 + ax, 7 + ax, ESCURO);               // luva até o cotovelo
    faixa(29, 6 + ax, 7 + ax, PELE); p(6 + ax, 30, PELE[1]); p(7 + ax, 30, PELE[2]); // dedos de fora da luva
    T.dy = bob;
    for (let y = 19; y <= 21; y++) faixa(y, 20, 21, PELE);
    for (let y = 17; y <= 22; y++) faixa(y, 22, 23, ESCURO);
    p(21, 22, ESCURO[1]);

    // ---- ombreiras, pescoço e alças da mochila
    faixa(16, 9, 12, ESCURO); faixa(16, 16, 19, ESCURO);
    faixa(17, 8, 11, ESCURO); faixa(17, 17, 20, ESCURO);
    faixa(18, 8, 9, ESCURO); faixa(18, 19, 20, ESCURO);
    p(13, 16, PELE[1]); p(14, 16, PELE[1]); p(15, 16, PELE[2]);
    if (comMochila) {
      for (let y = 16; y <= 24; y++) { p(11, y, y === 16 ? COURO[0] : COURO[1]); p(17, y, y === 16 ? COURO[1] : COURO[2]); }
      p(11, 21, FIVELA[1]); p(17, 21, FIVELA[2]);
    }

    // ---- rosto
    faixa(14, 13, 15, PELE); faixa(15, 13, 15, PELE);
    const rosto = { 8: [13, 18], 9: [10, 18], 10: [10, 18], 11: [10, 18], 12: [11, 17], 13: [12, 16] };
    for (const y in rosto) faixa(+y, rosto[y][0], rosto[y][1], PELE);
    p(11, 9, CILIO); p(12, 9, CILIO); p(16, 9, CILIO); p(17, 9, CILIO);
    p(12, 10, OLHO); p(12, 11, OLHO_FUNDO); p(16, 10, OLHO); p(16, 11, OLHO_FUNDO);
    p(14, 11, PELE[2]); p(14, 12, BOCA);

    // ---- cabelo branco: topo arredondado, franja varrida de lado, laterais e a trança no ombro
    const topo = { 2: [11, 17], 3: [9, 19], 4: [8, 20], 5: [8, 20], 6: [7, 21], 7: [7, 21] };
    for (const y in topo) T.cabelo(+y, topo[y][0], topo[y][1], 14, 4);
    p(16, 7, PELE[0]); p(17, 7, PELE[1]);
    for (let x = 7; x <= 12; x++) p(x, 8, CABELO[x < 9 ? 1 : 2]);
    p(10, 9, CABELO[2]); p(19, 8, CABELO[2]); p(20, 8, CABELO[3]); p(21, 8, CABELO[3]);
    for (let y = 9; y <= 12; y++) { p(8, y, CABELO[1]); p(9, y, CABELO[2]); p(19, y, CABELO[2]); p(20, y, CABELO[3]); }
    p(7, 9, CABELO[1]); p(7, 10, CABELO[2]); p(9, 13, CABELO[2]); p(8, 13, CABELO[3]);
    for (let y = 13; y <= 23; y++) { const gomo = Math.floor((y - 13) / 2) % 2; p(18, y, CABELO[gomo ? 2 : 1]); p(19, y, CABELO[gomo ? 3 : 2]); }
    p(18, 24, ESCURO[1]); p(19, 24, ESCURO[2]); p(18, 25, CABELO[2]); p(19, 26, CABELO[3]);

    // ---- o cajado passa POR CIMA do ombro dela e a mão fecha em volta dele
    cajado(19, 28);
    faixa(15, 21, 23, PELE); faixa(16, 21, 23, PELE); p(21, 17, PELE[2]);
    return c;
  }

  // ======================================================================== DE COSTAS
  // Espelho da frente: o braço caído fica à direita de quem olha e o do cajado à esquerda; o cajado passa POR
  // CIMA da cabeça e da mochila (de costas ele fica do lado da câmera), com a ponta para o alto à direita.
  function costas(f) {
    const c = novo(), T = pintor(c.getContext('2d')), { p, faixa } = T;
    const bob = correndo ? (f === 3 ? -2 : -1) : f ? -1 : 0;
    const ly = correndo ? (f === 1 ? -3 : f === 3 ? -1 : 0) : f === 1 ? -1 : 0, ry = correndo ? (f === 2 ? -3 : f === 3 ? -1 : 0) : f === 2 ? -1 : 0;
    const la = correndo ? (f === 1 ? 2 : f === 2 ? -2 : 0) : f === 1 ? 1 : f === 2 ? -1 : 0;
    // ---- botas de costas (sem o bico), um calcanhar mais escuro
    const bota = (a, b, dy) => {
      T.dy = dy;
      for (let y = 33; y <= 35; y++) faixa(y, a + 1, b, ESCURO);
      for (let y = 36; y <= 44; y++) faixa(y, a, b, BOTA);
      faixa(36, a, b, [BOTA[0], BOTA[0], BOTA[1]]);
      faixa(45, a, b, [BOTA[2], BOTA[3], BOTA[3]]);
    };
    bota(11, 13, ly); bota(15, 17, ry);
    T.dy = bob;
    // ---- vestido de costas: fechado atrás, com a aba da direita (dela) mais comprida
    for (let y = 17; y <= 24; y++) faixa(y, y === 17 ? 12 : 10, y === 17 ? 16 : 18, VINHO);
    for (let x = 10; x <= 18; x++) p(x, 25, CINTO);
    for (let y = 26; y <= 38; y++) {
      const abre = Math.min(3, Math.floor((y - 26) / 3));
      const a = 10 - abre, b = 18 + abre;
      if (y <= 36) faixa(y, a, b, VINHO); else if (y <= 38) faixa(y, 15, b, VINHO);
      if (y >= 31 && y <= 36) p(14, y, VINHO[3]);                                   // abertura de trás
    }
    for (const [x, y] of [[9, 30], [8, 33], [20, 30], [21, 33], [19, 36]]) p(x, y, VINHO[2]); // dobras
    // ---- braço caído (à direita de quem olha; balança) e o braço do cajado (à esquerda)
    for (let y = 19; y <= 22; y++) faixa(y, 21, 22, PELE);
    const ax = f ? 1 : 0;                                                            // braço chega perto do corpo
    T.dy = bob + la;
    for (let y = 23; y <= 28; y++) faixa(y, 21 - ax, 22 - ax, ESCURO);
    faixa(29, 21 - ax, 22 - ax, PELE); p(21 - ax, 30, PELE[1]); p(22 - ax, 30, PELE[2]);
    T.dy = bob;
    for (let y = 19; y <= 21; y++) faixa(y, 7, 8, PELE);
    for (let y = 17; y <= 22; y++) faixa(y, 5, 6, ESCURO);
    p(7, 22, ESCURO[1]);
    // ---- ombreiras
    faixa(16, 9, 12, ESCURO); faixa(16, 16, 19, ESCURO);
    faixa(17, 8, 11, ESCURO); faixa(17, 17, 20, ESCURO);
    faixa(18, 8, 9, ESCURO); faixa(18, 19, 20, ESCURO);
    // ---- mochila inteira nas costas: corpo de couro com luz no alto à esquerda, aba com duas correias e fivelas,
    // bolsos dos lados e o fundo mais escuro
    if (comMochila) {
    for (let y = 17; y <= 30; y++) for (let x = 9; x <= 19; x++) {
      const luz = -0.6 * (x - 14) / 5 - 0.5 * (y - 23) / 7;
      p(x, y, COURO[y === 30 ? 3 : luz > 0.45 ? 0 : luz > -0.3 ? 1 : 2]);
    }
    for (let x = 9; x <= 19; x++) { p(x, 16, x < 12 ? COURO[0] : COURO[1]); p(x, 22, COURO[3]); } // borda da aba
    for (let y = 17; y <= 21; y++) { p(9, y, COURO[1]); p(19, y, COURO[3]); }
    for (let y = 17; y <= 25; y++) { p(11, y, COURO[2]); p(17, y, COURO[3]); }      // correias
    p(11, 21, FIVELA[0]); p(17, 21, FIVELA[1]); p(11, 22, FIVELA[2]); p(17, 22, FIVELA[2]);
    for (let y = 24; y <= 29; y++) { p(8, y, y === 24 ? COURO[1] : COURO[2]); p(20, y, COURO[3]); } // bolsos
    }
    // ---- cabelo de costas: cobre a cabeça e a nuca; a trança sai pelo ombro esquerdo (à esquerda de quem olha)
    const topo = { 2: [11, 17], 3: [9, 19], 4: [8, 20], 5: [8, 20], 6: [7, 21], 7: [7, 21], 8: [7, 21], 9: [7, 21], 10: [7, 21], 11: [8, 20], 12: [8, 20], 13: [9, 19], 14: [10, 18], 15: [11, 17] };
    for (const y in topo) T.cabelo(+y, topo[y][0], topo[y][1], 14, 5);
    for (const [x, y] of [[12, 8], [12, 9], [16, 9], [16, 10], [13, 12], [15, 13]]) p(x, y, CABELO[2]); // mechas
    for (let y = 13; y <= 16; y++) { p(9 - (y > 14 ? 1 : 0), y, CABELO[(y % 2) ? 1 : 2]); }  // começo da trança
    // ---- cajado por cima de tudo, da mão (no ombro, à esquerda) até a ponta no alto à direita
    const yC = x => 5 + 0.5 * (27 - x);
    for (let x = 0; x <= 23; x++) { const y = Math.round(yC(x)); p(x, y, CAJADO[0]); p(x, y + 1, x % 3 === 0 ? CAJADO[2] : CAJADO[1]); }
    for (let y = 2; y <= 8; y++) { p(24, y, ORNATO[y < 4 ? 0 : y > 6 ? 2 : 1]); if (y >= 3 && y <= 7) p(22, y, ORNATO[y < 5 ? 1 : 2]); }
    p(23, 5, ORNATO[1]); p(23, 6, ORNATO[2]);
    for (let x = 25; x <= 28; x++) { p(x, 4, LAMINA[x === 28 ? 1 : 0]); p(x, 5, LAMINA[x === 28 ? 2 : 1]); }
    p(27, 6, LAMINA[2]); p(26, 6, LAMINA[2]);
    faixa(15, 5, 7, PELE); faixa(16, 5, 7, PELE); p(7, 17, PELE[2]);                 // mão no cajado
    return c;
  }

  // ======================================================================== DE LADO (virada para a direita)
  // De perfil: mochila nas costas (à esquerda), cajado no ombro de lá com o ornato para trás e para cima, braço de
  // cá caído balançando ao contrário da perna da frente, aba de trás do vestido comprida e a da frente mais curta.
  function lado(f) {
    const c = novo(), T = pintor(c.getContext('2d')), { p, faixa } = T;
    const bob = correndo ? (f === 3 ? -2 : -1) : f ? -1 : 0, lean = correndo ? 1 : 0;
    // onde fica o pé de cada perna (a de lá é mais escura): parada juntas; no passo uma vai à frente e a outra atrás
    const peCa = correndo ? (f === 1 ? 19 : f === 2 ? 8 : 15) : f === 1 ? 16 : f === 2 ? 11 : 14;
    const peLa = correndo ? (f === 1 ? 7 : f === 2 ? 18 : 12) : f === 1 ? 10 : f === 2 ? 15 : 12;
    const yC = x => 5 + 0.85 * (x - 2);
    T.dy = bob; T.dx = lean;
    // ---- cajado (atrás de tudo): ornato e lâmina para trás e para cima, a outra ponta para a frente e para baixo
    for (let x = 4; x <= 24; x++) { const y = Math.round(yC(x)); p(x, y, CAJADO[0]); p(x, y + 1, CAJADO[1]); p(x + 1, y + 1, CAJADO[2]); }
    for (let y = 2; y <= 7; y++) { p(5, y, ORNATO[y < 4 ? 0 : 1]); if (y >= 3 && y <= 6) p(7, y + 1, ORNATO[2]); }
    p(6, 5, ORNATO[1]);
    for (let x = 1; x <= 4; x++) { p(x, 4 - (x < 3 ? 1 : 0), LAMINA[x === 1 ? 1 : 0]); p(x, 5 - (x < 3 ? 1 : 0), LAMINA[2]); }
    // ---- perna de lá (escura) e a aba de trás do vestido
    const perna = (pe, m, dy) => {
      T.dy = dy; T.dx = 0;
      for (let y = 26; y <= 35; y++) { const x = Math.round(13 + (pe - 13) * (y - 26) / 19); p(x, y, m[1]); p(x + 1, y, m[2]); }
      for (let y = 36; y <= 44; y++) { const x = Math.round(13 + (pe - 13) * (y - 26) / 19); faixa(y, x, x + 2, BOTA.map((cor, i) => i < 3 && m === ESCURO ? cor : BOTA[Math.min(3, i + 1)])); }
      const xp = pe; faixa(44, xp, xp + 3, m === ESCURO ? BOTA : BOTA.slice(1)); faixa(45, xp, xp + 3, [BOTA[2], BOTA[3], BOTA[3]]);
    };
    // Como no pack (Eris Esra, Walk 16x32): no passo o corpo sobe 1 px mas os pés ficam no chão; só a perna de lá
    // levanta o pé (no passo 1 ela está atrás dando o impulso, no passo 2 está à frente avançando).
    perna(peLa, [ESCURO[1], ESCURO[2], ESCURO[3]], correndo ? (f === 1 ? -1 : f === 2 ? -2 : -3) : f ? -1 : 0);
    T.dy = bob; T.dx = lean;
    for (let y = 26; y <= 38; y++) { const atras = Math.min(4, Math.floor((y - 26) / 3)); faixa(y, 9 - atras, 13, VINHO); }
    for (const [x, y] of [[8, 30], [7, 34], [10, 36]]) p(x, y, VINHO[2]);
    // ---- mochila nas costas
    if (comMochila) {
    for (let y = 15; y <= 29; y++) for (let x = 5; x <= 10; x++) {
      const luz = -0.6 * (x - 7.5) / 3 - 0.5 * (y - 22) / 7;
      p(x, y, COURO[y === 29 ? 3 : luz > 0.4 ? 0 : luz > -0.3 ? 1 : 2]);
    }
    for (let x = 5; x <= 10; x++) { p(x, 15, COURO[0]); p(x, 20, COURO[3]); }       // aba
    p(7, 19, FIVELA[0]); p(7, 20, FIVELA[2]); for (let y = 21; y <= 28; y++) p(4, y, COURO[2]); // fivela e bolso
    }
    // ---- tronco, cinto e ombreira
    for (let y = 16; y <= 24; y++) faixa(y, 11, 17, VINHO);
    for (let x = 11; x <= 17; x++) p(x, 25, CINTO);
    p(16, 25, FIVELA[1]);
    faixa(16, 12, 16, ESCURO); faixa(17, 12, 15, ESCURO);
    if (comMochila) for (let y = 16; y <= 23; y++) p(12, y, COURO[1]);             // alça da mochila
    // ---- perna de cá e a aba da frente (mais curta, abrindo)
    perna(peCa, ESCURO, correndo && f === 3 ? -1 : 0);
    T.dy = bob; T.dx = lean;
    for (let y = 26; y <= 33; y++) faixa(y, 15, 16 + Math.min(1, Math.floor((y - 26) / 4)), VINHO);
    // ---- braço de cá caído, balançando ao contrário da perna da frente
    const sw = correndo ? (f === 1 ? -2 : f === 2 ? 2 : 0) : f === 1 ? -1 : f === 2 ? 1 : 0;
    for (let y = 18; y <= 22; y++) faixa(y, 14, 15, PELE);
    for (let y = 23; y <= 28; y++) { const x = 14 + Math.round(sw * (y - 22) / 6); faixa(y, x, x + 1, ESCURO); }
    faixa(29, 14 + sw, 15 + sw, PELE); p(14 + sw, 30, PELE[2]);
    // ---- cabeça de perfil: rosto à direita, cabelo cobrindo atrás e caindo na nuca
    faixa(14, 14, 15, PELE); faixa(15, 14, 15, PELE);
    const rosto = { 7: [15, 17], 8: [14, 18], 9: [14, 18], 10: [14, 18], 11: [14, 19], 12: [14, 18], 13: [14, 17] };
    for (const y in rosto) faixa(+y, rosto[y][0], rosto[y][1], PELE);
    p(16, 9, CILIO); p(17, 9, CILIO); p(16, 10, OLHO); p(16, 11, OLHO_FUNDO);
    p(19, 11, PELE[1]); p(17, 12, BOCA);
    const topo = { 2: [11, 16], 3: [10, 17], 4: [9, 18], 5: [9, 18], 6: [9, 18], 7: [9, 14], 8: [9, 13], 9: [9, 13], 10: [9, 13], 11: [9, 13], 12: [10, 13], 13: [10, 13], 14: [11, 13] };
    for (const y in topo) T.cabelo(+y, topo[y][0], topo[y][1], 13, 4);
    p(18, 7, CABELO[2]); p(18, 6, CABELO[1]);                                        // franja na testa
    p(13, 10, PELE[2]);                                                              // orelha
    if (correndo) {                                                                  // cabelo voando para trás
      p(8, 4, CABELO[1]); p(7, 5, CABELO[1]); p(8, 5, CABELO[2]); p(6, 6, CABELO[2]); p(7, 6, CABELO[2]);
      p(8, 6, CABELO[1]); p(7, 7, CABELO[3]); p(8, 8, CABELO[2]); p(5, 7, CABELO[3]);
    }
    T.dx = 0;
    return c;
  }

  // ======================================================================== SENTADA (no banco da arquibancada)
  // A parte de cima (cabeça até o cinto) é a mesma da pose parada, descida; embaixo, as pernas dobradas: de frente,
  // o colo e as botas penduradas; de costas, só o vestido aberto sobre o banco; de lado, a coxa para a frente e a
  // canela descendo. Sempre sem a mochila (ela fica no banco, ao lado dela).
  // 'cima-dir' / 'cima-esq': sentada de costas (olhando o picadeiro), só a cabeça virada para um lado — aparece o
  // perfil do rosto (bochecha, cílio, olho e a ponta do nariz) na beirada do cabelo. O corpo não se mexe.
  function sentada(dir) {
    const olha = dir === 'cima-dir' ? 1 : dir === 'cima-esq' ? -1 : 0;
    if (olha) dir = 'cima';
    const base = dir === 'cima' ? costas(0) : dir === 'lado' ? lado(0) : frente(0);
    const c = novo(), g = c.getContext('2d'), T = pintor(g), { p, faixa } = T;
    const desce = dir === 'cima' ? 12 : 8;
    if (olha) {
      const r = sentada('cima'), g2 = r.getContext('2d'), T2 = pintor(g2);
      T2.dy = desce;
      const X = x => olha > 0 ? x : 28 - x;                                              // espelha para a esquerda
      for (let y = 9; y <= 12; y++) { T2.p(X(19), y, PELE[1]); T2.p(X(20), y, y === 12 ? PELE[2] : PELE[0]); }
      T2.p(X(20), 9, CILIO); T2.p(X(20), 10, OLHO); T2.p(X(21), 11, PELE[1]);           // cílio, olho e nariz
      T2.p(X(19), 9, CABELO[2]);                                                         // a franja cobre o canto
      return r;
    }
    if (dir === 'baixo') {
      for (let y = 37; y <= 41; y++) { faixa(y, 8, 10, VINHO); faixa(y, 18, 20, VINHO); }   // abas caindo dos lados
      for (let y = 37; y <= 38; y++) { faixa(y, 11, 13, ESCURO); faixa(y, 15, 17, ESCURO); } // canelas
      for (let y = 39; y <= 44; y++) { faixa(y, 11, 13, BOTA); faixa(y, 15, 17, BOTA); }
      faixa(39, 11, 13, [BOTA[0], BOTA[0], BOTA[1]]); faixa(39, 15, 17, [BOTA[0], BOTA[0], BOTA[1]]);
      faixa(45, 10, 13, [BOTA[1], BOTA[2], BOTA[3]]); faixa(45, 15, 18, [BOTA[1], BOTA[2], BOTA[3]]);
      for (let y = 34; y <= 36; y++) { faixa(y, 9, 19, VINHO); p(14, y, VINHO[2]); }         // colo
    } else if (dir === 'cima') {
      for (let y = 38; y <= 43; y++) { const k = Math.min(2, y - 38); faixa(y, 9 - k, 19 + k, VINHO); }
      faixa(44, 7, 21, [VINHO[2], VINHO[3], VINHO[3]]);
    } else {
      for (let y = 37; y <= 40; y++) faixa(y, 8, 12, VINHO);                               // aba de trás pendurada
      for (let y = 37; y <= 38; y++) faixa(y, 19, 21, ESCURO);                             // canela
      for (let y = 39; y <= 44; y++) faixa(y, 19, 21, BOTA);
      faixa(39, 19, 21, [BOTA[0], BOTA[0], BOTA[1]]);
      faixa(45, 19, 23, [BOTA[1], BOTA[2], BOTA[3]]);
      for (let y = 34; y <= 36; y++) faixa(y, 11, 20, VINHO);                              // coxa coberta pela aba
      p(21, 35, ESCURO[1]); p(21, 36, ESCURO[2]);                                          // joelho
    }
    g.drawImage(base, 0, 0, W, 26, 0, desce, W, 26);
    return c;
  }

  // semMochila: quadros dela depois de pôr a mochila no chão (missão dos Robsons)
  // modo: 'corre' (quadros 1, 2 e 3 da corrida; a sequência é 1, 3, 2, 3) ou 'sentada'
  function quadro(dir, passo, semMochila, modo) {
    const f = passo || 0;
    comMochila = !semMochila; correndo = modo === 'corre';
    try {
      if (modo === 'sentada') { correndo = false; return sentada(dir); }
      return dir === 'cima' ? costas(f) : dir === 'lado' ? lado(f) : frente(f);
    } finally { comMochila = true; correndo = false; }
  }

  // Ponto de apoio para o jogo (com o contorno posto): coluna do meio entre as pernas e a linha debaixo da sola
  return { LARGURA: W, ALTURA: H, CONTORNO: '#0d0f14', OX: 15, OY: 47, quadro, conferir: () => [] };
})();
