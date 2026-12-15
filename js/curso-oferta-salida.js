const eligibleCourses = new Map([
  ['administra-tu-tienda-de-abarrotes', 'Administra tu tienda de abarrotes'],
  ['practico-de-auxiliar-contable', 'Práctico de Auxiliar Contable'],
  ['auxiliar-de-recursos-humanos', 'Auxiliar de Recursos Humanos'],
]);
const currency = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const mexicoTime = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const format = cents => currency.format(cents / 100);

export function createCheckoutExitOffer({ course, payment, request, accept }) {
  if (!eligibleCourses.has(course) || typeof payment?.showModal !== 'function') return null;

  const dialog = document.createElement('dialog');
  dialog.className = 'checkout-exit-offer';
  dialog.dataset.course = course;
  dialog.setAttribute('aria-labelledby', 'checkout-exit-title checkout-exit-course');
  dialog.setAttribute('aria-describedby', 'checkout-exit-prices checkout-exit-deadline');
  dialog.innerHTML = `
    <div class="checkout-exit-offer__layout">
      <div class="checkout-exit-offer__cover">
        <div class="checkout-exit-offer__course">
          <span>ICADEM</span>
          <p id="checkout-exit-course"></p>
        </div>
      </div>
      <div class="checkout-exit-offer__content">
        <form class="checkout-exit-offer__close" method="dialog">
          <button type="submit" aria-label="Cerrar promoción"><span aria-hidden="true">×</span></button>
        </form>
        <p class="checkout-exit-offer__saving" data-exit-saving></p>
        <h2 id="checkout-exit-title" tabindex="-1" autofocus>¡Solo por hoy!</h2>
        <div id="checkout-exit-prices" class="checkout-exit-offer__prices">
          <p class="checkout-exit-offer__listed">De <del data-exit-before></del></p>
          <p class="checkout-exit-offer__reduced">
            <span>A solo</span>
            <span class="checkout-exit-offer__amount"><strong data-exit-amount></strong><span>MXN</span></span>
          </p>
        </div>
        <p id="checkout-exit-deadline" class="checkout-exit-offer__deadline" aria-live="polite"></p>
        <button class="checkout-exit-offer__accept" type="button" data-exit-accept>Aprovechar promoción <span aria-hidden="true">→</span></button>
        <form class="checkout-exit-offer__dismiss-row" method="dialog">
          <button class="checkout-exit-offer__dismiss" type="submit">Ahora no</button>
        </form>
      </div>
    </div>`;
  dialog.querySelector('#checkout-exit-course').textContent = eligibleCourses.get(course);
  document.body.append(dialog);

  const shown = new Set();
  const acceptButton = dialog.querySelector('[data-exit-accept]');
  const deadline = dialog.querySelector('#checkout-exit-deadline');
  let pending;
  let selected;

  function cancel() {
    pending = undefined;
    selected = undefined;
    if (dialog.open) dialog.close();
  }

  dialog.addEventListener('close', () => {
    if (!dialog.open) selected = undefined;
  });
  acceptButton.addEventListener('click', () => {
    if (!selected) return;
    if (selected.expiresAt <= Date.now()) {
      deadline.textContent = 'La promoción terminó. Puedes cerrar este aviso y volver al curso.';
      acceptButton.disabled = true;
      dialog.querySelector('.checkout-exit-offer__dismiss').focus();
      return;
    }
    const offer = selected;
    cancel();
    accept(offer);
  });

  async function consider(attempt) {
    if (!attempt?.checkout || !attempt.pruebaAula ||
        attempt.promotional || payment.open || document.querySelector('dialog[open]') ||
        document.visibilityState === 'hidden' || shown.has(attempt.checkout) || pending) return;
    const original = { checkout: attempt.checkout, pruebaAula: attempt.pruebaAula };
    const check = pending = Symbol();
    try {
      const offer = await request('/promocion-salida', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(original),
      });
      const expiresAt = Date.parse(offer?.venceEn);
      if (pending !== check || payment.open ||
          document.querySelector('dialog[open]') || document.visibilityState === 'hidden' ||
          offer?.disponible !== true || offer.moneda !== 'MXN' ||
          !Number.isSafeInteger(offer.anteriorCentavos) || !Number.isSafeInteger(offer.ofertaCentavos) ||
          offer.ofertaCentavos <= 0 || offer.anteriorCentavos - offer.ofertaCentavos !== 7000 ||
          !(expiresAt > Date.now())) return;
      dialog.querySelector('[data-exit-saving]').textContent = 'Ahorras ' + format(offer.anteriorCentavos - offer.ofertaCentavos) + ' MXN';
      dialog.querySelector('[data-exit-before]').textContent = format(offer.anteriorCentavos);
      dialog.querySelector('[data-exit-amount]').textContent = format(offer.ofertaCentavos);
      deadline.textContent = 'Puedes abrir el formulario hasta las ' + mexicoTime.format(expiresAt) + ' (hora de Ciudad de México).';
      acceptButton.disabled = false;
      selected = { amount: offer.ofertaCentavos / 100, cents: offer.ofertaCentavos, original, expiresAt };
      dialog.showModal();
      shown.add(attempt.checkout);
    } catch {
      // Closing a checkout still works when the optional promotion is unavailable.
    } finally {
      if (pending === check) pending = undefined;
    }
  }

  return { cancel, consider };
}
