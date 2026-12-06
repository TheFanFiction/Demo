// Lalai provisória da v1 (retângulos, 20×32) — restaurada do circo_praca_v1.
// Exporta via LalaiTopDown para circo_v2.
window.LalaiTopDown = (function () {
  'use strict';

  const P = { hair: '#7a3a1c', hairD: '#5a2812', skin: '#f0c098', coat: '#f2c032', coatD: '#c8921a', stripe: '#3a5a9a', jeans: '#34508e', jeansD: '#25386a', boot: '#f2c032', bootD: '#b8861a', eye: '#1c1014', out: '#24121a' };

  function mk(w, h, fn) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    if (fn) fn(g, w, h); return c;
  }

  function spriteJogador(dir, f) {
    return mk(20, 32, g => {
      const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(10 + x, 30 + y, w, h); };
      const bob = f ? -1 : 0;
      if (dir !== 'lado') {
        const ly = f === 1 ? -1 : 0, ry = f === 2 ? -1 : 0, la = f === 1 ? 1 : f === 2 ? -1 : 0;
        R(-4, -8 + ly, 3, 5, P.jeans); R(-4, -3 + ly, 3, 2, P.boot); R(-4, -1 + ly, 3, 1, P.bootD);
        R(1, -8 + ry, 3, 5, P.jeans); R(1, -3 + ry, 3, 2, P.boot); R(1, -1 + ry, 3, 1, P.bootD);
        R(-7, -15 + bob + la, 2, 5, P.coat); R(-7, -12 + bob + la, 2, 1, P.stripe); R(-7, -10 + bob + la, 2, 1, P.skin);
        R(5, -15 + bob - la, 2, 5, P.coat); R(5, -12 + bob - la, 2, 1, P.stripe); R(5, -10 + bob - la, 2, 1, P.skin);
        R(-5, -16 + bob, 10, 8, P.coat); R(-5, -9 + bob, 10, 1, P.coatD);
        if (dir === 'baixo') {
          R(0, -16 + bob, 1, 7, P.coatD);
          R(-4, -24 + bob, 8, 7, P.skin);
          R(-5, -27 + bob, 10, 3, P.hair); R(-4, -24 + bob, 8, 1, P.hair);
          R(-6, -25 + bob, 2, 12, P.hair); R(4, -25 + bob, 2, 12, P.hair);
          R(-3, -21 + bob, 1, 2, P.eye); R(2, -21 + bob, 1, 2, P.eye);
        } else {
          R(-5, -27 + bob, 10, 10, P.hair); R(-6, -24 + bob, 12, 10, P.hair);
          R(-5, -14 + bob, 10, 2, P.hairD); R(-3, -26 + bob, 6, 1, P.hairD);
        }
      } else {
        const fx = f === 1 ? 1 : f === 2 ? -1 : 0;
        R(-2 - fx, -8, 3, 5, P.jeansD); R(-2 - fx, -3, 4, 3, P.bootD);
        R(-1 + fx, -8, 3, 5, P.jeans); R(-1 + fx, -3, 4, 2, P.boot); R(-1 + fx, -1, 4, 1, P.bootD);
        R(-4, -16 + bob, 8, 8, P.coat); R(-4, -9 + bob, 8, 1, P.coatD);
        R(-1 - fx, -15 + bob, 3, 5, P.coatD); R(-1 - fx, -12 + bob, 3, 1, P.stripe); R(-1 - fx, -10 + bob, 3, 1, P.skin);
        R(-4, -27 + bob, 8, 3, P.hair); R(-1, -24 + bob, 5, 7, P.skin);
        R(-5, -25 + bob, 5, 13, P.hair); R(-1, -24 + bob, 5, 1, P.hair);
        R(2, -21 + bob, 1, 2, P.eye); R(4, -20 + bob, 1, 1, P.skin);
      }
    });
  }

  function spriteSentada(dir) {
    return mk(20, 32, g => {
      const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(10 + x, 30 + y, w, h); };
      const drop = 3;
      if (dir === 'lado') {
        // Perna traseira (escura, profundidade)
        R(-1, -5, 5, 2, P.jeansD); R(3, -3, 2, 2, P.jeansD); R(2, -1, 3, 1, P.bootD);
        // Tronco
        R(-4, -16 + drop, 8, 8, P.coat); R(-4, -9 + drop, 8, 1, P.coatD);
        R(-1, -15 + drop, 3, 5, P.coatD); R(-1, -12 + drop, 3, 1, P.stripe); R(-1, -10 + drop, 3, 1, P.skin);
        // Perna dianteira (coxa horizontal + canela vertical)
        R(0, -5, 5, 2, P.jeans); R(4, -3, 2, 2, P.jeans); R(3, -1, 3, 1, P.boot); R(3, 0, 3, 1, P.bootD);
        // Cabeça e cabelo
        R(-4, -27 + drop, 8, 3, P.hair); R(-1, -24 + drop, 5, 7, P.skin);
        R(-5, -25 + drop, 5, 13, P.hair); R(-1, -24 + drop, 5, 1, P.hair);
        R(2, -21 + drop, 1, 2, P.eye); R(4, -20 + drop, 1, 1, P.skin);
      } else if (dir === 'cima') {
        // De costas, as pernas se projetam para a FRENTE e ficam fora de vista: o que aparece é o
        // quadril apoiado no assento. A calça é um bloco reto, com a mesma largura da barriga, e o
        // móvel é desenhado ANTES dela (ver a ordem em uso(), no circo.js) para a calça ficar em cima
        // da madeira. As mãos ficam uma linha acima do quadril, apoiadas no assento.
        R(-4, -7, 8, 4, P.jeans); R(-4, -7, 8, 1, P.stripe); R(-4, -4, 8, 1, P.jeansD);
        R(-5, -15, 10, 5, P.coat); R(-4, -10, 8, 3, P.coat); R(-4, -8, 8, 1, P.coatD);
        R(-7, -15, 2, 6, P.coat); R(-7, -9, 2, 1, P.stripe); R(-7, -8, 2, 2, P.skin);
        R(5, -15, 2, 6, P.coat);  R(5, -9, 2, 1, P.stripe);  R(5, -8, 2, 2, P.skin);
        R(-5, -26, 10, 10, P.hair); R(-6, -23, 12, 10, P.hair);
        R(-5, -13, 10, 2, P.hairD); R(-3, -25, 6, 1, P.hairD);
      } else {
        R(-4, -5, 3, 3, P.jeans); R(-4, -2, 3, 2, P.boot); R(-4, -1, 3, 1, P.bootD);
        R(1, -5, 3, 3, P.jeans);  R(1, -2, 3, 2, P.boot);  R(1, -1, 3, 1, P.bootD);
        R(-7, -15 + drop, 2, 5, P.coat); R(-7, -12 + drop, 2, 1, P.stripe); R(-7, -10 + drop, 2, 1, P.skin);
        R(5, -15 + drop, 2, 5, P.coat);  R(5, -12 + drop, 2, 1, P.stripe); R(5, -10 + drop, 2, 1, P.skin);
        R(-5, -16 + drop, 10, 8, P.coat); R(-5, -9 + drop, 10, 1, P.coatD);
        R(0, -16 + drop, 1, 7, P.coatD);
        R(-4, -24 + drop, 8, 7, P.skin);
        R(-5, -27 + drop, 10, 3, P.hair); R(-4, -24 + drop, 8, 1, P.hair);
        R(-6, -25 + drop, 2, 12, P.hair); R(4, -25 + drop, 2, 12, P.hair);
        R(-3, -21 + drop, 1, 2, P.eye); R(2, -21 + drop, 1, 2, P.eye);
      }
    });
  }

  function spriteMaos(dir) {
    return mk(20, 32, g => {
      const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(10 + x, 30 + y, w, h); };
      // Pernas paradas
      if (dir !== 'lado') {
        R(-4, -8, 3, 5, P.jeans); R(-4, -3, 3, 2, P.boot); R(-4, -1, 3, 1, P.bootD);
        R(1, -8, 3, 5, P.jeans); R(1, -3, 3, 2, P.boot); R(1, -1, 3, 1, P.bootD);
      } else {
        R(-2, -8, 3, 5, P.jeansD); R(-2, -3, 4, 3, P.bootD);
        R(-1, -8, 3, 5, P.jeans); R(-1, -3, 4, 2, P.boot); R(-1, -1, 4, 1, P.bootD);
      }
      // Corpo
      if (dir === 'cima') {
        // Bracos estendidos pra frente (costas)
        R(-7, -15, 2, 4, P.coat); R(-7, -11, 2, 1, P.skin);
        R(5, -15, 2, 4, P.coat);  R(5, -11, 2, 1, P.skin);
        R(-5, -16, 10, 8, P.coat); R(-5, -9, 10, 1, P.coatD);
        R(-5, -27, 10, 10, P.hair); R(-6, -24, 12, 10, P.hair);
        R(-5, -14, 10, 2, P.hairD); R(-3, -26, 6, 1, P.hairD);
      } else {
        // Lado: braco estendido pra frente (fogueira)
        R(-4, -16, 8, 8, P.coat); R(-4, -9, 8, 1, P.coatD);
        R(4, -14, 3, 2, P.coat); R(6, -14, 1, 2, P.stripe); R(7, -14, 2, 2, P.skin);
        R(-4, -27, 8, 3, P.hair); R(-1, -24, 5, 7, P.skin);
        R(-5, -25, 5, 13, P.hair); R(-1, -24, 5, 1, P.hair);
        R(2, -21, 1, 2, P.eye); R(4, -20, 1, 1, P.skin);
      }
    });
  }

  // Apontando com UM braço, o dedo esticado, em 5 direções (as da esquerda saem espelhando as do lado):
  //   'lado'        de perfil, braço reto para a frente
  //   'lado-cima'   de perfil, braço subindo na diagonal (alvo acima e ao lado)
  //   'lado-baixo'  de perfil, braço descendo na diagonal (alvo abaixo e ao lado)
  //   'cima'        de costas, braço erguido para longe da câmera
  //   'baixo'       de frente, braço afastado do corpo, mão apontando para baixo
  function spriteAponta(dir) {
    return mk(20, 32, g => {
      const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(10 + x, 30 + y, w, h); };
      if (dir === 'cima' || dir === 'baixo') {
        R(-4, -8, 3, 5, P.jeans); R(-4, -3, 3, 2, P.boot); R(-4, -1, 3, 1, P.bootD);
        R(1, -8, 3, 5, P.jeans); R(1, -3, 3, 2, P.boot); R(1, -1, 3, 1, P.bootD);
        R(-7, -15, 2, 5, P.coat); R(-7, -12, 2, 1, P.stripe); R(-7, -10, 2, 1, P.skin);   // braço parado
        R(-5, -16, 10, 8, P.coat); R(-5, -9, 10, 1, P.coatD);
        if (dir === 'cima') {
          R(5, -16, 2, 2, P.coat);                                                            // ombro
          R(6, -22, 2, 7, P.coat); R(6, -23, 2, 1, P.stripe);                                 // braço erguido
          R(6, -25, 2, 2, P.skin); R(7, -27, 1, 2, P.skin);                                   // mão e dedo
          R(-5, -27, 10, 10, P.hair); R(-6, -24, 12, 10, P.hair);
          R(-5, -14, 10, 2, P.hairD); R(-3, -26, 6, 1, P.hairD);
        } else {
          R(0, -16, 1, 7, P.coatD);
          R(5, -15, 2, 3, P.coat); R(6, -13, 2, 3, P.coat); R(7, -10, 2, 1, P.stripe);        // braço afastado
          R(7, -9, 2, 2, P.skin); R(8, -7, 1, 2, P.skin);                                     // mão e dedo para baixo
          R(-4, -24, 8, 7, P.skin);
          R(-5, -27, 10, 3, P.hair); R(-4, -24, 8, 1, P.hair);
          R(-6, -25, 2, 12, P.hair); R(4, -25, 2, 12, P.hair);
          R(-3, -21, 1, 2, P.eye); R(2, -21, 1, 2, P.eye);
        }
        return;
      }
      // de perfil
      R(-2, -8, 3, 5, P.jeansD); R(-2, -3, 4, 3, P.bootD);
      R(-1, -8, 3, 5, P.jeans); R(-1, -3, 4, 2, P.boot); R(-1, -1, 4, 1, P.bootD);
      R(-4, -16, 8, 8, P.coat); R(-4, -9, 8, 1, P.coatD);
      R(0, -15, 2, 3, P.coatD);                                                               // ombro
      if (dir === 'lado-cima') {
        R(1, -15, 3, 2, P.coat); R(3, -16, 2, 2, P.coat); R(4, -17, 2, 2, P.coat); R(5, -18, 2, 1, P.stripe);
        R(6, -20, 2, 2, P.skin); R(8, -21, 1, 1, P.skin);
      } else if (dir === 'lado-baixo') {
        R(1, -15, 3, 2, P.coat); R(3, -14, 2, 2, P.coat); R(4, -13, 2, 2, P.coat); R(5, -12, 2, 1, P.stripe);
        R(6, -11, 2, 2, P.skin); R(8, -10, 1, 1, P.skin);
      } else {
        R(1, -15, 5, 2, P.coat); R(6, -15, 1, 2, P.stripe);
        R(7, -15, 2, 2, P.skin); R(9, -15, 1, 1, P.skin);
      }
      R(-4, -27, 8, 3, P.hair); R(-1, -24, 5, 7, P.skin);
      R(-5, -25, 5, 13, P.hair); R(-1, -24, 5, 1, P.hair);
      R(2, -21, 1, 2, P.eye); R(4, -20, 1, 1, P.skin);
    });
  }

  // Pendurada pelas mãos numa barra, vista de costas. Braços de criança: curtos e juntos, sobem dos ombros por
  // trás do cabelo e só aparecem acima da cabeça (um pedacinho da manga, o punho e a mão). Mãos nas linhas
  // -37 a -35 (ficam na barra; entre a barra e o cabelo aparece um pedacinho do antebraço). Quadro 20 x 40, pés na linha 38. f: 0 pernas juntas, 1 e 2 balançando as pernas.
  function spritePendurada(f) {
    return mk(20, 40, g => {
      const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(10 + x, 38 + y, w, h); };
      const ly = f === 1 ? -2 : 0, ry = f === 2 ? -2 : 0;
      R(-4, -10 + ly, 3, 7, P.jeans); R(-4, -3 + ly, 3, 2, P.boot); R(-4, -1 + ly, 3, 1, P.bootD);
      R(1, -10 + ry, 3, 7, P.jeans);  R(1, -3 + ry, 3, 2, P.boot);  R(1, -1 + ry, 3, 1, P.bootD);
      R(-5, -18, 10, 8, P.coat); R(-5, -11, 10, 1, P.coatD);
      R(-5, -34, 2, 16, P.coat); R(-5, -34, 2, 1, P.stripe); R(-5, -37, 2, 3, P.skin);  // braços (atrás do cabelo)
      R(3, -34, 2, 16, P.coat);  R(3, -34, 2, 1, P.stripe);  R(3, -37, 2, 3, P.skin);
      R(-5, -29, 10, 10, P.hair); R(-6, -26, 12, 10, P.hair);
      R(-5, -16, 10, 2, P.hairD); R(-3, -28, 6, 1, P.hairD);
    });
  }

  // Carregando algo com as duas mãos (um Robson): mesmas pernas do andar, mas os braços vão para a FRENTE do
  // corpo, juntos, com as mãos na altura do peito. O que ela carrega é desenhado por cima (ou atrás, de costas).
  function spriteCarregando(dir, f) {
    return mk(20, 32, g => {
      const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(10 + x, 30 + y, w, h); };
      const bob = f ? -1 : 0;
      if (dir !== 'lado') {
        const ly = f === 1 ? -1 : 0, ry = f === 2 ? -1 : 0;
        R(-4, -8 + ly, 3, 5, P.jeans); R(-4, -3 + ly, 3, 2, P.boot); R(-4, -1 + ly, 3, 1, P.bootD);
        R(1, -8 + ry, 3, 5, P.jeans); R(1, -3 + ry, 3, 2, P.boot); R(1, -1 + ry, 3, 1, P.bootD);
        R(-5, -16 + bob, 10, 8, P.coat); R(-5, -9 + bob, 10, 1, P.coatD);
        if (dir === 'baixo') {
          R(0, -16 + bob, 1, 7, P.coatD);
          R(-6, -15 + bob, 2, 4, P.coat); R(-6, -11 + bob, 2, 1, P.stripe); R(-6, -10 + bob, 2, 2, P.skin); // braços à frente
          R(4, -15 + bob, 2, 4, P.coat);  R(4, -11 + bob, 2, 1, P.stripe);  R(4, -10 + bob, 2, 2, P.skin);
          R(-4, -24 + bob, 8, 7, P.skin);
          R(-5, -27 + bob, 10, 3, P.hair); R(-4, -24 + bob, 8, 1, P.hair);
          R(-6, -25 + bob, 2, 10, P.hair); R(4, -25 + bob, 2, 10, P.hair);
          R(-3, -21 + bob, 1, 2, P.eye); R(2, -21 + bob, 1, 2, P.eye);
        } else {
          R(-7, -15 + bob, 2, 4, P.coat); R(5, -15 + bob, 2, 4, P.coat);      // de costas, os braços somem à frente
          R(-5, -27 + bob, 10, 10, P.hair); R(-6, -24 + bob, 12, 10, P.hair);
          R(-5, -14 + bob, 10, 2, P.hairD); R(-3, -26 + bob, 6, 1, P.hairD);
        }
      } else {
        const fx = f === 1 ? 1 : f === 2 ? -1 : 0;
        R(-2 - fx, -8, 3, 5, P.jeansD); R(-2 - fx, -3, 4, 3, P.bootD);
        R(-1 + fx, -8, 3, 5, P.jeans); R(-1 + fx, -3, 4, 2, P.boot); R(-1 + fx, -1, 4, 1, P.bootD);
        R(-4, -16 + bob, 8, 8, P.coat); R(-4, -9 + bob, 8, 1, P.coatD);
        R(3, -15 + bob, 3, 3, P.coat); R(5, -15 + bob, 1, 3, P.stripe); R(6, -14 + bob, 2, 2, P.skin); // braço esticado
        R(-4, -27 + bob, 8, 3, P.hair); R(-1, -24 + bob, 5, 7, P.skin);
        R(-5, -25 + bob, 5, 13, P.hair); R(-1, -24 + bob, 5, 1, P.hair);
        R(2, -21 + bob, 1, 2, P.eye); R(4, -20 + bob, 1, 1, P.skin);
      }
    });
  }

  function quadro(dir, passo, pose) {
    if (!dir) dir = 'baixo';
    if (!passo) passo = 0;
    if (pose === 'sentada') return spriteSentada(dir);
    if (pose === 'maos') return spriteMaos(dir);
    if (pose === 'aponta') return spriteAponta(dir);
    if (pose === 'pendurada') return spritePendurada(passo);
    if (pose === 'carregando') return spriteCarregando(dir, passo);
    return spriteJogador(dir, passo);
  }

  return {
    LARGURA: 20,
    ALTURA: 32,
    CONTORNO: P.out,
    OX: 10,
    OY: 31,
    quadro: quadro,
    conferir: function () { return []; }
  };
})();
