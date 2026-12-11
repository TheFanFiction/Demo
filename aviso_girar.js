// ============================================================
//  Aviso "Gire o aparelho" — o MESMO do jogo, para todos os protótipos
//
//  Cópia do jogo: o comportamento vem de js/orientacao.js e o desenho, o texto e a animação vêm do
//  #avisoGirar de index.html + css/style.css. O jogo só funciona com a tela na horizontal.
//
//  Em aparelho de toque na vertical, este script:
//   1. mostra o aviso por cima de tudo;
//   2. barra teclado e toque (nada chega ao protótipo enquanto o aviso estiver na tela);
//   3. avisa o protótipo, para ele soltar teclas e joystick e pausar:
//      Orientacao.aoMudar(fn) chama fn(true) ao bloquear e fn(false) ao voltar para a horizontal
//      (e fn(true) na hora, se a página já abrir bloqueada);
//   4. ao entrar em tela cheia, tenta travar em paisagem (só funciona no Android).
//  No computador o aviso nunca aparece (o ponteiro não é de toque), nem com a janela estreita.
//
//  USO EM TODO PROTÓTIPO (atuais e futuros): carregar ANTES dos scripts do protótipo, com o caminho
//  até prototipos/comum/, por exemplo  <script src="../comum/aviso_girar.js"></script>
//  O script cria sozinho o HTML, o CSS e as fontes (caminhos relativos a este arquivo).
//  Script clássico, sem dependências.
// ============================================================
(function () {
    'use strict';

    if (window.Orientacao) return;   // já existe (o jogo principal tem o próprio js/orientacao.js)

    var origem = (document.currentScript && document.currentScript.src) || location.href;
    function fonte(arquivo) { return new URL(arquivo, origem).href; }

    // ---- CSS: as fontes e o #avisoGirar do css/style.css do jogo, com os mesmos valores
    var css =
        "@font-face { font-family: 'LalaiPixel'; src: url('" + fonte('lalai-pixel.otf') + "') format('opentype');" +
        " font-weight: normal; font-style: normal; font-display: block; }\n" +
        "@font-face { font-family: 'Literata'; src: url('" + fonte('Literata[opsz,wght].ttf') + "') format('truetype');" +
        " font-weight: 100 900; font-style: normal; font-display: swap; }\n" +
        "@font-face { font-family: 'Literata'; src: url('" + fonte('Literata-Italic[opsz,wght].ttf') + "') format('truetype');" +
        " font-weight: 100 900; font-style: italic; font-display: swap; }\n" +
        "#avisoGirar { position: fixed; inset: 0; z-index: 2147483000; display: none; flex-direction: column;" +
        " align-items: center; justify-content: center; gap: 14px; padding: 24px; box-sizing: border-box;" +
        " background-color: #0d0914; text-align: center; touch-action: none; }\n" +
        "html.orientacao-bloqueada #avisoGirar { display: flex; }\n" +
        ".aviso-girar-aparelho { width: 46px; height: 78px; border: 3px solid #C6A16B; border-radius: 8px;" +
        " box-sizing: border-box; margin-bottom: 18px; animation: girarAparelho 2.4s ease-in-out infinite; }\n" +
        "@keyframes girarAparelho { 0%, 25% { transform: rotate(0deg); } 55%, 100% { transform: rotate(-90deg); } }\n" +
        ".aviso-girar-titulo { margin: 0; font-family: 'LalaiPixel', 'Literata', Georgia, 'Times New Roman', serif;" +
        " font-size: 22px; font-weight: 700; font-style: italic; color: #C6A16B; letter-spacing: 0.04em; }\n" +
        ".aviso-girar-texto { margin: 0; max-width: 280px; font-family: 'LalaiPixel', 'Literata', Georgia, 'Times New Roman', serif;" +
        " font-size: 15px; line-height: 1.6; color: #E9DFD2; }\n";
    var estilo = document.createElement('style');
    estilo.id = 'avisoGirarEstilo';
    estilo.textContent = css;
    (document.head || document.documentElement).appendChild(estilo);

    // ---- HTML: o mesmo do index.html do jogo
    var aviso = document.createElement('div');
    aviso.id = 'avisoGirar';
    aviso.setAttribute('role', 'alert');
    aviso.setAttribute('aria-hidden', 'true');
    var aparelho = document.createElement('div');
    aparelho.className = 'aviso-girar-aparelho';
    aparelho.setAttribute('aria-hidden', 'true');
    var titulo = document.createElement('p');
    titulo.className = 'aviso-girar-titulo';
    titulo.textContent = 'Gire o aparelho';
    var texto = document.createElement('p');
    texto.className = 'aviso-girar-texto';
    texto.textContent = 'Fan Fiction é jogado com a tela na horizontal.';
    aviso.appendChild(aparelho); aviso.appendChild(titulo); aviso.appendChild(texto);
    function porNaPagina() { if (!aviso.parentNode) document.body.appendChild(aviso); }
    if (document.body) porNaPagina(); else document.addEventListener('DOMContentLoaded', porNaPagina);

    // ---- comportamento: o mesmo de js/orientacao.js
    var toque = window.matchMedia('(pointer: coarse)');
    var retrato = window.matchMedia('(orientation: portrait)');
    var estado = { bloqueada: false, travada: false };
    var ouvintes = [];

    function emTelaCheia() {
        return !!(document.fullscreenElement || document.webkitFullscreenElement);
    }

    // Recusas e falta de suporte são esperadas (iPhone, iPad, computador, fora da tela cheia)
    function tentarTravarPaisagem() {
        var so = window.screen && window.screen.orientation;
        if (!so || typeof so.lock !== 'function' || !emTelaCheia()) {
            estado.travada = false;
            return Promise.resolve(false);
        }
        try {
            return so.lock('landscape').then(function () {
                estado.travada = true;
                return true;
            }, function () {
                estado.travada = false;
                return false;
            });
        } catch (e) {
            estado.travada = false;
            return Promise.resolve(false);
        }
    }

    function avisarPrototipo() {
        ouvintes.forEach(function (fn) { try { fn(estado.bloqueada); } catch (e) { console.error(e); } });
    }

    function avaliar() {
        var deveBloquear = toque.matches && retrato.matches;
        if (deveBloquear === estado.bloqueada) return;
        estado.bloqueada = deveBloquear;
        document.documentElement.classList.toggle('orientacao-bloqueada', deveBloquear);
        aviso.setAttribute('aria-hidden', deveBloquear ? 'false' : 'true');
        if (deveBloquear && document.activeElement && document.activeElement.blur) document.activeElement.blur();
        avisarPrototipo();
    }

    // Teclado e toque: nada chega ao protótipo nem aos botões focados enquanto o aviso estiver ativo
    function barrarTecla(e) {
        if (!estado.bloqueada) return;
        e.preventDefault();
        e.stopImmediatePropagation();
    }
    ['keydown', 'keyup', 'keypress'].forEach(function (tipo) {
        window.addEventListener(tipo, barrarTecla, true);
    });
    function barrarToque(e) {
        if (!estado.bloqueada) return;
        e.stopImmediatePropagation();
    }
    ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'click'].forEach(function (tipo) {
        window.addEventListener(tipo, barrarToque, true);
    });

    function aoMudarTelaCheia() {
        if (emTelaCheia()) {
            tentarTravarPaisagem().then(avaliar);
        } else {
            estado.travada = false;
            avaliar();
        }
    }
    document.addEventListener('fullscreenchange', aoMudarTelaCheia);
    document.addEventListener('webkitfullscreenchange', aoMudarTelaCheia);

    function ouvir(mq) {
        if (mq.addEventListener) mq.addEventListener('change', avaliar);
        else if (mq.addListener) mq.addListener(avaliar);
    }
    ouvir(toque);
    ouvir(retrato);
    window.addEventListener('resize', avaliar);
    window.addEventListener('orientationchange', avaliar);

    avaliar();

    window.Orientacao = {
        get bloqueada() { return estado.bloqueada; },
        get travadaEmPaisagem() { return estado.travada; },
        avaliar: avaliar,
        tentarTravarPaisagem: tentarTravarPaisagem,
        // o protótipo se inscreve para soltar teclas/joystick e pausar; fn(true) já na hora se estiver bloqueado
        aoMudar: function (fn) {
            ouvintes.push(fn);
            if (estado.bloqueada) { try { fn(true); } catch (e) { console.error(e); } }
        }
    };
})();
