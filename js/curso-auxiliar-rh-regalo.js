const dialog = document.querySelector('#regalo-curso');
const endpoint = 'https://icadem-webhook-production.up.railway.app/api/cursos-individuales/auxiliar-de-recursos-humanos/regalo/apartar';
const storageKey = 'icadem:auxiliar-rh:navegador-regalo';
const maxDuration = 12 * 60 * 60 * 1000;
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const clocks = document.querySelectorAll('[data-rh-gift-clock]');
const windows = document.querySelectorAll('[data-rh-gift-window]');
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
  for (const item of windows) item.hidden = !seconds;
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
  return remaining() ? { navegadorId: browserKey(), reservaVence: reservation.expires } : {};
}

export function setRhGiftCheckout(result) {
  if (!dialog) return;
  checkoutExpiry = Date.parse(result?.venceEn);
  update();
}

async function openGift(automatic = false) {
  if (returningFromCheckout() || document.querySelector('dialog[open]')) return;
  await prepare();
  if (returningFromCheckout() || document.querySelector('dialog[open]') || (automatic && !remaining())) return;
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
  claim.addEventListener('click', () => {
    if (!remaining()) return;
    dialog.close();
    document.querySelector('.hero [data-rh-buy]').click();
  });
  window.addEventListener('hashchange', () => {
    if (location.hash === '#regalo-curso') openGift();
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    if (!remaining()) reservation = undefined;
    setTimeout(showOnArrival, 1500);
  });
  if (location.hash === '#regalo-curso') openGift();
  else setTimeout(showOnArrival, 1500);
}
