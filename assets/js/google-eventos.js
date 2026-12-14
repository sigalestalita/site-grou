/* Google Ads + GA4 · eventos do site (guia "Instalação de eventos · Google Ads", GTM-T47W6QD, AW-844659162).
   Manda os eventos para a camada de dados do GTM; as tags de conversão do Ads e do GA4 ficam configuradas no GTM.
   view_servico nas páginas de serviço e tecnologia, contato_whatsapp / contato_telefone / contato_email nos cliques
   e generate_lead quando o formulário de /contato/ é enviado com sucesso. Convive com meta-eventos.js. */
(function () {
  window.dataLayer = window.dataLayer || [];
  function ev(nome, extra) {
    var o = { event: nome };
    for (var k in extra) o[k] = extra[k];
    window.dataLayer.push(o);
  }

  /* view_servico: paginas de servico e tecnologia (fora os hubs) */
  var p = location.pathname.replace(/\/$/, '').split('/').filter(Boolean);
  var hubs = ['programas-de-lideranca', 'capacitacoes-e-treinamentos'];
  if ((p[0] === 'consulting' || p[0] === 'tecnologias') &&
      p.length === 2 && hubs.indexOf(p[1]) < 0) {
    ev('view_servico', { servico: p[1], categoria: p[0] });
  }

  /* WhatsApp, telefone e e-mail */
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var h = a.getAttribute('href') || '';
    if (/wa\.me\/|api\.whatsapp\.com|web\.whatsapp\.com/.test(h)) {
      ev('contato_whatsapp');
    } else if (h.indexOf('tel:') === 0) {
      ev('contato_telefone');
    } else if (h.indexOf('mailto:') === 0) {
      ev('contato_email');
    }
  });

  /* generate_lead: formulario de /contato/ enviado com sucesso (a mensagem .form-ok ganha a classe "visivel") */
  function observaLead() {
    var ok = document.querySelector('#form-contato')
          && document.querySelector('.form-ok');
    if (!ok) return;
    var enviado = false;
    new MutationObserver(function () {
      if (!enviado && ok.classList.contains('visivel')) {
        enviado = true;
        var form = document.querySelector('#form-contato');
        var d = form ? new FormData(form) : null;
        var v = function (k) { return d ? String(d.get(k) || '').trim() : ''; };
        var nome = v('name').split(/\s+/);
        var tel = v('mobile_phone').replace(/\D/g, '');
        if (tel.length === 10 || tel.length === 11) tel = '55' + tel;
        var eid = (window.crypto && crypto.randomUUID)
          ? crypto.randomUUID()
          : Date.now() + '-' + Math.random().toString(36).slice(2);
        var dados = {
          email: v('email').toLowerCase(),
          phone: tel,
          first_name: (nome[0] || '').toLowerCase(),
          last_name: nome.slice(1).join(' ').toLowerCase()
        };
        ev('generate_lead', {
          event_id: eid,
          user_data: {
            email: dados.email,
            phone_number: dados.phone,
            address: { first_name: dados.first_name, last_name: dados.last_name }
          }
        });
        // mesma condição do rastreio.js para carregar o pixel: aceite dos cookies
        var aceite = false;
        try { aceite = localStorage.getItem('grou-cookies') === 'aceito'; } catch (e) {}
        if (aceite) {
          fetch('/api/meta-lead/', {
            method: 'POST',
            keepalive: true,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(Object.assign({ event_id: eid, event_source_url: location.href }, dados))
          }).catch(function () {});
        }
      }
    }).observe(ok, { attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', observaLead);
  else observaLead();
})();
