import { connectClassroomAuth, storedPurchaseSession } from './curso-sesion-aula.js?v=1';

const courses = new Set([
  'administra-tu-tienda-de-abarrotes',
  'auxiliar-de-recursos-humanos',
  'practico-de-auxiliar-contable',
]);
const noticeMessage = 'No pudimos confirmar tu descuento de alumno.';

export function createStudentOffer(target, request) {
  const candidate = new URLSearchParams(location.search).get('alumno_desde');
  const source = candidate !== target && courses.has(candidate) ? candidate : null;
  const note = document.querySelector('[data-student-offer-note]');
  let authorization;

  function discount(offer) {
    const data = offer?.descuentoAlumno;
    return source && data?.cursoOrigen === source && data.ahorro === 100 &&
      Number.isSafeInteger(offer.precioLanzamiento) && offer.precioLanzamiento > 0 &&
      Number.isSafeInteger(data.precioPublico) && data.precioPublico - offer.precioLanzamiento === data.ahorro
      ? data : null;
  }

  function invalidate(message = noticeMessage) {
    authorization = undefined;
    if (!source || !note) return;
    note.querySelector('[data-student-offer-message]').textContent = message;
    note.querySelector('[data-student-offer-aula]').href = '/aula/?' + new URLSearchParams({ curso: source }) + '#inicio';
    note.hidden = false;
  }

  async function quote(token) {
    if (!token) return null;
    const headers = { Authorization: 'Bearer ' + token };
    const parameters = new URLSearchParams({ alumno_desde: source });
    try {
      const offer = await request('?' + parameters, { cache: 'no-store', headers });
      if (!discount(offer)) return null;
      authorization = headers.Authorization;
      if (note) note.hidden = true;
      return offer;
    } catch {
      return null;
    }
  }

  async function load() {
    if (source) {
      const purchase = await quote(storedPurchaseSession(source)?.token);
      if (purchase) return purchase;
      try {
        const { auth } = await connectClassroomAuth();
        await auth.authStateReady?.();
        const verified = await quote(await auth.currentUser?.getIdToken());
        if (verified) return verified;
      } catch {}
      invalidate();
    }
    return request('', { cache: 'no-store' });
  }

  function checkout() {
    if (!source) return {};
    if (authorization) return { cursoOrigen: source, authorization };
    throw Object.assign(new Error('Verifica tu descuento desde el aula o elige la tarifa pública en la página del curso.'), {
      code: 'descuento-no-confirmado',
    });
  }

  function handleCheckoutError(error) {
    if (!source || ![401, 403, 409].includes(error.status)) return false;
    const updatedOffer = error.course || error.curso;
    if (error.status === 409 && (!updatedOffer || discount(updatedOffer))) return false;
    invalidate();
    return true;
  }

  return { load, discount, checkout, handleCheckoutError };
}
