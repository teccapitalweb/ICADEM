const dialogo = document.querySelector('#mesa-contable-demo');
const abrir = document.querySelector('[data-mc-probar]');
const contenedor = dialogo.querySelector('[data-mc-demo-contenedor]');
let desmontar;
let peticion = 0;
let overflow;

async function cargar() {
  const intento = ++peticion;
  contenedor.textContent = 'Preparando la Mesa Contable…';
  try {
    const { montarMesaContable } = await import('./mesa-contable.js?v=1');
    if (dialogo.open && intento === peticion) desmontar = montarMesaContable(contenedor, { demo: true });
  } catch {
    if (!dialogo.open || intento !== peticion) return;
    const reintentar = document.createElement('button');
    reintentar.type = 'button';
    reintentar.textContent = 'Reintentar';
    reintentar.addEventListener('click', cargar, { once: true });
    contenedor.replaceChildren('No pudimos cargar la Mesa Contable. ', reintentar);
  }
}

function regresar(destino) {
  dialogo.close();
  location.hash = destino;
  document.getElementById(destino)?.scrollIntoView({ block: 'start' });
}

abrir.addEventListener('click', () => {
  if (dialogo.open) return;
  dialogo.showModal();
  dialogo.scrollTop = 0;
  overflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  cargar();
});
dialogo.querySelector('[data-mc-volver]').addEventListener('click', () => regresar('herramienta'));
dialogo.addEventListener('click', evento => {
  const destino = evento.target.closest('[data-mc-destino]')?.dataset.mcDestino;
  if (!destino) return;
  evento.preventDefault();
  regresar(destino);
});
dialogo.addEventListener('close', () => {
  peticion++;
  desmontar?.();
  desmontar = undefined;
  document.body.style.overflow = overflow;
});
abrir.disabled = false;
