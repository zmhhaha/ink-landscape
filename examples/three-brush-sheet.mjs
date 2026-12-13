function canvas(width, height) {
  const el = document.createElement('canvas');
  el.width = width;
  el.height = height;
  return el.getContext('2d', { willReadFrequently: true });
}

export function threeBrushSheet({ scene, label, detail }, variants, draw) {
  const sheet = canvas(1240, 806);
  sheet.canvas.setAttribute('aria-label', label);
  sheet.fillStyle = scene.background;
  sheet.fillRect(0, 0, sheet.canvas.width, sheet.canvas.height);
  sheet.fillStyle = '#20251f';
  sheet.font = 'bold 22px sans-serif';
  sheet.fillText(label, 24, 43);
  sheet.font = '18px sans-serif';
  sheet.fillText('原笔', 396, 43);
  sheet.fillText('笔腹  2×', 918, 43);
  for (const [i, [name, mode]] of variants.entries()) {
    const ctx = canvas(scene.width, scene.height);
    const options = { time: 2, paperTexture: 0 };
    draw(ctx, scene, options, mode);
    const y = 63 + i * 244;
    sheet.fillStyle = '#d2d0c5';
    sheet.fillRect(24, y, 1192, 1);
    sheet.fillStyle = '#20251f';
    sheet.fillText(name, 24, y + 123);
    sheet.drawImage(ctx.canvas, 134, y + 2);
    sheet.drawImage(ctx.canvas, ...detail, 250, 90, 708, y + 32, 500, 180);
  }
  return sheet.canvas;
}
