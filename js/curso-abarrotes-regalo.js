const endpoint = 'https://icadem-webhook-production.up.railway.app/api/cursos-individuales/administra-tu-tienda-de-abarrotes/regalo/apartar';
const gift = document.querySelector('#regalo-curso');
const giftTrigger = document.querySelector('[data-gift-open]');
const claim = gift.querySelector('[data-gift-claim]');
const description = gift.querySelector('#gift-description');
const giftDescription = description.innerHTML;
const giftTime = gift.querySelector('#gift-time');
const banner = document.querySelector('#gift-banner');
const summary = document.querySelector('#gift-summary');
const checkoutNotice = document.querySelector('#gift-checkout');
const giftClocks = document.querySelectorAll('[data-gift-clock]');
const heroAndFooterWindows = document.querySelectorAll('[data-ab-gift-window]');
const timeParts = [...document.querySelectorAll('[data-ab-gift-part]')];
const browserKey = 'icadem:abarrotes:navegador-regalo';
const maxDuration = 12 * 60 * 60 * 1000;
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
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(twoDigits);
  const text = parts.join(':');
  for (const clock of giftClocks) clock.textContent = text;
  for (const window of heroAndFooterWindows) window.hidden = !seconds;
  timeParts.forEach((part, index) => { part.textContent = parts[index]; });
  banner.hidden = !seconds || gift.open || isReturning();
  summary.hidden = !seconds;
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
  return giftRemaining() ? { navegadorId: getBrowserId(), reservationKey: reservation.expires } : { reservationKey: null };
}

export function setGiftCheckout(giftReservation) {
  checkoutReservedUntil = Date.parse(giftReservation?.venceEn);
  updateGift();
}

async function showGift(automatic = false) {
  if (isReturning() || document.querySelector('dialog[open]')) return;
  await prepareGift();
  if (isReturning() || document.querySelector('dialog[open]') || unavailable) return;
  if (automatic && (shown || !giftRemaining())) return;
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

function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.querySelector('#gift-celebration')) return;
  const canvas = document.createElement('canvas');
  const paint = canvas.getContext('2d');
  if (!paint) return;
  canvas.id = 'gift-celebration';
  canvas.setAttribute('aria-hidden', 'true');
  const scale = Math.min(devicePixelRatio || 1, 2);
  const width = innerWidth;
  const height = innerHeight;
  canvas.width = width * scale;
  canvas.height = height * scale;
  paint.scale(scale, scale);
  document.body.append(canvas);
  const colors = ['#123D32', '#206B4F', '#FF9F1C', '#F25445', '#FFF7E9'];
  const pieces = Array.from({ length: 120 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    return {
      x: side === 1 ? 0 : width, y: height * (.78 + Math.random() * .14),
      dx: side * (width * (.23 + Math.random() * .45)), dy: -height * (.58 + Math.random() * .68),
      spin: (Math.random() - .5) * 23, size: 4 + Math.random() * 7, color: colors[i % colors.length],
    };
  });
  const start = performance.now();
  function frame(now) {
    const time = (now - start) / 1000;
    if (time >= 3.1) { canvas.remove(); return; }
    paint.clearRect(0, 0, width, height);
    paint.globalAlpha = Math.min(1, (3.1 - time) / .6);
    for (const piece of pieces) {
      paint.save();
      paint.translate(piece.x + piece.dx * time, piece.y + piece.dy * time + height * .47 * time * time);
      paint.rotate(piece.spin * time);
      paint.fillStyle = piece.color;
      paint.fillRect(-piece.size / 2, 0, piece.size, piece.size * .66);
      paint.restore();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

giftTrigger.addEventListener('click', () => showGift());
for (const button of document.querySelectorAll('[data-offer]')) {
  button.addEventListener('click', prepareGift);
}
claim.addEventListener('click', () => {
  if (!giftRemaining()) return;
  gift.close();
  celebrate();
  document.querySelector('.hero [data-offer]').click();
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
if (location.hash === '#regalo-curso') showGift();
else setTimeout(showAutomatically, 1500);
