function sample(positions, curve = false) {
  const angle = curve ? -Math.PI / 2 : Math.PI / 2;
  return {
    points: positions.map(([x, y]) => ({ x, y, pressure: 1 })),
    options: {
      ink: '#20251f', opacity: .94, dryness: .24, start: 0, duration: 2,
      width: curve ? 30 : 36, seed: curve ? 7127 : 261119, smoothing: curve ? 'catmull-rom' : 'linear',
      controls: [
        { at: 0, pressure: .24, angle }, { at: .16, pressure: .92 },
        { at: .32, pressure: .80 }, { at: .70, pressure: .21 },
        { at: .88, pressure: .17 }, { at: 1, pressure: 0, angle },
      ],
    },
    side: .92, from: .32, to: .70,
  };
}

export function recoverySamples() {
  const horizontal = () => sample([[52, 104], [508, 104]]);
  const constant = horizontal();
  for (const control of constant.options.controls) control.pressure = .65;
  return [
    { label: 'S1  横擦', source: horizontal() },
    { label: 'S2  恒压', source: constant },
    { label: 'P1  中锋', source: { ...horizontal(), side: 0 } },
  ];
}

export function recoveryHoldout() {
  return { label: 'H1  斜挑', source: sample([[54, 168], [183, 141], [311, 149], [410, 118], [508, 42]], true) };
}
