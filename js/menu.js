/* Menú para teléfonos y tabletas */
(function () {
  var barra = document.querySelector('.w-nav');
  if (!barra) return;
  var boton = barra.querySelector('.w-nav-button');
  var menu = barra.querySelector('.w-nav-menu');
  if (!boton || !menu) return;
  var raiz = document.documentElement;

  function abierto() { return barra.classList.contains('menu-abierto'); }

  function poner(abrir) {
    barra.classList.toggle('menu-abierto', abrir);
    raiz.classList.toggle('sin-desplazar', abrir);
    boton.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    boton.setAttribute('aria-label', abrir ? 'Cerrar menú' : 'Abrir menú');
  }

  boton.addEventListener('click', function () { poner(!abierto()); });
  boton.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); poner(!abierto()); }
  });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) poner(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && abierto()) { poner(false); boton.focus(); }
  });
  barra.addEventListener('focusout', function (e) {
    if (abierto() && e.relatedTarget && !barra.contains(e.relatedTarget)) poner(false);
  });

  /* Al girar el teléfono o agrandar la ventana, el menú normal vuelve a verse */
  var ancho = window.matchMedia('(min-width: 992px)');
  var alCambiar = function (e) { if (e.matches) poner(false); };
  if (ancho.addEventListener) ancho.addEventListener('change', alCambiar);
  else ancho.addListener(alCambiar);

  /* Al volver con el botón "atrás", la página no debe aparecer con el menú abierto */
  window.addEventListener('pageshow', function (e) { if (e.persisted) poner(false); });
})();
