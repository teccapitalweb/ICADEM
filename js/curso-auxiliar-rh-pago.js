import { rhGiftCheckoutData, setRhGiftCheckout } from './curso-auxiliar-rh-regalo.js?v=7';
import { trackCourseActivity } from './curso-actividad.js?v=2';
import { createPriceReveal } from './curso-presentacion-precio.js?v=1';
import { checkoutProof, purchaseCheckoutId, readPurchaseProof, rememberPurchaseProof } from './curso-acceso-compra.js?v=1';
import { createStudentOffer } from './curso-descuento-alumno.js?v=1';
import { createCheckoutExitOffer } from './curso-oferta-salida.js?v=2';

const { courseSlug = 'auxiliar-de-recursos-humanos', coursePrice = '650' } = document.documentElement.dataset;
const courseApi = 'https://icadem-webhook-production.up.railway.app/api/cursos-individuales/' + encodeURIComponent(courseSlug);
const stripeKey = 'pk_live_51TMAcSA7If2CqXs9NuKsM1cVT9n5agProkMR8HFiT6QTXzS0g9PtiokZ4cpT1Qo3rk9bbsrZHx9sOUbE9UEOjgGs00n1OM3Y9b';
let price = Number(coursePrice);

const search = new URLSearchParams(location.search);
const checkoutId = purchaseCheckoutId(search.get('checkout'));
const referrer = document.referrer && new URL(document.referrer);
const source = search.get('utm_source') || (referrer && referrer.origin !== location.origin ? referrer.hostname : 'directo');
const device = /iPad|Tablet|Android(?!.*Mobile)/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'tableta' :
  /Mobi|iPhone|Android/i.test(navigator.userAgent) ? 'telefono' : 'computadora';
const payment = document.querySelector('#rh-payment');
const paymentAmount = payment.querySelector('[data-rh-payment-amount]');
const mount = payment.querySelector('[data-rh-checkout-mount]');
const checkoutStatus = payment.querySelector('[data-rh-checkout-status]');
const retry = payment.querySelector('[data-rh-retry]');
const result = document.querySelector('[data-rh-payment-status]');
const aula = document.querySelector('[data-rh-aula]');
const seats = document.querySelector('[data-rh-seats]');
const visitId = crypto.randomUUID();
const money = new Intl.NumberFormat('es-MX', { useGrouping: 'always', maximumFractionDigits: 2 });
const mxn = amount => '$' + money.format(amount);
const presentPrice = createPriceReveal(document.querySelector('[data-price-reveal]'));
const studentOffer = createStudentOffer(courseSlug, request);
const activity = trackCourseActivity(courseApi, { visitaId: visitId, origen: source, dispositivo: device });
const exitOffer = createCheckoutExitOffer({ course: courseSlug, payment, request, accept: openCheckout });

let stripeRequest;
let attempt;
let opening;
let checkout;
let mountedAttempt;
let promotion;

async function request(path, options, timeoutMs = 15000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(courseApi + path, { ...options, signal: controller.signal });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw Object.assign(new Error('Course request failed'), { status: response.status, course: data?.curso, code: data?.code });
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

function loadStripe() {
  if (window.Stripe) return Promise.resolve(window.Stripe(stripeKey));
  if (!stripeRequest) {
    stripeRequest = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const timeout = setTimeout(failed, 12000);

      function failed() {
        clearTimeout(timeout);
        script.remove();
        reject(new Error('Stripe.js could not load'));
      }

      script.src = 'https://js.stripe.com/v3/';
      script.async = true;
      script.addEventListener('load', () => {
        if (!window.Stripe) return failed();
        clearTimeout(timeout);
        resolve(window.Stripe(stripeKey));
      }, { once: true });
      script.addEventListener('error', failed, { once: true });
      document.head.append(script);
    }).catch(error => {
      stripeRequest = undefined;
      throw error;
    });
  }
  return stripeRequest;
}

