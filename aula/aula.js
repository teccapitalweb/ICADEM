import { playConfetti } from '/js/curso-regalo-celebracion.js?v=2';

const courses = {
  'administra-tu-tienda-de-abarrotes': {
    name: 'Administra tu tienda de abarrotes',
    instructor: 'L.C. Fayne Cristel Gómez Barrios',
    cover: '/assets/curso-abarrotes/portada-abarrotes.jpg',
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
    modules: [
      'Fundamentos del auxiliar contable',
      'Registros contables y control de operaciones',
      'Gestión de nóminas y cálculos básicos',
      'Estados financieros y análisis básico',
      'Mejora continua y herramientas digitales para auxiliares contables',
    ],
  },
};
const tabs = { inicio: 'Inicio', clases: 'Clases', materiales: 'Materiales', certificado: 'Certificado', regalo: 'Curso de regalo' };
const url = new URL(location.href);
const slug = url.searchParams.get('curso');
const course = Object.hasOwn(courses, slug) ? courses[slug] : null;
const checkout = url.searchParams.get('checkout') || '';
let checkoutId = /^cs_(test|live)_[a-zA-Z0-9]{10,150}$/.test(checkout) ? checkout : '';
const api = 'https://icadem-webhook-production.up.railway.app/api/cursos-individuales/';
const byId = id => document.getElementById(id);
const access = byId('access');
const classroom = byId('classroom');
const google = byId('google');
const emailLogin = byId('email-login');
const retry = byId('retry');
const verify = byId('verify');
const changeAccount = access.querySelector('[data-sign-out]');
const account = byId('account');
const accountMenu = byId('account-menu');
const giftEntry = byId('gift-entry');
const giftDescription = byId('gift-entry-description');
const giftLink = byId('gift-entry-link');
const giftList = byId('gift-list');
const giftResult = byId('gift-result');
const giftTabs = [...document.querySelectorAll('[data-gift-kind]')];
const giftHosts = new Set(['storage.googleapis.com', 'icadem-vip.firebasestorage.app']);

let firebase;
let auth;
let attempt = 0;
let request;
let gift;
let giftKind;
let giftRequest;
let mediaRequest;
let materialRequest;
let firstClass;

function showPlayerMessage(output, message) {
  const cover = document.createElement('img');
  cover.className = 'player-cover';
  cover.src = course.cover;
  cover.alt = '';
  const copy = document.createElement('p');
  copy.className = 'player-cover-copy';
  copy.textContent = message;
  output.replaceChildren(cover, copy);
}

function clearMedia() {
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

async function openMedia(user, resource, kind, button, selected = true) {
  if (kind === 'clase') {
    firstClass = undefined;
    clearMedia();
    for (const item of byId('module-list').querySelectorAll('button[aria-current]')) item.removeAttribute('aria-current');
    button.setAttribute('aria-current', 'true');
  }
  else materialRequest?.abort();
  const controller = new AbortController();
  if (kind === 'clase') mediaRequest = controller;
  else materialRequest = controller;
  const timeout = setTimeout(() => controller.abort('timeout'), 15000);
  const revision = attempt;
  const output = byId(kind === 'clase' ? 'course-player' : 'material-result');
  output.hidden = false;
  if (kind === 'clase') showPlayerMessage(output, 'Preparando ' + resource.titulo.toLowerCase() + '…');
  else output.textContent = 'Preparando el archivo…';
  button.disabled = true;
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
      video.poster = course.cover;
      video.setAttribute('aria-label', resource.titulo);
      video.addEventListener('error', () => {
        if (video.isConnected) showPlayerMessage(output, 'No pudimos reproducir esta clase. Selecciónala para volver a intentar.');
      });
      video.src = file.href;
      output.replaceChildren(video);
      if (selected && selectedTab() === 'clases') output.scrollIntoView({ block: 'nearest' });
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
      if (kind === 'clase') showPlayerMessage(output, 'No pudimos abrir esta clase. Selecciónala para volver a intentar.');
      else {
        output.textContent = 'No pudimos descargar este archivo. Intenta de nuevo.';
        if (selectedTab() === 'materiales') output.scrollIntoView({ block: 'nearest' });
      }
    }
  } finally {
    clearTimeout(timeout);
    button.disabled = false;
  }
}

