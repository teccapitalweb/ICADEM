import { playConfetti } from '/js/curso-regalo-celebracion.js?v=2';
import { forgetPurchaseProof, purchaseCheckoutId, readPurchaseProof } from '/js/curso-acceso-compra.js?v=1';
import { connectClassroomAuth, purchaseSessionKey, storedPurchaseSession, validPurchaseSession } from '/js/curso-sesion-aula.js?v=1';
import { createStudentOffers } from './ofertas.js';
import { createProgress } from './progreso.js';
import { createClassroomInstall } from './instalacion.js?v=2';

const courses = {
  'administra-tu-tienda-de-abarrotes': {
    name: 'Administra tu tienda de abarrotes',
    instructor: 'L.C. Fayne Cristel Gómez Barrios',
    cover: '/assets/curso-abarrotes/portada-abarrotes.jpg',
    description: 'Controla tu inventario, conoce tus ganancias y mejora las ventas de tu tienda con ejercicios prácticos.',
    toolName: 'Mi Tienda',
    toolDescription: 'Compara precios y márgenes, y lleva el control de lo que te deben.',
    tool: () => import('/js/mi-tienda.js?v=6').then(module => module.montarMiTienda),
    tutor: true,
    times: [3387, 4435, 3539, 3526, 3231],
    artPrefix: '/assets/aula-covers/abarrotes-',
    lessonArt: ['diagnostico', 'inventarios', 'finanzas', 'ventas', 'digitalizacion'],
    materialArt: ['stock', 'finanzas', 'inventarios', 'diagnostico', 'finanzas', 'clientes', 'terminal', 'stock'],
    materialTypes: ['PDF', 'PDF', 'PDF', 'PDF', 'PDF', 'PDF', 'PDF', 'Excel'],
    modules: [
      'Diagnóstico y estructura del negocio',
      'Control de inventarios y proveedores',
      'Finanzas y rentabilidad del negocio',
      'Estrategias de ventas y marketing local',
      'Digitalización y crecimiento del negocio',
    ],
  },
  'auxiliar-de-recursos-humanos': {
    name: 'Auxiliar de Recursos Humanos',
    instructor: 'Mtra. Marilyn de los Ángeles Cabrera Rodríguez',
    cover: '/assets/curso-auxiliar-rh/portada-video.webp',
    description: 'Practica el cálculo de finiquitos, aguinaldos y nómina, y conoce las funciones de un auxiliar de Recursos Humanos.',
    toolName: 'Simulador de finiquito, liquidación y aguinaldo',
    toolDescription: 'Cambia los datos de un caso y revisa el cálculo por concepto.',
    tool: () => import('/js/simulador-rh.js?v=5').then(module => module.montarSimuladorRH),
    tutor: true,
    times: [3933, 3812, 4226, 3418, 4102],
    artPrefix: '/assets/aula-covers/rh-',
    lessonArt: ['clase-01', 'clase-02', 'clase-03', 'clase-04', 'clase-05'],
    materialArt: ['material-01', 'material-02', 'material-02', 'material-04', 'material-05'],
    materialTypeBelowArt: true,
    materialTypes: ['Excel', 'Excel', 'Excel', 'Excel', 'Excel'],
    modules: [
      'Funciones y objetivos de Recursos Humanos',
      'Salud ocupacional y seguridad laboral',
      'Finiquito',
      'Aguinaldo',
      'Prestaciones de ley y componentes de nómina',
    ],
  },
  'practico-de-auxiliar-contable': {
    name: 'Práctico de Auxiliar Contable',
    instructor: 'C.P. Daniela Patricia Correa Vázquez',
    cover: '/assets/curso-practico-de-auxiliar-contable/portada-video.webp',
    description: 'Aplica los fundamentos contables a registros, estados financieros, nómina y herramientas digitales.',
    toolName: 'Mesa Contable',
    toolDescription: 'Registra movimientos y consulta su efecto en el diario, la balanza y los resultados.',
    tool: () => import('/js/mesa-contable.js?v=3').then(module => module.montarMesaContable),
    tutor: true,
    times: [2570, 3768, 4654, 3568, 2739],
    materialArt: ['fundamentos-auxiliar-contable', '', 'catalogo-cuentas-sat', 'cuotas-imss-2026', 'manual-auxiliar-contable', 'plantilla-polizas'],
    materialTypes: ['Presentación', 'PDF', 'Word', 'PDF', 'Word', 'Excel'],
    modules: [
      'Fundamentos del auxiliar contable',
      'Registros contables y control de operaciones',
      'Gestión de nóminas y cálculos básicos',
      'Estados financieros y análisis básico',
      'Mejora continua y herramientas digitales para auxiliares contables',
    ],
  },
};
const tabs = { inicio: 'Inicio', clases: 'Clases', materiales: 'Materiales', herramienta: 'Herramienta', asistente: 'Asistente', certificado: 'Certificado', cuenta: 'Mi cuenta', regalo: 'Curso de regalo' };
const url = new URL(location.href);
const slug = url.searchParams.get('curso');
const course = Object.hasOwn(courses, slug) ? courses[slug] : null;
const classroomInstall = course ? createClassroomInstall(slug) : null;
let checkoutId = purchaseCheckoutId(url.searchParams.get('checkout'));
const api = 'https://icadem-webhook-production.up.railway.app/api/cursos-individuales/';
const byId = id => document.getElementById(id);
const access = byId('access');
const classroom = byId('classroom');
const google = byId('google');
const retry = byId('retry');
const verify = byId('verify');
const returnToPurchase = byId('return-to-purchase');
const chooseAccount = byId('choose-account');
const noPurchaseDialog = byId('no-purchase-dialog');
const noPurchaseAccount = byId('no-purchase-account');
const giftEntry = byId('gift-entry');
const giftDescription = byId('gift-entry-description');
const giftLink = byId('gift-entry-link');
const giftList = byId('gift-list');
const giftResult = byId('gift-result');
const giftTabs = [...document.querySelectorAll('[data-gift-kind]')];
const giftHosts = new Set(['storage.googleapis.com', 'icadem-vip.firebasestorage.app']);
const certificateForm = byId('certificate-form');
const certificateFields = byId('certificate-fields');
const certificateSubmit = byId('certificate-submit');
const certificateStates = [
  'Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 'Chihuahua',
  'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Estado de México', 'Guanajuato', 'Guerrero',
  'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit', 'Nuevo León', 'Oaxaca', 'Puebla',
  'Querétaro', 'Quintana Roo', 'San Luis Potosí', 'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas',
  'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas', 'Fuera de México',
];
const certificateStatuses = {
  pendiente: ['Solicitud recibida', 'Pendiente de revisión', 'Nuestro equipo revisará tus datos y te enviará el certificado por correo.'],
  en_proceso: ['Tu certificado está en proceso', 'En revisión', 'Te enviaremos el certificado al correo indicado cuando esté listo.'],
  rechazado: ['Revisa los datos de tu solicitud', 'Por corregir', 'Corrige tus datos y vuelve a enviar la solicitud.'],
  emitido: ['Tu certificado está listo', 'Emitido', 'Consulta el correo de entrega para localizar tu certificado.'],
};

const studentOffers = course ? createStudentOffers({
  slug, courses, endpoint: api + slug + '/aula/ofertas', illustration,
  onDialogOpen: () => byId('course-player').querySelector('video')?.pause(),
}) : null;

