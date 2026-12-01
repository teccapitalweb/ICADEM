import { purchaseCheckoutId } from './curso-acceso-compra.js?v=1';

export async function connectClassroomAuth() {
  const [app, sdk] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js'),
  ]);
  const appName = 'icadem-cursos-individuales';
  const instance = app.getApps().find(item => item.name === appName) || app.initializeApp({
    apiKey: 'AIzaSyBzPC1wxbzOYutcECtwYBWTTbo76cqrmdA',
    authDomain: 'icadem-vip.firebaseapp.com',
    projectId: 'icadem-vip',
    appId: '1:12508983783:web:b12be6f1fab9bb91fb8d42',
  }, appName);
  return { auth: sdk.getAuth(instance), sdk };
}

export function purchaseSessionKey(slug) {
  return 'icadem:aula:sesion-compra:' + slug;
}

export function validPurchaseSession(session) {
  if (!session || !purchaseCheckoutId(session.checkout) || typeof session.token !== 'string' ||
      typeof session.venceEn !== 'string' || !(Date.parse(session.venceEn) > Date.now())) return false;
  const prefix = 'icadem_aula_v1.' + session.checkout + '.';
  return session.token.startsWith(prefix) && /^[A-Za-z0-9_-]{43}$/.test(session.token.slice(prefix.length));
}

export function storedPurchaseSession(slug, checkoutId = '') {
  const key = purchaseSessionKey(slug);
  for (const storageName of ['localStorage', 'sessionStorage']) {
    try {
      const storage = window[storageName];
      const raw = storage.getItem(key);
      if (!raw) continue;
      const session = JSON.parse(raw);
      if (!validPurchaseSession(session)) storage.removeItem(key);
      else if (!checkoutId || session.checkout === checkoutId) return session;
    } catch {}
  }
}
