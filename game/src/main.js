// THERMAL — a parcel glider with no engine. Altitude only drains; golden
// thermal columns are the only way back up, and a storm wall chases you down
// the valley. Ride all 3 thermals and land slow on the home strip to win.
// Keyboard + mouse, static files, no network. ?shot=cover|title|thermal|land
// renders deterministic scenes for screenshots.

import { COURSE, THERMALS, RUNWAY, buildValley } from './world.js';
import { drawScene } from './render.js';
import { ThermalAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const valley = buildValley(7);
const audio = new ThermalAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const keys = new Set();
let mouseX = null, mouseY = null;

function freshState() {
  return {
    mode: 'title',
    z: 0, x: 0,
    alt: COURSE.startAlt,
    speed: COURSE.startSpeed,
    heading: 0,
    bank: 0, pitch: 0,
    vario: -COURSE.sinkFpm,
    horizon: 318,
    stormZ: COURSE.stormStart,
    stormGap: -COURSE.stormStart,
    ridden: [false, false, false],
    charge: [0, 0, 0],
    inThermal: -1,
    lightning: 0, lightningX: 180,
    message: '', messageUntil: 0,
    score: 0, loseTitle: '', loseText: '',
    elapsed: 0,
  };
}

let state = freshState();

function say(text, ms = 2600) {
  state.message = text;
  state.messageUntil = performance.now() + ms;
}

function start() {
  const keepMode = 'play';
  state = freshState();
  state.mode = keepMode;
  audio.ensure();
  say('NO ENGINE — find the gold column!', 3000);
}

function lose(title, text) {
  state.mode = 'lose';
  state.loseTitle = title;
  state.loseText = text;
  audio.thunder();
  audio.lose();
}

function win() {
  state.mode = 'win';
  state.score = Math.round(state.stormGap * 2 + Math.max(0, 900 - state.elapsed * 4) + state.alt);
  audio.win();
}

function step(dt) {
  if (state.mode !== 'play') return;
  state.elapsed += dt;

  // Steering: keys bank the glider, the mouse pulls it toward the pointer.
  let bankTarget = 0, pitchTarget = 0;
  if (keys.has('arrowleft') || keys.has('a')) bankTarget -= 1;
  if (keys.has('arrowright') || keys.has('d')) bankTarget += 1;
  if (keys.has('arrowup') || keys.has('w')) pitchTarget += 1;
  if (keys.has('arrowdown') || keys.has('s')) pitchTarget -= 1;
  if (mouseX !== null && bankTarget === 0) bankTarget = Math.max(-1, Math.min(1, (mouseX - 0.5) * 2.4));
  if (mouseY !== null && pitchTarget === 0) pitchTarget = Math.max(-1, Math.min(1, (0.52 - mouseY) * 2.2));
  state.bank += (bankTarget - state.bank) * Math.min(1, dt * 5);
  state.pitch += (pitchTarget - state.pitch) * Math.min(1, dt * 4);
  state.heading = state.bank * 38;
  state.x += state.bank * dt * 46;
  state.x = Math.max(-150, Math.min(150, state.x));

  // Which thermal (if any) are we circling in?
  state.inThermal = -1;
  THERMALS.forEach((th, i) => {
    const dx = state.x - th.x, dz = state.z - th.z;
    if (Math.hypot(dx, dz) < th.radius && state.alt < 3400) state.inThermal = i;
  });

  // Energy: pitch up trades speed for a shallower sink, diving buys speed.
  // There is no throttle. There is no engine. That is the game.
  const diving = keys.has('shift');
  const braking = keys.has(' ');
  state.speed += (-state.pitch * 13 + (diving ? 17 : 0) - (braking ? 21 : 0)) * dt;
  state.speed += (50 - state.speed) * dt * 0.24;
  state.speed = Math.max(30, Math.min(92, state.speed));

  let vario = -COURSE.sinkFpm + state.pitch * 330 - Math.abs(state.bank) * 190;
  if (diving) vario -= 1150;
  if (braking) vario -= 260;
  if (state.inThermal >= 0) {
    const th = THERMALS[state.inThermal];
    const centering = 1 - Math.hypot(state.x - th.x, state.z - th.z) / th.radius;
    vario = COURSE.thermalLiftFpm * (0.45 + centering * 0.75);
    // Circling in lift: forward progress slows while the column holds you.
    state.charge[state.inThermal] += dt / 2.6;
    if (state.charge[state.inThermal] >= 1 && !state.ridden[state.inThermal]) {
      state.ridden[state.inThermal] = true;
      audio.thermalDone();
      say(`${th.name} RIDDEN ✓`, 2800);
    }
  }
  state.vario += (vario - state.vario) * Math.min(1, dt * 3.2);
  state.alt += (state.vario / 60) * dt;
  state.alt = Math.min(3600, state.alt);

  const forward = state.speed * 0.52 * (state.inThermal >= 0 ? 0.34 : 1);
  state.z += forward * dt;

  // The storm accelerates; thermals buy altitude, never time.
  const stormSpeed = 19 + state.elapsed * 0.16 + state.ridden.filter(Boolean).length * 2.2;
  state.stormZ += stormSpeed * dt;
  state.stormGap = state.z - state.stormZ;
  if (Math.random() < dt * (state.stormGap < 420 ? 0.5 : 0.14)) {
    state.lightning = 1;
    state.lightningX = Math.random() < 0.5 ? 90 + Math.random() * 220 : 970 + Math.random() * 220;
    if (state.stormGap < 420) audio.thunder();
  }
  state.lightning = Math.max(0, state.lightning - dt * 5);

  // Endings.
  if (state.stormGap <= 0) return lose('⛈ THE STORM GOT YOU', 'The wall closed over the valley with the parcel still aboard.');
  const overStrip = state.z >= RUNWAY.z && state.z <= RUNWAY.z + 340;
  if (overStrip && state.alt <= 150) {
    if (!state.ridden.every(Boolean)) return lose('SHORT OF THE SKY', 'You landed before riding all 3 thermals — the parcel route is the route.');
    if (Math.abs(state.x - RUNWAY.x) > RUNWAY.halfWidth) return lose('OFF THE STRIP', 'Wheels in the barley. Center the strip on final.');
    if (state.speed > 64) return lose('TOO FAST', `Touchdown at ${Math.round(state.speed)} kt tore the parcel loose. Airbrake (SPACE) on final.`);
    state.alt = Math.max(0, state.alt);
    return win();
  }
  if (state.alt <= 0) {
    return lose(state.z > RUNWAY.z + 340 ? 'OVERSHOT' : 'OUT OF SKY',
      state.z > RUNWAY.z + 340 ? 'You sailed past the home strip and into the pines.' : 'Altitude spent, no thermal under you. The valley floor is unforgiving.');
  }
  if (state.z > RUNWAY.z + 620) return lose('OVERSHOT', 'Past the strip with the storm on your tail.');
}

// Deterministic screenshot scenes: same valley, composed moments.
function applyShot(name) {
  state = freshState();
  state.mode = 'play';
  if (name === 'cover') {
    Object.assign(state, { z: 430, x: -18, alt: 1920, speed: 54, bank: -0.32, pitch: 0.1, vario: -760, stormGap: 430, heading: -12 });
  } else if (name === 'title') {
    Object.assign(state, { mode: 'title', z: 420, x: -8, alt: 2050, speed: 52, bank: -0.18, vario: -780, stormGap: 640, heading: -7 });
  } else if (name === 'thermal') {
    Object.assign(state, { z: 2078, x: 30, alt: 1560, speed: 44, bank: 0.55, pitch: 0.22, vario: 2980, stormGap: 520, heading: 21, inThermal: 1 });
    state.ridden[0] = true; state.charge[1] = 0.62;
    say('THERMAL 2 · TOWN LIFT', 999999);
  } else if (name === 'land') {
    Object.assign(state, { z: 3990, x: 4, alt: 520, speed: 47, bank: 0.06, pitch: -0.12, vario: -640, stormGap: 290, heading: 2, lightning: 0.85, lightningX: 150 });
    state.ridden = [true, true, true];
  }
  state.stormZ = state.z - state.stormGap;
  state.horizon = 318 - state.pitch * 26;
}

addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) e.preventDefault();
  keys.add(key);
  audio.ensure();
  if (key === 'enter' && state.mode === 'title') start();
  else if (key === 'r' && state.mode !== 'title') start();
  else if (key === 'p' && (state.mode === 'play' || state.mode === 'pause')) state.mode = state.mode === 'play' ? 'pause' : 'play';
  else if (key === 'm') say(audio.toggleMute() ? 'MUTED' : 'SOUND ON', 1400);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouseX = (e.clientX - r.left) / r.width;
  mouseY = (e.clientY - r.top) / r.height;
});
canvas.addEventListener('pointerdown', () => {
  audio.ensure();
  if (state.mode === 'title' || state.mode === 'win' || state.mode === 'lose') start();
});

if (shot) applyShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    step(dt);
    state.horizon = 318 - state.pitch * 26;
    audio.update(state, now);
  }
  drawScene(ctx, state, valley, shot ? 4200 : now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
