/* Rastreio do site (Google Tag Manager GTM-T47W6QD e Meta Pixel), só com o aceite dos cookies.
   - Sem escolha salva: mostra o aviso de cookies e não carrega nada.
   - Aceitar: salva a escolha e carrega o GTM e o Pixel na hora.
   - Recusar: salva a escolha e não carrega GTM nem Pixel.
   - Já aceitou antes: os arquivos carregam depois da página pronta (primeira interação ou 5 s após o load),
     para não disputar o processador com o carregamento da página.
   A escolha fica no localStorage ("grou-cookies"). Para rever: qualquer link com data-cookies, ou grouCookies.abrir().
   Os eventos disparados antes do carregamento (dataLayer.push, fbq) ficam na fila e só saem se houver aceite. */
(function () {
  'use strict';
  var GTM = 'GTM-T47W6QD';
  var CHAVE = 'grou-cookies';
  var POLITICA = 'https://conteudo.grougp.com.br/politica-de-privacidade-grou';
  var EVENTOS = ['pointerdown', 'keydown', 'touchstart', 'scroll', 'wheel'];
  var carregado = false, escolhaMemoria = null, aviso = null;

  function ler() { try { return localStorage.getItem(CHAVE) || escolhaMemoria; } catch (e) { return escolhaMemoria; } }
  function salvar(v) { escolhaMemoria = v; try { localStorage.setItem(CHAVE, v); } catch (e) {} }

  function script(src) {
    var s = document.createElement('script');
    s.async = true; s.src = src;
    document.head.appendChild(s);
  }

  function carregar() {
    if (carregado || ler() !== 'aceito') return;
    carregado = true;
    EVENTOS.forEach(function (e) { window.removeEventListener(e, carregar, { passive: true }); });
    window.dataLayer = window.dataLayer || [];
    script('https://www.googletagmanager.com/gtm.js?id=' + GTM);
    if (typeof window.fbq === 'function') script('https://connect.facebook.net/en_US/fbevents.js');
  }

  function carregarDepois() {
    EVENTOS.forEach(function (e) { window.addEventListener(e, carregar, { passive: true }); });
    function depoisDoLoad() { setTimeout(carregar, 5000); }
    if (document.readyState === 'complete') depoisDoLoad();
    else window.addEventListener('load', depoisDoLoad);
  }

  /* ---------- Aviso de cookies ---------- */
  var CSS =
    /* o aviso só se move com translate (sobe acima de barras ou vai para o topo): mover com top/bottom contaria como salto de layout */
    '.ck{position:fixed;z-index:95;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));translate:0 calc(-1 * var(--ck-sobe,0px));' +
    'max-width:440px;padding:12px 14px;border-radius:14px;background:#fff;color:#0c0a2e;border:1px solid #e4e7f0;' +
    'box-shadow:0 16px 40px rgba(12,10,46,.16);font:300 12.5px/1.45 Poppins,system-ui,-apple-system,"Segoe UI",sans-serif;' +
    'transform:translateY(12px);opacity:0;transition:transform .35s cubic-bezier(.22,1,.36,1),opacity .35s,translate .3s}' +
    '.ck.ck-on{transform:none;opacity:1}' +
    '.ck p{margin:0 0 10px}' +
    '.ck a{color:#120573;font-weight:500;text-decoration:underline;text-underline-offset:2px}' +
    '.ck-bts{display:flex;gap:8px;justify-content:flex-end}' +
    '.ck-bts button{font:500 13.5px/1 Poppins,system-ui,sans-serif;min-height:38px;padding:0 18px;border-radius:99px;cursor:pointer;border:1px solid #120573}' +
    '.ck-recusar{background:#fff;color:#120573}' +
    '.ck-aceitar{background:#120573;color:#fff}' +
    '.ck-bts button:focus-visible{outline:2px solid #12a594;outline-offset:2px}' +
    /* telas grandes: uma linha só (texto ao lado dos botões), baixa e no canto, sem cobrir o topo da página */
    '@media (min-width:700px){.ck{left:24px;right:auto;bottom:20px;max-width:680px;display:flex;align-items:center;gap:20px;padding:12px 14px 12px 20px;font-size:13px}' +
    '.ck p{margin:0}.ck-bts{flex:none}.ck-bts button{min-height:38px;padding:0 18px}}' +
    /* com o aviso aberto, o botão do WhatsApp sobe para não ficar escondido */
    '.zap{transition-property:transform,box-shadow,opacity,translate}' +
    'html.ck-aberto .zap{translate:0 calc(-1 * var(--ck-zap,0px))}' +
    '@media (prefers-reduced-motion:reduce){.ck{transition:none}}';

  /* Posição do aviso: embaixo, acima das barras fixas da página (barra de inscrição, navegação do celular).
     Se embaixo ele cobrir um botão visível, vai para cima, logo abaixo do menu do topo. */
  var fixas = null;
  function acharFixas() {
    fixas = { baixo: [], topo: [] };
    [].forEach.call(document.querySelectorAll('body *'), function (e) {
      if ((aviso && aviso.contains(e)) || e.classList.contains('zap')) return;
      var s = getComputedStyle(e);
      if (s.position !== 'fixed' || s.display === 'none') return;
      var b = e.getBoundingClientRect();
      if (b.height < 20 || b.height > 160) return;
      /* embaixo: barras e botões flutuantes colados no rodapé da tela; em cima: só barras largas (o menu do topo) */
      if (b.bottom >= window.innerHeight - 30 && b.width >= 60) fixas.baixo.push(e);
      else if (b.top <= 30 && b.width >= window.innerWidth * 0.5) fixas.topo.push(e);
    });
  }
  function alturaVisivel(lista, lado) {
    var m = 0;
    lista.forEach(function (e) {
      var s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return;
      var b = e.getBoundingClientRect();
      if (lado === 'baixo' && b.top < window.innerHeight) m = Math.max(m, window.innerHeight - b.top);
      if (lado === 'topo' && b.bottom > 0) m = Math.max(m, b.bottom);
    });
    return Math.round(m);
  }
  function cobreBotao(t, f) {
    var alvos = document.querySelectorAll('a.btn, .btn, button, input[type="submit"], .mob-btn, .w-barra a');
    var achou = false;
    aviso.style.pointerEvents = 'none'; /* o teste de "o que está visível neste ponto" ignora o próprio aviso */
    for (var i = 0; i < alvos.length && !achou; i++) {
      var e = alvos[i];
      if (aviso.contains(e)) continue;
      var b = e.getBoundingClientRect();
      if (!b.width || b.bottom <= t || b.top >= f || b.right <= 0 || b.left >= window.innerWidth) continue;
      var x = Math.min(window.innerWidth - 1, Math.max(0, b.left + b.width / 2));
      var y = Math.min(window.innerHeight - 1, Math.max(0, b.top + b.height / 2));
      var no = document.elementFromPoint(x, y);
      if (no && (no === e || e.contains(no))) achou = true;
    }
    aviso.style.pointerEvents = '';
    return achou;
  }
  function medir() {
    if (!aviso) return;
    acharFixas(); /* refaz sempre: algumas barras fixas só aparecem depois de rolar */
    var raiz = document.documentElement;
    var base = alturaVisivel(fixas.baixo, 'baixo');
    var topo = alturaVisivel(fixas.topo, 'topo');
    var h = aviso.offsetHeight, H = window.innerHeight;
    var fundo = parseFloat(getComputedStyle(aviso).bottom) || 12;   /* distância natural até a borda de baixo */
    var natural = H - fundo - h;                                     /* topo do aviso sem deslocamento */
    var emCima = cobreBotao(natural - base, natural - base + h) && !cobreBotao(topo + 8, topo + 8 + h);
    raiz.style.setProperty('--ck-sobe', (emCima ? natural - (topo + 8) : base) + 'px');
    aviso.classList.toggle('ck-cima', emCima);
    var zap = document.querySelector('.zap'), sobeZap = 0;
    if (zap && !emCima) sobeZap = Math.max(0, fundo + base + h + 10 - (parseFloat(getComputedStyle(zap).bottom) || 0));
    raiz.style.setProperty('--ck-zap', sobeZap + 'px');
  }
  var espera = null, espera2 = null;
  /* mede logo que a rolagem para e de novo depois que as barras que entram deslizando terminam de aparecer */
  function medirDepois() { clearTimeout(espera); clearTimeout(espera2); espera = setTimeout(medir, 160); espera2 = setTimeout(medir, 700); }

  function fechar() {
    if (!aviso) return;
    var a = aviso; aviso = null;
    a.classList.remove('ck-on');
    document.documentElement.classList.remove('ck-aberto');
    setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); }, 400);
  }

  function abrir() {
    if (aviso || !document.body) return;
    if (!document.getElementById('ck-css')) {
      var st = document.createElement('style'); st.id = 'ck-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    aviso = document.createElement('div');
    aviso.className = 'ck';
    aviso.setAttribute('role', 'region');
    aviso.setAttribute('aria-label', 'Aviso de cookies');
    aviso.innerHTML =
      '<p>Usamos cookies para medir as visitas e mostrar anúncios da Grou para quem já conhece o site. Você escolhe se aceita. ' +
      '<a href="' + POLITICA + '" target="_blank" rel="noopener">Política de privacidade</a></p>' +
      '<div class="ck-bts"><button type="button" class="ck-recusar">Recusar</button><button type="button" class="ck-aceitar">Aceitar</button></div>';
    document.body.appendChild(aviso);
    aviso.querySelector('.ck-aceitar').addEventListener('click', function () { salvar('aceito'); fechar(); carregar(); });
    aviso.querySelector('.ck-recusar').addEventListener('click', function () { salvar('recusado'); fechar(); });
    document.documentElement.classList.add('ck-aberto');
    medir();
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (aviso) aviso.classList.add('ck-on'); }); });
  }

  window.addEventListener('resize', medirDepois);
  /* a página ainda se acomoda depois de aberta (fontes, imagens, animação do topo): mede de novo */
  window.addEventListener('load', function () { medirDepois(); setTimeout(medir, 1200); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(medirDepois);
  window.addEventListener('scroll', function () { if (aviso) medirDepois(); }, { passive: true });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-cookies]');
    if (!a) return;
    e.preventDefault(); abrir();
  });
  window.grouCookies = { abrir: abrir };

  var escolha = ler();
  if (escolha === 'aceito') carregarDepois();
  else if (escolha !== 'recusado') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', abrir);
    else abrir();
  }
})();
