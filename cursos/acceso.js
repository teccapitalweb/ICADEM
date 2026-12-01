const adminEmail = 'teccapitalweb@gmail.com';
const worker = 'https://tec-capital-cursos.teccapitalweb.workers.dev';
const button = document.getElementById('google');
const status = document.getElementById('status');

function showError(message) {
  status.textContent = message;
  status.hidden = false;
}

function sendCredential(credential) {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = `${worker}/auth/icadem`;
  const input = document.createElement('input');
  input.type = 'hidden';
  input.name = 'credential';
  input.value = credential;
  form.append(input);
  document.body.append(form);
  form.submit();
}

async function prepareGoogle() {
  try {
    const [{ initializeApp }, firebase] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js'),
    ]);
    const app = initializeApp({
      apiKey: 'AIzaSyBzPC1wxbzOYutcECtwYBWTTbo76cqrmdA',
      authDomain: 'icadem-vip.firebaseapp.com',
      projectId: 'icadem-vip',
      appId: '1:12508983783:web:b12be6f1fab9bb91fb8d42',
    }, 'tec-capital-cursos');
    const auth = firebase.initializeAuth(app, {
      persistence: firebase.inMemoryPersistence,
      popupRedirectResolver: firebase.browserPopupRedirectResolver,
    });
    const provider = new firebase.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account', login_hint: adminEmail });
    button.disabled = false;

    button.addEventListener('click', async () => {
      status.hidden = true;
      button.disabled = true;
      try {
        const { user } = await firebase.signInWithPopup(auth, provider);
        if (user.email !== adminEmail || !user.emailVerified) {
          await firebase.signOut(auth);
          showError('Elige la cuenta de Google que administra este panel.');
          return;
        }
        sendCredential(await user.getIdToken());
      } catch (error) {
        showError(error.code === 'auth/popup-blocked'
          ? 'Permite la ventana emergente de Google y vuelve a intentarlo.'
          : 'No se completó el inicio con Google. Intenta de nuevo o usa tu contraseña.');
      } finally {
        button.disabled = false;
      }
    });
  } catch {
    showError('Google no pudo cargarse. Puedes entrar con tu correo y contraseña.');
  }
}

prepareGoogle();