let firebase;
let auth;
let accessMode;
let checkoutNotice;
let purchaseIdentity;
let purchaseSession;
let openingAccess;
let verificationEmail;
let signingIn = false;
let attempt = 0;
let request;
let gift;
let giftKind;
let giftRequest;
let mediaRequest;
let materialRequest;
let certificateRequest;
let mediaData;
let student;
let toolLoading = false;
let unmountTool;
let tutorLoading = false;
let unmountTutor;
let progress;
let activeClass;
let flushPlayback;

function courseArt(kind, index) {
  const name = (kind === 'clase' ? course.lessonArt : course.materialArt)?.[index];
  if (!name) return course.cover;
  const prefix = course.artPrefix || '/assets/materiales/covers/';
  return prefix + name + '.webp';
}

function illustration(source, className = '') {
  const image = document.createElement('img');
  image.src = source;
  image.className = className;
  image.alt = '';
  image.loading = 'lazy';
  image.decoding = 'async';
  image.addEventListener('error', () => { if (source !== course.cover) image.src = course.cover; }, { once: true });
  return image;
}

function showPlayerMessage(output, message, source = course.cover) {
  const cover = document.createElement('img');
  cover.className = 'player-cover';
  cover.src = source;
  cover.alt = '';
  const copy = document.createElement('p');
  copy.className = 'player-cover-copy';
  copy.textContent = message;
  output.replaceChildren(cover, copy);
}

