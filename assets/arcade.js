// The canvas backing store, drawing units and touch coordinates share one transform.
const Arcade = (() => {
  const back = document.querySelector('.arc-back');
  const tab = location.hash.slice(1);
  if (['all', 'battle', 'numbers', 'adventure'].includes(tab)) back.hash = 'classic=' + tab;

  function fit(cv, ctx, minW, minH) {
    const box = cv.parentNode.getBoundingClientRect();
    const w = Math.max(1, box.width),
      h = Math.max(1, box.height);
    const scale = Math.min(w / minW, h / minH, Math.max(1, Math.min(w / 800, h / 620)));
    const ratio = Math.min(window.devicePixelRatio || 1, 2.5, Math.sqrt(6000000 / (w * h)));
    cv.width = Math.round(w * ratio);
    cv.height = Math.round(h * ratio);
    const DPR = ratio * scale;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    return { W: w / scale, H: h / scale, DPR };
  }
  function point(event, cv, w, h) {
    const rect = cv.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * w) / rect.width,
      y: ((event.clientY - rect.top) * h) / rect.height,
    };
  }
  function watch(element, callback) {
    // Apply new dimensions before paint. A second animation frame creates a
    // stretched frame when the address bar moves or the device rotates.
    if (window.ResizeObserver) new ResizeObserver(callback).observe(element);
    else window.addEventListener('resize', callback);
    window.addEventListener('pageshow', callback);
  }
  function move(sx, sy, ...groups) {
    for (const group of groups)
      for (const item of group) {
        for (const key of ['x', 'tx', 'x0', 'baseX']) if (Number.isFinite(item[key])) item[key] *= sx;
        for (const key of ['y', 'ty', 'y0', 'baseY']) if (Number.isFinite(item[key])) item[key] *= sy;
      }
  }
  return { fit, point, watch, move };
})();
