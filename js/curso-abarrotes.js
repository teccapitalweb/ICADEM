import { giftCheckoutData, setGiftCheckout } from './curso-abarrotes-regalo.js?v=6';
import { trackCourseActivity } from './curso-actividad.js';
import { createPriceReveal } from './curso-presentacion-precio.js?v=1';
import { checkoutProof, purchaseCheckoutId, readPurchaseProof, rememberPurchaseProof } from './curso-acceso-compra.js?v=1';
import { createStudentOffer } from './curso-descuento-alumno.js?v=1';

const courseSlug = 'administra-tu-tienda-de-abarrotes';
const coursePath = '/api/cursos-individuales/' + courseSlug;
const api = 'https://icadem-webhook-production.up.railway.app' + coursePath;
const stripeKey = 'pk_live_51TMAcSA7If2CqXs9NuKsM1cVT9n5agProkMR8HFiT6QTXzS0g9PtiokZ4cpT1Qo3rk9bbsrZHx9sOUbE9UEOjgGs00n1OM3Y9b';
const promoUrl = 'https://vz-3dce7590-a3f.b-cdn.net/bc116ee3-6ded-42bc-981a-b15560f0a420/play_720p.mp4';
const money = new Intl.NumberFormat('es-MX', { useGrouping: 'always', maximumFractionDigits: 0 });
const mxn = amount => '$' + money.format(amount);
const visitId = crypto.randomUUID();
const search = new URLSearchParams(location.search);
const referrer = document.referrer ? new URL(document.referrer) : null;
const origin = search.get('utm_source') || (referrer && referrer.origin !== location.origin ? referrer.hostname : 'directo');
const device = /iPad|Tablet|Android(?!.*Mobile)/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'tableta' :
  /Mobi|iPhone|Android/i.test(navigator.userAgent) ? 'telefono' : 'computadora';
const context = { visitaId: visitId, origen: origin, dispositivo: device };

const offer = document.querySelector('#oferta');
const paymentMessage = document.querySelector('#payment-message');
const paymentRetry = document.querySelector('#payment-retry');
const checkoutContainer = document.querySelector('#stripe-checkout');
const paymentFinalAmount = document.querySelector('#payment-final-amount');
const presentPrice = createPriceReveal(document.querySelector('[data-price-reveal]'));
const studentOffer = createStudentOffer(courseSlug, json);
let currentPrice;
let checkout;
let checkoutAttempt;
let paymentGeneration = 0;
let stripePromise;
let priceRequest;

const { start: startTime, stop: pauseTime } = trackCourseActivity(api, context);

