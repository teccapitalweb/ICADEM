// Píxel de Meta de ICADEM para landings de cursos individuales.
// Uso: <script src="/js/meta-pixel.js?v=1" data-curso="slug-del-curso"></script>
// La compra usa el mismo identificador que reporta el servidor (icadem_purchase_ + SHA-256 de la
// sesión de Stripe), así Meta une ambas señales y no cuenta doble.
(() => {
  const PIXEL_ID = '1170019728947841';
  const curso = document.currentScript?.dataset.curso || '';
  if (!/^[a-z0-9-]{3,80}$/.test(curso)) return;
  const datosCurso = { content_name: curso, content_ids: [curso], content_type: 'product' };
  const espera = ms => new Promise(resolve => setTimeout(resolve, ms));

  !function (f, b, e, v, n, t, s) {
    if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
  }(window);
  const listo = new Promise(resolve => {
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    script.onload = resolve;
    script.onerror = resolve;
    setTimeout(resolve, 2500);
    document.head.append(script);
  });
  window.fbq('init', PIXEL_ID);
  window.fbq('track', 'PageView');
  window.fbq('track', 'ViewContent', datosCurso);

  function cookie(nombre) {
    return document.cookie.split(';').map(parte => parte.trim())
      .find(parte => parte.startsWith(nombre + '='))?.slice(nombre.length + 1) || null;
  }

  async function idCompra(sesion) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sesion));
    return 'icadem_purchase_' + [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  let pagoIniciado = false;
  window.icademPx = {
    // Cookies de Meta para que el servidor atribuya la compra al anuncio.
    datosCheckout() {
      try {
        const fbclid = new URLSearchParams(location.search).get('fbclid') || '';
        const fbp = cookie('_fbp');
        const fbc = cookie('_fbc') || (/^[\w.-]{5,450}$/.test(fbclid) ? 'fb.1.' + Date.now() + '.' + fbclid : null);
        return fbp || fbc ? { ...(fbp ? { fbp } : {}), ...(fbc ? { fbc } : {}) } : undefined;
      } catch { return undefined; }
    },
    iniciarPago(valor) {
      if (pagoIniciado) return;
      pagoIniciado = true;
      try {
        window.fbq('track', 'InitiateCheckout', { ...datosCurso, ...(valor > 0 ? { value: valor, currency: 'MXN' } : {}) });
      } catch {}
    },
    // Stripe solo regresa a la landing cuando el pago con tarjeta se completó.
    async compra(sesion, valor) {
      try {
        if (!/^cs_(test|live)_[a-zA-Z0-9]{10,150}$/.test(sesion) || !(valor > 0)) return;
        const eventID = await idCompra(sesion);
        const clave = 'icadem_px_' + eventID;
        try { if (localStorage.getItem(clave)) return; } catch {}
        window.fbq('track', 'Purchase', { ...datosCurso, value: valor, currency: 'MXN' }, { eventID });
        try { localStorage.setItem(clave, '1'); } catch {}
        // Da tiempo a que salga la señal antes de cambiar de página.
        await Promise.race([listo, espera(2500)]);
        await espera(800);
      } catch {}
    },
  };
})();
