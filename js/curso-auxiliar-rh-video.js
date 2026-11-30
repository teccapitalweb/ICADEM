const player = document.querySelector('#rh-promo-player');
const source = player?.dataset.videoSource;

if (source) {
  const figure = player.closest('figure');
  const cover = figure.querySelector('[data-promo-cover]');
  const caption = figure.querySelector('[data-promo-caption]');
  const sound = figure.querySelector('[data-promo-sound]');
  const updateSound = () => { sound.hidden = player.hidden || (!player.muted && player.volume > 0); };

  player.addEventListener('volumechange', updateSound);
  player.addEventListener('error', () => {
    player.hidden = true;
    cover.hidden = false;
    caption.hidden = false;
    figure.querySelector('[data-promo-error]').hidden = false;
    updateSound();
  });
  sound.addEventListener('click', () => {
    if (!player.volume) player.volume = 1;
    player.muted = false;
    player.focus({ preventScroll: true });
    player.play().catch(() => {});
    updateSound();
  });

  player.autoplay = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  player.muted = true;
  player.hidden = false;
  cover.hidden = true;
  caption.hidden = true;
  updateSound();
  player.src = source;
}
