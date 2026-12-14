const eligibleCourses = new Set([
  'administra-tu-tienda-de-abarrotes',
  'practico-de-auxiliar-contable',
  'auxiliar-de-recursos-humanos',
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
  dialog.setAttribute('aria-labelledby', 'checkout-exit-title');
  dialog.setAttribute('aria-describedby', 'checkout-exit-deadline');
  dialog.innerHTML = `
    <form class="checkout-exit-offer__close" method="dialog">
      <button type="submit" aria-label="Cerrar promoción"><span aria-hidden="true">×</span></button>
    </form>
    <div class="checkout-exit-offer__copy">
      <p class="checkout-exit-offer__saving" data-exit-saving></p>
      <h2 id="checkout-exit-title">¡Solo por hoy!</h2>
      <div class="checkout-exit-offer__prices" aria-label="Precio de inscripción">
        <div><span>De</span><del data-exit-before></del></div>
        <div><span>A solo</span><strong data-exit-amount></strong><span>MXN</span></div>
      </div>
      <p id="checkout-exit-deadline" aria-live="polite"></p>
    </div>
    <div class="checkout-exit-offer__actions">
      <button class="checkout-exit-offer__accept" type="button" data-exit-accept autofocus>Aprovechar promoción</button>
      <form method="dialog"><button class="checkout-exit-offer__dismiss" type="submit">Ahora no</button></form>
    </div>`;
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
