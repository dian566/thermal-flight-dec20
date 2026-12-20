// THERMAL world layout: one valley, three golden thermals, one home strip,
// and the storm that eats the sky from behind. Distances are metres along
// the valley (z), lateral offset is x, altitude is feet.

export const COURSE = {
  length: 4300,          // runway threshold z
  startAlt: 2450,
  startSpeed: 52,        // knots
  sinkFpm: 780,          // a glider always comes down: this is the whole game
  thermalLiftFpm: 3400,  // inside a column the air itself carries you up
  stormStart: -780,      // storm front z at launch
};

export const THERMALS = [
  { z: 950,  x: -34, radius: 62, name: 'THERMAL 1 · LAKE LIFT' },
  { z: 2150, x: 38,  radius: 62, name: 'THERMAL 2 · TOWN LIFT' },
  { z: 3350, x: -16, radius: 66, name: 'THERMAL 3 · RIDGE LIFT' },
];

export const RUNWAY = { z: 4300, x: 0, halfWidth: 30 };

// Seeded scatter so every run (and every screenshot) shows the same valley.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildValley(seed = 7) {
  const rnd = seededRandom(seed);
  const trees = [];
  for (let i = 0; i < 260; i++) {
    const side = rnd() < 0.5 ? -1 : 1;
    trees.push({ z: rnd() * 4700 - 100, x: side * (95 + rnd() * 260), s: 0.7 + rnd() * 0.9 });
  }
  const houses = [];
  for (let i = 0; i < 46; i++) {
    houses.push({
      z: 1650 + rnd() * 850,
      x: 120 + rnd() * 190,
      w: 14 + rnd() * 16,
      h: 10 + rnd() * 18,
      hue: ['#f4e3c2', '#e8b4a0', '#cfe0ea', '#f7f0dc'][i % 4],
      roof: ['#b5502f', '#7a4a63', '#33566b', '#c96f2e'][i % 4],
    });
  }
  const fields = [];
  const fieldColors = ['#7fb069', '#a7c957', '#dde08a', '#5e9c5f', '#c9d66b', '#8fbf6f'];
  for (let row = 0; row < 24; row++) {
    for (let col = -3; col < 3; col++) {
      fields.push({
        z: row * 200 - 100,
        x: col * 150 + (row % 2) * 40,
        w: 148,
        d: 198,
        color: fieldColors[(row * 3 + col + 9) % fieldColors.length],
      });
    }
  }
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    clouds.push({ z: rnd() * 5200, x: (rnd() - 0.5) * 900, y: 2600 + rnd() * 1400, s: 0.6 + rnd() * 1.3 });
  }
  return { trees, houses, fields, clouds };
}

export function objectiveFor(state) {
  const next = THERMALS.findIndex((t, i) => !state.ridden[i]);
  if (state.mode === 'title') return 'ENTER — launch the parcel glider';
  if (state.inThermal >= 0) return 'RIDING THE THERMAL — stay in the gold!';
  if (next >= 0) return `NO ENGINE · sink to ${THERMALS[next].name.split(' ·')[0]} and climb`;
  return 'ALL 3 THERMALS RIDDEN — land slow on the home strip';
}
