export async function conGuardadoLocal(clave, guardar) {
  const locks = globalThis.navigator?.locks;
  if (!locks?.request) return guardar();

  let ejecutado = false;
  try {
    return await locks.request(clave, () => {
      ejecutado = true;
      return guardar();
    });
  } catch (error) {
    if (ejecutado) throw error;
    // Algunos navegadores restringen los bloqueos aunque tengan la API.
    return guardar();
  }
}
