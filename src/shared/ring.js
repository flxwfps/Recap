export function animateRing(wrap, canvas, games) {
  const ctx = canvas.getContext('2d');
  const large = canvas.width === 1000;
  const center = canvas.width / 2;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const count = Math.max(1, games.length);
  const step = (2 * Math.PI) / count;
  const width = large ? Math.min(12, 1650 / count) : Math.min(9, 690 / count);
  const marks = games.map((code, i) => ({
    x: Math.sin(i * step),
    y: -Math.cos(i * step),
    color: code === 'W' ? '#fafafa' : code === 'D' ? '#bbb' : '#777',
    radius: large
      ? code === 'W'
        ? 474
        : code === 'D'
          ? 430
          : 395
      : code === 'W'
        ? 222
        : code === 'D'
          ? 214
          : 207
  }));
  let frame = 0,
    pointer = null,
    active = false;
  function paint() {
    frame = 0;
    let angle = null;
    if (pointer && !motion.matches) {
      const rect = canvas.getBoundingClientRect();
      const x = pointer.clientX - rect.left - rect.width / 2,
        y = pointer.clientY - rect.top - rect.height / 2;
      if (Math.hypot(x, y) > rect.width * 0.12) angle = Math.atan2(x, -y);
    }
    active = angle !== null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(center, center);
    const scale = large ? 0.92 : 0.94;
    ctx.scale(scale, scale);
    ctx.lineCap = 'round';
    const inner = large ? 355 : 190;
    marks.forEach(({ x, y, color, radius }, i) => {
      const wave = active ? ((1 + Math.cos(i * step - angle)) / 2) ** 14 : 0;
      const outer = radius + wave * (large ? 55 : 25);
      ctx.strokeStyle = color;
      ctx.lineWidth = width * (1 + 0.22 * wave);
      ctx.globalAlpha = active ? 0.71 + 0.29 * wave : 1;
      ctx.beginPath();
      ctx.moveTo(x * inner, y * inner);
      ctx.lineTo(x * outer, y * outer);
      ctx.stroke();
    });
    ctx.restore();
  }
  function move(event) {
    if (event.pointerType === 'touch' || motion.matches) return;
    pointer = event;
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function reset() {
    pointer = null;
    cancelAnimationFrame(frame);
    frame = 0;
    if (active) paint();
  }
  const controller = new AbortController();
  const options = { signal: controller.signal };
  wrap.addEventListener('pointermove', move, options);
  for (const type of ['pointerleave', 'pointercancel']) wrap.addEventListener(type, reset, options);
  motion.addEventListener('change', reset, options);
  document.addEventListener('visibilitychange', reset, options);
  paint();
  return () => {
    controller.abort();
    cancelAnimationFrame(frame);
  };
}
