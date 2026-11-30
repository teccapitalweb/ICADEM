export function giftAcceptance(key) {
  let acceptedUntil;
  try { acceptedUntil = localStorage.getItem(key); } catch {}
  return {
    matches: expires => Number.isFinite(expires) && acceptedUntil === String(expires),
    save(expires) {
      acceptedUntil = String(expires);
      try { localStorage.setItem(key, acceptedUntil); } catch {}
    },
  };
}

export function celebrateGift(button, colors) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  button.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
  playConfetti('gift-celebration', colors);
}

export function playConfetti(id, colors) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.getElementById(id)) return;

  const canvas = document.createElement('canvas');
  const paint = canvas.getContext('2d');
  if (!paint) return;
  canvas.id = id;
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed', inset: '0', zIndex: '2147483646',
    width: '100%', height: '100%', pointerEvents: 'none',
  });
  const scale = Math.min(devicePixelRatio || 1, 2);
  const width = innerWidth;
  const height = innerHeight;
  canvas.width = width * scale;
  canvas.height = height * scale;
  paint.scale(scale, scale);
  document.body.append(canvas);

  const pieces = Array.from({ length: 150 }, (_, index) => ({
    x: Math.random() * width,
    y: -Math.random() * height * .7,
    drift: (Math.random() - .5) * 220,
    fall: height * (.22 + Math.random() * .4),
    spin: (Math.random() - .5) * 15,
    angle: Math.random() * Math.PI * 2,
    size: 5 + Math.random() * 7,
    color: colors[index % colors.length],
  }));
  const start = performance.now();
  function frame(now) {
    const time = (now - start) / 1000;
    if (time >= 4.5) {
      canvas.remove();
      return;
    }
    paint.clearRect(0, 0, width, height);
    paint.globalAlpha = Math.min(1, (4.5 - time) / .9);
    for (const piece of pieces) {
      paint.save();
      paint.translate(piece.x + piece.drift * time, piece.y + piece.fall * time + 20 * time * time);
      paint.rotate(piece.angle + piece.spin * time);
      paint.fillStyle = piece.color;
      paint.fillRect(-piece.size / 2, 0, piece.size, piece.size * .72);
      paint.restore();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
