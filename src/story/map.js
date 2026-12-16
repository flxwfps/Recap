import { land } from './land.js';

const W = 900,
  H = 610;
export function projection(stops) {
  const xs = stops.map((p) => p.lon),
    ys = stops.map((p) => p.lat);
  const mid = (a) => (Math.min(...a) + Math.max(...a)) / 2;
  const span = (a) => Math.max(...a) - Math.min(...a);
  const ratio = Math.cos((mid(ys) * Math.PI) / 180);
  const scale = Math.min(
    22,
    (W - 218) / Math.max(1, span(xs) * ratio),
    (H - 158) / Math.max(1, span(ys))
  );
  const cx = mid(xs),
    cy = mid(ys);
  return (lon, lat) => [W / 2 + (lon - cx) * ratio * scale, H / 2 - (lat - cy) * scale];
}

function labelPins(ctx, points) {
  const labels = [];
  ctx.font = '600 22px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const blocked = points.map(([x, y]) => [x - 10, y - 10, x + 10, y + 10]);
  for (const [x, y, city] of points) {
    const half = ctx.measureText(city).width / 2 + 8;
    for (const [dx, dy] of [
      [0, -31],
      [0, 33],
      [half + 10, 0],
      [-half - 10, 0],
      [half, -44],
      [-half, -44],
      [half, 44],
      [-half, 44],
      [0, -74],
      [0, 74]
    ]) {
      const u = x + dx,
        v = y + dy;
      const box = [u - half, v - 16, u + half, v + 16];
      if (
        box[0] < 4 ||
        box[1] < 8 ||
        box[2] > W - 4 ||
        box[3] > H - 8 ||
        blocked.some(([a, b, c, d]) => a < box[2] && c > box[0] && b < box[3] && d > box[1])
      )
        continue;
      blocked.push(box);
      labels.push([u, v, city]);
      if (Math.hypot(dx, dy) > 37) {
        ctx.strokeStyle = '#999999';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(u, v);
        ctx.stroke();
      }
      break;
    }
  }
  for (const [u, v, city] of labels) {
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#181818';
    ctx.strokeText(city, u, v);
    ctx.fillStyle = '#fff';
    ctx.fillText(city, u, v);
  }
}

export function drawMap(canvas, cities) {
  const project = projection(cities);
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  const dots = document.createElement('canvas');
  dots.width = dots.height = 8;
  const pen = dots.getContext('2d');
  pen.fillStyle = '#252525';
  pen.fillRect(0, 0, 8, 8);
  pen.fillStyle = '#606060';
  pen.beginPath();
  pen.arc(4, 4, 1.15, 0, 2 * Math.PI);
  pen.fill();
  ctx.fillStyle = ctx.createPattern(dots, 'repeat');
  ctx.strokeStyle = '#484848';
  ctx.lineWidth = 0.8;
  for (const ring of land) {
    ctx.beginPath();
    for (const [lon, lat] of ring) ctx.lineTo(...project(lon, lat));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  for (const [x, y] of [
    [W, 0],
    [0, H]
  ]) {
    const fade = ctx.createLinearGradient(0, 0, x, y);
    for (const s of [0, 0.13, 0.87, 1])
      fade.addColorStop(s, s === 0 || s === 1 ? '#101010' : '#10101000');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, W, H);
  }
  const points = cities.map((p) => [...project(p.lon, p.lat), p.city]);
  labelPins(ctx, points);
  for (const [x, y] of points) {
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, 2 * Math.PI);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fill();
  }
  canvas.setAttribute('aria-label', cities.map((c) => c.city + ' (' + c.count + ')').join(', '));
  return points.map(([x, y]) => [(100 * x) / W, (100 * y) / H]);
}
