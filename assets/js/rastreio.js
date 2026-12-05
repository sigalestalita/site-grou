/* Rastreio do site (Google Tag Manager GTM-T47W6QD e Meta Pixel).
   Os arquivos do GTM e do Pixel carregam depois da página pronta: na primeira interação
   (toque, clique, tecla ou rolagem) ou 5 s depois do load, o que vier antes.
   Assim o carregamento da página não disputa o processador com as tags de anúncio.
   Os eventos disparados antes disso (dataLayer.push, fbq) ficam na fila e são enviados quando os arquivos chegam. */
(function () {
  'use strict';
  var GTM = 'GTM-T47W6QD';
  var EVENTOS = ['pointerdown', 'keydown', 'touchstart', 'scroll', 'wheel'];
  var feito = false;

  function script(src) {
    var s = document.createElement('script');
    s.async = true; s.src = src;
    document.head.appendChild(s);
  }

  function carregar() {
    if (feito) return;
    feito = true;
    EVENTOS.forEach(function (e) { window.removeEventListener(e, carregar, { passive: true }); });
    window.dataLayer = window.dataLayer || [];
    script('https://www.googletagmanager.com/gtm.js?id=' + GTM);
    if (typeof window.fbq === 'function') script('https://connect.facebook.net/en_US/fbevents.js');
  }

  EVENTOS.forEach(function (e) { window.addEventListener(e, carregar, { passive: true }); });
  function depoisDoLoad() { setTimeout(carregar, 5000); }
  if (document.readyState === 'complete') depoisDoLoad();
  else window.addEventListener('load', depoisDoLoad);
})();