function renderMedia(data, user) {
  const hasClasses = data.clases.length > 0;
  const hasMaterials = data.materiales.length > 0;
  byId('class-placeholder').hidden = hasClasses;
  if (hasClasses) {
    const player = byId('course-player');
    player.hidden = false;
    showPlayerMessage(player, 'Selecciona una clase del temario para reproducirla.');
  }
  function rows(resources, kind) {
    return resources.map((resource, index) => {
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.className = 'media-row';
      button.type = 'button';
      const copy = document.createElement('span');
      copy.className = 'media-row-copy';
      copy.textContent = kind === 'clase' && course.modules[index]
        ? resource.titulo + ' · ' + course.modules[index] : resource.titulo;
      button.append(copy);
      if (kind === 'material') {
        const action = document.createElement('span');
        action.className = 'media-row-action';
        action.textContent = 'Descargar';
        button.append(action);
      } else if (index === 0) {
        firstClass = () => openMedia(user, resource, 'clase', button, false);
      }
      button.addEventListener('click', () => openMedia(user, resource, kind, button));
      row.append(button);
      return row;
    });
  }
  if (hasClasses) byId('module-list').replaceChildren(...rows(data.clases, 'clase'));
  byId('materials-placeholder').hidden = hasMaterials;
  byId('material-list').replaceChildren(...rows(data.materiales, 'material'));
  const hasMedia = hasClasses || hasMaterials;
  byId('start-title').textContent = hasMedia ? 'Contenido disponible' : 'Contenido en preparación';
  byId('classroom-welcome').textContent = hasMedia
    ? 'Encuentra las grabaciones y los archivos publicados en las secciones del aula.'
    : 'Tu lugar está reservado. Aquí aparecerán las clases y los materiales cuando se publiquen.';
}

function selectedTab() {
  const key = location.hash.slice(1);
  const allowed = key !== 'regalo' || Boolean(gift);
  return Object.hasOwn(tabs, key) && allowed ? key : 'inicio';
}

function updateLoginLink() {
  const target = new URL('/aula/', location.origin);
  target.searchParams.set('curso', slug);
  if (checkoutId) target.searchParams.set('checkout', checkoutId);
  if (url.searchParams.has('visitaId')) target.searchParams.set('visitaId', url.searchParams.get('visitaId'));
  const tab = selectedTab();
  target.hash = tab === 'regalo' ? 'inicio' : tab;
  emailLogin.href = '/vip-auth.html?' + new URLSearchParams({ redirect: target.pathname + target.search + target.hash });
}

function showAccess(title, description, mode = 'loading') {
  classroom.hidden = true;
  access.hidden = false;
  byId('access-title').textContent = title;
  byId('access-description').textContent = description;
  access.setAttribute('aria-busy', String(mode === 'loading'));
  byId('access-actions').hidden = mode === 'loading';
  byId('access-feedback').hidden = true;
  google.hidden = mode !== 'sign-in' || !firebase;
  emailLogin.hidden = mode !== 'sign-in' && mode !== 'unavailable';
  retry.hidden = !['verify-email', 'no-purchase', 'unavailable', 'retry'].includes(mode);
  retry.textContent = mode === 'verify-email' ? 'Ya verifiqué mi correo' : mode === 'no-purchase' ? 'Comprobar acceso' : 'Reintentar';
  verify.hidden = mode !== 'verify-email';
  changeAccount.hidden = !auth?.currentUser;
}

function showFeedback(message) {
  const output = access.hidden ? byId('classroom-feedback') : byId('access-feedback');
  output.textContent = message;
  output.hidden = false;
}

