import { rhGiftCheckoutData, setRhGiftCheckout } from './curso-auxiliar-rh-regalo.js?v=6';
import { trackCourseActivity } from './curso-actividad.js';
import { createPriceReveal } from './curso-presentacion-precio.js?v=1';

const { courseSlug = 'auxiliar-de-recursos-humanos', coursePrice = '650' } = document.documentElement.dataset;
const courseApi = 'https://icadem-webhook-production.up.railway.app/api/cursos-individuales/' + encodeURIComponent(courseSlug);
const stripeKey = 'pk_live_51TMAcSA7If2CqXs9NuKsM1cVT9n5agProkMR8HFiT6QTXzS0g9PtiokZ4cpT1Qo3rk9bbsrZHx9sOUbE9UEOjgGs00n1OM3Y9b';
let price = Number(coursePrice);

const search = new URLSearchParams(location.search);
const checkoutId = search.get('checkout');
const referrer = document.referrer && new URL(document.referrer);
const source = search.get('utm_source') || (referrer && referrer.origin !== location.origin ? referrer.hostname : 'directo');
const device = /iPad|Tablet|Android(?!.*Mobile)/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'tableta' :
  /Mobi|iPhone|Android/i.test(navigator.userAgent) ? 'telefono' : 'computadora';
const payment = document.querySelector('#rh-payment');
const mount = payment.querySelector('[data-rh-checkout-mount]');
const checkoutStatus = payment.querySelector('[data-rh-checkout-status]');
const retry = payment.querySelector('[data-rh-retry]');
const result = document.querySelector('[data-rh-payment-status]');
const aula = document.querySelector('[data-rh-aula]');
const seats = document.querySelector('[data-rh-seats]');
const visitId = crypto.randomUUID();
const money = new Intl.NumberFormat('es-MX', { useGrouping: 'always', maximumFractionDigits: 0 });
const mxn = amount => '$' + money.format(amount);
const presentPrice = createPriceReveal(document.querySelector('[data-price-reveal]'));
const activity = trackCourseActivity(courseApi, { visitaId: visitId, origen: source, dispositivo: device });

let stripeRequest;
let attempt;
let opening;
let checkout;
let canStartPayment = !checkoutId;

