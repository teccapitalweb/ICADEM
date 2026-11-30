const referenceDuration = 2400;

export function createPriceReveal(section) {
  if (!section) return () => {};

  const caption = section.querySelector('[data-price-reveal-caption]');
  const label = section.querySelector('[data-price-reveal-label]');
  const payable = section.querySelector('[data-price-reveal-payable]');
  const payableAmount = section.querySelector('[data-price-reveal-payable-amount]');
  const visual = section.querySelector('[data-price-reveal-visual]');
  const reference = section.querySelector('[data-price-reveal-reference]');
  const cta = section.querySelector('[data-price-reveal-cta]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let timer;
  let viewportObserver;
  let dialogObserver;
  let inView = false;
  let presented = false;
  let shownPrice;
  let shownReference;

  function renderPhase(phase) {
    const preview = phase === 'reference';
    if (phase) section.dataset.priceRevealPhase = phase;
    else delete section.dataset.priceRevealPhase;
    caption.hidden = !phase;
    label.textContent = preview ? 'Precio de referencia' : 'Oferta vigente';
    payable.hidden = !phase;
    reference.hidden = !preview;
    if (cta) cta.hidden = !phase;
    if (preview) visual.setAttribute('aria-hidden', 'true');
    else visual.removeAttribute('aria-hidden');
  }

  function resetTransition() {
    clearTimeout(timer);
    timer = undefined;
    viewportObserver?.disconnect();
    dialogObserver?.disconnect();
    viewportObserver = undefined;
    dialogObserver = undefined;
  }

  function finish() {
    resetTransition();
    renderPhase('offer');
  }

  function beginTransition() {
    if ('IntersectionObserver' in window) {
      viewportObserver = new IntersectionObserver(([entry]) => {
        inView = entry.intersectionRatio >= 0.5;
        updateTimer();
      }, { threshold: 0.5 });
      viewportObserver.observe(visual);
    } else {
      inView = true;
    }
    dialogObserver = new MutationObserver(updateTimer);
    for (const dialog of document.querySelectorAll('dialog')) {
      dialogObserver.observe(dialog, { attributes: true, attributeFilter: ['open'] });
    }
    updateTimer();
  }

  function updateTimer() {
    if (section.dataset.priceRevealPhase !== 'reference') return;
    if (!inView || document.querySelector('dialog[open]')) {
      clearTimeout(timer);
      timer = undefined;
    } else if (timer === undefined) {
      timer = setTimeout(finish, referenceDuration);
    }
  }

  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches && section.dataset.priceRevealPhase === 'reference') finish();
  });

  return (course, formatPrice) => {
    const price = course?.precioLanzamiento;
    const comparison = course?.precioVideo;
    if (course?.mostrarPrecioVideo !== true || !Number.isSafeInteger(comparison) ||
        !Number.isSafeInteger(price) || comparison <= price) {
      resetTransition();
      renderPhase(null);
      return;
    }

    if (section.dataset.priceRevealPhase === 'reference' && price === shownPrice && comparison === shownReference) return;
    payableAmount.textContent = formatPrice(price);
    reference.textContent = formatPrice(comparison);
    shownPrice = price;
    shownReference = comparison;
    if (presented || reducedMotion.matches) {
      presented = true;
      finish();
      return;
    }

    presented = true;
    renderPhase('reference');
    beginTransition();
  };
}