function setPrices(course) {
  if (!Number.isInteger(course?.precioNormal) || !Number.isInteger(course?.precioLanzamiento)) return;
  currentPrice = course.precioLanzamiento;
  const student = studentOffer.discount(course);
  const comparison = student?.precioPublico ?? course.precioNormal;
  document.querySelectorAll('[data-student-price-label]').forEach(el => { el.textContent = student ? 'Precio público' : 'Antes'; });
  document.querySelectorAll('[data-normal]').forEach(el => { el.textContent = mxn(comparison) + ' MXN'; });
  document.querySelectorAll('[data-current]').forEach(el => { el.textContent = mxn(currentPrice); });
  document.querySelectorAll('[data-priced]').forEach(el => { el.hidden = false; });
  document.querySelectorAll('[data-price-status]').forEach(el => { el.hidden = true; });
  presentPrice(student ? { ...course, mostrarPrecioVideo: false } : course, mxn);
  const difference = comparison - currentPrice;
  document.querySelectorAll('[data-saving]').forEach(saving => {
    saving.hidden = difference <= 0;
    saving.textContent = 'Ahorras ' + mxn(difference) + ' MXN' + (student ? ' por ser alumno' : '');
  });
  if (Number.isSafeInteger(course.cuposRestantes) && course.cuposRestantes >= 0) {
    const seats = document.querySelector('[data-ab-seats]');
    seats.hidden = course.cuposRestantes === 0;
    seats.querySelector('[data-ab-seat-count]').textContent = course.cuposRestantes === 1
      ? 'Solo queda 1 cupo' : 'Solo quedan ' + money.format(course.cuposRestantes) + ' cupos';
  }
}
async function json(path = '', options = {}) {
  const response = await fetch(api + path, { cache: 'no-store', ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const fallback = response.status >= 500 || response.status === 404
      ? 'El servicio no está disponible por el momento. Intenta de nuevo.' : 'No pudimos completar la solicitud.';
    throw Object.assign(new Error(data.error || fallback), data, { status: response.status });
  }
  return data;
}
function refreshPrices() {
  if (!priceRequest) priceRequest = studentOffer.load().then(setPrices).catch(() => {
    document.querySelectorAll('[data-price-status]').forEach(el => {
      el.textContent = 'Consulta el precio al inscribirte.';
    });
  }).finally(() => { priceRequest = null; });
  return priceRequest;
}
refreshPrices();

const promo = document.querySelector('#promocional');
if (promoUrl) {
  const placeholder = document.querySelector('.media-placeholder');
  const sound = document.querySelector('.media-sound');
  const updateSound = () => { sound.hidden = promo.hidden || (!promo.muted && promo.volume > 0); };
  promo.addEventListener('playing', () => startTime('video'));
  for (const event of ['pause', 'ended', 'waiting']) promo.addEventListener(event, () => pauseTime('video'));
  promo.addEventListener('volumechange', updateSound);
  promo.addEventListener('error', () => {
    pauseTime('video');
    promo.hidden = true;
    placeholder.hidden = false;
    updateSound();
  });
  sound.addEventListener('click', () => {
    if (!promo.volume) promo.volume = 1;
    promo.muted = false;
    promo.play().catch(() => {});
    updateSound();
  });
  promo.autoplay = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  promo.muted = true;
  promo.hidden = false;
  placeholder.hidden = true;
  updateSound();
  promo.src = promoUrl;
}

function loadStripe() {
  if (window.Stripe) return Promise.resolve(window.Stripe(stripeKey));
  if (!stripePromise) stripePromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://js.stripe.com/v3/';
    const timer = setTimeout(() => fail(), 12000);
    function fail() {
      clearTimeout(timer);
      script.remove();
      reject(new Error('No se pudo abrir Stripe. Intenta de nuevo.'));
    }
    script.onload = () => {
      clearTimeout(timer);
      if (window.Stripe) resolve(window.Stripe(stripeKey));
      else fail();
    };
    script.onerror = fail;
    document.head.append(script);
  }).catch(error => { stripePromise = null; throw error; });
  return stripePromise;
}
for (const button of document.querySelectorAll('[data-offer]')) button.addEventListener('click', () => {
  if (offer.open) return;
  resetPayment();
  offer.showModal();
  startTime('oferta');
  openPaymentForm();
});
function resetPayment() {
  paymentGeneration++;
  setGiftCheckout(null);
  pauseTime('checkout');
  checkout?.destroy();
  checkout = null;
  checkoutContainer.replaceChildren();
  checkoutContainer.hidden = true;
  paymentMessage.textContent = '';
  paymentRetry.hidden = true;
  offer.scrollTop = 0;
}
offer.addEventListener('close', () => {
  if (offer.open) return;
  pauseTime('oferta');
  resetPayment();
});
paymentRetry.addEventListener('click', openPaymentForm);
async function openPaymentForm() {
  const generation = ++paymentGeneration;
  const isCurrent = () => offer.open && generation === paymentGeneration;
  paymentFinalAmount.hidden = true;
  paymentRetry.hidden = true;
  paymentMessage.textContent = 'Preparando el pago seguro con Stripe…';
  try {
    if (priceRequest || !currentPrice) await refreshPrices();
    if (!isCurrent()) return;
    const { cursoOrigen, authorization } = studentOffer.checkout();
    const amountShown = currentPrice;
    if (!amountShown) throw new Error('No pudimos consultar el precio. Revisa tu conexión y vuelve a intentar.');
    paymentFinalAmount.textContent = mxn(amountShown) + ' MXN';
    paymentFinalAmount.hidden = false;
    const [stripe, { navegadorId, reservationKey }] = await Promise.all([loadStripe(), giftCheckoutData()]);
    if (!isCurrent()) return;
    if (checkoutAttempt?.price !== amountShown || checkoutAttempt?.reservationKey !== reservationKey) {
      checkoutAttempt = { id: crypto.randomUUID(), price: amountShown, reservationKey };
    }
    const attemptId = checkoutAttempt.id;
    const { pruebaAula, pruebaAulaHash } = await checkoutProof(courseSlug, attemptId);
    if (!isCurrent()) return;
    const { clientSecret, regaloReservado, checkout: checkoutId } = await json('/checkout', {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(authorization ? { Authorization: authorization } : {}) },
      body: JSON.stringify({ ...context, intento: attemptId, precio: amountShown, navegadorId, pruebaAulaHash, meta: window.icademPx?.datosCheckout(), ...(cursoOrigen ? { cursoOrigen } : {}) }),
    });
    if (!isCurrent()) return;
    if (!clientSecret) throw new Error('Stripe no devolvió un formulario de pago.');
    rememberPurchaseProof(courseSlug, checkoutId, pruebaAula);
    const instance = await stripe.initEmbeddedCheckout({ clientSecret });
    if (!isCurrent()) {
      instance.destroy();
      return;
    }
    checkout = instance;
    checkoutContainer.hidden = false;
    setGiftCheckout(regaloReservado);
    checkout.mount(checkoutContainer);
    window.icademPx?.iniciarPago(amountShown);
    paymentMessage.textContent = '';
    pauseTime('oferta');
    startTime('checkout');
  } catch (error) {
    if (!isCurrent()) return;
    resetPayment();
    paymentRetry.textContent = 'Reintentar';
    const discountLost = studentOffer.handleCheckoutError(error);
    if (error.curso) {
      checkoutAttempt = null;
      setPrices(error.curso);
      paymentFinalAmount.textContent = mxn(currentPrice) + ' MXN';
      paymentRetry.textContent = 'Continuar por ' + mxn(currentPrice) + ' MXN';
    }
    if (discountLost || error.code === 'descuento-no-confirmado') {
      paymentMessage.textContent = 'No pudimos confirmar tu descuento. Vuelve al aula para verificar tu acceso o elige la tarifa pública en esta página.';
      return;
    }
    paymentMessage.textContent = error.curso || !currentPrice ? error.message
      : 'No pudimos abrir Stripe. Revisa tu conexión y vuelve a intentar.';
    paymentRetry.hidden = false;
    paymentRetry.focus({ preventScroll: true });
  }
}


