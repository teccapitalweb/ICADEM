export function trackCourseActivity(api, context) {
  const events = new Map();

  function flush(event, clock) {
    const elapsed = clock.elapsed + (clock.started === null ? 0 : performance.now() - clock.started);
    const segundos = Math.min(14400, Math.floor(elapsed / 1000));
    if (segundos === clock.sent) return;
    clock.sent = segundos;
    const retry = () => { if (clock.sent === segundos) clock.sent = undefined; };
    fetch(api + '/actividad', {
      method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...context, evento: event, segundos }),
    }).then(response => { if (!response.ok) retry(); }).catch(retry);
  }

  function start(event) {
    if (!events.has(event)) events.set(event, { elapsed: 0, started: null, active: true });
    const clock = events.get(event);
    clock.active = true;
    if (!document.hidden && clock.started === null) clock.started = performance.now();
    flush(event, clock);
  }

  function stop(event, resume = false) {
    const clock = events.get(event);
    if (!clock) return;
    if (clock.started !== null) clock.elapsed += performance.now() - clock.started;
    clock.started = null;
    clock.active = resume;
    flush(event, clock);
  }

  document.addEventListener('visibilitychange', () => {
    for (const [event, clock] of events) {
      if (!clock.active) continue;
      if (document.hidden) stop(event, true);
      else start(event);
    }
  });
  window.addEventListener('pagehide', () => {
    for (const [event, clock] of events) flush(event, clock);
  });
  start('visita');
  return { start, stop };
}