function clearMedia(save = true) {
  if (save) flushPlayback?.();
  flushPlayback = undefined;
  mediaRequest?.abort();
  mediaRequest = undefined;
  const player = byId('course-player');
  const video = player.querySelector('video');
  if (video) {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
  player.replaceChildren();
  player.hidden = true;
}

function watchPlayback(video, id, model) {
  const position = model?.state.clases[id]?.posicion;
  if (position > 0) video.addEventListener('loadedmetadata', () => {
    if (position < video.duration - 3) video.currentTime = position;
  }, { once: true });
  let last = 0;
  flushPlayback = () => {
    if (video.readyState > 0) model?.record(id, video.currentTime);
  };
  video.addEventListener('timeupdate', () => {
    if (!video.isConnected || Math.abs(video.currentTime - last) < 15) return;
    last = video.currentTime;
    flushPlayback?.();
  });
  video.addEventListener('pause', () => {
    if (video.isConnected) flushPlayback?.();
  });
  video.addEventListener('ended', () => {
    if (video.isConnected) model?.record(id, video.currentTime, { complete: true });
  });
}

async function openMedia(user, resource, kind, button) {
  if (kind === 'clase') {
    clearMedia();
    activeClass = resource;
    const index = mediaData.clases.indexOf(resource);
    byId('active-class-title').textContent = course.modules[index] || resource.titulo;
    progress?.record(resource.id, progress.state.clases[resource.id]?.posicion || 0, { select: true });
    if (selectedTab() !== 'clases') location.hash = '#clases';
    updateView();
    refreshLearning();
    window.scrollTo(0, 0);
    byId('active-class-title').focus({ preventScroll: true });
  }
  else materialRequest?.abort();
  const controller = new AbortController();
  if (kind === 'clase') mediaRequest = controller;
  else materialRequest = controller;
  const timeout = setTimeout(() => controller.abort('timeout'), 15000);
  const revision = attempt;
  const output = byId(kind === 'clase' ? 'course-player' : 'material-result');
  output.hidden = false;
  const art = kind === 'clase' ? courseArt(kind, mediaData.clases.indexOf(resource)) : '';
  if (kind === 'clase') showPlayerMessage(output, 'Preparando ' + resource.titulo.toLowerCase() + '…', art);
  else output.textContent = 'Preparando el archivo…';
  if (button) button.disabled = true;
  try {
    const token = await user.getIdToken();
    const response = await fetch(api + slug + '/aula/' + kind + '/' + encodeURIComponent(resource.id), {
      headers: { Authorization: 'Bearer ' + token }, signal: controller.signal, cache: 'no-store',
    });
    if (!response.ok) throw Error('Recurso no disponible');
    const data = await response.json();
    if (controller.signal.aborted || revision !== attempt) return;
    const file = new URL(data.url);
    if (file.protocol !== 'https:' || file.port || file.username || file.password || !giftHosts.has(file.hostname)) throw Error('Origen no válido');
    if (kind === 'clase') {
      if (data.tipo !== 'video/mp4') throw Error('Formato no válido');
      const video = document.createElement('video');
      video.controls = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.poster = art;
      video.setAttribute('aria-label', resource.titulo);
      video.addEventListener('error', () => {
        if (video.isConnected) showPlayerMessage(output, 'No pudimos reproducir esta clase. Selecciónala para volver a intentar.', art);
      });
      watchPlayback(video, resource.id, progress);
      video.src = file.href;
      output.replaceChildren(video);
      return;
    }
    const link = document.createElement('a');
    link.className = 'button';
    link.href = file.href;
    link.referrerPolicy = 'no-referrer';
    link.textContent = 'Descargar ' + resource.titulo;
    output.replaceChildren(link);
    if (selectedTab() === 'materiales') link.click();
  } catch {
    if ((!controller.signal.aborted || controller.signal.reason === 'timeout') && revision === attempt) {
      if (kind === 'clase') showPlayerMessage(output, 'No pudimos abrir esta clase. Selecciónala para volver a intentar.', art);
      else {
        output.textContent = 'No pudimos descargar este archivo. Intenta de nuevo.';
        if (selectedTab() === 'materiales') output.scrollIntoView({ block: 'nearest' });
      }
    }
  } finally {
    clearTimeout(timeout);
    if (button) button.disabled = false;
  }
}

function label(className, value) {
  const element = document.createElement('span');
  element.className = className;
  element.textContent = value;
  return element;
}

function nextLesson() {
  if (!mediaData || !progress) return undefined;
  const { clases, ultimaClaseId } = progress.state;
  const resume = mediaData.clases.find(item => item.id === ultimaClaseId && !clases[item.id]?.completada);
  return resume || mediaData.clases.find(item => !clases[item.id]?.completada) || mediaData.clases[0];
}

function updateCount(marker, text) {
  for (const element of document.querySelectorAll('[' + marker + ']')) element.textContent = text;
}

function refreshLearning() {
  if (!mediaData || !progress) return;
  const total = mediaData.clases.length;
  const { clases, ultimaClaseId } = progress.state;
  const completed = mediaData.clases.filter(item => clases[item.id]?.completada).length;
  const percent = total ? Math.round(completed * 100 / total) : 0;
  updateCount('data-class-count', total + (total === 1 ? ' clase' : ' clases'));
  const materials = mediaData.materiales.length;
  updateCount('data-material-count', materials + (materials === 1 ? ' recurso' : ' recursos'));
  updateCount('data-progress-value', percent + '%');
  updateCount('data-progress-summary', completed + ' de ' + total + ' clases completadas');
  updateCount('data-completed-count', completed);
  updateCount('data-pending-count', total - completed);
  for (const meter of document.querySelectorAll('[data-progress-meter]')) meter.value = percent;
  for (const ring of document.querySelectorAll('[data-progress-ring]')) {
    ring.style.setProperty('--progress', percent + '%');
    ring.setAttribute('aria-label', 'Avance del ' + percent + '%');
  }
  byId('start-title').textContent = !total ? 'Contenido en preparación'
    : percent === 100 ? 'Completado' : ultimaClaseId ? 'En progreso' : 'Por empezar';
  const next = nextLesson();
  for (const row of document.querySelectorAll('[data-lesson-id]')) {
    const id = row.dataset.lessonId;
    const done = clases[id]?.completada === true;
    const isNext = !done && id === next?.id;
    row.classList.toggle('is-next', isNext);
    row.classList.toggle('is-complete', done);
    row.querySelector('.lesson-status').textContent = done ? 'Completada' : isNext ? 'Tu siguiente clase' : 'Disponible';
    row.querySelector('.lesson-action').textContent = done ? 'Repasar' : 'Ver clase';
    if (id === activeClass?.id) row.setAttribute('aria-current', 'true');
    else row.removeAttribute('aria-current');
  }
  if (activeClass) {
    const index = mediaData.clases.indexOf(activeClass);
    const done = clases[activeClass.id]?.completada === true;
    const complete = byId('mark-class-complete');
    complete.disabled = done;
    complete.textContent = done ? 'Clase completada' : 'Marcar como completada';
    const duration = course.times[index] ? Math.round(course.times[index] / 60) + ' min' : 'Clase del curso';
    byId('active-class-status').textContent = done ? 'Completada · ' + duration : duration;
    byId('next-class').hidden = index >= total - 1;
  }
  studentOffers?.setCompleted(total > 0 && completed === total);
}

function lessonRows(resources, user) {
  return resources.map((resource, index) => {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'media-row lesson-row';
    button.dataset.lessonId = resource.id;
    const thumb = illustration(courseArt('clase', index), 'lesson-thumb');
    const copy = label('lesson-copy', '');
    const duration = course.times[index] ? Math.round(course.times[index] / 60) + ' min' : '';
    copy.append(
      label('lesson-status', 'Disponible'),
      label('lesson-title', course.modules[index] || resource.titulo),
      label('lesson-meta', duration),
    );
    const number = label('module-number', String(index + 1).padStart(2, '0'));
    number.setAttribute('aria-hidden', 'true');
    button.append(number, thumb, copy, label('lesson-action', 'Ver clase'));
    button.addEventListener('click', () => openMedia(user, resource, 'clase', button));
    row.append(button);
    return row;
  });
}

function materialRows(resources, user) {
  return resources.map((resource, index) => {
    const row = document.createElement('li');
    row.className = 'material-card';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'media-row material-button';
    const art = label('material-art', '');
    const type = course.materialTypes?.[index] || 'Recursos';
    art.append(illustration(courseArt('material', index)));
    if (!course.materialTypeBelowArt) {
      art.append(label('material-badge', type), label('material-index', String(index + 1).padStart(2, '0')));
    }
    const copy = label('material-card-copy', '');
    copy.append(label('material-title', resource.titulo));
    if (course.materialTypeBelowArt) copy.append(label('material-description', type));
    copy.append(label('material-card-action', 'Descargar'));
    button.append(art, copy);
    button.addEventListener('click', () => openMedia(user, resource, 'material', button));
    row.append(button);
    return row;
  });
}

function renderMedia(data, user) {
  mediaData = data;
  student = user;
  progress = createProgress({
    slug, user, endpoint: api + slug + '/aula/progreso',
    ids: data.clases.map(item => item.id), initial: data.progreso, onChange: refreshLearning,
  });
  const hasClasses = data.clases.length > 0;
  const hasMaterials = data.materiales.length > 0;
  byId('class-placeholder').hidden = hasClasses;
  byId('materials-placeholder').hidden = hasMaterials;
  byId('overview-list').replaceChildren(...lessonRows(data.clases, user));
  byId('module-list').replaceChildren(...lessonRows(data.clases, user));
  byId('material-list').replaceChildren(...materialRows(data.materiales, user));
  for (const link of document.querySelectorAll('[data-resume-class]')) link.hidden = !hasClasses;
  const totalMinutes = Math.round(course.times.slice(0, data.clases.length).reduce((total, seconds) => total + seconds, 0) / 60);
  updateCount('data-course-duration', totalMinutes ? Math.floor(totalMinutes / 60) + ' h ' + totalMinutes % 60 + ' min' : 'A tu ritmo');
  byId('classroom-welcome').textContent = hasClasses || hasMaterials
    ? 'Encuentra las grabaciones y los archivos publicados en las secciones del aula.'
    : 'Tu lugar está reservado. Aquí aparecerá el contenido cuando se publique.';
  renderCertificate(user, data.solicitudCertificado, { allowed: data.puedeSolicitarCertificado !== false });
  refreshLearning();
}

function renderCertificate(user, submission, { editing = false, allowed = true } = {}) {
  const state = submission?.estado;
  const status = Object.hasOwn(certificateStatuses, state) ? certificateStatuses[state] : null;
  const showStatus = Boolean(status && !editing);
  const canEdit = allowed && (state === 'pendiente' || state === 'rechazado');
  const email = submission?.email || user?.email || '';
  const verifyPurchase = !allowed && user && user === purchaseIdentity;
  const accountCertificate = byId('account-certificate');
  accountCertificate.hidden = !user;
  accountCertificate.dataset.state = status ? state : '';
  byId('account-certificate-label').textContent = 'Certificado: ' + (status?.[1] || (verifyPurchase ? 'Verifica tu compra' : allowed ? 'Sin solicitar' : 'No disponible'));
  byId('account-certificate-description').textContent = status?.[2] || (verifyPurchase
    ? 'Confirma el correo de tu compra para solicitarlo.'
    : allowed ? 'Solicítalo con tus datos y te lo enviamos por correo.'
    : 'Disponible para alumnos inscritos en este curso.');
  byId('account-certificate-link').textContent = state === 'emitido' ? 'Ver mi certificado' : 'Ir a mi certificado';
  byId('certificate-heading').textContent = showStatus ? status[0] : !allowed ? 'Vista previa del certificado'
    : editing ? 'Corregir datos de mi certificado' : 'Solicitar mi certificado';
  byId('certificate-description').textContent = showStatus ? status[2] : verifyPurchase
    ? 'Verifica el correo de compra para solicitar tu certificado.'
    : !allowed ? 'El formulario está disponible para las personas inscritas en este curso.'
    : 'Escribe tu nombre tal como debe aparecer en el certificado.';
  byId('certificate-verify-purchase').hidden = !verifyPurchase;
  byId('certificate-email').textContent = email;
  byId('certificate-status').hidden = !showStatus;
  byId('certificate-notice').textContent = '';
  byId('certificate-notice').hidden = true;
  byId('certificate-badge').textContent = status?.[1] || '';
  byId('certificate-edit').hidden = !canEdit;
  byId('certificate-cancel').hidden = !editing;
  byId('certificate-error').hidden = true;
  byId('certificate-error').textContent = '';
  byId('certificate-summary-name').textContent = submission?.nombreCompleto || '—';
  byId('certificate-summary-phone').textContent = submission?.whatsapp || '—';
  byId('certificate-summary-location').textContent = [submission?.ciudad, submission?.estadoRep].filter(Boolean).join(', ') || '—';
  byId('certificate-summary-email').textContent = email || '—';
  const folio = state === 'emitido' ? submission.folio : '';
  byId('certificate-folio-label').hidden = !folio;
  byId('certificate-folio').hidden = !folio;
  byId('certificate-folio').textContent = folio || '';
  const viewCertificate = byId('certificate-link');
  viewCertificate.removeAttribute('href');
  if (state === 'emitido' && submission.url) {
    try {
      const link = new URL(submission.url);
      if (link.protocol === 'https:' && !link.username && !link.password) viewCertificate.href = link.href;
    } catch {}
  }
  viewCertificate.hidden = !viewCertificate.hasAttribute('href');
  byId('certificate-status-actions').hidden = !canEdit && viewCertificate.hidden;

  certificateForm.hidden = showStatus || !allowed;
  const values = {
    nombreCompleto: submission?.nombreCompleto || user?.displayName || '',
    whatsapp: submission?.whatsapp || user?.phoneNumber || '',
    estado: submission?.estadoRep || '',
    ciudad: submission?.ciudad || '',
    ocupacion: submission?.ocupacion || '',
    comentarios: submission?.comentarios || '',
  };
  for (const [fieldName, value] of Object.entries(values)) {
    const field = certificateForm.elements.namedItem(fieldName);
    field.value = value;
    field.setCustomValidity('');
  }
  byId('certificate-optional').open = Boolean(editing && (values.ciudad || values.ocupacion || values.comentarios));
  certificateSubmit.querySelector('span').textContent = editing ? 'Guardar correcciones' : 'Solicitar mi certificado';
  const steps = [Boolean(status), state === 'en_proceso' || state === 'emitido', state === 'emitido'];
  for (const step of document.querySelectorAll('[data-certificate-step]')) {
    step.dataset.complete = String(steps[Number(step.dataset.certificateStep) - 1]);
  }
}

function certificateBusy(busy) {
  certificateForm.setAttribute('aria-busy', String(busy));
  certificateFields.disabled = busy;
  certificateSubmit.disabled = busy;
  byId('certificate-cancel').disabled = busy;
}

async function submitCertificate(event) {
  event.preventDefault();
  if (!student || !mediaData || mediaData.puedeSolicitarCertificado === false || certificateRequest) return;
  const fields = Object.fromEntries([...new FormData(certificateForm)].map(([name, value]) => [name, value.trim()]));
  const phoneDigits = fields.whatsapp.replace(/\D/g, '');
  const nameInput = certificateForm.elements.namedItem('nombreCompleto');
  const phoneInput = certificateForm.elements.namedItem('whatsapp');
  nameInput.setCustomValidity(fields.nombreCompleto.split(/\s+/).length < 2
    ? 'Escribe tu nombre y apellidos.' : '');
  const validPhoneLength = fields.whatsapp.startsWith('+')
    ? phoneDigits.length >= 10 && phoneDigits.length <= 15 : phoneDigits.length === 10;
  phoneInput.setCustomValidity(!validPhoneLength || !/^\+?[\d .()-]+$/.test(fields.whatsapp)
    ? 'Escribe 10 dígitos o agrega el prefijo internacional con +.' : '');
  if (!certificateForm.reportValidity()) return;
  const priorSubmission = mediaData.solicitudCertificado;
  if (priorSubmission) fields.actualizadoEn = priorSubmission.actualizadoEn;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  const user = student;
  certificateRequest = controller;
  const error = byId('certificate-error');
  error.hidden = true;
  certificateBusy(true);
  certificateSubmit.querySelector('span').textContent = 'Enviando…';
  try {
    const token = await user.getIdToken();
    const response = await fetch(api + slug + '/aula/certificado', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(fields),
      cache: 'no-store',
      signal: controller.signal,
    });
    const data = await response.json();
    if (certificateRequest !== controller) return;
    if ((response.ok || response.status === 409) && Object.hasOwn(certificateStatuses, data.solicitud?.estado)) {
      mediaData.solicitudCertificado = data.solicitud;
      renderCertificate(user, data.solicitud);
      if (response.status === 409) {
        const notice = byId('certificate-notice');
        notice.textContent = data.error || 'Tu solicitud cambió. Revisa el estado actual.';
        notice.hidden = false;
      }
      if (selectedTab() === 'certificado') byId('certificate-heading').focus();
    } else {
      throw new Error(!response.ok && response.status < 500 && data.error ? data.error : 'No pudimos enviar tu solicitud. Intenta de nuevo.');
    }
  } catch (failure) {
    if (certificateRequest === controller) {
      error.textContent = controller.signal.aborted || failure instanceof TypeError || failure instanceof SyntaxError
        ? 'No pudimos confirmar el envío. Revisa tu conexión e intenta de nuevo.' : failure.message;
      error.hidden = false;
      if (selectedTab() === 'certificado') error.focus();
    }
  } finally {
    clearTimeout(timeout);
    if (certificateRequest === controller) {
      certificateRequest = undefined;
      certificateBusy(false);
      certificateSubmit.querySelector('span').textContent = priorSubmission ? 'Guardar correcciones' : 'Solicitar mi certificado';
    }
  }
}

