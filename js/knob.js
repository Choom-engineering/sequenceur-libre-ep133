// Potards rotatifs : chaque .knob pilote le curseur caché qu'il contient.
// Glisser vers le haut ou le bas, molette, ou flèches du clavier. Double-clic : 64.
export function initKnobs(root = document) {
  for (const k of root.querySelectorAll('.knob')) {
    const inp = k.querySelector('input'), min = +inp.min, max = +inp.max;
    const set = v => { v = Math.max(min, Math.min(max, Math.round(v))); if (v == inp.value) return; inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); };
    let y0 = 0, v0 = 0, drag = false;
    k.addEventListener('pointerdown', e => {
      if (document.body.classList.contains('learning')) return;
      drag = true; y0 = e.clientY; v0 = +inp.value; k.setPointerCapture?.(e.pointerId); k.classList.add('turn'); e.preventDefault();
    });
    k.addEventListener('pointermove', e => { if (drag) set(v0 + (y0 - e.clientY) * (max - min) / 160); });
    const end = () => { drag = false; k.classList.remove('turn'); };
    k.addEventListener('pointerup', end); k.addEventListener('pointercancel', end);
    k.addEventListener('wheel', e => { e.preventDefault(); set(+inp.value - Math.sign(e.deltaY) * 4); }, { passive: false });
    k.addEventListener('keydown', e => {
      const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key];
      if (d) { e.preventDefault(); set(+inp.value + d * (e.shiftKey ? 10 : 1)); }
    });
    k.addEventListener('dblclick', () => set((min + max) / 2));
  }
  const tick = () => {
    for (const k of root.querySelectorAll('.knob')) {
      const inp = k.querySelector('input'), f = (inp.value - inp.min) / (inp.max - inp.min);
      k.style.setProperty('--a', (-135 + f * 270) + 'deg');
      k.setAttribute('aria-valuenow', inp.value);
      const o = k.querySelector('output'); if (o) o.textContent = inp.value;
    }
    requestAnimationFrame(tick);
  };
  tick();
}