const classroomUrl = new URL('/aula/', location.origin);
classroomUrl.searchParams.set('curso', courseSlug);
classroomUrl.searchParams.set('visitaId', visitId);
for (const link of document.querySelectorAll('[data-classroom-link]')) {
  link.href = classroomUrl.href;
  link.addEventListener('click', () => startTime('yaPague'));
}

let routingClassroom = false;
async function routeClassroom() {
  if (location.hash !== '#mi-curso') return;
  if (routingClassroom) return;
  routingClassroom = true;
  startTime('yaPague');
  const checkoutId = purchaseCheckoutId(search.get('checkout'));
  if (checkoutId) {
    classroomUrl.searchParams.set('checkout', checkoutId);
    if (window.icademPx && readPurchaseProof(courseSlug, checkoutId)) {
      const verified = json('/inscripcion?' + new URLSearchParams({ checkout: checkoutId })).then(data => {
        if (data.estado === 'pagado' && data.moneda === 'MXN' && Number.isSafeInteger(data.monto)) {
          return window.icademPx.compra(checkoutId, data.monto / 100);
        }
      }).catch(() => {});
      await Promise.race([verified, new Promise(resolve => setTimeout(resolve, 850))]);
    }
  }
  location.replace(classroomUrl.href);
}
window.addEventListener('hashchange', routeClassroom);
routeClassroom();
