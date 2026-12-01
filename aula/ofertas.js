const pesos = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const money = amount => pesos.format(amount) + ' MXN';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function hasDiscount(offer) {
  return !offer.yaTieneAcceso && offer.ahorro === 100 && Number.isFinite(offer.precioAlumno) &&
    offer.precioAlumno > 0 && Number.isFinite(offer.precioPublico) &&
    Math.round((offer.precioPublico - offer.precioAlumno) * 100) === 10000;
}

function courseCard(offer, source, course, illustration, inCarousel = false) {
  const card = element('li', 'student-offer');
  card.dataset.course = offer.slug;
  const title = element('h3', '', course.name);
  const copy = element('div', 'student-offer-copy');
  const discount = hasDiscount(offer);
  const price = element('div', 'student-offer-price');
  if (offer.yaTieneAcceso) {
    price.append(element('strong', '', 'Ya tienes acceso'));
  } else if (discount) {
    const regularPrice = element('del', '', money(offer.precioPublico));
    const studentPrice = element('strong', '', money(offer.precioAlumno));
    regularPrice.prepend(element('span', 'sr-only', 'Precio público '));
    studentPrice.prepend(element('span', 'sr-only', 'Precio para alumnos '));
    price.append(element('span', 'student-savings', 'Ahorras ' + money(offer.ahorro)), regularPrice, studentPrice);
  } else if (Number.isFinite(offer.precioPublico) && offer.precioPublico > 0) {
    price.append(element('span', '', 'Precio público'), element('strong', '', money(offer.precioPublico)));
  }
  const link = element('a', 'student-offer-link button', offer.yaTieneAcceso ? 'Abrir aula' :
    discount && !inCarousel ? 'Ver curso con descuento' : 'Más info');
  link.href = offer.yaTieneAcceso ? '/aula/?curso=' + offer.slug : '/curso-' + offer.slug + '.html' +
    (discount ? '?alumno_desde=' + encodeURIComponent(source) : '');
  link.append(element('span', 'sr-only', ' · ' + course.name));
  copy.append(title);
  if (price.hasChildNodes()) copy.append(price);
  copy.append(link);
  card.append(illustration(course.cover, 'student-offer-image'), copy);
  return card;
}

async function completionKey(user, slug) {
  const email = user.email?.trim().toLowerCase();
  if (email && globalThis.crypto?.subtle) {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email));
    const identifier = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
    return 'icadem:aula:recomendaciones:' + slug + ':' + identifier;
  }
  return user.uid ? 'icadem:aula:recomendaciones:' + slug + ':' + user.uid : '';
}

export function createStudentOffers({ slug, courses, endpoint, illustration, onDialogOpen }) {
  const section = document.getElementById('student-offers');
  const title = document.getElementById('student-offers-title');
  const copy = document.getElementById('student-offers-copy');
  const grid = document.getElementById('student-offer-grid');
  const dialog = document.getElementById('continuation-dialog');
  const dialogCopy = document.getElementById('continuation-copy');
  const carousel = document.getElementById('continuation-carousel');
  const navigation = document.getElementById('continuation-navigation');
  const previous = document.getElementById('continuation-previous');
  const next = document.getElementById('continuation-next');
  const position = document.getElementById('continuation-position');
  let request;
  let completed;
  let pendingCompletion = false;
  let shown = false;
  let seenKey = '';

  function carouselOffsets() {
    const end = Math.max(0, carousel.scrollWidth - carousel.clientWidth);
    const first = carousel.firstElementChild?.offsetLeft ?? 0;
    return Array.from(carousel.children, card => Math.min(end, card.offsetLeft - first));
  }

  function activeCard(offsets) {
    return offsets.reduce((nearest, left, index) =>
      Math.abs(left - carousel.scrollLeft) < Math.abs(offsets[nearest] - carousel.scrollLeft) ? index : nearest, 0);
  }

  function refreshCarousel() {
    if (!dialog.open) return;
    const offsets = carouselOffsets();
    const index = activeCard(offsets);
    navigation.hidden = offsets.length < 2 || offsets.at(-1) <= 2;
    previous.disabled = index === 0;
    next.disabled = index >= offsets.length - 1;
    const text = (index + 1) + ' de ' + offsets.length;
    if (position.textContent !== text) position.textContent = text;
  }

  function move(direction) {
    const offsets = carouselOffsets();
    const left = offsets[activeCard(offsets) + direction];
    if (left === undefined) return;
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    carousel.scrollTo({ left, behavior });
  }

  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  carousel.addEventListener('scroll', refreshCarousel, { passive: true });
  window.addEventListener('resize', refreshCarousel);

  function showCompletion() {
    if (!pendingCompletion || !completed || shown || !carousel.childElementCount) return;
    shown = true;
    try { if (seenKey && localStorage.getItem(seenKey)) return; } catch {}
    onDialogOpen();
    dialog.showModal();
    carousel.scrollLeft = 0;
    refreshCarousel();
    try { if (seenKey) localStorage.setItem(seenKey, '1'); } catch {}
  }

  function render(offers) {
    const entries = new Map();
    for (const offer of offers) {
      if (offer && offer.slug !== slug && Object.hasOwn(courses, offer.slug)) entries.set(offer.slug, offer);
    }
    const available = [...entries.values()].sort((a, b) => Number(Boolean(a.yaTieneAcceso)) - Number(Boolean(b.yaTieneAcceso)));
    if (!available.length) return;
    const discounted = available.some(hasDiscount);
    const allOwned = available.every(offer => offer.yaTieneAcceso);
    title.textContent = discounted ? 'Descuento especial para alumnos' : allOwned ? 'Tus otros cursos' : 'Más cursos de ICADEM';
    copy.textContent = discounted ? 'Por haber comprado ' + courses[slug].name + ', ahorra $100 MXN en cada curso con precio de alumno.' :
      allOwned ? 'Entra al aula de otro curso para seguir avanzando.' : 'Encuentra tu siguiente curso y sigue aprendiendo a tu ritmo.';
    dialogCopy.textContent = discounted ? 'Elige tu siguiente curso y aprovecha tu precio de alumno.' :
      allOwned ? 'Sigue avanzando en los cursos que ya tienes.' : 'Explora los cursos de ICADEM y elige tu siguiente curso.';
    grid.replaceChildren(...available.map(offer => courseCard(offer, slug, courses[offer.slug], illustration)));
    carousel.replaceChildren(...available.map(offer => courseCard(offer, slug, courses[offer.slug], illustration, true)));
    section.hidden = false;
    showCompletion();
  }

  return {
    async load(headers, user) {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const [response, key] = await Promise.all([
          fetch(endpoint, { headers, signal: controller.signal, cache: 'no-store' }),
          completionKey(user, slug).catch(() => ''),
        ]);
        if (!response.ok) return;
        const { ofertas } = await response.json();
        if (controller.signal.aborted || !Array.isArray(ofertas)) return;
        seenKey = key;
        render(ofertas);
      } catch {
        // Un problema al cargar las ofertas no interrumpe el aula.
      } finally {
        clearTimeout(timeout);
      }
    },
    setCompleted(value) {
      if (value && completed === false) pendingCompletion = true;
      completed = value;
      showCompletion();
    },
    reset() {
      request?.abort();
      if (dialog.open) dialog.close();
      completed = undefined;
      pendingCompletion = false;
      shown = false;
      seenKey = '';
      section.hidden = true;
      grid.replaceChildren();
      carousel.replaceChildren();
    },
  };
}
