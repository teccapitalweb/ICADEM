import { celebrateGift, giftAcceptance } from './curso-regalo-celebracion.js';

const endpoint = 'https://icadem-webhook-production.up.railway.app/api/cursos-individuales/administra-tu-tienda-de-abarrotes/regalo/apartar';
const gift = document.querySelector('#regalo-curso');
const giftTrigger = document.querySelector('[data-gift-open]');
const claim = gift.querySelector('[data-gift-claim]');
const description = gift.querySelector('#gift-description');
const giftDescription = description.innerHTML;
const giftTime = gift.querySelector('#gift-time');
const banner = document.querySelector('#gift-banner');
const checkoutNotice = document.querySelector('#gift-checkout');
const giftClocks = document.querySelectorAll('[data-gift-clock]');
const heroAndFooterWindows = document.querySelectorAll('[data-ab-gift-window]');
const timeParts = [...document.querySelectorAll('[data-ab-gift-part]')];
const browserKey = 'icadem:abarrotes:navegador-regalo';
const acceptance = giftAcceptance('icadem:abarrotes:regalo-aceptado');
const maxDuration = 60 * 60 * 1000;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const twoDigits = n => String(n).padStart(2, '0');

let shown = false;
let browserId;
let reservation;
let pending;
let unavailable = false;
let checkoutReservedUntil = 0;
let tickTimer;

function read(storage, key) {
  try { return window[storage].getItem(key); } catch { return null; }
}

function remember(storage, key, value) {
  try { window[storage].setItem(key, value); } catch {}
}

function getBrowserId() {
  if (browserId) return browserId;
  const saved = read('localStorage', browserKey);
  browserId = uuid.test(saved || '') ? saved : crypto.randomUUID();
  remember('localStorage', browserKey, browserId);
  return browserId;
}

function giftRemaining() {
  return reservation
    ? Math.max(0, Math.min(reservation.wallDeadline - Date.now(), reservation.monoDeadline - performance.now())) : 0;
}

function updateGift() {
  clearTimeout(tickTimer);
  const remaining = giftRemaining();
  const seconds = Math.ceil(remaining / 1000);
  const accepted = seconds > 0 && acceptance.matches(reservation?.expires);
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(twoDigits);
  const text = parts.join(':');
  for (const clock of giftClocks) clock.textContent = text;
  for (const window of heroAndFooterWindows) window.hidden = !accepted;
  timeParts.forEach((part, index) => { part.textContent = parts[index]; });
  banner.hidden = !accepted || gift.open || isReturning();
  checkoutNotice.hidden = !seconds || checkoutReservedUntil !== reservation?.expires;
  giftTime.hidden = !seconds;
  claim.hidden = !seconds;
  if (seconds || gift.open) {
    if (seconds && description.innerHTML !== giftDescription) description.innerHTML = giftDescription;
    if (!seconds) description.textContent = reservation ? 'El plazo de esta reserva terminó. Las inscripciones siguen abiertas.' : 'El regalo no está disponible en este momento.';
  }
  if (seconds) tickTimer = setTimeout(updateGift, Math.min(1000, remaining));
}

function isReturning() {
  return location.hash === '#mi-curso' || new URLSearchParams(location.search).has('checkout');
}

async function fetchReservation() {
  const start = performance.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4200);
  try {
    const response = await fetch(endpoint, {
      method: 'POST', cache: 'no-store', signal: controller.signal, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ navegadorId: getBrowserId() }),
    });
    if (response.status === 404) {
      unavailable = true;
      giftTrigger.hidden = true;
      return;
    }
    if (!response.ok) return;
    const data = await response.json();
    const expires = Date.parse(data.venceEn);
    const duration = expires - Date.parse(data.ahora);
    if (data.cursoRegaloSlug !== 'indicadores-de-rrhh-con-tableros-de-control' ||
        !Number.isFinite(duration) || duration <= 0 || duration > maxDuration) return;
    reservation = { expires, wallDeadline: Date.now() + duration, monoDeadline: start + duration };
    updateGift();
  } catch {
    // El pago permanece disponible cuando la consulta del regalo no responde.
  } finally {
    clearTimeout(timeout);
  }
}

function prepareGift() {
  if (reservation || unavailable || isReturning()) return Promise.resolve();
  pending ||= fetchReservation().finally(() => { pending = null; });
  return pending;
}

export async function giftCheckoutData() {
  await prepareGift();
  return giftRemaining() && acceptance.matches(reservation.expires)
    ? { navegadorId: getBrowserId(), reservationKey: reservation.expires } : { reservationKey: null };
}

export function setGiftCheckout(giftReservation) {
  checkoutReservedUntil = Date.parse(giftReservation?.venceEn);
  updateGift();
}

async function showGift(automatic = false) {
  if (isReturning() || document.querySelector('dialog[open]')) return;
  await prepareGift();
  if (isReturning() || document.querySelector('dialog[open]') || unavailable) return;
  if (automatic && (shown || !giftRemaining() || acceptance.matches(reservation.expires))) return;
  gift.showModal();
  shown = true;
  updateGift();
}

function showAutomatically() {
  if (isReturning()) return;
  if (document.hidden) {
    document.addEventListener('visibilitychange', showAutomatically, { once: true });
    return;
  }
  showGift(true);
}

giftTrigger.addEventListener('click', () => showGift());
claim.addEventListener('click', () => {
  if (!giftRemaining()) return;
  acceptance.save(reservation.expires);
  gift.close();
  updateGift();
  celebrateGift(document.querySelector('.hero [data-offer]'), ['#123D32', '#206B4F', '#FF9F1C', '#F25445', '#FFF7E9']);
});
gift.addEventListener('close', updateGift);
window.addEventListener('hashchange', () => {
  if (location.hash === '#regalo-curso') showGift();
  else if (reservation) updateGift();
});
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  shown = false;
  if (!giftRemaining()) {
    reservation = undefined;
    unavailable = false;
  }
  setTimeout(showAutomatically, 1500);
});
if (location.hash === '#regalo-curso') showGift(true);
else setTimeout(showAutomatically, 1500);