function selectedTab() {
  const key = location.hash.slice(1);
  const allowed = (key !== 'regalo' || Boolean(gift)) && (key !== 'herramienta' || Boolean(course?.tool)) &&
    (key !== 'asistente' || Boolean(course?.tutor));
  return Object.hasOwn(tabs, key) && allowed ? key : 'inicio';
}

function showAccess(title, description, mode = 'loading') {
  accessMode = mode;
  classroomInstall?.setVerified(false);
  if (noPurchaseDialog.open) noPurchaseDialog.close();
  classroom.hidden = true;
  access.hidden = false;
  byId('access-title').textContent = title;
  byId('access-description').textContent = description;
  access.setAttribute('aria-busy', String(mode === 'loading'));
  byId('access-actions').hidden = mode === 'loading';
  byId('access-feedback').hidden = true;
  const canSignIn = Boolean(firebase) && ['sign-in', 'payment-pending', 'purchase-retry'].includes(mode);
  google.hidden = !canSignIn;
  returnToPurchase.hidden = !verificationEmail || !validPurchaseSession(purchaseSession);
  retry.hidden = !['verify-email', 'no-purchase', 'refunded', 'unavailable', 'retry', 'payment-pending', 'purchase-retry'].includes(mode);
  retry.textContent = mode === 'verify-email' ? 'Ya verifiqué mi correo' : mode === 'payment-pending' ? 'Comprobar pago' :
    ['no-purchase', 'refunded'].includes(mode) ? 'Comprobar acceso de nuevo' : 'Reintentar';
  verify.hidden = mode !== 'verify-email';
  chooseAccount.hidden = !auth?.currentUser;
}

function showFeedback(message) {
  const output = noPurchaseDialog.open ? byId('no-purchase-feedback') :
    access.hidden ? byId('classroom-feedback') : byId('access-feedback');
  output.textContent = message;
  output.hidden = false;
}

function showNoPurchase(email, refunded) {
  const title = refunded ? 'Pago reembolsado' : 'No encontramos un pago para este curso';
  showAccess(
    refunded ? title : 'Revisa tu correo de compra',
    refunded ? 'El pago anterior fue reembolsado. Si hiciste otra compra, comprueba el acceso de nuevo.' :
      'Si ya pagaste, usa el correo que registraste al inscribirte.',
    refunded ? 'refunded' : 'no-purchase',
  );
  byId('no-purchase-title').textContent = title;
  byId('no-purchase-prefix').textContent = refunded ? 'El pago del curso con el correo ' : 'El correo ';
  byId('no-purchase-email').textContent = email;
  byId('no-purchase-detail').textContent = refunded ?
    ' fue reembolsado y ya no da acceso al aula. Si hiciste otro pago, comprueba el acceso de nuevo.' :
    ' no tiene una compra confirmada para este curso. Si pagaste con otro correo, úsalo para entrar.';
  byId('no-purchase-feedback').hidden = true;
  noPurchaseDialog.showModal();
}