async function showCheckout() {
  if (!payment.open || opening || checkout) return;
  const discount = promotion;
  const current = Symbol();
  opening = current;
  if (paymentAmount) paymentAmount.hidden = true;
  retry.hidden = true;
  retry.textContent = 'Reintentar';
  checkoutStatus.hidden = false;
  checkoutStatus.textContent = 'Preparando el pago seguro con Stripe…';

  try {
    const [stripe, { navegadorId, reservaVence }] = await Promise.all([loadStripe(), rhGiftCheckoutData(), offerRequest]);
    if (opening !== current || !payment.open) return;
    const { cursoOrigen, authorization } = studentOffer.checkout();
    const amount = discount?.amount ?? price;
    if (paymentAmount) {
      paymentAmount.textContent = mxn(amount) + ' MXN';
      paymentAmount.hidden = false;
    }
    const retryingPromotion = discount && attempt?.discount === discount;
    if (!retryingPromotion && (!attempt || attempt.reservaVence !== reservaVence || attempt.price !== amount || attempt.discount !== discount)) {
      attempt = { id: crypto.randomUUID(), reservaVence, navegadorId, price: amount, discount };
    }
    const checkoutAttempt = attempt;
    const { pruebaAula, pruebaAulaHash } = await checkoutProof(courseSlug, checkoutAttempt.id);
    if (opening !== current || !payment.open) return;
    const { clientSecret, regaloReservado, checkout: sessionId, importeCentavos, moneda } = await request('/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(authorization ? { Authorization: authorization } : {}) },
      body: JSON.stringify({
        visitaId: visitId,
        intento: checkoutAttempt.id,
        precio: checkoutAttempt.price,
        pruebaAulaHash,
        origen: source,
        dispositivo: device,
        ...(discount ? { promocionSalida: discount.original } : {}),
        ...(checkoutAttempt.navegadorId ? { navegadorId: checkoutAttempt.navegadorId } : {}),
        ...(cursoOrigen ? { cursoOrigen } : {}),
        ...(window.icademPx ? { meta: window.icademPx.datosCheckout() } : {}),
      }),
    });
    if (opening !== current || !payment.open) return;
    if (discount && (moneda !== 'MXN' || importeCentavos !== discount.cents)) {
      throw Object.assign(new Error('Checkout amount differs from the offer'), { status: 409 });
    }
    if (!clientSecret) throw new Error('Missing Checkout client secret');
    rememberPurchaseProof(courseSlug, sessionId, pruebaAula);
    const mounted = { checkout: sessionId, pruebaAula, promotional: Boolean(discount) };
    const instance = await stripe.initEmbeddedCheckout({ clientSecret });
    if (opening !== current || !payment.open) {
      instance.destroy();
      return;
    }
    checkout = instance;
    setRhGiftCheckout(regaloReservado);
    mount.hidden = false;
    instance.mount(mount);
    mountedAttempt = mounted;
    window.icademPx?.iniciarPago(checkoutAttempt.price);
    activity.stop('oferta');
    activity.start('checkout');
    checkoutStatus.hidden = true;
  } catch (error) {
    if (opening !== current || !payment.open) return;
    checkout?.destroy();
    checkout = undefined;
    mountedAttempt = undefined;
    mount.hidden = true;
    const discountLost = studentOffer.handleCheckoutError(error);
    if (discount && [400, 401, 403, 409, 410, 422].includes(error.status)) {
      promotion = null;
      attempt = undefined;
      if (paymentAmount) paymentAmount.hidden = true;
      offerRequest = loadOffer();
      checkoutStatus.textContent = 'La promoción ya no está disponible. Puedes revisar el precio actual antes de pagar.';
      retry.textContent = 'Revisar precio actual';
      retry.hidden = false;
      retry.focus({ preventScroll: true });
      return;
    }
    if (discountLost || error.code === 'descuento-no-confirmado') {
      if (error.course) applyOffer(error.course);
      checkoutStatus.textContent = 'No pudimos confirmar tu descuento. Vuelve al aula para verificar tu acceso o elige la tarifa pública en esta página.';
      return;
    }
    if (error.status === 409 && applyOffer(error.course)) {
      attempt = undefined;
      if (paymentAmount) paymentAmount.hidden = true;
      checkoutStatus.textContent = 'El precio cambió. Revisa el nuevo importe antes de continuar.';
      retry.textContent = 'Continuar por ' + mxn(price) + ' MXN';
    } else {
      checkoutStatus.textContent = 'El formulario de pago no se pudo abrir. Intenta de nuevo en un momento.';
    }
    retry.hidden = false;
  } finally {
    if (opening === current) opening = undefined;
  }
}

