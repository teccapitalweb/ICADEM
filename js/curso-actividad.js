export function trackCourseActivity(api, context) {
  const events = new Map();

  function flush(event, clock) {
    const elapsed = clock.elapsed + (clock.started === null ? 0 : performance.now() - clock.started);
    const segundos = Math.min(14400, Math.floor(elapsed / 1000));
    const completo = event === 'video' && clock.completed === true && segundos > 0;
    if (segundos === clock.sent && completo === clock.sentCompletion) return;
    clock.sent = segundos;
    clock.sentCompletion = completo;
    const retry = () => {
      if (clock.sent === segundos && clock.sentCompletion === completo) clock.sent = undefined;
    };
    fetch(api + '/actividad', {
      method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...context, evento: event, segundos,
        ...(event === 'video' ? { mideCompleto: true, completo } : {}) }),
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

  function trackVideo(video) {
    video.addEventListener('playing', () => start('video'));
    const complete = () => {
      const clock = events.get('video');
      const { duration, played } = video;
      if (!clock?.active || document.hidden || video.seeking || clock.completed || !Number.isFinite(duration) || duration <= 0) return;
      let watched = 0;
      for (let i = 0; i < played.length; i++) watched += played.end(i) - played.start(i);
      if (watched < duration * .98) return;
      clock.completed = true;
      flush('video', clock);
    };
    video.addEventListener('timeupdate', complete);
    video.addEventListener('ended', complete);
    for (const event of ['pause', 'ended', 'waiting', 'error']) video.addEventListener(event, () => stop('video'));
    if (!video.paused && video.readyState >= 3) start('video');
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
  return { start, stop, trackVideo };
}
