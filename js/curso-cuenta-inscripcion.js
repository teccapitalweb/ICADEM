const hoursByVisit = [12, 10, 8, 6, 4, 2];
const timers = [...document.querySelectorAll('[data-enrollment-timer]')].map(timer => ({
  element: timer,
  active: timer.querySelector('[data-enrollment-active]'),
  expired: timer.querySelector('[data-enrollment-expired]'),
  digits: [...timer.querySelectorAll('[data-enrollment-unit]')],
}));

function getSession() {
  const slug = document.documentElement.dataset.courseSlug || location.pathname.replace(/\.html$/, '').split('/').pop();
  const key = 'icadem:inscripcion:' + slug;
  const sessionKey = key + ':sesion';
  const visitsKey = key + ':visitas';
  const now = Date.now();
  let saved;
  try { saved = JSON.parse(sessionStorage.getItem(sessionKey)); } catch {}
  if (Number.isSafeInteger(saved?.visit) && saved.visit >= 1 && Number.isFinite(saved.started)) return saved;

  let visit = 1;
  try {
    const previous = Number(localStorage.getItem(visitsKey));
    if (Number.isSafeInteger(previous) && previous > 0) visit = Math.min(previous + 1, hoursByVisit.length + 1);
  } catch {}
  const session = { visit, started: now };
  try {
    sessionStorage.setItem(sessionKey, JSON.stringify(session));
  } catch {
    return { visit: 1, started: now };
  }
  try { localStorage.setItem(visitsKey, String(visit)); } catch {}
  return session;
}

if (timers.length) {
  const { visit, started } = getSession();
  const duration = (hoursByVisit[visit - 1] || 0) * 3600;
  let tickTimeout;

  function render() {
    clearTimeout(tickTimeout);
    const remaining = Math.max(0, Math.min(duration, Math.ceil((started + duration * 1000 - Date.now()) / 1000)));
    const values = [Math.floor(remaining / 3600), Math.floor(remaining / 60) % 60, remaining % 60];
    for (const timer of timers) {
      timer.active.hidden = remaining === 0;
      timer.expired.hidden = remaining > 0;
      if (remaining > 0) {
        timer.digits.forEach((digit, index) => { digit.textContent = String(values[index]).padStart(2, '0'); });
      }
      timer.element.hidden = false;
    }
    if (remaining > 0) tickTimeout = setTimeout(render, 1000);
  }

  render();
  window.addEventListener('pageshow', render);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
}
