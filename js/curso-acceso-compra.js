const stripeSession = /^cs_(test|live)_[a-zA-Z0-9]{10,150}$/;
const proofFormat = /^[A-Za-z0-9_-]{43}$/;
const attempts = new Map();

export function purchaseCheckoutId(value) {
  return typeof value === 'string' && stripeSession.test(value) ? value : '';
}

function storageKey(slug, checkout) {
  return 'icadem:curso:' + slug + ':prueba:' + checkout;
}

export function checkoutProof(slug, attempt) {
  const existing = attempts.get(slug);
  if (existing?.attempt === attempt) return existing.proof;
  const proof = (async () => {
    const random = crypto.getRandomValues(new Uint8Array(32));
    const pruebaAula = btoa(String.fromCharCode(...random)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pruebaAula));
    const pruebaAulaHash = [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    return { pruebaAula, pruebaAulaHash };
  })().catch(() => ({}));
  attempts.set(slug, { attempt, proof });
  return proof;
}

export function rememberPurchaseProof(slug, checkout, proof) {
  if (!purchaseCheckoutId(checkout) || !proofFormat.test(proof || '')) return;
  try {
    sessionStorage.setItem(storageKey(slug, checkout), proof);
  } catch {}
}

export function readPurchaseProof(slug, checkout) {
  if (!purchaseCheckoutId(checkout)) return '';
  try {
    const proof = sessionStorage.getItem(storageKey(slug, checkout));
    return proofFormat.test(proof || '') ? proof : '';
  } catch {
    return '';
  }
}

export function forgetPurchaseProof(slug, checkout) {
  if (!purchaseCheckoutId(checkout)) return;
  try {
    sessionStorage.removeItem(storageKey(slug, checkout));
  } catch {}
}
