// Irmão gêmeo do Bobinsky — idêntico a ele, exceto faixa azul na cartola (Bobinsky tem vermelha).
// Aparece antes do Bobinsky verdadeiro; é ele quem inicia a missão dos jabutis.
// Exporta via GemeoTopDown para circo_v2.
window.GemeoTopDown = (function () {
  'use strict';

  const P = {
    hat: '#1a1a1e', hatD: '#101014', hatBand: '#2a48a8',
    skin: '#7ec8e0', skinD: '#5aa0c0',
    eye: '#121418', eyeShine: '#7a7e90',
    mustache: '#2a48a8', mustacheL: '#5070d0',
    teeth: '#f0eee8', mouth: '#121418',
    coat: '#1a1a1e', coatD: '#101014', coatL: '#2a2a30',
    gold: '#e8b43c', goldD: '#b8862a',
    red: '#c83040', redD: '#a02830',
    tights: '#c8c4dc', tightsD: '#a098b8',
    boot: '#1a1a22',
    glove: '#f0f0ec', gloveD: '#c0c0cc',
    out: '#0d0f14'
  };

  function mk(w, h, fn) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    if (fn) fn(g); return c;
  }

  function sprite(dir, f) {
    return mk(24, 44, g => {
      const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(12 + x, 42 + y, w, h); };
      const bob = f ? -1 : 0;

      if (dir !== 'lado') {
        const ly = f === 1 ? -1 : 0, ry = f === 2 ? -1 : 0, la = f === 1 ? 1 : f === 2 ? -1 : 0;

        // Botas
        R(-4, -2 + ly, 4, 2, P.boot); R(0, -2 + ry, 4, 2, P.boot);
        R(-4, -3 + ly, 4, 1, P.gold);  R(0, -3 + ry, 4, 1, P.gold);
        // Pernas finas
        R(-3, -10 + ly, 2, 7, P.tights); R(-2, -10 + ly, 1, 7, P.tightsD);
        R(1, -10 + ry, 2, 7, P.tights);  R(2, -10 + ry, 1, 7, P.tightsD);
        // Faixa vermelha
        R(-6, -12 + bob, 12, 2, P.red); R(-6, -11 + bob, 12, 1, P.redD);
        // Tronco
        R(-8, -22 + bob, 16, 10, P.coat); R(-8, -13 + bob, 16, 1, P.coatD); R(-8, -22 + bob, 2, 10, P.coatL);
        // Bracos
        R(-9, -20 + bob + la, 2, 8, P.coat); R(-9, -12 + bob + la, 2, 1, P.gold);
        R(-9, -11 + bob + la, 2, 2, P.glove); R(-8, -11 + bob + la, 1, 2, P.gloveD);
        R(7, -20 + bob - la, 2, 8, P.coat); R(7, -12 + bob - la, 2, 1, P.gold);
        R(7, -11 + bob - la, 2, 2, P.glove); R(8, -11 + bob - la, 1, 2, P.gloveD);

        if (dir === 'baixo') {
          // Abotoamento central
          R(0, -22 + bob, 1, 10, P.coatD);
          R(-1, -21 + bob, 1, 1, P.gold); R(-1, -18 + bob, 1, 1, P.gold); R(-1, -15 + bob, 1, 1, P.gold);
          // Galoes
          R(-5, -20 + bob, 10, 1, P.gold); R(-4, -17 + bob, 8, 1, P.gold);
          // Dragonas
          R(-9, -22 + bob, 2, 2, P.gold); R(7, -22 + bob, 2, 2, P.gold);
          R(-9, -20 + bob, 1, 1, P.goldD); R(8, -20 + bob, 1, 1, P.goldD);
          // Gola
          R(-3, -23 + bob, 6, 1, P.gold);
          // Cabeca
          R(-4, -31 + bob, 8, 8, P.skin); R(3, -31 + bob, 1, 8, P.skinD);
          // Olhos
          R(-3, -29 + bob, 2, 2, P.eye); R(-3, -29 + bob, 1, 1, P.eyeShine);
          R(1, -29 + bob, 2, 2, P.eye);  R(1, -29 + bob, 1, 1, P.eyeShine);
          // Nariz
          R(0, -27 + bob, 1, 2, P.skinD);
          // Bigode
          R(-5, -25 + bob, 10, 1, P.mustache);
          R(-4, -26 + bob, 3, 1, P.mustache); R(1, -26 + bob, 3, 1, P.mustache);
          R(-6, -26 + bob, 1, 1, P.mustache); R(-6, -27 + bob, 1, 1, P.mustache);
          R(5, -26 + bob, 1, 1, P.mustache);  R(5, -27 + bob, 1, 1, P.mustache);
          R(-4, -26 + bob, 1, 1, P.mustacheL);
          // Sorriso
          R(-2, -24 + bob, 4, 1, P.teeth);
          R(-3, -24 + bob, 1, 1, P.mouth); R(2, -24 + bob, 1, 1, P.mouth);
        } else {
          // Costas: casaco liso, sem botoes
          R(-5, -20 + bob, 10, 1, P.gold); R(-4, -17 + bob, 8, 1, P.gold);
          R(-9, -22 + bob, 2, 2, P.gold); R(7, -22 + bob, 2, 2, P.gold);
          R(-3, -23 + bob, 6, 1, P.gold);
          // Cabeca por tras (sem rosto)
          R(-4, -31 + bob, 8, 8, P.skin); R(3, -31 + bob, 1, 8, P.skinD);
          // Bigode saindo pelos lados
          R(-6, -25 + bob, 2, 1, P.mustache); R(4, -25 + bob, 2, 1, P.mustache);
          R(-6, -26 + bob, 1, 1, P.mustache); R(5, -26 + bob, 1, 1, P.mustache);
        }
        // Cartola
        R(-4, -41 + bob, 8, 9, P.hat); R(-3, -41 + bob, 1, 9, P.hatD);
        R(-5, -33 + bob, 10, 1, P.hat); R(-4, -35 + bob, 8, 1, P.hatBand);

      } else {
        // --- LADO ---
        const fx = f === 1 ? 1 : f === 2 ? -1 : 0;
        // Botas
        R(-3 - fx, -2, 4, 2, P.boot); R(-1 + fx, -2, 5, 2, P.boot);
        R(-3 - fx, -3, 4, 1, P.gold);  R(-1 + fx, -3, 5, 1, P.gold);
        // Pernas finas
        R(-2 - fx, -10, 2, 7, P.tightsD);
        R(-1 + fx, -10, 2, 7, P.tights); R(0 + fx, -10, 1, 7, P.tightsD);
        // Faixa vermelha
        R(-5, -12 + bob, 10, 2, P.red); R(-5, -11 + bob, 10, 1, P.redD);
        // Tronco
        R(-6, -22 + bob, 12, 10, P.coat); R(-6, -13 + bob, 12, 1, P.coatD);
        R(-6, -22 + bob, 2, 10, P.coatL);
        // Abotoamento de perfil
        R(-1 - fx, -22 + bob, 2, 10, P.coatD);
        R(-1, -21 + bob, 1, 1, P.gold); R(-1, -18 + bob, 1, 1, P.gold);
        // Galoes
        R(-3, -20 + bob, 6, 1, P.gold); R(-2, -17 + bob, 5, 1, P.gold);
        // Dragona visivel
        R(-7, -22 + bob, 2, 2, P.gold); R(-7, -20 + bob, 1, 1, P.goldD);
        // Braco de tras
        R(-7, -20 + bob, 2, 8, P.coat); R(-7, -12 + bob, 2, 1, P.gold);
        R(-7, -11 + bob, 2, 2, P.glove); R(-6, -11 + bob, 1, 2, P.gloveD);
        // Braco da frente (por cima do tronco)
        R(5, -20 + bob, 2, 8, P.coat); R(5, -12 + bob, 2, 1, P.gold);
        R(5, -11 + bob, 2, 2, P.glove); R(6, -11 + bob, 1, 2, P.gloveD);
        // Gola
        R(-2, -23 + bob, 4, 1, P.gold);
        // Cabeca de perfil
        R(-3, -31 + bob, 7, 8, P.skin);
        R(-4, -30 + bob, 1, 6, P.skinD);
        // Olho
        R(2, -29 + bob, 1, 2, P.eye);
        // Nariz de perfil
        R(4, -27 + bob, 1, 1, P.skin);
        // Bigode de perfil
        R(-4, -25 + bob, 9, 1, P.mustache);
        R(-4, -26 + bob, 2, 1, P.mustache); R(3, -26 + bob, 2, 1, P.mustache);
        R(-5, -26 + bob, 1, 1, P.mustache); R(-5, -27 + bob, 1, 1, P.mustache);
        R(-3, -26 + bob, 1, 1, P.mustacheL);
        // Sorriso
        R(0, -24 + bob, 3, 1, P.teeth);
        R(-1, -24 + bob, 1, 1, P.mouth); R(3, -24 + bob, 1, 1, P.mouth);
        // Cartola
        R(-3, -41 + bob, 7, 9, P.hat); R(-2, -41 + bob, 1, 9, P.hatD);
        R(-4, -33 + bob, 9, 1, P.hat); R(-3, -35 + bob, 7, 1, P.hatBand);
      }
    });
  }

  function spriteSentado(dir) {
    return mk(24, 44, g => {
      const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(12 + x, 42 + y, w, h); };
      const drop = 3;
      if (dir === 'lado') {
        // Perna traseira (escura, profundidade)
        R(-1, -7, 5, 2, P.tightsD); R(3, -5, 2, 3, P.tightsD); R(2, -2, 3, 1, P.goldD); R(2, -1, 3, 2, P.boot);
        // Perna dianteira (coxa horizontal + canela vertical)
        R(0, -7, 6, 2, P.tights); R(0, -6, 6, 1, P.tightsD);
        R(4, -5, 2, 3, P.tights); R(5, -5, 1, 3, P.tightsD);
        R(3, -2, 4, 1, P.gold); R(3, -1, 4, 2, P.boot);
      } else if (dir === 'cima') {
        // De costas as pernas se projetam para a frente e somem de vista: fica só o quadril apoiado no
        // assento, um bloco reto da largura da faixa. Ele é desenhado NA FRENTE do móvel (ver GEMEO_PONTOS).
        R(-6, -7, 12, 4, P.tights); R(-6, -4, 12, 1, P.tightsD);
      } else {
        R(-4, -7, 3, 3, P.tights); R(-3, -7, 1, 3, P.tightsD);
        R(1, -7, 3, 3, P.tights);  R(2, -7, 1, 3, P.tightsD);
        R(-4, -4, 4, 1, P.gold); R(0, -4, 4, 1, P.gold);
        R(-4, -3, 4, 2, P.boot); R(0, -3, 4, 2, P.boot);
      }
      // Corpo sobe pelo drop (sentado = corpo mais baixo na tela, pernas dobradas)
      const b = drop;
      // Faixa vermelha
      R(-6, -12 + b, 12, 2, P.red); R(-6, -11 + b, 12, 1, P.redD);
      // Tronco
      R(-8, -22 + b, 16, 10, P.coat); R(-8, -13 + b, 16, 1, P.coatD); R(-8, -22 + b, 2, 10, P.coatL);
      if (dir === 'baixo') {
        R(0, -22 + b, 1, 10, P.coatD);
        R(-1, -21 + b, 1, 1, P.gold); R(-1, -18 + b, 1, 1, P.gold); R(-1, -15 + b, 1, 1, P.gold);
        R(-5, -20 + b, 10, 1, P.gold); R(-4, -17 + b, 8, 1, P.gold);
      } else {
        R(-5, -20 + b, 10, 1, P.gold); R(-4, -17 + b, 8, 1, P.gold);
      }
      R(-9, -22 + b, 2, 2, P.gold); R(7, -22 + b, 2, 2, P.gold);
      // Bracos
      if (dir !== 'lado') {
        R(-9, -20 + b, 2, 8, P.coat); R(-9, -12 + b, 2, 1, P.gold);
        R(-9, -11 + b, 2, 2, P.glove); R(-8, -11 + b, 1, 2, P.gloveD);
        R(7, -20 + b, 2, 8, P.coat); R(7, -12 + b, 2, 1, P.gold);
        R(7, -11 + b, 2, 2, P.glove); R(8, -11 + b, 1, 2, P.gloveD);
      } else {
        R(-7, -20 + b, 2, 8, P.coat); R(-7, -12 + b, 2, 1, P.gold);
        R(-7, -11 + b, 2, 2, P.glove); R(-6, -11 + b, 1, 2, P.gloveD);
        R(5, -20 + b, 2, 8, P.coat); R(5, -12 + b, 2, 1, P.gold);
        R(5, -11 + b, 2, 2, P.glove); R(6, -11 + b, 1, 2, P.gloveD);
      }
      // Gola
      R(-3, -23 + b, 6, 1, P.gold);
      // Cabeca
      R(-4, -31 + b, 8, 8, P.skin); R(3, -31 + b, 1, 8, P.skinD);
      if (dir === 'baixo') {
        R(-3, -29 + b, 2, 2, P.eye); R(-3, -29 + b, 1, 1, P.eyeShine);
        R(1, -29 + b, 2, 2, P.eye);  R(1, -29 + b, 1, 1, P.eyeShine);
        R(0, -27 + b, 1, 2, P.skinD);
        R(-5, -25 + b, 10, 1, P.mustache);
        R(-4, -26 + b, 3, 1, P.mustache); R(1, -26 + b, 3, 1, P.mustache);
        R(-6, -26 + b, 1, 1, P.mustache); R(-6, -27 + b, 1, 1, P.mustache);
        R(5, -26 + b, 1, 1, P.mustache);  R(5, -27 + b, 1, 1, P.mustache);
        R(-4, -26 + b, 1, 1, P.mustacheL);
        R(-2, -24 + b, 4, 1, P.teeth);
        R(-3, -24 + b, 1, 1, P.mouth); R(2, -24 + b, 1, 1, P.mouth);
      } else if (dir === 'cima') {
        R(-6, -25 + b, 2, 1, P.mustache); R(4, -25 + b, 2, 1, P.mustache);
        R(-6, -26 + b, 1, 1, P.mustache); R(5, -26 + b, 1, 1, P.mustache);
      } else {
        R(2, -29 + b, 1, 2, P.eye);
        R(4, -27 + b, 1, 1, P.skin);
        R(-4, -25 + b, 9, 1, P.mustache);
        R(-4, -26 + b, 2, 1, P.mustache); R(3, -26 + b, 2, 1, P.mustache);
        R(-5, -26 + b, 1, 1, P.mustache); R(-5, -27 + b, 1, 1, P.mustache);
        R(-3, -26 + b, 1, 1, P.mustacheL);
        R(0, -24 + b, 3, 1, P.teeth);
        R(-1, -24 + b, 1, 1, P.mouth); R(3, -24 + b, 1, 1, P.mouth);
      }
      // Cartola
      R(-4, -41 + b, 8, 9, P.hat); R(-3, -41 + b, 1, 9, P.hatD);
      R(-5, -33 + b, 10, 1, P.hat); R(-4, -35 + b, 8, 1, P.hatBand);
    });
  }

  function spriteMaos(dir) {
    return mk(24, 44, g => {
      const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(12 + x, 42 + y, w, h); };
      // Botas
      R(-4, -2, 4, 2, P.boot); R(0, -2, 4, 2, P.boot);
      R(-4, -3, 4, 1, P.gold); R(0, -3, 4, 1, P.gold);
      // Pernas
      if (dir !== 'lado') {
        R(-3, -10, 2, 7, P.tights); R(-2, -10, 1, 7, P.tightsD);
        R(1, -10, 2, 7, P.tights);  R(2, -10, 1, 7, P.tightsD);
      } else {
        R(-2, -10, 2, 7, P.tightsD);
        R(-1, -10, 2, 7, P.tights); R(0, -10, 1, 7, P.tightsD);
      }
      // Faixa
      R(-6, -12, 12, 2, P.red); R(-6, -11, 12, 1, P.redD);
      // Tronco
      R(-8, -22, 16, 10, P.coat); R(-8, -13, 16, 1, P.coatD); R(-8, -22, 2, 10, P.coatL);
      if (dir !== 'lado') {
        R(0, -22, 1, 10, P.coatD);
        R(-1, -21, 1, 1, P.gold); R(-1, -18, 1, 1, P.gold); R(-1, -15, 1, 1, P.gold);
      }
      R(-5, -20, 10, 1, P.gold); R(-4, -17, 8, 1, P.gold);
      R(-9, -22, 2, 2, P.gold); R(7, -22, 2, 2, P.gold);
      // Bracos estendidos pra frente
      if (dir === 'cima') {
        R(-9, -20, 2, 6, P.coat); R(-9, -14, 2, 1, P.gold);
        R(-9, -13, 2, 2, P.glove); R(-8, -13, 1, 2, P.gloveD);
        R(7, -20, 2, 6, P.coat); R(7, -14, 2, 1, P.gold);
        R(7, -13, 2, 2, P.glove); R(8, -13, 1, 2, P.gloveD);
      } else {
        // Lado: braco da frente estendido horizontalmente
        R(-7, -20, 2, 5, P.coat);
        R(5, -18, 6, 2, P.coat); R(10, -18, 1, 2, P.gold);
        R(11, -18, 2, 2, P.glove); R(12, -18, 1, 2, P.gloveD);
      }
      // Gola
      R(-3, -23, 6, 1, P.gold);
      // Cabeca
      if (dir === 'cima') {
        R(-4, -31, 8, 8, P.skin); R(3, -31, 1, 8, P.skinD);
        R(-6, -25, 2, 1, P.mustache); R(4, -25, 2, 1, P.mustache);
        R(-6, -26, 1, 1, P.mustache); R(5, -26, 1, 1, P.mustache);
      } else {
        R(-3, -31, 7, 8, P.skin); R(-4, -30, 1, 6, P.skinD);
        R(2, -29, 1, 2, P.eye);
        R(4, -27, 1, 1, P.skin);
        R(-4, -25, 9, 1, P.mustache);
        R(-4, -26, 2, 1, P.mustache); R(3, -26, 2, 1, P.mustache);
        R(-5, -26, 1, 1, P.mustache); R(-5, -27, 1, 1, P.mustache);
        R(-3, -26, 1, 1, P.mustacheL);
        R(0, -24, 3, 1, P.teeth);
        R(-1, -24, 1, 1, P.mouth); R(3, -24, 1, 1, P.mouth);
      }
      // Cartola
      R(-4, -41, 8, 9, P.hat); R(-3, -41, 1, 9, P.hatD);
      R(-5, -33, 10, 1, P.hat); R(-4, -35, 8, 1, P.hatBand);
    });
  }

  // Gestos teatrais de frente (encontro com a Lalai na área dos jabutis):
  //  'bracos'     — abre os braços para cima e para fora, ao lado da cabeça (o "ta-dá" do mestre de picadeiro);
  //  'reverencia' — pequena reverência: cabeça e cartola baixam 3 px, olhos fechados, um braço dobrado na
  //                 barriga e o outro aberto para o lado.
  function spriteGesto(nome) {
    return mk(24, 44, g => {
      const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(12 + x, 42 + y, w, h); };
      const hd = nome === 'reverencia' ? 3 : 0;   // quanto a cabeça desce
      // Botas e pernas paradas
      R(-4, -2, 4, 2, P.boot); R(0, -2, 4, 2, P.boot);
      R(-4, -3, 4, 1, P.gold); R(0, -3, 4, 1, P.gold);
      R(-3, -10, 2, 7, P.tights); R(-2, -10, 1, 7, P.tightsD);
      R(1, -10, 2, 7, P.tights); R(2, -10, 1, 7, P.tightsD);
      // Faixa e tronco
      R(-6, -12, 12, 2, P.red); R(-6, -11, 12, 1, P.redD);
      R(-8, -22, 16, 10, P.coat); R(-8, -13, 16, 1, P.coatD); R(-8, -22, 2, 10, P.coatL);
      R(0, -22, 1, 10, P.coatD);
      R(-1, -21, 1, 1, P.gold); R(-1, -18, 1, 1, P.gold); R(-1, -15, 1, 1, P.gold);
      R(-5, -20, 10, 1, P.gold); R(-4, -17, 8, 1, P.gold);
      if (nome === 'bracos') {
        // braços subindo em diagonal até o lado da cabeça, luvas abertas no alto
        R(-10, -23, 2, 2, P.coat); R(-11, -25, 2, 2, P.coat); R(-12, -27, 2, 2, P.coat);
        R(-12, -28, 2, 1, P.gold); R(-12, -30, 2, 2, P.glove); R(-11, -30, 1, 2, P.gloveD);
        R(8, -23, 2, 2, P.coat); R(9, -25, 2, 2, P.coat); R(10, -27, 2, 2, P.coat);
        R(10, -28, 2, 1, P.gold); R(10, -30, 2, 2, P.glove); R(11, -30, 1, 2, P.gloveD);
      } else if (nome === 'surpresa') {
        // susto: os dois braços dobrados, luvas abertas na altura do peito
        R(-9, -20, 2, 5, P.coat); R(-9, -15, 2, 1, P.gold);
        R(-8, -18, 2, 1, P.coat); R(-7, -19, 2, 2, P.glove); R(-6, -19, 1, 2, P.gloveD);
        R(7, -20, 2, 5, P.coat); R(7, -15, 2, 1, P.gold);
        R(6, -18, 2, 1, P.coat); R(5, -19, 2, 2, P.glove); R(6, -19, 1, 2, P.gloveD);
      } else {
        // braço de fora aberto para baixo e para o lado; o outro dobrado na frente da barriga
        R(-10, -20, 2, 2, P.coat); R(-11, -18, 2, 2, P.coat);
        R(-11, -16, 2, 1, P.gold); R(-11, -15, 2, 2, P.glove); R(-10, -15, 1, 2, P.gloveD);
        R(7, -20, 2, 5, P.coat);
        R(1, -16, 7, 2, P.coat); R(1, -16, 7, 1, P.coatL);
        R(0, -16, 1, 2, P.gold); R(-2, -16, 2, 2, P.glove); R(-1, -16, 1, 2, P.gloveD);
      }
      // Dragonas e gola
      R(-9, -22, 2, 2, P.gold); R(7, -22, 2, 2, P.gold);
      R(-9, -20, 1, 1, P.goldD); R(8, -20, 1, 1, P.goldD);
      R(-3, -23, 6, 1, P.gold);
      // Cabeça (desce na reverência, por cima da gola)
      R(-4, -31 + hd, 8, 8, P.skin); R(3, -31 + hd, 1, 8, P.skinD);
      if (hd) { R(-3, -28 + hd, 2, 1, P.eye); R(1, -28 + hd, 2, 1, P.eye); }       // olhos fechados
      else if (nome === 'surpresa') {                                              // olhos arregalados, sobrancelhas no alto
        R(-3, -30, 2, 3, P.eye); R(-3, -30, 1, 1, P.eyeShine); R(1, -30, 2, 3, P.eye); R(1, -30, 1, 1, P.eyeShine);
        R(-4, -31, 3, 1, P.mustache); R(1, -31, 3, 1, P.mustache);
      }
      else { R(-3, -29, 2, 2, P.eye); R(-3, -29, 1, 1, P.eyeShine); R(1, -29, 2, 2, P.eye); R(1, -29, 1, 1, P.eyeShine); }
      R(0, -27 + hd, 1, 2, P.skinD);
      R(-5, -25 + hd, 10, 1, P.mustache);
      R(-4, -26 + hd, 3, 1, P.mustache); R(1, -26 + hd, 3, 1, P.mustache);
      R(-6, -26 + hd, 1, 1, P.mustache); R(-6, -27 + hd, 1, 1, P.mustache);
      R(5, -26 + hd, 1, 1, P.mustache); R(5, -27 + hd, 1, 1, P.mustache);
      R(-4, -26 + hd, 1, 1, P.mustacheL);
      if (nome === 'surpresa') { R(-1, -24, 2, 1, P.mouth); }                        // boca aberta em "O"
      else { R(-2, -24 + hd, 4, 1, P.teeth); R(-3, -24 + hd, 1, 1, P.mouth); R(2, -24 + hd, 1, 1, P.mouth); }
      // Cartola
      R(-4, -41 + hd, 8, 9, P.hat); R(-3, -41 + hd, 1, 9, P.hatD);
      R(-5, -33 + hd, 10, 1, P.hat); R(-4, -35 + hd, 8, 1, P.hatBand);
    });
  }

  // faixaVermelha: o Bobinsky VERDADEIRO é idêntico, só muda a cor da faixa da cartola
  const FAIXA_VERMELHA = '#b8323a';
  function quadro(dir, passo, pose, faixaVermelha) {
    if (!dir) dir = 'baixo';
    if (!passo) passo = 0;
    const faixaAntes = P.hatBand;
    P.hatBand = faixaVermelha ? FAIXA_VERMELHA : faixaAntes;
    try { return quadroInterno(dir, passo, pose); } finally { P.hatBand = faixaAntes; }
  }
  function quadroInterno(dir, passo, pose) {
    if (pose === 'bracos' || pose === 'reverencia' || pose === 'surpresa') return spriteGesto(pose);
    if (pose === 'sentada') return spriteSentado(dir);
    if (pose === 'maos') return spriteMaos(dir);
    return sprite(dir, passo);
  }

  return {
    LARGURA: 24,
    ALTURA: 44,
    CONTORNO: P.out,
    OX: 12,
    OY: 43,
    quadro: quadro,
    conferir: function () { return []; }
  };
})();
