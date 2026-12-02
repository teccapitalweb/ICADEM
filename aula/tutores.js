export const tutores = Object.freeze({
  'administra-tu-tienda-de-abarrotes': {
    nombre: 'Tendero IA', avatar: 'tendero-ia', tema: 'tienda',
    saludo: 'Practica cómo poner precios, cuidar tu inventario y saber qué pasa con el efectivo de tu tienda.',
    preguntas: ['¿Cuál es la diferencia entre margen y ganancia?', 'Si compro en $80 y quiero 25% de margen, ¿en cuánto vendo?', '¿Cómo encuentro pérdidas si vendo bien, pero el efectivo no alcanza?'],
  },
  'auxiliar-de-recursos-humanos': {
    nombre: 'Mentora RH', avatar: 'mentora-rh', tema: 'rh',
    saludo: 'Repasa entrevistas, prestaciones y nómina con ejercicios. Usa datos ficticios para practicar casos de Recursos Humanos.',
    preguntas: ['¿Cuál es la diferencia entre finiquito y liquidación?', '¿Cómo calculo el aguinaldo proporcional?', '¿Cómo reviso un caso de baja con vacaciones, prima e ISR?'],
  },
  'practico-de-auxiliar-contable': {
    nombre: 'Conta IA', avatar: 'conta-ia', tema: 'contable',
    saludo: 'Practica cómo registrar operaciones, detectar diferencias y explicar de dónde sale cada saldo.',
    preguntas: ['¿Qué son el cargo y el abono?', '¿Cómo registro una venta a crédito y su costo?', '¿Cómo concilio un saldo con depósitos en tránsito y comisiones?'],
  },
});

const niveles = ['Básico', 'Intermedio', 'Avanzado'];
const limiteTexto = 1800;
const fuentesPublicas = new Set(['www.diputados.gob.mx', 'www.inegi.org.mx', 'www.sat.gob.mx', 'www.gob.mx']);
const avatarURL = perfil => '/assets/tutores/' + perfil.avatar + '.png';

function elemento(etiqueta, texto, clase) {
  const n = document.createElement(etiqueta);
  if (clase) n.className = clase;
  if (texto != null) n.textContent = texto;
  return n;
}

function respuestaLegible(contenedor, texto) {
  for (const bloque of texto.trim().split(/\r?\n\s*\r?\n/)) {
    const parrafo = elemento('p', null, 'tutor__texto');
    // Formato básico con nodos de texto. La respuesta nunca se interpreta como HTML.
    for (const [i, parte] of bloque.split(/\*\*([^*\n]+)\*\*/g).entries()) {
      parrafo.append(i % 2 ? elemento('strong', parte) : document.createTextNode(parte));
    }
    contenedor.append(parrafo);
  }
}