async function showCourseTool() {
  if (!course.tool || !student || toolLoading || unmountTool) return;
  toolLoading = true;
  const container = byId('course-tool');
  const revision = attempt;
  const status = document.createElement('p');
  status.className = 'tool-load';
  status.setAttribute('role', 'status');
  status.textContent = 'Preparando la herramienta…';
  container.replaceChildren(status);
  try {
    const mount = await course.tool();
    if (revision !== attempt || classroom.hidden) return;
    const cuenta = student.email?.trim().toLowerCase() || student.uid;
    unmountTool = mount(container, { cuenta });
  } catch {
    if (revision !== attempt) return;
    status.textContent = 'No pudimos cargar la herramienta.';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'button button-outline';
    retry.textContent = 'Reintentar';
    retry.addEventListener('click', showCourseTool);
    container.replaceChildren(status, retry);
  } finally {
    if (revision === attempt) toolLoading = false;
  }
}

async function showCourseTutor() {
  if (!course.tutor || !student || tutorLoading || unmountTutor) return;
  const revision = attempt;
  const user = student;
  const section = byId('asistente');
  const loading = byId('tutor-carga');
  const panel = byId('tutor-panel');
  tutorLoading = true;
  loading.textContent = 'Preparando el tutor…';
  try {
    const { abrirTutor, tutores } = await import('./tutores.js?v=1');
    if (revision !== attempt || classroom.hidden) return;
    async function pedirRespuesta(datos, signal) {
      const endpoint = api + slug + '/aula/asistente';
      const enviar = async actualizar => fetch(endpoint, {
        method: 'POST', signal, cache: 'no-store', headers: {
          'Content-Type': 'application/json', Authorization: 'Bearer ' + await user.getIdToken(actualizar),
        },
        body: JSON.stringify(datos),
      });
      let response = await enviar(false);
      if (response.status === 401 && user !== purchaseIdentity && !signal.aborted) response = await enviar(true);
      if (!response.ok) throw Object.assign(new Error('No recibimos respuesta del tutor'), { status: response.status });
      return response.json();
    }
    unmountTutor = abrirTutor(section, tutores[slug], pedirRespuesta);
    const retenerFoco = document.activeElement === loading;
    loading.hidden = true;
    panel.hidden = false;
    if (retenerFoco) byId('tutor-title').focus({ preventScroll: true });
  } catch {
    if (revision !== attempt) return;
    loading.textContent = 'No pudimos cargar el tutor. ';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'button button-outline';
    retry.textContent = 'Reintentar';
    retry.addEventListener('click', showCourseTutor, { once: true });
    loading.append(retry);
  } finally {
    if (revision === attempt) tutorLoading = false;
  }
}