function toggleAccount(open) {
  accountMenu.hidden = !open;
  account.setAttribute('aria-expanded', String(open));
}

function updateView(focus = false) {
  if (classroom.hidden) return;
  const tab = selectedTab();
  if (tab !== 'clases') byId('course-player').querySelector('video')?.pause();
  if (tab !== 'regalo' && !byId('regalo').hidden) clearGiftResult(giftPrompt());
  toggleAccount(false);
  byId('topbar-title').textContent = tabs[tab];
  for (const view of document.querySelectorAll('.course-view')) view.hidden = view.id !== tab;
  if (tab === 'clases') firstClass?.();
  for (const link of document.querySelectorAll('[data-view]')) {
    if (link.dataset.view === tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (focus) {
    window.scrollTo(0, 0);
    byId(tab).querySelector('h1').focus({ preventScroll: true });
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

function openClassroom(user, confirmedCheckout) {
  const returningCheckout = checkoutId;
  if (url.searchParams.has('checkout')) {
    checkoutId = '';
    url.searchParams.delete('checkout');
    url.hash = location.hash;
    history.replaceState(history.state, '', url);
    updateLoginLink();
  }
  const email = user.email || '';
  byId('account-email').textContent = email;
  byId('account-menu-email').textContent = email;
  account.textContent = (user.displayName?.trim() || email || 'I').slice(0, 1).toUpperCase();
  byId('classroom-feedback').hidden = true;
  access.hidden = true;
  classroom.hidden = false;
  updateView();
  if (returningCheckout && confirmedCheckout === true) {
    const key = 'icadem:compra-celebrada:' + slug;
    const feedback = byId('classroom-feedback');
    feedback.textContent = '¡Pago confirmado! Ya puedes acceder al contenido de tu curso.';
    feedback.hidden = false;
    try {
      if (sessionStorage.getItem(key) === returningCheckout) return;
      sessionStorage.setItem(key, returningCheckout);
    } catch {}
    playConfetti('purchase-celebration', ['#205580', '#7fb8f0', '#ffad45', '#4fc6a1', '#ffffff']);
  }
}

async function checkAccess(user) {
  const revision = ++attempt;
  request?.abort();
  materialRequest?.abort();
  firstClass = undefined;
  clearMedia();
  byId('material-list').replaceChildren();
  byId('material-result').replaceChildren();
  byId('material-result').hidden = true;
  for (const button of byId('module-list').querySelectorAll('button')) button.disabled = true;
  clearGiftResult();
  gift = null;
  giftEntry.hidden = true;
  giftLink.hidden = true;
  giftList.replaceChildren();
  byId('gift-title').textContent = '';
  giftDescription.textContent = '';
  if (!user) {
    showAccess('Entra a tu curso', 'Usa el mismo correo que registraste al pagar tu inscripción.', 'sign-in');
    return;
  }
  showAccess('Verificando tu acceso', 'Estamos comprobando la inscripción de esta cuenta.');
  const controller = new AbortController();
  request = controller;
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const token = await user.getIdToken(true);
    if (revision !== attempt) return;
    const endpoint = new URL(api + slug + '/aula');
    if (checkoutId) endpoint.searchParams.set('checkout', checkoutId);
    if (url.searchParams.has('visitaId')) endpoint.searchParams.set('visitaId', url.searchParams.get('visitaId'));
    const headers = { Authorization: 'Bearer ' + token };
    const response = await fetch(endpoint, {
      headers,
      signal: controller.signal,
      cache: 'no-store',
    });
    const data = await response.json();
    if (revision !== attempt) return;
    if (response.ok && typeof data.curso === 'string' && Array.isArray(data.clases) && Array.isArray(data.materiales)) {
      renderMedia(data, user);
      displayGift(data, user);
      openClassroom(user, data.checkoutConfirmado);
      if (data.regaloPendiente === true && !gift) {
        waitForGift(endpoint, headers, user, revision, controller);
      }
    } else if (response.status === 403 && data.code === 'verificar-correo') {
      showAccess('Verifica tu correo', 'Confirma tu correo para vincular la compra a esta cuenta.', 'verify-email');
    } else if (response.status === 403 && data.code === 'sin-compra') {
      showAccess('Inscripción por confirmar', 'Usa el correo con el que pagaste. Si terminaste el pago, vuelve a comprobar el acceso.', 'no-purchase');
    } else {
      showAccess('No pudimos comprobar tu inscripción', 'Espera un momento y vuelve a intentarlo.', 'retry');
    }
  } catch {
    if (revision === attempt) showAccess('No pudimos comprobar tu inscripción', 'Revisa tu conexión y vuelve a intentarlo.', 'retry');
  } finally {
    clearTimeout(timeout);
  }
}

async function connectAuth() {
  showAccess('Abriendo el aula', 'Verificamos si ya iniciaste sesión.');
  try {
    const [app, sdk] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js'),
    ]);
    const instance = app.getApps()[0] || app.initializeApp({
      apiKey: 'AIzaSyBzPC1wxbzOYutcECtwYBWTTbo76cqrmdA',
      authDomain: 'icadem-vip.firebaseapp.com',
      projectId: 'icadem-vip',
      appId: '1:12508983783:web:b12be6f1fab9bb91fb8d42',
    });
    auth = sdk.getAuth(instance);
    firebase = sdk;
    sdk.onAuthStateChanged(auth, checkAccess);
  } catch {
    showAccess('No pudimos iniciar el aula', 'Revisa tu conexión o inicia sesión con tu cuenta de ICADEM.', 'unavailable');
  }
}

if (!course) {
  showAccess('Elige tu curso', 'Selecciona el aula a la que quieres entrar.', 'choose');
  byId('access-actions').hidden = true;
  byId('course-options').hidden = false;
} else {
  document.title = course.name + ' · Aula ICADEM';
  for (const title of document.querySelectorAll('[data-course-title]')) title.textContent = course.name;
  for (const link of document.querySelectorAll('[data-landing]')) {
    link.href = '/curso-' + slug + '.html';
    if (link.classList.contains('back-link')) link.textContent = 'Volver a la página del curso';
  }
  access.querySelector('.access-course').hidden = false;
  byId('access-cover').hidden = false;
  byId('access-image').src = course.cover;
  byId('course-image').src = course.cover;
  byId('course-instructor').textContent = course.instructor;
  const modules = course.modules.map((title, index) => {
    const item = document.createElement('li');
    const number = document.createElement('span');
    number.className = 'module-number';
    number.textContent = index + 1;
    number.setAttribute('aria-hidden', 'true');
    item.append(number, title);
    return item;
  });
  byId('module-list').replaceChildren(...modules);
  updateLoginLink();

  google.addEventListener('click', async () => {
    google.disabled = true;
    const provider = new firebase.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await firebase.signInWithPopup(auth, provider);
    } catch (error) {
      if (error.code !== 'auth/popup-closed-by-user') {
        showFeedback('No pudimos abrir Google. También puedes ingresar con tu cuenta ICADEM.');
      }
    } finally {
      google.disabled = false;
    }
  });
  retry.addEventListener('click', () => firebase ? checkAccess(auth.currentUser) : connectAuth());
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
        await firebase.signOut(auth);
      } catch {
        showFeedback('No pudimos cerrar tu sesión. Intenta de nuevo.');
      } finally {
        button.disabled = false;
      }
    });
  }
  account.addEventListener('click', () => toggleAccount(accountMenu.hidden));
  document.addEventListener('pointerdown', event => {
    if (!accountMenu.contains(event.target) && !account.contains(event.target)) toggleAccount(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !accountMenu.hidden) {
      toggleAccount(false);
      account.focus();
    }
  });
  window.addEventListener('hashchange', () => {
    updateLoginLink();
    updateView(true);
  });
  for (const tab of giftTabs) tab.addEventListener('click', () => showGiftItems(tab.dataset.giftKind));
  connectAuth();
}
