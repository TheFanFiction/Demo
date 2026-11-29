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
      } else {
        R(-4, -5, 3, 3, P.jeans); R(-4, -2, 3, 2, P.boot); R(-4, -1, 3, 1, P.bootD);
        R(1, -5, 3, 3, P.jeans);  R(1, -2, 3, 2, P.boot);  R(1, -1, 3, 1, P.bootD);
        R(-7, -15 + drop, 2, 5, P.coat); R(-7, -12 + drop, 2, 1, P.stripe); R(-7, -10 + drop, 2, 1, P.skin);
        R(5, -15 + drop, 2, 5, P.coat);  R(5, -12 + drop, 2, 1, P.stripe); R(5, -10 + drop, 2, 1, P.skin);
        R(-5, -16 + drop, 10, 8, P.coat); R(-5, -9 + drop, 10, 1, P.coatD);
        if (dir === 'baixo') {
          R(0, -16 + drop, 1, 7, P.coatD);
          R(-4, -24 + drop, 8, 7, P.skin);
          R(-5, -27 + drop, 10, 3, P.hair); R(-4, -24 + drop, 8, 1, P.hair);
          R(-6, -25 + drop, 2, 12, P.hair); R(4, -25 + drop, 2, 12, P.hair);
          R(-3, -21 + drop, 1, 2, P.eye); R(2, -21 + drop, 1, 2, P.eye);
        } else {
          R(-5, -27 + drop, 10, 10, P.hair); R(-6, -24 + drop, 12, 10, P.hair);
          R(-5, -14 + drop, 10, 2, P.hairD); R(-3, -26 + drop, 6, 1, P.hairD);
        }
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

  function quadro(dir, passo, pose) {
    if (!dir) dir = 'baixo';
    if (!passo) passo = 0;
    if (pose === 'sentada') return spriteSentada(dir);
    if (pose === 'maos') return spriteMaos(dir);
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
