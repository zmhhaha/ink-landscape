function sample(label, path, seed, width, dryness) {
  return {
    label,
    source: {
      points: path.map(([x, y, pressure]) => ({ x, y, pressure })),
      turnIndex: 5,
      options: {
        seed, width, dryness, ink: '#20251f', opacity: .55, duration: 2,
        // Suppress automatic terminal hairs equally, after the visible return.
        controls: [{ at: .99, inkLoad: 1 }, { at: 1, inkLoad: 0 }],
      },
    },
  };
}

export function finishSamples() {
  return [
    sample('S1  横收', [
      [42, 118, .23], [126, 102, .74], [352, 99, .78], [434, 104, .92],
      [457, 106, .55], [469, 110, .12], [464, 113, .15], [444, 112, .18], [416, 107, 0],
    ], 261119, 52, .36),
    sample('H1  竖收', [
      [99, 35, .18], [110, 130, .70], [107, 286, .83], [96, 377, .90],
      [93, 402, .57], [89, 413, .10], [86, 409, .14], [88, 390, .2], [98, 369, 0],
    ], 7127, 48, .32),
  ];
}
