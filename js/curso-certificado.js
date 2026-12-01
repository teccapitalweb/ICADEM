const certificate = document.querySelector('#certificado');
const preview = document.querySelector('[data-certificate-open]');

preview?.addEventListener('click', () => {
  certificate?.showModal();
});