async function request(path, options) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(courseApi + path, { ...options, signal: controller.signal });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw Object.assign(new Error('Course request failed'), { status: response.status, course: data?.curso });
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
  const current = Symbol();
  opening = current;
  retry.hidden = true;
  retry.textContent = 'Reintentar';
  checkoutStatus.hidden = false;
  checkoutStatus.textContent = 'Preparando el pago seguro con Stripe…';

  try {
    const [stripe, { navegadorId, reservaVence }] = await Promise.all([loadStripe(), rhGiftCheckoutData(), offerRequest]);
    if (opening !== current || !payment.open) return;
    if (!attempt || attempt.reservaVence !== reservaVence || attempt.price !== price) {
      attempt = { id: crypto.randomUUID(), reservaVence, price };
    }
    const { clientSecret, regaloReservado } = await request('/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        visitaId: visitId,
        intento: attempt.id,
        precio: attempt.price,
        origen: source,
        dispositivo: device,
        ...(navegadorId ? { navegadorId } : {}),
      }),
    });
    if (opening !== current || !payment.open) return;
    if (!clientSecret) throw new Error('Missing Checkout client secret');
    const instance = await stripe.initEmbeddedCheckout({ clientSecret });
    if (opening !== current || !payment.open) {
      instance.destroy();
      return;
    }
    checkout = instance;
    setRhGiftCheckout(regaloReservado);
    mount.hidden = false;
    instance.mount(mount);
    activity.stop('oferta');
    activity.start('checkout');
    checkoutStatus.hidden = true;
  } catch (error) {
    if (opening !== current || !payment.open) return;
    checkout?.destroy();
    checkout = undefined;
    mount.hidden = true;
    if (error.status === 409 && applyOffer(error.course)) {
      attempt = undefined;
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

for (const button of document.querySelectorAll('[data-rh-buy]')) {
  button.addEventListener('click', event => {
    if (!canStartPayment) {
      event.preventDefault();
      result.scrollIntoView({ block: 'center' });
      return;
    }
    if (typeof payment.showModal !== 'function') return;
    event.preventDefault();
    if (!payment.open) {
      payment.showModal();
      activity.start('oferta');
    }
    showCheckout();
  });
}

retry.addEventListener('click', showCheckout);
payment.addEventListener('close', () => {
  activity.stop('oferta');
  activity.stop('checkout');
  opening = undefined;
  checkout?.destroy();
  checkout = undefined;
  setRhGiftCheckout();
  mount.hidden = true;
});

const states = {
  pagado: 'Pago confirmado. Tu inscripción quedó registrada con el correo que ingresaste en Stripe.',
  pendiente: 'Tu pago sigue pendiente de confirmación. Puedes volver a consultar el estado recargando esta página.',
  expirado: 'La sesión de pago venció. Selecciona «Inscribirme» para iniciar otra.',
  reembolsado: 'El pago de esta inscripción se reembolsó.',
};

async function checkPayment() {
  result.hidden = false;
  result.textContent = 'Estamos verificando tu pago con Stripe…';
  try {
    const params = new URLSearchParams({ checkout: checkoutId });
    const { estado } = await request('/inscripcion?' + params, { cache: 'no-store' });
    canStartPayment = estado === 'expirado' || estado === 'reembolsado';
    result.toggleAttribute('data-confirmed', estado === 'pagado');
    const message = document.createElement('p');
    message.textContent = states[estado] || 'El estado del pago aún no está disponible.';
    result.replaceChildren(message);
    if (estado === 'pagado' && aula) {
      const link = document.createElement('a');
      const destination = new URL(aula.href);
      destination.searchParams.set('checkout', checkoutId);
      link.href = destination.href;
      link.className = 'button rh-buy-button';
      link.textContent = 'Entrar a mi aula';
      link.addEventListener('click', () => activity.start('yaPague'));
      result.append(link);
    }
  } catch (error) {
    canStartPayment = error.status === 404;
    result.textContent = canStartPayment
      ? 'La sesión de pago no está disponible. Selecciona «Inscribirme» para abrir el formulario.'
      : 'No pudimos verificar el pago. Recarga esta página para consultar su estado.';
  }
}

function applyOffer(offer) {
  if (!Number.isSafeInteger(offer?.precioLanzamiento) || offer.precioLanzamiento <= 0) return false;
  price = offer.precioLanzamiento;
  const current = mxn(price);
  const normal = offer.precioNormal;
  const saving = Number.isSafeInteger(normal) ? normal - price : 0;
  for (const element of document.querySelectorAll('[data-course-current]')) element.textContent = current;
  for (const element of document.querySelectorAll('[data-course-before]')) element.hidden = saving <= 0;
  for (const element of document.querySelectorAll('[data-course-normal]')) element.textContent = Number.isSafeInteger(normal) ? mxn(normal) : '';
  for (const element of document.querySelectorAll('[data-course-saving]')) {
    const prefix = element.dataset.courseSaving === 'checkout' ? 'Pago único · ' : '';
    element.textContent = saving > 0 ? prefix + 'Ahorras ' + mxn(saving) + ' MXN' : 'Pago único';
  }
  presentPrice(offer, mxn);
  const { cuposRestantes } = offer;
  if (seats && Number.isSafeInteger(cuposRestantes) && cuposRestantes >= 0) {
    seats.querySelector('[data-rh-seat-count]').textContent =
      cuposRestantes === 1 ? 'Solo queda 1 cupo' : 'Solo quedan ' + money.format(cuposRestantes) + ' cupos';
    seats.hidden = cuposRestantes === 0;
  }
  return true;
}

const offerRequest = request('', { cache: 'no-store' }).then(applyOffer).catch(() => {});
for (const link of document.querySelectorAll('a[href^="/aula/"]')) {
  const destination = new URL(link.href);
  destination.searchParams.set('visitaId', visitId);
  link.href = destination.href;
  link.addEventListener('click', () => activity.start('yaPague'));
}
const promo = document.querySelector('#video-promocional video');
if (promo) {
  promo.addEventListener('playing', () => activity.start('video'));
  for (const event of ['pause', 'ended', 'waiting', 'error']) promo.addEventListener(event, () => activity.stop('video'));
}
if (checkoutId) checkPayment();
