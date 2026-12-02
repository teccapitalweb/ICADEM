import { celebrateGift, giftAcceptance } from './curso-regalo-celebracion.js';

const dialog = document.querySelector('#regalo-curso');
const { courseSlug = 'auxiliar-de-recursos-humanos' } = document.documentElement.dataset;
const isAccounting = courseSlug === 'practico-de-auxiliar-contable';
const endpoint = 'https://icadem-webhook-production.up.railway.app/api/cursos-individuales/' +
  encodeURIComponent(courseSlug) + '/regalo/apartar';
const storagePrefix = isAccounting ? 'icadem:auxiliar-contable:' : 'icadem:auxiliar-rh:';
const storageKey = storagePrefix + 'navegador-regalo';
const acceptance = giftAcceptance(storagePrefix + 'regalo-aceptado');
const confettiColors = ['#421D35', '#71384F', '#E9BA77', '#F29B79', '#FAF4EC', '#FFFFFF'];
const maxDuration = 60 * 60 * 1000;
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const clocks = document.querySelectorAll('[data-rh-gift-clock]');
const windows = document.querySelectorAll('[data-rh-gift-window]');
const banner = document.querySelector('[data-rh-gift-banner]');
const checkoutNote = document.querySelector('[data-rh-checkout-gift]');
const claim = dialog?.querySelector('[data-rh-gift-claim]');
const description = dialog?.querySelector('[data-rh-gift-description]');
const originalDescription = description?.textContent;
let reservation;
let browserId;
let loading;
let timer;
let checkoutExpiry;

function returningFromCheckout() {
  return new URLSearchParams(location.search).has('checkout');
}

function browserKey() {
  if (browserId) return browserId;
  try { browserId = localStorage.getItem(storageKey); } catch {}
  if (!uuid.test(browserId || '')) {
    browserId = crypto.randomUUID();
    try { localStorage.setItem(storageKey, browserId); } catch {}
  }
  return browserId;
}

function remaining() {
  return reservation ? Math.max(0, Math.min(reservation.wall - Date.now(), reservation.monotonic - performance.now())) : 0;
}

function update() {
  clearTimeout(timer);
  const milliseconds = remaining();
  const seconds = Math.ceil(milliseconds / 1000);
  const accepted = seconds > 0 && acceptance.matches(reservation?.expires);
  for (const item of windows) item.hidden = !seconds;
  if (banner) banner.hidden = !accepted || dialog.open || returningFromCheckout();
  const time = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(part => String(part).padStart(2, '0')).join(':');
  for (const clock of clocks) clock.textContent = time;
  if (checkoutNote) checkoutNote.hidden = !seconds || checkoutExpiry !== reservation?.expires;
  if (claim) claim.hidden = !seconds;
  if (description) {
    const copy = seconds ? originalDescription : reservation
      ? 'El plazo de esta reserva terminó. Las inscripciones siguen abiertas.'
      : 'Por el momento no pudimos consultar el plazo del regalo. El curso sigue disponible.';
    if (description.textContent !== copy) description.textContent = copy;
  }
  if (seconds) timer = setTimeout(update, Math.min(1000, milliseconds));
}

async function fetchReservation() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4200);
  const started = performance.now();
  try {
    const response = await fetch(endpoint, {
      method: 'POST', cache: 'no-store', signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ navegadorId: browserKey() }),
    });
    if (!response.ok) return;
    const data = await response.json();
    const expires = Date.parse(data.venceEn);
    const duration = expires - Date.parse(data.ahora);
    if (data.cursoRegaloSlug !== 'indicadores-de-rrhh-con-tableros-de-control' ||
        !Number.isFinite(duration) || duration <= 0 || duration > maxDuration) return;
    reservation = { expires, wall: Date.now() + duration, monotonic: started + duration };
  } catch {
    // The main enrollment is independent of the gift reservation.
  } finally {
    clearTimeout(timeout);
    update();
  }
}

function prepare() {
  if (!dialog || reservation || returningFromCheckout()) return Promise.resolve();
  loading ||= fetchReservation().finally(() => { loading = undefined; });
  return loading;
}

export async function rhGiftCheckoutData() {
  await prepare();
  return remaining() && acceptance.matches(reservation.expires)
    ? { navegadorId: browserKey(), reservaVence: reservation.expires } : {};
}

export function setRhGiftCheckout(result) {
  if (!dialog) return;
  checkoutExpiry = Date.parse(result?.venceEn);
  update();
}

async function openGift(automatic = false) {
  if (returningFromCheckout() || (automatic && location.hash === '#herramienta') || document.querySelector('dialog[open]')) return;
  await prepare();
  if (returningFromCheckout() || document.querySelector('dialog[open]')) return;
  if (automatic && (location.hash === '#herramienta' || !remaining() || acceptance.matches(reservation.expires))) return;
  dialog.showModal();
  update();
}

function showOnArrival() {
  if (document.hidden) {
    document.addEventListener('visibilitychange', showOnArrival, { once: true });
    return;
  }
  openGift(true);
}

if (dialog) {
  document.querySelector('[data-rh-gift-open]').addEventListener('click', () => openGift());
  dialog.addEventListener('close', update);
  claim.addEventListener('click', () => {
    if (!remaining()) return;
    acceptance.save(reservation.expires);
    dialog.close();
    update();
    celebrateGift(document.querySelector('.hero [data-rh-buy]'), confettiColors);
  });
  window.addEventListener('hashchange', () => {
    if (location.hash === '#regalo-curso') openGift();
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    if (!remaining()) reservation = undefined;
    setTimeout(showOnArrival, 1500);
  });
  if (location.hash === '#regalo-curso') openGift(true);
  else setTimeout(showOnArrival, 1500);
}
