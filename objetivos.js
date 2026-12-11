// Objetos e Objetivos — HUD do jogo. PROTÓTIPO para aprovação (2026-12-04).
// Feito para servir em TODAS as partes do jogo (casa, floresta, circo...), não só no circo.
//  * OBJETOS: o mesmo visual do quadro "Objetos" do jogo principal (css/style.css, #inventoryBox): rótulo dourado
//    pequeno em maiúsculas e espaços escuros com o objeto brilhando. Aparecem só os espaços usados mais um vazio,
//    para ocupar pouca tela. Passar o dedo/mouse num objeto mostra o nome.
//  * OBJETIVOS: SEM botão próprio — ficam sempre na tela, resumidos: o objetivo mais recente numa linha só.
//    Mudam conforme a jogadora explora e descobre coisas (ver objetivosDoCirco, em circo.js).
//    Clicar/tocar na área do texto EXPANDE: mostra todos os objetivos, os detalhes de cada um e a parte de
//    OPCIONAIS — que só aparece quando existe alguma. A seta ⌄ balançando avisa que dá para expandir (vira ⌃
//    quando está aberto). Na PRIMEIRA vez que um objetivo aparece, o cartão também mostra "clique/toque para ver
//    mais" por uns segundos, para o jogador descobrir que dá para abrir. Depois que ele abre uma vez, some para
//    sempre. Esc também fecha. Todos os objetivos principais abertos ficam no resumo (um por linha).
//  * DESCOBERTAS: coisas que a história revela e que o jogador pode ter notado ou não. Aparecem num aviso rápido
//    ("Nova descoberta") e ficam guardadas numa ABA SEPARADA dentro do expandido — fora da lista de objetivos,
//    para não poluir. A aba ganha um pontinho enquanto houver descoberta não lida.
// Uso:  Objetivos.montar(elementoDoPalco)
//       Objetivos.adicionarObjeto({ id, nome, img })            Objetivos.temObjeto(id)
//       Objetivos.definir({ id, tipo: 'principal'|'opcional', texto, detalhe })   // texto/detalhe podem ser função
//       Objetivos.concluir(id)   Objetivos.remover(id)
//       Objetivos.descoberta({ id, texto })   // aviso "Nova descoberta" + guarda na lista
//       Objetivos.expandir() / recolher() / alternar() / expandido()   Objetivos.estado()
window.Objetivos = (function () {
  'use strict';
  const objetos = [], lista = [], descobertas = [];
  let raiz = null, cartao = null, resumoEl = null, detalheEl = null, rotuloEl = null, avisoEl = null;
  let expandido = false, aba = 'objetivos', naoLidas = 0, jaAbriu = false, timer = null, timerAviso = null, timerNovo = null, timerDica = null, ultimo = '';

  const txt = v => typeof v === 'function' ? (v() || '') : (v || '');
  const esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  function montar(palco) {
    if (raiz || !palco) return;
    raiz = document.createElement('div'); raiz.className = 'hud-esq';
    raiz.innerHTML =
      '<div class="hud-bloco"><span class="hud-rotulo">Objetos</span><div class="hud-espacos"></div></div>' +
      '<div class="obj-cartao" role="button" tabindex="0" aria-expanded="false" aria-label="Objetivos (clique para ver mais)">' +
          '<div class="obj-resumo"><span class="hud-rotulo">Objetivo</span><ul class="obj-linhas"></ul><i class="obj-seta" aria-hidden="true"></i></div>' +
      '<p class="obj-dica"></p>' +
        '<div class="obj-detalhe">' +
          '<div class="obj-abas"><button type="button" class="obj-aba" data-aba="objetivos">Objetivos</button>' +
          '<button type="button" class="obj-aba" data-aba="descobertas">Descobertas<i class="obj-ponto"></i></button></div>' +
          '<div class="obj-conteudo"></div>' +
        '</div>' +
      '</div>';
    palco.appendChild(raiz);
    cartao = raiz.querySelector('.obj-cartao');
    resumoEl = raiz.querySelector('.obj-linhas');
    rotuloEl = raiz.querySelector('.obj-resumo .hud-rotulo');
    detalheEl = raiz.querySelector('.obj-conteudo');
    raiz.querySelectorAll('.obj-aba').forEach(bt => bt.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      aba = bt.dataset.aba; if (aba === 'descobertas') naoLidas = 0;
      if (!expandido) { expandido = true; esconderDica(); }
      desenhar(true);
    }));
    avisoEl = document.createElement('div'); avisoEl.className = 'obj-aviso'; avisoEl.setAttribute('aria-live', 'polite');
    palco.appendChild(avisoEl);
    cartao.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); alternar(); });
    cartao.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); } });
    const toque = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    raiz.querySelector('.obj-dica').textContent = (toque ? 'toque' : 'clique') + ' para ver mais';
    desenharObjetos(); desenhar();
    // os textos podem depender da hora (ex.: "ele só fica aqui de manhã"): confere de vez em quando
    clearInterval(timer); timer = setInterval(() => desenhar(), 700);
  }

  // ---- objetos: só os espaços usados mais um vazio
  function desenharObjetos() {
    if (!raiz) return;
    const caixa = raiz.querySelector('.hud-espacos');
    caixa.innerHTML = '';
    for (let i = 0; i <= objetos.length; i++) {
      const o = objetos[i], s = document.createElement('span');
      s.className = 'hud-espaco'; s.title = o ? o.nome : '';
      s.setAttribute('aria-label', o ? o.nome : 'vazio');
      if (o) { const im = document.createElement('img'); im.src = o.img; im.alt = o.nome; s.appendChild(im); }
      caixa.appendChild(s);
    }
  }
  function adicionarObjeto(o) { if (!temObjeto(o.id)) { objetos.push(o); desenharObjetos(); } }
  function temObjeto(id) { return objetos.some(o => o.id === id); }

  // ---- objetivos
  const abertos = tipo => lista.filter(o => o.tipo === tipo && !o.concluido);
  const atual = () => { const p = abertos('principal'); return p[p.length - 1] || null; }; // o mais recente

  function definir(def) {
    const i = lista.findIndex(o => o.id === def.id);
    const o = { tipo: 'principal', ...def, concluido: false };
    if (i >= 0) lista[i] = { ...lista[i], ...o }; else { lista.push(o); piscarCartao(); mostrarDica(); }
    desenhar(true);
  }
  // Primeira vez que um objetivo entra: o cartão ensina que dá para abrir. Some depois de 7 s ou ao abrir.
  function mostrarDica() {
    if (jaAbriu || !cartao || cartao.classList.contains('com-dica')) return;
    cartao.classList.add('com-dica');
    clearTimeout(timerDica); timerDica = setTimeout(() => cartao && cartao.classList.remove('com-dica'), 7000);
  }
  function esconderDica() { jaAbriu = true; clearTimeout(timerDica); if (cartao) cartao.classList.remove('com-dica'); }
  // o cartão dá um brilho quando um objetivo entra ou é cumprido
  function piscarCartao() {
    if (!cartao) return;
    cartao.classList.remove('novo'); void cartao.offsetWidth; cartao.classList.add('novo');
    clearTimeout(timerNovo); timerNovo = setTimeout(() => cartao && cartao.classList.remove('novo'), 2200);
  }
  // ---- descobertas: coisas que a história revela (aviso rápido + guardadas no expandido)
  function descoberta(d) {
    if (descobertas.some(x => x.id === d.id)) return;
    descobertas.push({ ...d });
    naoLidas++;
    if (avisoEl) {
      avisoEl.innerHTML = '<span class="obj-aviso-rotulo">Nova descoberta</span>' + esc(txt(d.texto));
      avisoEl.classList.add('ver');
      clearTimeout(timerAviso); timerAviso = setTimeout(() => avisoEl && avisoEl.classList.remove('ver'), 4200);
    }
    desenhar(true);
  }
  function concluir(id) { const o = lista.find(x => x.id === id); if (o && !o.concluido) { o.concluido = true; piscarCartao(); desenhar(true); } }
  function remover(id) { const i = lista.findIndex(x => x.id === id); if (i >= 0) { lista.splice(i, 1); desenhar(true); } }

  function desenhar(mudou) {
    if (!raiz) return;
    const a = atual();
    const princ = abertos('principal'), opc = abertos('opcional');
    // resumo: TODOS os objetivos principais abertos, um por linha
    const resumo = princ.length ? princ.map(o => '<li' + (o === a ? ' class="agora"' : '') + '>' + esc(txt(o.texto)) + '</li>').join('') : '';
    const feitos = lista.filter(o => o.concluido);
    const item = o => '<li' + (o === a ? ' class="agora"' : '') + '><span>' + esc(txt(o.texto)) + '</span>' +
      (txt(o.detalhe) ? '<em>' + esc(txt(o.detalhe)) + '</em>' : '') + '</li>';
    // Duas abas: os objetivos de um lado, as descobertas do outro (e os concluídos no fim dos objetivos)
    const detalhe = aba === 'descobertas'
      ? (descobertas.length ? '<ul class="obj-descobertas">' + descobertas.slice().reverse().map(d => '<li><span>' + esc(txt(d.texto)) + '</span></li>').join('') + '</ul>'
                            : '<p class="obj-vazio">Nada descoberto por enquanto.</p>')
      : ((princ.length ? '<ul>' + princ.map(item).join('') + '</ul>' : '') +
         (opc.length ? '<p class="obj-secao">Opcionais</p><ul>' + opc.map(item).join('') + '</ul>' : '') +
         (feitos.length ? '<p class="obj-secao">Concluídos</p><ul class="obj-feitos">' + feitos.map(o => '<li><span>' + esc(txt(o.texto)) + '</span></li>').join('') + '</ul>' : '') ||
         '<p class="obj-vazio">Nada anotado por enquanto.</p>');
    const chave = resumo + '|' + detalhe + '|' + expandido + '|' + aba + '|' + naoLidas;
    if (!mudou && chave === ultimo) return;
    ultimo = chave;
    resumoEl.innerHTML = resumo || '<li class="vazio">Nada anotado por enquanto</li>';
    rotuloEl.textContent = princ.length > 1 ? 'Objetivos' : 'Objetivo';
    detalheEl.innerHTML = detalhe;
    raiz.querySelectorAll('.obj-aba').forEach(bt => bt.classList.toggle('ativa', bt.dataset.aba === aba));
    raiz.querySelector('.obj-ponto').style.display = naoLidas ? 'block' : 'none';
    cartao.classList.toggle('vazio', !a);
    cartao.classList.toggle('aberto', expandido);
    cartao.setAttribute('aria-expanded', expandido ? 'true' : 'false');
  }

  function expandir() { expandido = true; esconderDica(); if (aba === 'descobertas') naoLidas = 0; desenhar(true); }
  function recolher() { expandido = false; desenhar(true); }
  function alternar() { expandido = !expandido; if (expandido) esconderDica(); if (expandido && aba === 'descobertas') naoLidas = 0; desenhar(true); }
  function estaExpandido() { return expandido; }
  function estado() {
    const a = atual();
    return { objetos: objetos.map(o => o.id), expandido, aba, naoLidas, dica: !!(cartao && cartao.classList.contains('com-dica')), resumo: a ? txt(a.texto) : null, atual: a ? a.id : null,
      resumos: abertos('principal').map(o => txt(o.texto)), descobertas: descobertas.map(d => ({ id: d.id, texto: txt(d.texto) })),
      objetivos: lista.map(o => ({ id: o.id, tipo: o.tipo, texto: txt(o.texto), detalhe: txt(o.detalhe), concluido: o.concluido })) };
  }
  return { montar, adicionarObjeto, temObjeto, definir, concluir, remover, descoberta, expandir, recolher, alternar, expandido: estaExpandido, estado };
})();
