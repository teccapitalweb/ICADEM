const destino = 'https://tec-capital-cursos.teccapitalweb.workers.dev/demo-events';
const claveVisitante = 'icadem:demo:visitante:v1';
const clavePreferencias = 'icadem:privacy:consent:v1';
const dominios = new Set(['icademx.com', 'www.icademx.com']);
const vigenciaVisitante = 30 * 86_400_000;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const canales = {
  facebook: /^(facebook|fb|meta)$/i,
  instagram: /^(instagram|ig)$/i,
  google: /^(google|googleads|adwords)$/i,
  whatsapp: /^(whatsapp|wa)$/i,
  bing: /^(bing|microsoftads)$/i,
  tiktok: /^(tiktok|tik_tok)$/i,
  youtube: /^(youtube|yt)$/i,
  email: /^(email|newsletter|correo|mail)$/i,
};

function preferencias() {
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true) return 'denegada';
  try {
    const estado = JSON.parse(localStorage.getItem(clavePreferencias))?.status;
    if (estado === 'accepted') return 'aceptada';
    if (['rejected', 'denied', 'declined'].includes(estado)) return 'denegada';
  } catch { /* almacenamiento bloqueado */ }
  return /(?:^|;\s*)icadem_privacy_consent=1(?:;|$)/.test(document.cookie) ? 'aceptada' : 'temporal';
}

function leerVisitante(storage) {
  try {
    const registro = JSON.parse(window[storage].getItem(claveVisitante));
    if (uuid.test(registro?.id) && registro.vence > Date.now()) return registro;
  } catch { /* almacenamiento bloqueado */ }
  return null;
}

function identificadorVisitante(permiso) {
  const guardado = permiso === 'aceptada' ? leerVisitante('localStorage') : null;
  const registro = guardado || leerVisitante('sessionStorage') || {
    id: crypto.randomUUID(), vence: Date.now() + vigenciaVisitante,
  };
  try { sessionStorage.setItem(claveVisitante, JSON.stringify(registro)); } catch { /* almacenamiento bloqueado */ }
  if (permiso === 'aceptada' && !guardado) {
    try { localStorage.setItem(claveVisitante, JSON.stringify(registro)); } catch { /* almacenamiento bloqueado */ }
  }
  return registro.id;
}

function clasificarOrigen(ref, utm, etiquetas) {
  const canal = Object.keys(canales).find(clave => canales[clave].test(utm));
  if (canal) return canal;
  if (etiquetas.ig) return 'instagram';
  if (etiquetas.fb) return 'facebook';
  if (etiquetas.google) return 'google';
  if (etiquetas.email) return 'email';
  if (!ref) return 'direct';
  try {
    const host = new URL(ref).hostname;
    if (dominios.has(host)) return 'internal';
    if (/(^|\.)(facebook\.com|fb\.com)$/i.test(host)) return 'facebook';
    if (/(^|\.)instagram\.com$/i.test(host)) return 'instagram';
    if (/(^|\.)google\.(com|[a-z]{2}|(com|co)\.[a-z]{2})$/i.test(host)) return 'google';
    if (/(^|\.)(whatsapp\.com|wa\.me)$/i.test(host)) return 'whatsapp';
    if (/(^|\.)bing\.com$/i.test(host)) return 'bing';
    if (/(^|\.)tiktok\.com$/i.test(host)) return 'tiktok';
    if (/(^|\.)(youtube\.com|youtu\.be)$/i.test(host)) return 'youtube';
    return 'referral';
  } catch { return 'unknown'; }
}

function origen() {
  const query = new URLSearchParams(location.search);
  const actual = clasificarOrigen(document.referrer, query.get('utm_source')?.trim() || '', {
    ig: query.has('igshid') || query.has('igsh'), fb: query.has('fbclid'),
    google: query.has('gclid') || query.has('wbraid') || query.has('gbraid'),
    email: /^(email|newsletter)$/i.test(query.get('utm_medium')),
  });
  if (actual !== 'internal') return actual;
  try {
    const anterior = JSON.parse(sessionStorage.getItem('icadem_origen_v1'));
    if (anterior && Date.now() - anterior.t < 30 * 60_000) return clasificarOrigen(anterior.ref, anterior.utm, anterior);
  } catch { /* almacenamiento bloqueado */ }
  return actual;
}

// Los montajes públicos comparten el vencimiento y la señal que actualiza su pantalla.
export function seguirDemo(contenedor, course, acciones) {
  const herramienta = contenedor.querySelector('[data-demo-vence]');
  const vence = Number(herramienta?.dataset.demoVence);
  if (!dominios.has(location.hostname) || !globalThis.crypto?.randomUUID || !Number.isFinite(vence) || vence <= Date.now()) return;
  const permiso = preferencias();
  if (permiso === 'denegada') return;

  const session = crypto.randomUUID();
  const visitor = identificadorVisitante(permiso);
  const source = origen();
  const control = new AbortController();
  const opciones = { capture: true, signal: control.signal };
  let visibleDesde = document.visibilityState === 'visible' ? Date.now() : null;
  let tiempoVisible = 0;
  let uso = false;
  const duracionVisible = () => tiempoVisible + (visibleDesde === null ? 0 : Math.max(0, Math.min(Date.now(), vence) - visibleDesde));

  function enviar(event, elapsed = duracionVisible()) {
    if (preferencias() === 'denegada') return;
    fetch(destino, {
      method: 'POST', credentials: 'omit', mode: 'cors', referrerPolicy: 'no-referrer', keepalive: true,
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ course, session, visitor, event, source, elapsed }),
    }).catch(() => {});
  }

  function registrarUso(event) {
    if (uso || !event.isTrusted || visibleDesde === null || Date.now() >= vence) return;
    const selector = event.type === 'click' ? acciones : 'input,select,textarea';
    if (!event.target.closest?.(selector)?.closest('.mt-contenido')) return;
    uso = true;
    enviar('use');
  }

  function registrarFin() {
    if (visibleDesde !== null && visibleDesde < vence && document.visibilityState === 'visible') enviar('finish');
    detener();
  }

  function detener() {
    control.abort();
    observador.disconnect();
  }

  function salir() {
    if (control.signal.aborted) return;
    if (Date.now() < vence) enviar('leave');
    else if (herramienta.hasAttribute('data-demo-expirada')) return registrarFin();
    detener();
  }

  const observador = new MutationObserver(() => {
    if (herramienta.hasAttribute('data-demo-expirada')) registrarFin();
  });
  observador.observe(herramienta, { attributes: true, attributeFilter: ['data-demo-expirada'] });
  for (const evento of ['input', 'change', 'click']) herramienta.addEventListener(evento, registrarUso, opciones);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      visibleDesde = Date.now();
    } else if (visibleDesde !== null) {
      tiempoVisible = duracionVisible();
      visibleDesde = null;
    }
  }, opciones);
  window.addEventListener('pagehide', salir, opciones);
  enviar('open', 0);
  return salir;
}
