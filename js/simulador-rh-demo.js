import { seguirDemo } from './demo-actividad.js';

const dialogo = document.querySelector('#rh-simulador-demo');
const abrir = document.querySelector('[data-rh-probar]');
const contenedor = dialogo.querySelector('[data-rh-demo-contenedor]');
let desmontar;
let cerrarMedicion;
let peticion = 0;
let overflow;

async function cargar() {
  const intento = ++peticion;
  contenedor.textContent = 'Preparando la herramienta…';
  try {
    const { montarSimuladorRH } = await import('./simulador-rh.js?v=4');
    if (!dialogo.open || intento !== peticion) return;
    desmontar = montarSimuladorRH(contenedor, { demo: true });
    cerrarMedicion = seguirDemo(contenedor, 'rh', 'button[data-rh-ejemplo]');
  } catch {
    if (!dialogo.open || intento !== peticion) return;
    contenedor.textContent = 'No pudimos cargar la herramienta. ';
    const reintentar = document.createElement('button');
    reintentar.type = 'button';
    reintentar.textContent = 'Reintentar';
    reintentar.addEventListener('click', cargar, { once: true });
    contenedor.append(reintentar);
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
dialogo.querySelector('[data-rh-volver]').addEventListener('click', () => regresar('herramienta'));
dialogo.addEventListener('click', evento => {
  const destino = evento.target.closest('[data-rh-destino]')?.dataset.rhDestino;
  if (!destino) return;
  evento.preventDefault();
  regresar(destino);
});
dialogo.addEventListener('close', () => {
  peticion++;
  cerrarMedicion?.();
  cerrarMedicion = undefined;
  desmontar?.();
  desmontar = undefined;
  document.body.style.overflow = overflow;
});
abrir.disabled = false;