function updateView(focus = false) {
  if (classroom.hidden) return;
  const tab = selectedTab();
  if (tab !== 'clases' && activeClass) {
    clearMedia();
    activeClass = undefined;
    refreshLearning();
  }
  if (tab !== 'regalo' && !byId('regalo').hidden) clearGiftResult(giftPrompt());
  const inCourseContent = tab === 'clases' || tab === 'materiales';
  byId('topbar-title').textContent = course.tool && inCourseContent ? 'Curso' : tabs[tab];
  for (const view of document.querySelectorAll('.course-view')) view.hidden = view.id !== tab;
  const courseNav = byId('course-content-nav');
  courseNav.hidden = !course.tool || !inCourseContent;
  if (tab === 'herramienta') showCourseTool();
  if (tab === 'asistente') showCourseTutor();
  byId('class-player-section').hidden = !activeClass;
  byId('class-syllabus').hidden = Boolean(activeClass);
  for (const link of document.querySelectorAll('[data-view]')) {
    const parentCourseLink = course.tool && inCourseContent && link.querySelector('[data-course-nav-label]');
    if (link.dataset.view === tab || parentCourseLink) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (focus) {
    window.scrollTo(0, 0);
    const heading = tab === 'clases' && activeClass ? byId('active-class-title') :
      tab === 'asistente' && byId('tutor-panel').hidden ? byId('tutor-carga') : byId(tab).querySelector('h1');
    heading?.focus({ preventScroll: true });
  }
}

function giftPrompt() {
  return giftKind === 'material' ? 'Selecciona un material para abrirlo.' : 'Selecciona una clase para reproducirla.';
}

function clearGiftResult(message = '') {
  giftRequest?.abort();
  giftRequest = undefined;
  const video = giftResult.querySelector('video');
  if (video) {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
  giftResult.textContent = message;
}

async function loadGiftItem(item, button) {
  const kind = giftKind;
  const user = gift.user;
  clearGiftResult(kind === 'clase' ? 'Cargando clase…' : 'Preparando archivo…');
  const controller = new AbortController();
  giftRequest = controller;
  button.disabled = true;
  const timeout = setTimeout(() => controller.abort('timeout'), 12000);
  try {
    const token = await user.getIdToken();
    if (controller.signal.aborted) return;
    const response = await fetch(api + slug + '/regalo/' + kind + '/' + encodeURIComponent(item.id), {
      headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', signal: controller.signal,
    });
    if (!response.ok) throw new Error('Gift resource unavailable');
    const data = await response.json();
    if (controller.signal.aborted) return;
    const signedUrl = new URL(data.url);
    if (signedUrl.protocol !== 'https:' || signedUrl.username || signedUrl.password ||
        signedUrl.port || !giftHosts.has(signedUrl.hostname)) throw new Error('Invalid signed URL');
    if (kind === 'clase') {
      if (data.tipo !== 'video/mp4') throw new Error('Invalid video content type');
      const video = document.createElement('video');
      video.controls = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.setAttribute('aria-label', item.titulo);
      video.addEventListener('error', () => {
        if (video.isConnected && !controller.signal.aborted) giftResult.textContent = 'No pudimos cargar la clase. Selecciónala para reintentar.';
      }, { once: true });
      video.src = signedUrl.href;
      giftResult.replaceChildren(video);
    } else {
      const link = document.createElement('a');
      link.className = 'button';
      link.href = signedUrl.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Abrir ' + item.titulo;
      giftResult.replaceChildren(link);
      link.focus();
    }
  } catch {
    if (giftRequest === controller && (!controller.signal.aborted || controller.signal.reason === 'timeout')) {
      giftResult.textContent = 'No pudimos abrir este recurso. Intenta de nuevo.';
    }
  } finally {
    clearTimeout(timeout);
    button.disabled = false;
  }
}

function showGiftItems(kind) {
  if (!gift) return;
  giftKind = kind;
  clearGiftResult(giftPrompt());
  for (const tab of giftTabs) tab.setAttribute('aria-pressed', String(tab.dataset.giftKind === kind));
  const resources = kind === 'material' ? gift.materiales : gift.clases;
  const rows = resources.filter(item => typeof item?.id === 'string' && /^[a-z0-9-]{1,64}$/.test(item.id) && typeof item.titulo === 'string')
    .map(item => {
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = item.titulo;
      button.addEventListener('click', () => loadGiftItem(item, button));
      row.append(button);
      return row;
    });
  giftList.replaceChildren(...rows);
  if (!rows.length) giftResult.textContent = 'Todavía no hay contenido en esta sección.';
}

function displayGift(data, user) {
  const bundle = data.regalo;
  if (bundle && typeof bundle.titulo === 'string' && Array.isArray(bundle.clases) && Array.isArray(bundle.materiales)) {
    gift = { user, clases: bundle.clases, materiales: bundle.materiales };
    giftDescription.textContent = bundle.titulo;
    byId('gift-title').textContent = bundle.titulo;
    giftEntry.hidden = false;
    giftLink.hidden = false;
    showGiftItems('clase');
    updateView();
  } else {
    giftEntry.hidden = data.regaloPendiente !== true;
    giftDescription.textContent = data.regaloPendiente ? 'Estamos comprobando el acceso al regalo.' : '';
  }
}

async function waitForGift(endpoint, headers, user, revision, controller) {
  const timeout = setTimeout(() => controller.abort(), 18000);
  try {
    for (let retry = 0; retry < 5; retry++) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      if (revision !== attempt || controller.signal.aborted) return;
      const response = await fetch(endpoint, { headers, signal: controller.signal, cache: 'no-store' }).catch(() => null);
      if (!response?.ok) continue;
      const data = await response.json().catch(() => null);
      if (revision !== attempt || controller.signal.aborted) return;
      if (data && (data.regalo || data.regaloPendiente !== true)) {
        displayGift(data, user);
        return;
      }
    }
  } finally {
    clearTimeout(timeout);
    if (revision === attempt && !gift && !giftEntry.hidden) {
      giftDescription.textContent = 'La verificación continúa. Regresa al aula en unos minutos.';
    }
  }
}

function renderAccount(user) {
  const googleProfile = user.providerData?.find(profile => profile.providerId === 'google.com');
  const name = user.displayName?.trim() || googleProfile?.displayName?.trim() || '';
  const email = user.email?.trim() || '';
  const accountName = byId('account-name');
  accountName.textContent = name;
  accountName.hidden = !name;
  byId('account-email').textContent = email;

  const photos = new Set();
  for (const source of [googleProfile?.photoURL, user.photoURL]) {
    if (!source) continue;
    try {
      const photo = new URL(source);
      const trustedHost = /^lh\d+\.googleusercontent\.com$/.test(photo.hostname) || photo.hostname === 'firebasestorage.googleapis.com';
      if (photo.protocol === 'https:' && trustedHost) photos.add(photo.href);
    } catch {}
  }

  const initial = Array.from(name || email || 'I')[0].toLocaleUpperCase('es-MX');
  for (const target of [byId('account'), byId('account-avatar')]) {
    const fallback = document.createElement('span');
    fallback.textContent = initial;
    target.replaceChildren(fallback);
    const remaining = [...photos];
    if (!remaining.length) continue;

    const avatar = document.createElement('img');
    avatar.alt = '';
    avatar.hidden = true;
    avatar.referrerPolicy = 'no-referrer';
    avatar.addEventListener('load', () => {
      avatar.hidden = false;
      fallback.hidden = true;
    }, { once: true });
    avatar.addEventListener('error', () => {
      if (!avatar.isConnected) return;
      const next = remaining.shift();
      if (next) avatar.src = next;
      else avatar.remove();
    });
    target.append(avatar);
    avatar.src = remaining.shift();
  }
}

async function renderPurchaseProfile(email, revision) {
  try {
    const { auth: classroomAuth } = await connectClassroomAuth();
    await classroomAuth.authStateReady?.();
    const profile = classroomAuth.currentUser;
    if (revision !== attempt || !profile?.emailVerified ||
        profile.email?.trim().toLowerCase() !== email.trim().toLowerCase() ||
        !profile.providerData?.some(provider => provider.providerId === 'google.com')) return;
    renderAccount(profile);
  } catch {}
}

async function openClassroom(user, confirmedCheckout, revision) {
  const returningCheckout = checkoutId;
  if (url.searchParams.has('checkout')) {
    checkoutId = '';
    url.searchParams.delete('checkout');
    url.hash = location.hash;
    history.replaceState(history.state, '', url);
  }
  renderAccount(user);
  const directPurchase = user === purchaseIdentity && Boolean(user.email);
  byId('account-verify-google').hidden = !directPurchase;
  if (directPurchase) renderPurchaseProfile(user.email, revision);
  const feedback = byId('classroom-feedback');
  feedback.hidden = true;
  if (returningCheckout && confirmedCheckout === true) {
    const key = 'icadem:compra-celebrada:' + slug + ':' + returningCheckout;
    let celebrated = false;
    try {
      celebrated = sessionStorage.getItem(key) === '1';
      sessionStorage.setItem(key, '1');
    } catch {}
    if (!celebrated && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      showAccess('¡Pago confirmado!', 'Estamos abriendo tu curso.');
      playConfetti('purchase-celebration', ['#205580', '#7fb8f0', '#ffad45', '#4fc6a1', '#ffffff']);
      await new Promise(resolve => setTimeout(resolve, 600));
      if (revision !== attempt) return;
    }
    feedback.textContent = '¡Pago confirmado! Ya puedes acceder al contenido de tu curso.';
    feedback.hidden = false;
  }
  if (noPurchaseDialog.open) noPurchaseDialog.close();
  byId('course-image').src = course.cover;
  access.hidden = true;
  classroom.hidden = false;
  updateView();
  classroomInstall.setVerified(true);
}

async function checkAccess(user) {
  const revision = ++attempt;
  unmountTool?.();
  unmountTool = undefined;
  toolLoading = false;
  byId('course-tool').replaceChildren();
  unmountTutor?.();
  unmountTutor = undefined;
  tutorLoading = false;
  byId('tutor-panel').hidden = true;
  byId('tutor-carga').hidden = false;
  byId('tutor-title').textContent = 'Asistente del curso';
  studentOffers?.reset();
  request?.abort();
  materialRequest?.abort();
  certificateRequest?.abort();
  certificateRequest = undefined;
  certificateBusy(false);
  renderCertificate();
  clearMedia(false);
  activeClass = undefined;
  student = undefined;
  mediaData = undefined;
  progress?.close();
  progress = undefined;
  byId('material-list').replaceChildren();
  byId('material-result').replaceChildren();
  byId('material-result').hidden = true;
  byId('overview-list').replaceChildren();
  byId('module-list').replaceChildren();
  clearGiftResult();
  gift = null;
  giftEntry.hidden = true;
  giftLink.hidden = true;
  giftList.replaceChildren();
  byId('gift-title').textContent = '';
  giftDescription.textContent = '';
  if (!user) {
    if (checkoutNotice) showAccess(...checkoutNotice);
    else showAccess('Confirma tu correo de compra', 'Verifica con Google el correo que usaste al pagar para abrir tu curso.', 'sign-in');
    return;
  }
  if (verificationEmail && user.email?.trim().toLowerCase() !== verificationEmail) {
    showAccess('Elige el correo de tu compra', 'Cambia de cuenta y selecciona el correo que registraste al pagar.', 'sign-in');
    return;
  }
  showAccess('Verificando tu acceso', 'Estamos comprobando la inscripción de esta cuenta.');
  const controller = new AbortController();
  request = controller;
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const endpoint = new URL(api + slug + '/aula');
    if (checkoutId) endpoint.searchParams.set('checkout', checkoutId);
    if (url.searchParams.has('visitaId')) endpoint.searchParams.set('visitaId', url.searchParams.get('visitaId'));
    const headers = { Authorization: 'Bearer ' + await user.getIdToken() };
    const loadClassroom = () => fetch(endpoint, { headers, signal: controller.signal, cache: 'no-store' });
    if (revision !== attempt) return;
    let response = await loadClassroom();
    if (response.status === 401 && user !== purchaseIdentity && revision === attempt) {
      headers.Authorization = 'Bearer ' + await user.getIdToken(true);
      if (revision !== attempt) return;
      response = await loadClassroom();
    }
    const data = await response.json();
    if (revision !== attempt) return;
    if (response.ok && typeof data.curso === 'string' && Array.isArray(data.clases) && Array.isArray(data.materiales)) {
      if (user === purchaseIdentity) {
        if (data.accesoPorCompra !== true) throw Error('Acceso de compra inválido');
        user.email = typeof data.correoCompra === 'string' ? data.correoCompra : '';
      }
      if (verificationEmail) clearPurchaseSession();
      renderMedia(data, user);
      displayGift(data, user);
      await openClassroom(user, data.checkoutConfirmado === true, revision);
      if (revision !== attempt) return;
      studentOffers?.load(headers, user);
      if (data.regaloPendiente === true && !gift) {
        waitForGift(endpoint, headers, user, revision, controller);
      }
    } else if (user === purchaseIdentity && [401, 403].includes(response.status)) {
      clearPurchaseSession();
      checkoutNotice = ['Confirma tu acceso', 'Entra con el correo que usaste al pagar el curso.', 'sign-in'];
      await connectAuth();
    } else if (response.status === 403 && data.code === 'verificar-correo') {
      showAccess('Verifica tu correo', 'Confirma tu correo para vincular la compra a esta cuenta.', 'verify-email');
    } else if (response.status === 202 && data.code === 'pago-pendiente') {
      showAccess('Pago en proceso', 'Estamos esperando la confirmación de tu pago. Puedes comprobarlo nuevamente en unos minutos.', 'payment-pending');
    } else if (response.status === 403 && ['sin-compra', 'compra-reembolsada'].includes(data.code)) {
      showNoPurchase(user.email || '', data.code === 'compra-reembolsada');
    } else {
      showAccess('No pudimos comprobar tu inscripción', 'Espera un momento y vuelve a intentarlo.', 'retry');
    }
  } catch {
    if (revision === attempt) showAccess('No pudimos comprobar tu inscripción', 'Revisa tu conexión y vuelve a intentarlo.', 'retry');
  } finally {
    clearTimeout(timeout);
  }
}

