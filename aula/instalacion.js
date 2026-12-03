const postponeFor = 7 * 24 * 60 * 60 * 1000;

function isIosSafari() {
  const { platform, maxTouchPoints, userAgent } = navigator;
  const isIos = /\b(?:iPhone|iPad|iPod)\b/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
  return isIos && /\bVersion\/[^ ]+.*\bSafari\//.test(userAgent);
}

export function createClassroomInstall(slug) {
  const card = document.getElementById('classroom-install');
  const accountAction = document.getElementById('account-install');
  const installAction = document.getElementById('install-classroom');
  const guide = document.getElementById('classroom-install-guide');
  const iosGuide = document.getElementById('install-guide-ios');
  const browserGuide = document.getElementById('install-guide-browser');
  const standalone = matchMedia('(display-mode: standalone)');
  const ios = isSecureContext && isIosSafari();
  const android = isSecureContext && /\bAndroid\b/.test(navigator.userAgent);
  const postponeKey = 'icadem:aula:posponer-instalacion:' + slug;
  const manifest = document.createElement('link');
  manifest.rel = 'manifest';
  manifest.href = '/aula/manifests/' + slug + '.webmanifest';

  let verified = false;
  let installed = false;
  let installOffer;
  let nativeAvailable = false;
  let postponedUntil = 0;
  try { postponedUntil = Number(localStorage.getItem(postponeKey)) || 0; } catch {}

  function update() {
    const available = verified && !installed && !standalone.matches && navigator.standalone !== true;
    accountAction.hidden = !available || !(ios || android || nativeAvailable);
    card.hidden = !available || !(ios || installOffer) || postponedUntil > Date.now();
    if (!available && guide.open) guide.close();
  }

  function postpone() {
    postponedUntil = Date.now() + postponeFor;
    try { localStorage.setItem(postponeKey, String(postponedUntil)); } catch {}
    update();
  }

  async function install() {
    if (accountAction.hidden) return;
    const offer = installOffer;
    if (!offer) {
      iosGuide.hidden = !ios;
      browserGuide.hidden = ios;
      guide.showModal();
      return;
    }
    installOffer = undefined;
    try {
      const choice = (await offer.prompt()) ?? await offer.userChoice;
      if (choice?.outcome === 'accepted') installed = true;
    } catch {
      if (!accountAction.hidden) {
        iosGuide.hidden = true;
        browserGuide.hidden = false;
        guide.showModal();
      }
    }
    postpone();
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    nativeAvailable = true;
    installOffer = event;
    update();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    installOffer = undefined;
    update();
  });
  standalone.addEventListener?.('change', update);
  installAction.addEventListener('click', install);
  accountAction.addEventListener('click', install);
  document.getElementById('postpone-classroom-install').addEventListener('click', postpone);
  return {
    setVerified(value) {
      if (!value && verified) {
        manifest.remove();
        installOffer = undefined;
        nativeAvailable = false;
      }
      verified = value;
      if (verified && !manifest.isConnected) document.head.append(manifest);
      update();
    },
  };
}
