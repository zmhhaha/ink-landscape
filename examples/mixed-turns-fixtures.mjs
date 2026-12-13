const sample = (path, width, dryness, seed) => ({
  points: path.map(([x, y, pressure], i) => ({ id: ['start', 'jia', 'yi', 'end'][i], x, y, pressure })),
  round: [], width, dryness, seed,
});

export const primaryTurns = () => sample([
  [50, 190, .18], [224, 43, .83], [326, 176, .73], [510, 74, .08],
], 34, .29, 261119);

export const heldTurns = () => sample([
  [501, 192, .15], [432, 49, .88], [153, 165, .75], [67, 40, .10],
], 28, .32, 7127);