async function connectAuth({ signOut = false } = {}) {
  if (firebase && auth) {
    if (signOut && auth.currentUser) return firebase.signOut(auth);
    return checkAccess(auth.currentUser);
  }
  showAccess('Abriendo el aula', 'Preparando el acceso a tu curso.');
  try {
    const { auth: classroomAuth, sdk } = await connectClassroomAuth();
    auth = classroomAuth;
    if (signOut) {
      await auth.authStateReady?.();
      if (auth.currentUser) await sdk.signOut(auth);
    }
    firebase = sdk;
    sdk.onAuthStateChanged(auth, user => { if (!purchaseIdentity) checkAccess(user); });
    sdk.getRedirectResult?.(auth)?.catch(() => showFeedback('No pudimos iniciar sesión con Google. Intenta otra vez.'));
  } catch {
    showAccess('No pudimos iniciar el aula', 'Revisa tu conexión y vuelve a intentarlo.', 'unavailable');
  }
}

function verificationKey() {
  return 'icadem:aula:verificar-compra:' + slug;
}

function clearPurchaseVerification() {
  verificationEmail = undefined;
  checkoutNotice = undefined;
  try { sessionStorage.removeItem(verificationKey()); } catch {}
}

function clearPurchaseSession() {
  if (purchaseSession) forgetPurchaseProof(slug, purchaseSession.checkout);
  purchaseSession = undefined;
  purchaseIdentity = undefined;
  clearPurchaseVerification();
  try { sessionStorage.removeItem(purchaseSessionKey(slug)); } catch {}
  try { localStorage.removeItem(purchaseSessionKey(slug)); } catch {}
}

function savedPurchaseSession() {
  const stored = storedPurchaseSession(slug, checkoutId);
  if (stored) return stored;
  if (validPurchaseSession(purchaseSession) && (!checkoutId || purchaseSession.checkout === checkoutId)) return purchaseSession;
}

function usePurchaseSession(session) {
  purchaseSession = session;
  purchaseIdentity = { email: '', getIdToken: async () => session.token };
  const key = purchaseSessionKey(slug);
  try {
    localStorage.setItem(key, JSON.stringify(session));
    sessionStorage.removeItem(key);
  } catch {
    try { sessionStorage.setItem(key, JSON.stringify(session)); } catch {}
  }
  forgetPurchaseProof(slug, session.checkout);
  return checkAccess(purchaseIdentity);
}

async function confirmPurchase(proof) {
  showAccess('Confirmando tu pago', 'Estamos comprobando la compra para abrir tu curso.');
  const retryNotice = ['No pudimos comprobar tu pago', 'Vuelve a intentarlo o verifica el correo de tu compra.', 'purchase-retry'];
  checkoutNotice = retryNotice;
  const maxChecks = 4;
  for (let round = 0; round < maxChecks; round++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    let response;
    let data;
    try {
      response = await fetch(api + slug + '/aula/acceso-compra', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checkout: checkoutId, pruebaAula: proof }),
        cache: 'no-store',
        signal: controller.signal,
      });
      data = await response.json();
    } catch {
      checkoutNotice = retryNotice;
      return;
    } finally {
      clearTimeout(timeout);
    }
    if (response.ok && data?.estado === 'pagado') {
      const session = { checkout: checkoutId, token: data.token, venceEn: data.venceEn };
      if (validPurchaseSession(session)) {
        checkoutNotice = undefined;
        return session;
      }
    }
    if (data?.estado === 'pendiente') {
      checkoutNotice = ['Pago en proceso', 'Estamos esperando la confirmación de tu pago. Puedes comprobarlo nuevamente en unos minutos.', 'payment-pending'];
      if (round + 1 < maxChecks) await new Promise(resolve => setTimeout(resolve, 1500));
      continue;
    }
    if (data?.code === 'acceso-caducado') {
      checkoutNotice = ['Confirma tu correo de compra', 'Verifica el correo con el que pagaste para volver a entrar.', 'sign-in'];
    } else if (data?.estado === 'reembolsado') {
      checkoutNotice = ['Pago reembolsado', 'Este pago fue reembolsado y ya no da acceso al aula. Si hiciste otro pago, verifica el correo de compra.', 'sign-in'];
    } else if (data?.estado === 'expirado') {
      checkoutNotice = ['La sesión de pago venció', 'Si hiciste otra compra, verifica el correo que usaste al pagar.', 'sign-in'];
    } else if (response.status === 403 || response.status === 404) {
      checkoutNotice = ['Confirma tu correo de compra', 'Verifica el correo que registraste al pagar.', 'sign-in'];
    } else {
      checkoutNotice = retryNotice;
    }
    return;
  }
}

function connectCourse() {
  if (course?.tool) {
    byId('course-tool-name').textContent = course.toolName;
    byId('course-tool-description').textContent = course.toolDescription;
    byId('course-tool-entry').hidden = false;
    for (const label of document.querySelectorAll('[data-course-nav-label]')) label.textContent = 'Curso';
    for (const link of document.querySelectorAll('[data-standalone-materials]')) link.hidden = true;
    for (const link of document.querySelectorAll('[data-view="herramienta"]')) link.hidden = false;
  }
  if (course?.tutor) {
    classroom.dataset.tutorDisponible = '1';
    for (const link of document.querySelectorAll('[data-view="asistente"]')) link.hidden = false;
  }
  if (openingAccess) return openingAccess;
  openingAccess = (async () => {
    const saved = savedPurchaseSession();
    if (saved) {
      try { verificationEmail = sessionStorage.getItem(verificationKey()) || verificationEmail; } catch {}
      if (verificationEmail) {
        purchaseSession = saved;
        checkoutNotice = ['Verifica tu correo de compra', 'Continúa con Google para solicitar el certificado.', 'sign-in'];
        return connectAuth();
      }
      return usePurchaseSession(saved);
    }
    if (purchaseIdentity) clearPurchaseSession();
    else clearPurchaseVerification();
    const proof = checkoutId && readPurchaseProof(slug, checkoutId);
    if (proof) {
      const session = await confirmPurchase(proof);
      if (session) return usePurchaseSession(session);
    }
    return connectAuth();
  })().finally(() => { openingAccess = undefined; });
  return openingAccess;
}