export function abrirTutor(seccion, perfil, solicitar) {
  const eventos = new AbortController();
  const mostrar = selector => seccion.querySelector(selector);
  const titulo = mostrar('#tutor-title');
  const imagen = mostrar('[data-tutor-avatar]');
  const log = mostrar('[data-tutor-log]');
  const intro = mostrar('[data-tutor-intro]');
  const form = mostrar('[data-tutor-form]');
  const pregunta = mostrar('#tutor-pregunta');
  const enviar = mostrar('[data-tutor-enviar]');
  const reiniciar = mostrar('[data-tutor-reiniciar]');
  const estado = mostrar('[data-tutor-estado]');
  const contador = mostrar('[data-tutor-contador]');
  const sugerencias = mostrar('[data-tutor-sugerencias]');
  let mensajes = [];
  let peticion;
  seccion.dataset.temaTutor = perfil.tema;
  titulo.textContent = perfil.nombre;
  mostrar('[data-tutor-saludo]').textContent = perfil.saludo;
  imagen.src = avatarURL(perfil);
  pregunta.maxLength = limiteTexto;

  const al = (el, evento, fn) => el.addEventListener(evento, fn, { signal: eventos.signal });
  const informar = texto => { estado.textContent = texto; };
  function actualizar() {
    enviar.disabled = Boolean(peticion || !pregunta.value.trim() || pregunta.value.length > limiteTexto);
    reiniciar.hidden = !mensajes.length && !peticion;
    contador.textContent = pregunta.value.length + ' / ' + limiteTexto;
  }
  function agregar(rol, texto, resultado) {
    const bloque = elemento('article', null, 'tutor__mensaje tutor__mensaje--' + rol);
    const nombre = rol === 'usuario' ? 'Tú' : perfil.nombre;
    bloque.append(elemento('h2', nombre, 'tutor__autor'));
    respuestaLegible(bloque, texto);
    if (resultado && Array.isArray(resultado.fuentes)) {
      const referencias = resultado.fuentes.filter(f => typeof f?.titulo === 'string' && f.titulo.trim()).slice(0, 5);
      if (referencias.length) {
        const detalle = elemento('details', null, 'tutor__fuentes');
        const lista = elemento('ul');
        for (const referencia of referencias) {
          let url;
          try { url = new URL(referencia.url); } catch {}
          const item = elemento('li');
          if (url?.protocol === 'https:' && !url.username && !url.password && fuentesPublicas.has(url.hostname)) {
            const enlace = elemento('a', referencia.titulo);
            enlace.href = url.href;
            enlace.target = '_blank';
            enlace.rel = 'noopener noreferrer';
            item.append(enlace);
          } else {
            item.textContent = referencia.titulo;
          }
          lista.append(item);
        }
        detalle.append(elemento('summary', 'Material de referencia'), lista);
        bloque.append(detalle);
      }
    }
    log.append(bloque);
    log.scrollTop = log.scrollHeight;
    return bloque;
  }

  async function consultar(texto) {
    const mensaje = texto.trim();
    if (!mensaje || peticion) return;
    if (mensaje.length > limiteTexto) {
      informar('Reduce la pregunta a ' + limiteTexto + ' caracteres o envíala en partes.');
      return;
    }
    const actual = new AbortController();
    peticion = actual;
    const historial = mensajes.slice(-8).map(({ rol, texto }) => ({ rol, texto: texto.slice(0, limiteTexto) }));
    pregunta.value = '';
    intro.hidden = true;
    log.hidden = false;
    const temporal = agregar('usuario', mensaje);
    actualizar();
    informar(perfil.nombre + ' está preparando una respuesta…');
    const timeout = setTimeout(() => actual.abort('timeout'), 38000);
    try {
      const respuesta = await solicitar({ mensaje, historial }, actual.signal);
      if (peticion !== actual || eventos.signal.aborted) return;
      if (typeof respuesta?.respuesta !== 'string' || !respuesta.respuesta.trim()) throw new Error('Respuesta vacía');
      const texto = respuesta.respuesta.trim();
      mensajes = [...mensajes, { rol: 'usuario', texto: mensaje }, { rol: 'asistente', texto }].slice(-16);
      agregar('asistente', texto, respuesta);
      while (log.children.length > mensajes.length) log.firstElementChild.remove();
      informar(respuesta.modo === 'guia' ? 'Guía del curso' : '');
    } catch (e) {
      if (peticion !== actual || eventos.signal.aborted) return;
      temporal.remove();
      if (!pregunta.value) pregunta.value = mensaje;
      if (!mensajes.length) { intro.hidden = false; log.hidden = true; }
      informar(e.status === 429 ? 'Has hecho varias consultas. Prueba de nuevo en unos minutos.' :
        [401, 403].includes(e.status) ? 'Vuelve a entrar al aula para comprobar tu acceso al tutor.' :
          'No se pudo responder. Tu pregunta sigue en el cuadro para que puedas reintentar.');
    } finally {
      clearTimeout(timeout);
      if (peticion === actual) { peticion = undefined; actualizar(); }
    }
  }

  for (const [i, texto] of perfil.preguntas.entries()) {
    const b = elemento('button', null, 'tutor__sugerencia');
    b.type = 'button';
    b.append(elemento('span', niveles[i], 'tutor__nivel'), elemento('span', texto));
    al(b, 'click', () => { consultar(texto); pregunta.focus(); });
    sugerencias.append(b);
  }
  al(form, 'submit', e => { e.preventDefault(); consultar(pregunta.value); });
  al(pregunta, 'input', actualizar);
  al(pregunta, 'paste', e => {
    const texto = e.clipboardData?.getData('text/plain');
    const seleccionado = pregunta.selectionEnd - pregunta.selectionStart;
    if (texto && pregunta.value.length - seleccionado + texto.length > limiteTexto) {
      e.preventDefault();
      informar('El texto pegado supera ' + limiteTexto + ' caracteres. Envíalo en partes para conservarlo completo.');
    }
  });
  al(pregunta, 'keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      consultar(pregunta.value);
    }
  });
  al(reiniciar, 'click', () => {
    peticion?.abort();
    peticion = undefined;
    mensajes = [];
    log.replaceChildren();
    log.hidden = true;
    intro.hidden = false;
    pregunta.value = '';
    informar('');
    actualizar();
    pregunta.focus();
  });
  actualizar();
  return () => {
    eventos.abort();
    peticion?.abort();
    peticion = undefined;
    mensajes = [];
    imagen.removeAttribute('src');
    pregunta.value = '';
    informar('');
    log.replaceChildren();
    sugerencias.replaceChildren();
    log.hidden = true;
    intro.hidden = false;
    actualizar();
  };
}
