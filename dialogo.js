// Diálogos do circo — MESMO sistema dos outros protótipos, reaproveitado:
//  * balões de fala do protótipo da floresta (floresta_teste_v21/floresta.js): mesma fonte pixel (copiada de lá
//    por script, sem alterar nenhum glifo), mesmo balão em cápsula com rabicho, mesmo ▼ piscando quando a fala pode
//    ser pulada, mesmo tempo de leitura (duracaoFala) e mesma pausa entre um balão e o próximo (FALA_PAUSA);
//  * respostas da Lalai no painel de opções embaixo, com a dinâmica do minigame do Outro Pai (opções embaixo, a
//    escolhida vira a fala dela). Aprovado pelo usuário (2026-12-03): cada resposta é um INGRESSO creme do circo
//    desenhado no próprio canvas (bordas em pixel, mesma fonte dos balões), com a ★ piscando na resposta em foco
//    (mesmo ritmo do ▼) e os ingressos subindo de baixo ao aparecer. Até 3 respostas: um embaixo do outro; com 4 ou
//    mais: conjuntos de dois (um embaixo do outro), lado a lado.
// Adaptação para a vista de cima: o balão sai da cabeça de quem fala no mapa (o circo pede a posição a cada
// quadro) e abre para o lado oposto ao do outro personagem da conversa.
// Roteiro: lista de passos, como o DIALOGO_VIGIA da floresta:
//   {fala:'quem', texto}          balão de quem fala (pula com A/E/Espaço/Enter/toque)
//   {opcoes:[{texto, acao?}]}     painel de respostas da Lalai; a escolhida vira balão dela
//   {espera:s}  {acao:fn}  {ate:fn(t)}   pausas e ações (gestos, virar, apontar)
//   {se: () => bool, ...}         o passo só acontece se a condição valer na hora (ramos depois de uma escolha)
window.DialogoCirco = (function () {
  'use strict';
  // Fonte pixel própria (funciona offline): célula de 10 linhas — 0–1 acentos das minúsculas, 1–7 maiúsculas,
  // 3–7 corpo das minúsculas, 8–9 descendentes. Cada glifo: [linha inicial, linhas separadas por '|'].
  const PX_FONT={
   A:[1,'.###.|#...#|#...#|#####|#...#|#...#|#...#'],B:[1,'####.|#...#|#...#|####.|#...#|#...#|####.'],
   C:[1,'.###.|#...#|#....|#....|#....|#...#|.###.'],D:[1,'####.|#...#|#...#|#...#|#...#|#...#|####.'],
   E:[1,'#####|#....|#....|####.|#....|#....|#####'],F:[1,'#####|#....|#....|####.|#....|#....|#....'],
   G:[1,'.###.|#...#|#....|#.###|#...#|#...#|.####'],H:[1,'#...#|#...#|#...#|#####|#...#|#...#|#...#'],
   I:[1,'###|.#.|.#.|.#.|.#.|.#.|###'],J:[1,'..###|...#.|...#.|...#.|#..#.|#..#.|.##..'],
   K:[1,'#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#'],L:[1,'#....|#....|#....|#....|#....|#....|#####'],
   M:[1,'#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#'],N:[1,'#...#|##..#|#.#.#|#..##|#...#|#...#|#...#'],
   O:[1,'.###.|#...#|#...#|#...#|#...#|#...#|.###.'],P:[1,'####.|#...#|#...#|####.|#....|#....|#....'],
   Q:[1,'.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#'],R:[1,'####.|#...#|#...#|####.|#.#..|#..#.|#...#'],
   S:[1,'.###.|#...#|#....|.###.|....#|#...#|.###.'],T:[1,'#####|..#..|..#..|..#..|..#..|..#..|..#..'],
   U:[1,'#...#|#...#|#...#|#...#|#...#|#...#|.###.'],V:[1,'#...#|#...#|#...#|#...#|#...#|.#.#.|..#..'],
   W:[1,'#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#'],X:[1,'#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#'],
   Y:[1,'#...#|#...#|.#.#.|..#..|..#..|..#..|..#..'],Z:[1,'#####|....#|...#.|..#..|.#...|#....|#####'],
   a:[3,'.###.|....#|.####|#...#|.####'],b:[1,'#....|#....|####.|#...#|#...#|#...#|####.'],
   c:[3,'.###.|#....|#....|#....|.###.'],d:[1,'....#|....#|.####|#...#|#...#|#...#|.####'],
   e:[3,'.###.|#...#|#####|#....|.###.'],f:[1,'.##|#..|###|#..|#..|#..|#..'],
   g:[3,'.####|#...#|#...#|#...#|.####|....#|.###.'],h:[1,'#....|#....|####.|#...#|#...#|#...#|#...#'],
   i:[1,'#|.|#|#|#|#|#'],j:[1,'..#|...|..#|..#|..#|..#|..#|#.#|.#.'],
   k:[1,'#...|#...|#..#|#.#.|##..|#.#.|#..#'],l:[1,'#.|#.|#.|#.|#.|#.|.#'],
   m:[3,'####.|#.#.#|#.#.#|#.#.#|#.#.#'],n:[3,'####.|#...#|#...#|#...#|#...#'],
   o:[3,'.###.|#...#|#...#|#...#|.###.'],p:[3,'####.|#...#|#...#|#...#|####.|#....|#....'],
   q:[3,'.####|#...#|#...#|#...#|.####|....#|....#'],r:[3,'#.##|##..|#...|#...|#...'],
   s:[3,'.####|#....|.###.|....#|####.'],t:[2,'.#..|####|.#..|.#..|.#..|..##'],
   u:[3,'#...#|#...#|#...#|#...#|.####'],v:[3,'#...#|#...#|#...#|.#.#.|..#..'],
   w:[3,'#...#|#...#|#.#.#|#.#.#|.#.#.'],x:[3,'#...#|.#.#.|..#..|.#.#.|#...#'],
   y:[3,'#...#|#...#|#...#|#...#|.####|....#|.###.'],z:[3,'#####|...#.|..#..|.#...|#####'],
   '0':[1,'.###.|#...#|#..##|#.#.#|##..#|#...#|.###.'],'1':[1,'..#..|.##..|..#..|..#..|..#..|..#..|.###.'],
   '2':[1,'.###.|#...#|....#|...#.|..#..|.#...|#####'],'3':[1,'####.|....#|....#|.###.|....#|....#|####.'],
   '4':[1,'...#.|..##.|.#.#.|#..#.|#####|...#.|...#.'],'5':[1,'#####|#....|####.|....#|....#|#...#|.###.'],
   '6':[1,'.###.|#....|#....|####.|#...#|#...#|.###.'],'7':[1,'#####|....#|...#.|..#..|.#...|.#...|.#...'],
   '8':[1,'.###.|#...#|#...#|.###.|#...#|#...#|.###.'],'9':[1,'.###.|#...#|#...#|.####|....#|....#|.###.'],
   '.':[7,'#'],',':[6,'.#|.#|#.'],'?':[1,'.###.|#...#|....#|...#.|..#..|.....|..#..'],'!':[1,'#|#|#|#|#|.|#'],
   ':':[3,'#|.|.|.|#'],';':[3,'.#|..|..|..|.#|#.'],'-':[5,'###'],"'":[1,'#|#'],'"':[1,'#.#|#.#'],
   '(':[1,'.#|#.|#.|#.|#.|#.|.#'],')':[1,'#.|.#|.#|.#|.#|.#|#.'],
   'í':[0,'.#|#.|..|#.|#.|#.|#.|#.'],
   '/':[1,'....#|...#.|...#.|..#..|.#...|.#...|#....'],
   '←':[2,'..#..|.#...|#####|.#...|..#..'],'→':[2,'..#..|...#.|#####|...#.|..#..'],
   '↑':[1,'..#..|.###.|#.#.#|..#..|..#..|..#..|..#..'],'↓':[1,'..#..|..#..|..#..|..#..|#.#.#|.###.|..#..'],
   '—':[5,'#######'],'–':[5,'#####'],'…':[7,'#.#.#'],'%':[1,'##..#|##.#.|...#.|..#..|.#...|.#.##|#..##'],
   '+':[3,'..#..|..#..|#####|..#..|..#..'],'=':[4,'#####|.....|#####'],'*':[2,'..#..|#.#.#|.###.|#.#.#|..#..'],
   '#':[1,'.#.#.|.#.#.|#####|.#.#.|#####|.#.#.|.#.#.'],'&':[1,'.##..|#..#.|#.#..|.#...|#.#.#|#..#.|.##.#'],
   '°':[1,'.#.|#.#|.#.'],'[':[1,'##|#.|#.|#.|#.|#.|##'],']':[1,'##|.#|.#|.#|.#|.#|##'],
   '<':[3,'..#|.#.|#..|.#.|..#'],'>':[3,'#..|.#.|..#|.#.|#..'],'×':[3,'#...#|.#.#.|..#..|.#.#.|#...#'],
   '“':[1,'#.#|#.#'],'”':[1,'#.#|#.#'],'‘':[1,'#|#'],'’':[1,'#|#']
  };
  const PX_MARKS={'´':'...#.|..#..','`':'.#...|..#..','^':'..#..|.#.#.','~':'.##.#|#.##.'};
  const PX_ACCENTED={á:'a´',à:'a`',â:'a^',ã:'a~',é:'e´',ê:'e^',ó:'o´',ô:'o^',õ:'o~',ú:'u´',
   Á:'A´',À:'A`',Â:'A^',Ã:'A~',É:'E´',Ê:'E^',Í:'I´',Ó:'O´',Ô:'O^',Õ:'O~',Ú:'U´'};
  const PX_SPACE=3,PX_GAP=1;
  const _pxCache={};
  // Glifo como lista de trechos horizontais [x,y,largura] (menos fillRect por quadro).
  function pxGlyph(ch){
   if(_pxCache[ch])return _pxCache[ch];
   const pix=[];let w=0;
   const add=(off,rows)=>rows.split('|').forEach((row,r)=>{w=Math.max(w,row.length);for(let x=0;x<row.length;x++)if(row[x]==='#')pix.push([x,off+r]);});
   const acc=PX_ACCENTED[ch];
   if(ch==='ç'||ch==='Ç'){const b=PX_FONT[ch==='ç'?'c':'C'];add(b[0],b[1]);add(8,'..#..|.##..');}
   else if(acc){const b=PX_FONT[acc[0]];add(b[0],b[1]);const m=PX_MARKS[acc[1]];add(0,acc[0]===acc[0].toUpperCase()?m.split('|')[1]:m);}
   else if(PX_FONT[ch]){const b=PX_FONT[ch];add(b[0],b[1]);}
   else if(ch===' ')w=PX_SPACE;
   else return pxGlyph('?');
   const runs=[];
   pix.sort((a,b)=>a[1]-b[1]||a[0]-b[0]).forEach(([x,y])=>{const r=runs[runs.length-1];if(r&&r[1]===y&&r[0]+r[2]===x)r[2]++;else runs.push([x,y,1]);});
   return _pxCache[ch]={w,runs};
  }
  function pxTextWidth(s){let w=0;for(const ch of s)w+=pxGlyph(ch).w+PX_GAP;return Math.max(0,w-PX_GAP);}
  function drawPixelText(s,x,y,color,g){
   g.fillStyle=color;
   for(const ch of s){const gl=pxGlyph(ch);for(const r of gl.runs)g.fillRect(x+r[0],y+r[1],r[2],1);x+=gl.w+PX_GAP;}
  }
  function wrapPixelText(text,maxW){
   const words=text.split(' '),lines=[];let cur='';
   for(const w of words){const tryL=cur?cur+' '+w:w;if(cur&&pxTextWidth(tryL)>maxW){lines.push(cur);cur=w;}else cur=tryL;}
   if(cur)lines.push(cur);
   return lines;
  }

  const BUBBLE_STYLES = { call: { fill: '#f7f3e8', ink: '#10101a', text: '#10101a' } };
  const BUBBLE_CAP = [6, 4, 3, 2, 1, 1];        // recuo por linha no topo/base: curva em degraus (igual à floresta)
  const BUBBLE_MAX_TW = 200, BUBBLE_LINE_H = 12, TAIL = 6;
  const FALA_PAUSA = 0.5;                       // intervalo entre um balão e o próximo (s) — igual à floresta
  function duracaoFala(txt) { return Math.max(2.5, 1.4 + txt.length * 0.075); } // igual à floresta

  let d = null, cfg = null, foco = 0, relogio = 0;

  // ---- Painel de ingressos (desenhado no canvas)
  // Ingresso creme (o usuário comparou com versões vermelhas e ficou com este)
  const ING = { out: '#24121a', borda: '#b8323a', detalhe: '#b8323a', papel: '#f3e3c0', papelFoco: '#ffe9a8', tinta: '#6a1a26', tintaFoco: '#24121a', sombra: 'rgba(0,0,0,0.35)' };
  const ING_COL_GAP = 8;                                            // espaço entre os conjuntos lado a lado
  const ING_H = 18, ING_GAP = 4, ING_BAIXO = 8, ING_TOCO = 16;      // altura, espaço entre eles, margem de baixo, canhoto
  const ESTRELA = ['..#..', '.###.', '#####', '.###.', '.#.#.'];
  let retangulos = [];
  function montarPainel() { d.painelT = 0; retangulos = []; }
  // Arrumação: até 3, uma coluna só; com 4 ou mais, conjuntos de dois (coluna k = respostas 2k e 2k+1)
  const porColuna = n => n <= 3 ? n : 2;
  function fecharPainel() { retangulos = []; }
  // recorte redondo de cada lado, no meio da altura (como o picote de um ingresso)
  const recorte = r => { const dy = Math.abs(r + 0.5 - ING_H / 2); return dy < 3.5 ? Math.round(Math.sqrt(3.5 * 3.5 - dy * dy)) : 0; };
  function formaIngresso(g, x, y, w, k, cor) { // k = quantos px para dentro (0 contorno, 1 borda vermelha, 2 papel)
    g.fillStyle = cor;
    for (let r = k; r < ING_H - k; r++) { const c = recorte(r), ins = c ? c + k : k; g.fillRect(x + ins, y + r, w - ins * 2, 1); }
  }
  function ingresso(g, x, y, w, texto, foco) {
    formaIngresso(g, x + 2, y + 2, w, 0, ING.sombra);
    formaIngresso(g, x, y, w, 0, ING.out);
    formaIngresso(g, x, y, w, 1, ING.borda);
    formaIngresso(g, x, y, w, 2, foco ? ING.papelFoco : ING.papel);
    g.fillStyle = ING.detalhe; for (let r = 3; r < ING_H - 3; r += 2) g.fillRect(x + ING_TOCO, y + r, 1, 1); // picote do canhoto
    if (foco && Math.floor(relogio * 2.5) % 2 === 0) {                                                  // ★ piscando no canhoto
      ESTRELA.forEach((l, r) => { for (let c = 0; c < 5; c++) if (l[c] === '#') g.fillRect(x + 6 + c, y + 6 + r, 1, 1); });
    } else if (!foco) { g.fillRect(x + 8, y + 8, 1, 1); }
    drawPixelText(texto, x + ING_TOCO + 6, y + 4, foco ? ING.tintaFoco : ING.tinta, g);
  }
  // Outra moldura (opcional, para outras cenas que usam este diálogo — o banquete do Ato IV):
  //   config.resposta = { altura, toco, desenhar(g, x, y, w, texto, foco, relogio) }
  // Sem ela, é o ingresso do circo, exatamente como antes.
  function desenharPainel(g, W, H) {
    if (!d || !d.esperandoEscolha) { retangulos = []; return; }
    const RS = cfg && cfg.resposta, IH = (RS && RS.altura) || ING_H, TOCO = (RS && RS.toco) || ING_TOCO;
    const op = d.passo.opcoes, n = op.length, pc = porColuna(n), cols = Math.ceil(n / pc);
    const w = Math.max(110, Math.max(...op.map(o => pxTextWidth(o.texto))) + TOCO + 16); // todos do mesmo tamanho
    const x0 = Math.round((W - (cols * w + (cols - 1) * ING_COL_GAP)) / 2);
    retangulos = [];
    op.forEach((o, i) => {
      const k = Math.max(0, Math.min(1, ((d.painelT || 0) - i * 0.08) / 0.22));     // sobem um de cada vez
      if (k <= 0) return;
      const sobe = Math.round((1 - (1 - (1 - k) ** 3)) * 36);
      const col = Math.floor(i / pc), lin = i % pc;
      const x = x0 + col * (w + ING_COL_GAP);
      const y = H - ING_BAIXO - (pc - lin) * (IH + ING_GAP) + ING_GAP + sobe - (i === foco ? 1 : 0);
      if (RS) RS.desenhar(g, x, y, w, o.texto, i === foco, relogio); else ingresso(g, x, y, w, o.texto, i === foco);
      retangulos.push([x, y, w, IH, i]);
    });
  }

  function iniciar(roteiro, config) {
    cfg = config; d = { roteiro, i: 0, t: 0, dur: 0, started: false, passo: null, bolha: null, esperandoEscolha: false };
  }
  function ativo() { return !!d; }
  function comecarFala(quem, texto) {
    const dur = cfg && cfg.manual ? 1e6 : duracaoFala(texto);
    d.bolha = { quem, texto, t: 0, dur };
    d.dur = dur + (cfg && cfg.manual ? 0 : FALA_PAUSA); d.t = 0;
  }
  function atualizar(dt) {
    relogio += dt;
    if (!d) return;
    d.t += dt;
    if (d.esperandoEscolha) d.painelT = (d.painelT || 0) + dt;
    if (d.bolha) { d.bolha.t += dt; if (d.bolha.t >= d.bolha.dur) d.bolha = null; }
    // Passos instantâneos (ações sem espera) encadeiam no mesmo quadro, como na floresta
    while (d && d.i < d.roteiro.length) {
      const s = d.roteiro[d.i];
      if (!d.started && s.se && !s.se()) { d.i++; continue; } // ramo que não vale: pula
      if (!d.started) {
        d.started = true; d.t = 0; d.dur = s.espera || 0; d.passo = s;
        if (s.fala) comecarFala(s.fala, s.texto);
        if (s.acao) s.acao();
        if (s.opcoes) { d.esperandoEscolha = true; foco = 0; montarPainel(); }
      }
      if (d.esperandoEscolha) break;
      if (!(s.ate ? s.ate(d.t) : d.t >= d.dur)) break;
      d.i++; d.started = false;
    }
    if (d && d.i >= d.roteiro.length && !d.bolha) { const fimCb = cfg && cfg.aoTerminar; d = null; fecharPainel(); if (fimCb) fimCb(); }
  }
  function escolher(i) {
    if (!d || !d.esperandoEscolha) return false;
    const o = d.passo.opcoes[i]; if (!o) return false;
    d.esperandoEscolha = false; fecharPainel();
    if (o.acao) o.acao();
    comecarFala(cfg.quemResponde || 'lalai', o.texto);
    return true;
  }
  function podeAvancar() {
    return !!(d && d.bolha && !d.esperandoEscolha && d.bolha.t >= 0.25);
  }
  // A / E / Espaço / Enter / toque: com o painel aberto escolhe a opção em foco; com um balão, passa para o próximo
  function avancar() {
    if (!d) return false;
    if (d.esperandoEscolha) return escolher(foco);
    if (!podeAvancar()) return true; // durante a conversa o botão não faz mais nada
    d.bolha = null; d.t = Math.max(d.t, d.dur - FALA_PAUSA);
    return true;
  }
  function moverFoco(delta) {
    if (!d || !d.esperandoEscolha) return;
    const n = d.passo.opcoes.length; foco = (foco + delta + n) % n;
  }
  // Setas: cima/baixo andam dentro do conjunto; esquerda/direita trocam de conjunto (com 4 ou mais respostas)
  function moverFocoDir(dir) {
    if (!d || !d.esperandoEscolha) return;
    const n = d.passo.opcoes.length, pc = porColuna(n), cols = Math.ceil(n / pc);
    let col = Math.floor(foco / pc), lin = foco % pc;
    const tamCol = c => Math.min(pc, n - c * pc);
    if (dir === 'cima' || dir === 'baixo') lin = (lin + (dir === 'baixo' ? 1 : -1) + tamCol(col)) % tamCol(col);
    else if (cols > 1) { col = (col + (dir === 'dir' ? 1 : -1) + cols) % cols; lin = Math.min(lin, tamCol(col) - 1); }
    foco = col * pc + lin;
  }
  // Toque/clique no canvas (coordenadas do jogo): num ingresso escolhe aquele; fora deles, com o painel aberto, nada;
  // sem painel, passa o balão (como na floresta)
  function tocar(x, y) {
    if (!d) return false;
    if (d.esperandoEscolha) {
      const r = retangulos.find(([rx, ry, rw, rh]) => x >= rx && x < rx + rw && y >= ry && y < ry + rh);
      if (r) escolher(r[4]);
      return true;
    }
    return avancar();
  }
  function escolhendo() { return !!(d && d.esperandoEscolha); }

  // Balão em cápsula pixel art com rabicho (desenho da floresta), ancorado no alto da cabeça de quem fala
  function desenhar(g, W, H) {
    if (!d) return;
    desenharPainel(g, W, H || 360);
    if (!d.bolha) return;
    const b = d.bolha, s = BUBBLE_STYLES.call;
    const quem = cfg.posicao(b.quem); if (!quem) return;
    const outro = cfg.outro ? cfg.posicao(cfg.outro(b.quem)) : null;
    const lines = wrapPixelText(b.texto.replace(/…/g, '...'), BUBBLE_MAX_TW);
    const tw = Math.max(...lines.map(pxTextWidth));
    const bw = tw + 22, bh = 20 + (lines.length - 1) * BUBBLE_LINE_H;
    const headX = Math.round(quem.x), headY = Math.round(quem.topo);
    // abre para o lado oposto ao do outro personagem (nunca por cima da cabeça dele)
    const extLeft = outro ? outro.x > quem.x : false;
    let bx = Math.round(headX + (extLeft ? -bw + 16 : -16));
    bx = Math.max(4, Math.min(W - 4 - bw, bx));
    // abaixo: quem fala está de frente para alguém logo acima (a Lalai diante do Bobinsky): o balão sai debaixo
    // dos pés, com o rabicho para cima, para não cobrir o rosto do outro
    const baseY = quem.base !== undefined ? Math.round(quem.base) : 0;
    const embaixo = !!quem.abaixo && baseY + 4 + TAIL + bh <= (H || 360) - 4;
    const by = embaixo ? baseY + 4 + TAIL : Math.max(4, headY - 6 - TAIL - bh), tipX = Math.max(bx + 7 + TAIL, Math.min(bx + bw - 7 - TAIL, headX));
    const ins = r => r < 0 || r >= bh ? Infinity : r < BUBBLE_CAP.length ? BUBBLE_CAP[r] : r >= bh - BUBBLE_CAP.length ? BUBBLE_CAP[bh - 1 - r] : 0;
    for (let r = 0; r < bh; r++) {
      const o = ins(r);
      g.fillStyle = s.ink; g.fillRect(bx + o, by + r, bw - o * 2, 1);
      const i = Math.max(o + 1, ins(r - 1), ins(r + 1));
      if (i !== Infinity && bw - i * 2 > 0) { g.fillStyle = s.fill; g.fillRect(bx + i, by + r, bw - i * 2, 1); }
    }
    const right = extLeft;
    for (let k = 0; k < TAIL; k++) {
      const ry = embaixo ? by - k : by + bh - 1 + k;
      g.fillStyle = s.ink; g.fillRect(right ? tipX - TAIL + 1 + k : tipX, ry, TAIL - k, 1);
      if (k < TAIL - 2) { g.fillStyle = s.fill; g.fillRect(right ? tipX - TAIL + 2 + k : tipX + 1, ry, TAIL - 2 - k, 1); }
    }
    lines.forEach((l, i) => drawPixelText(l, bx + Math.floor((bw - pxTextWidth(l)) / 2), by + 5 + i * BUBBLE_LINE_H, s.text, g));
    // ▼ piscando: a fala pode ser passada com A, E, Espaço, Enter ou toque
    if (podeAvancar() && Math.floor(relogio * 2.5) % 2 === 0) {
      const ax = bx + bw - 11, ay = by + bh - 5;
      g.fillStyle = s.text; g.fillRect(ax, ay, 5, 1); g.fillRect(ax + 1, ay + 1, 3, 1); g.fillRect(ax + 2, ay + 2, 1, 1);
    }
  }
  function estado() {
    if (!d) return null;
    return { passo: d.i, total: d.roteiro.length, bolha: d.bolha ? { quem: d.bolha.quem, texto: d.bolha.texto } : null,
      opcoes: d.esperandoEscolha ? d.passo.opcoes.map(o => o.texto) : null, foco, ingressos: retangulos.map(r => r.slice(0, 4)) };
  }
  return { iniciar, ativo, atualizar, avancar, escolher, moverFoco, moverFocoDir, escolhendo, tocar, desenhar, estado,
    texto: drawPixelText, larguraTexto: pxTextWidth };
})();