function openCheckout(discount = null) {
  if (!payment.open) {
    exitOffer?.cancel();
    promotion = discount;
    payment.showModal();
    activity.start('oferta');
  }
  void showCheckout();
}

for (const button of document.querySelectorAll('[data-rh-buy]')) {
  button.addEventListener('click', event => {
    if (typeof payment.showModal !== 'function') return;
    event.preventDefault();
    openCheckout();
  });
}

retry.addEventListener('click', showCheckout);
payment.addEventListener('close', () => {
  if (payment.open) return;
  const abandoned = mountedAttempt;
  activity.stop('oferta');
  activity.stop('checkout');
  opening = undefined;
  checkout?.destroy();
  checkout = undefined;
  mountedAttempt = undefined;
  setRhGiftCheckout();
  mount.hidden = true;
  void exitOffer?.consider(abandoned);
});

function applyOffer(offer) {
  if (!Number.isSafeInteger(offer?.precioLanzamiento) || offer.precioLanzamiento <= 0) return false;
  price = offer.precioLanzamiento;
  const current = mxn(price);
  const student = studentOffer.discount(offer);
  const normal = student?.precioPublico ?? offer.precioNormal;
  const saving = Number.isSafeInteger(normal) ? normal - price : 0;
  for (const element of document.querySelectorAll('[data-course-current]')) element.textContent = current;
  for (const element of document.querySelectorAll('[data-course-before]')) element.hidden = saving <= 0;
  for (const element of document.querySelectorAll('[data-student-price-label]')) element.textContent = student ? 'Precio público' : 'Antes';
  for (const element of document.querySelectorAll('[data-course-normal]')) element.textContent = Number.isSafeInteger(normal) ? mxn(normal) : '';
  for (const element of document.querySelectorAll('[data-course-saving]')) {
    const prefix = element.dataset.courseSaving === 'checkout' ? 'Pago único · ' : '';
    element.textContent = saving > 0 ? prefix + 'Ahorras ' + mxn(saving) + ' MXN' + (student ? ' por ser alumno' : '') : 'Pago único';
  }
  presentPrice(student ? { ...offer, mostrarPrecioVideo: false } : offer, mxn);
  const { cuposRestantes } = offer;
  if (seats && Number.isSafeInteger(cuposRestantes) && cuposRestantes >= 0) {
    seats.querySelector('[data-rh-seat-count]').textContent =
      cuposRestantes === 1 ? 'Solo queda 1 cupo' : 'Solo quedan ' + money.format(cuposRestantes) + ' cupos';
    seats.hidden = cuposRestantes === 0;
  }
  return true;
}

function loadOffer() {
  return studentOffer.load().then(applyOffer).catch(() => {});
}

let offerRequest = loadOffer();
for (const link of document.querySelectorAll('a[href^="/aula/"]')) {
  const destination = new URL(link.href);
  destination.searchParams.set('visitaId', visitId);
  link.href = destination.href;
  link.addEventListener('click', () => activity.start('yaPague'));
}
const promo = document.querySelector('#video-promocional video');
if (promo) activity.trackVideo(promo);
if (checkoutId && aula) {
  result.hidden = false;
  result.textContent = 'Abriendo el aula para comprobar tu pago…';
  const destination = new URL(aula.href);
  destination.searchParams.set('checkout', checkoutId);
  activity.start('yaPague');
  if (window.icademPx && checkoutId.startsWith('cs_live_') && readPurchaseProof(courseSlug, checkoutId)) {
    const params = new URLSearchParams({ checkout: checkoutId });
    const compra = await request('/inscripcion?' + params, undefined, 1500).catch(() => null);
    if (compra?.estado === 'pagado' && compra.moneda === 'MXN' && Number.isSafeInteger(compra.monto) && compra.monto > 0) {
      await window.icademPx.compra(checkoutId, compra.monto / 100);
    }
  }
  location.replace(destination.href);
}
