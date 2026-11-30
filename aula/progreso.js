export function createProgress({ slug, user, endpoint, ids, initial, onChange }) {
  const storageKey = user.uid ? 'icadem:aula:avance:' + user.uid + ':' + slug : '';
  const allowed = new Set(ids);
  const state = { clases: Object.create(null), ultimaClaseId: '', ultimaActualizacion: 0 };
  let stopped = false;

  function merge(progress) {
    if (!progress || typeof progress !== 'object') return;
    for (const id of allowed) {
      const item = progress.clases?.[id];
      if (!Number.isFinite(item?.posicion) || item.posicion < 0 ||
          !Number.isFinite(item.actualizado) || item.actualizado < 0) continue;
      const previous = state.clases[id];
      const latest = !previous || item.actualizado >= previous.actualizado ? item : previous;
      state.clases[id] = {
        posicion: latest.posicion, actualizado: latest.actualizado,
        completada: item.completada === true || previous?.completada === true,
      };
    }
    if (allowed.has(progress.ultimaClaseId) && Number.isFinite(progress.ultimaActualizacion) &&
        progress.ultimaActualizacion >= state.ultimaActualizacion) {
      state.ultimaClaseId = progress.ultimaClaseId;
      state.ultimaActualizacion = progress.ultimaActualizacion;
    }
  }

  function writeLocal() {
    if (!storageKey) return;
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch {}
  }

  async function sync(claseId, item) {
    try {
      const token = await user.getIdToken();
      const response = await fetch(endpoint, {
        method: 'POST', keepalive: true, cache: 'no-store',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ claseId, ...item }),
      });
      if (!response.ok || stopped) return;
      const data = await response.json();
      if (stopped) return;
      merge(data.progreso);
      writeLocal();
      onChange();
    } catch { /* El progreso local se vuelve a sincronizar al entrar. */ }
  }

  merge(initial);
  if (storageKey) {
    try { merge(JSON.parse(localStorage.getItem(storageKey))); } catch {}
  }
  writeLocal();
  for (const [id, item] of Object.entries(state.clases)) {
    const remote = initial?.clases?.[id];
    if (!remote || item.actualizado > remote.actualizado || (item.completada && !remote.completada)) sync(id, item);
  }

  return {
    state,
    record(id, position, { complete = false, select = false } = {}) {
      if (stopped || !allowed.has(id)) return;
      const previous = state.clases[id];
      const posicion = Math.min(14400, Math.max(0, Math.round(position || 0)));
      const completada = complete || previous?.completada === true;
      if (previous && Math.abs(previous.posicion - posicion) < 2 && previous.completada === completada &&
          (!select || state.ultimaClaseId === id)) return;
      const actualizado = Math.max(Date.now(), state.ultimaActualizacion + 1);
      const item = { posicion, completada, actualizado };
      merge({ clases: { [id]: item }, ultimaClaseId: id, ultimaActualizacion: actualizado });
      writeLocal();
      onChange();
      sync(id, item);
    },
    close() { stopped = true; },
  };
}
