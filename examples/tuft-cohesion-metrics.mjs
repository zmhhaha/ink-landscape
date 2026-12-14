function hasGap({ data, width, height }, p, side) {
  let paper = false;
  for (let d = 1; d <= p.halfWidth; d++) {
    const x = Math.floor(p.centerX + side * d * p.nx);
    const y = Math.floor(p.centerY + side * d * p.ny);
    if (x < 0 || x >= width || y < 0 || y >= height) break;
    const green = data[(y * width + x) * 4 + 1];
    if (green > 215) paper = true;
    if (paper && green <= 150) return true;
  }
  return false;
}

export function measureCohesion(image, contacts) {
  const { data, width, height } = image;
  const ink = new Uint8Array(width * height);
  let weight = 0;
  for (let i = 0; i < ink.length; i++) {
    const green = data[i * 4 + 1];
    weight += 242 - green;
    if (green <= 150) ink[i] = 1;
  }

  // Flood-fill eight neighbours on a private mask, leaving the original pixels intact.
  const stack = [];
  let count = 0, area = 0, largest = 0;
  for (let i = 0; i < ink.length; i++) {
    if (!ink[i]) continue;
    stack.push(i);
    ink[i] = 0;
    let size = 0;
    while (stack.length) {
      const index = stack.pop();
      const x = index % width, y = Math.floor(index / width);
      size++;
      for (let row = Math.max(0, y - 1); row <= Math.min(height - 1, y + 1); row++) {
        for (let col = Math.max(0, x - 1); col <= Math.min(width - 1, x + 1); col++) {
          const next = row * width + col;
          if (!ink[next]) continue;
          ink[next] = 0;
          stack.push(next);
        }
      }
    }
    if (size < 6) continue;
    count++;
    area += size;
    largest = Math.max(largest, size);
  }
  const gaps = contacts.filter(p => hasGap(image, p, 1) || hasGap(image, p, -1)).length;
  return { count: Math.max(0, count - 1), area: area - largest, gaps, weight };
}