if (!course) {
  showAccess('Elige tu curso', 'Selecciona el aula a la que quieres entrar.', 'choose');
  byId('access-actions').hidden = true;
  byId('course-options').hidden = false;
} else {
  document.documentElement.dataset.course = slug;
  const themeColor = getComputedStyle(document.documentElement).getPropertyValue('--navy').trim();
  if (themeColor) document.querySelector('meta[name="theme-color"]').content = themeColor;
  document.title = course.name + ' · Aula ICADEM';
  for (const title of document.querySelectorAll('[data-course-title]')) title.textContent = course.name;
  for (const link of document.querySelectorAll('[data-landing]')) {
    link.href = '/curso-' + slug + '.html';
    if (link.classList.contains('back-link')) link.textContent = 'Volver a la página del curso';
  }
  access.querySelector('.access-course').hidden = false;
  byId('course-instructor').textContent = course.instructor;
  byId('course-description').textContent = course.description;
  certificateForm.elements.namedItem('estado').append(...certificateStates.map(state => new Option(state, state)));
  certificateForm.addEventListener('submit', submitCertificate);
  certificateForm.addEventListener('input', event => {
    event.target.setCustomValidity?.('');
    byId('certificate-error').hidden = true;
  });
  byId('certificate-edit').addEventListener('click', () => {
    renderCertificate(student, mediaData.solicitudCertificado, { editing: true });
    certificateForm.elements.namedItem('nombreCompleto').focus();
  });
  byId('certificate-cancel').addEventListener('click', () => {
    renderCertificate(student, mediaData.solicitudCertificado);
    byId('certificate-edit').focus();
  });
  function verifyPurchaseEmail(description) {
    if (!purchaseIdentity || !validPurchaseSession(purchaseSession)) return;
    flushPlayback?.();
    verificationEmail = purchaseIdentity.email.trim().toLowerCase();
    if (!verificationEmail) return;
    try { sessionStorage.setItem(verificationKey(), verificationEmail); } catch {}
    purchaseIdentity = undefined;
    checkoutNotice = ['Verifica tu correo de compra', description, 'sign-in'];
    connectAuth();
  }
  byId('certificate-verify-purchase').addEventListener('click', () =>
    verifyPurchaseEmail('Continúa con Google para solicitar el certificado.'));
  byId('account-verify-google').addEventListener('click', () =>
    verifyPurchaseEmail('Continúa con Google usando el correo que registraste al pagar.'));
  returnToPurchase.addEventListener('click', () => {
    clearPurchaseVerification();
    connectCourse();
  });

  async function verifyWithGoogle(button, selectAccount = false) {
    if (!firebase || signingIn) return;
    signingIn = true;
    button.disabled = true;
    const currentUid = auth.currentUser?.uid;
    const provider = new firebase.GoogleAuthProvider();
    if (selectAccount) provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const { user } = await firebase.signInWithPopup(auth, provider);
      if (currentUid && user?.uid === currentUid) checkAccess(user);
    } catch (error) {
      if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(error.code)) {
        try {
          await firebase.signInWithRedirect(auth, provider);
          return;
        } catch {}
      }
      if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(error.code)) {
        showFeedback('No pudimos iniciar sesión con Google. Intenta otra vez.');
      }
    } finally {
      signingIn = false;
      button.disabled = false;
    }
  }
  google.addEventListener('click', () => verifyWithGoogle(google));
  chooseAccount.addEventListener('click', () => verifyWithGoogle(chooseAccount, true));
  noPurchaseAccount.addEventListener('click', () => verifyWithGoogle(noPurchaseAccount, true));
  byId('no-purchase-retry').addEventListener('click', () => checkAccess(auth?.currentUser));
  retry.addEventListener('click', async () => {
    if (['payment-pending', 'purchase-retry'].includes(accessMode) || purchaseIdentity || !firebase) return connectCourse();
    if (accessMode === 'verify-email') await auth.currentUser?.reload().catch(() => {});
    checkAccess(auth.currentUser);
  });
  verify.addEventListener('click', async () => {
    verify.disabled = true;
    try {
      await firebase.sendEmailVerification(auth.currentUser);
      showFeedback('Revisa tu bandeja de entrada o correo no deseado.');
    } catch {
      showFeedback('No pudimos enviar el correo. Intenta de nuevo en unos minutos.');
    } finally {
      verify.disabled = false;
    }
  });
  for (const button of document.querySelectorAll('[data-sign-out]')) {
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        checkoutNotice = undefined;
        if (purchaseIdentity) {
          clearPurchaseSession();
          await connectAuth({ signOut: true });
        } else {
          await firebase.signOut(auth);
        }
      } catch {
        showFeedback('No pudimos cerrar tu sesión. Intenta de nuevo.');
      } finally {
        button.disabled = false;
      }
    });
  }
  window.addEventListener('storage', event => {
    if (event.storageArea !== localStorage || event.key !== purchaseSessionKey(slug) || event.newValue || !purchaseIdentity) return;
    purchaseSession = undefined;
    purchaseIdentity = undefined;
    clearPurchaseVerification();
    connectAuth();
  });
  window.addEventListener('hashchange', () => {
    updateView(true);
  });
  for (const link of document.querySelectorAll('[data-resume-class]')) {
    link.addEventListener('click', event => {
      const lesson = nextLesson();
      if (!student || !lesson) return;
      event.preventDefault();
      openMedia(student, lesson, 'clase');
    });
  }
  function returnToSyllabus() {
    const prior = activeClass?.id;
    clearMedia();
    activeClass = undefined;
    updateView(true);
    refreshLearning();
    const row = [...byId('module-list').querySelectorAll('[data-lesson-id]')].find(button => button.dataset.lessonId === prior);
    row?.focus();
  }
  byId('back-to-syllabus').addEventListener('click', returnToSyllabus);
  for (const link of document.querySelectorAll('[data-view="clases"]')) {
    link.addEventListener('click', event => {
      if (!activeClass || selectedTab() !== 'clases') return;
      event.preventDefault();
      returnToSyllabus();
    });
  }
  byId('mark-class-complete').addEventListener('click', () => {
    if (!activeClass || !progress) return;
    const video = byId('course-player').querySelector('video');
    const position = video?.readyState ? video.currentTime : progress.state.clases[activeClass.id]?.posicion;
    progress.record(activeClass.id, position, { complete: true });
  });
  byId('next-class').addEventListener('click', () => {
    if (!student || !mediaData || !activeClass) return;
    const next = mediaData.clases[mediaData.clases.indexOf(activeClass) + 1];
    if (next) openMedia(student, next, 'clase');
  });
  window.addEventListener('pagehide', () => flushPlayback?.());
  for (const tab of giftTabs) tab.addEventListener('click', () => showGiftItems(tab.dataset.giftKind));
  connectCourse();
}
