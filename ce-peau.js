/* La peau « rack » : la machine suit le mode Gris / Noir du site (localStorage ce-noir, changé par l'écrin).
   À charger dans le <head> ; prévient la machine par l'événement « ce-peau » sur window. */
(function () {
  var r = document.documentElement;
  function read() { try { return localStorage.getItem('ce-noir') === '1'; } catch (e) { return false; } }
  function set(n) { if (r.classList.contains('noir') === n) return; r.classList.toggle('noir', n); window.dispatchEvent(new Event('ce-peau')); }
  if (read()) r.classList.add('noir');
  addEventListener('storage', function (e) { if (e.key === 'ce-noir' || e.key === null) set(read()); });
})();
/* La barre « Sounds × » des listes de sons : data-fermer="<sélecteur du bouton qui ouvre>" sur la liste (cachée par hidden ou montrée
   par la classe on). Elle reste en haut quand la liste défile, survit aux listes redessinées, et Échap ferme aussi. */
document.addEventListener('DOMContentLoaded', function () {
  document.querySelectorAll('[data-fermer]').forEach(function (l) {
    var x = document.createElement('div');
    x.className = 'ce-x'; x.innerHTML = '<b>Sounds</b><button type="button" aria-label="Close the sounds">×</button>';
    function put() { if (l.firstChild !== x) l.prepend(x); }
    function close() { if (l.classList.contains('on')) l.classList.remove('on'); else l.hidden = true; var b = document.querySelector(l.dataset.fermer); if (b) b.focus({ preventScroll: true }); }
    var p = getComputedStyle(l).paddingTop; if (parseFloat(p)) { x.style.top = x.style.marginTop = '-' + p; x.style.paddingTop = p; } // couvre aussi la marge de la liste
    put(); new MutationObserver(put).observe(l, { childList: true });
    x.lastChild.addEventListener('click', function (e) { e.stopPropagation(); close(); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape' && l.getClientRects().length) { e.stopPropagation(); close(); } }, true);
  });
});
