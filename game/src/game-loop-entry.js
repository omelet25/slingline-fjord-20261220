// Slingline Fjord — main loop, cameras, dynamic scene (aircraft, swinging
// sling load, objective rings, rain) and sortie flow.
// 14 sorties · 28 objectives · 4 aircraft · 18 upgrades · 20 achievements · 8 gauges.
import { AIRCRAFT, ACHIEVEMENTS, SORTIES, UPGRADES, WEATHERS } from './data-14-sorties-4-aircraft-18-upgrades.js';
import { handlingFor, loadSwingDegrees, newPlaneState, stepFlight, toggleLoad } from './sling-load-flight-model.js';
import { Hud } from './hud-8-instruments.js';
import { Input } from './keyboard-mouse-controls.js';
import { achievementsFor, checkObjective, currentObjective, landingGrade,
         newSortieRun, papiState, scoreSortie } from './sortie-targets-scoring.js';
import { buildAircraft, GeoBuilder, Renderer } from './fjord-3d-renderer.js';
import { SoundEngine } from './procedural-audio.js';
import { renderBoard, renderHangar, renderMenu, renderPause, renderResults } from './menu-board-hangar-screens.js';
import { terrainHeight, WORLD } from './glacier-fjord-world.js';

const canvas = document.querySelector('#scene');
const overlay = document.querySelector('#overlay');
const hudRoot = document.querySelector('#hud');
const toastEl = document.querySelector('#toast');
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const hud = new Hud(document);
const sound = new SoundEngine();
const shotMode = new URLSearchParams(location.search).get('shot');

// ---------- persistent pilot state ----------
const defaultState = () => ({
  money: 600, ownedAircraft: ['a1'], selectedAircraft: 0,
  ownedUpgrades: [], achievements: [], completed: {},
  lifetime: { hooks: 0, rings: 0, surveys: 0, rescues: 0, waterLandings: 0,
              takeoffs: 0, bridgePasses: 0, maxSwingRecovered: 0,
              sortiesFinished: 0, aircraftOwned: 1, upgradesOwned: 0,
              achievements: [] },
});
let state = defaultState();
try {
  const saved = JSON.parse(localStorage.getItem('slingline-fjord-v1') || 'null');
  if (saved && saved.lifetime) state = { ...defaultState(), ...saved };
} catch { /* fresh pilot */ }
function saveState() {
  state.lifetime.achievements = state.achievements;
  state.lifetime.aircraftOwned = state.ownedAircraft.length;
  state.lifetime.upgradesOwned = state.ownedUpgrades.length;
  try { localStorage.setItem('slingline-fjord-v1', JSON.stringify(state)); } catch { /* private mode */ }
}

// ---------- session ----------
let screen = 'menu'; // menu | board | hangar | flying | paused | results
let spec = AIRCRAFT[state.selectedAircraft];
let handling = handlingFor(spec, UPGRADES.filter((u) => state.ownedUpgrades.includes(u.id)));
let plane = newPlaneState(spec);
let run = newSortieRun(SORTIES[1]);
let weather = WEATHERS.dusk;
let cameraMode = 0; // 0 chase, 1 cockpit, 2 tower
let camEye = [-700, 180, 1500], camTarget = [0, 200, -400], camFov = 1.0;
let time = 0, swingPeak = 0, bridgeLatch = false, toastTimer = 0;

function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  toastTimer = 3.4;
}
function refreshHandling() {
  spec = AIRCRAFT[state.selectedAircraft];
  handling = handlingFor(spec, UPGRADES.filter((u) => state.ownedUpgrades.includes(u.id)));
}
function showScreen(name) {
  screen = name;
  overlay.className = name === 'board' ? 'board-mode' : name === 'hangar' ? 'hangar-mode' : '';
  hudRoot.classList.toggle('hidden', !(name === 'flying' || name === 'paused'));
  if (name === 'menu') { weather = WEATHERS.dusk; renderMenu(overlay, state); }
  else if (name === 'board') { weather = WEATHERS.day; renderBoard(overlay, state); }
  else if (name === 'hangar') { weather = WEATHERS.dawn; renderHangar(overlay, state); }
  else if (name === 'paused') renderPause(overlay);
  else overlay.innerHTML = '';
}
function startSortie(sortieId) {
  const sortie = SORTIES.find((s) => s.id === sortieId) || SORTIES[0];
  refreshHandling();
  plane = newPlaneState(spec);
  plane.fuel = handling.fuelCap;
  run = newSortieRun(sortie);
  weather = WEATHERS[sortie.weather];
  swingPeak = 0; bridgeLatch = false;
  showScreen('flying');
  hud.showBanner(`${sortie.name}\n${sortie.brief}`, 4.2);
  sound.ensure();
}
function finishSortie() {
  const score = scoreSortie(run, plane, spec);
  state.money += score.total;
  const prev = state.completed[run.sortie.id] || 0;
  state.completed[run.sortie.id] = Math.max(prev, score.stars);
  state.lifetime.sortiesFinished = Object.keys(state.completed).length;
  if (run.sortie.type === 'Rescue') state.lifetime.rescues++;
  const earned = achievementsFor(run, plane, spec, state.lifetime);
  for (const id of earned) if (!state.achievements.includes(id)) state.achievements.push(id);
  saveState();
  screen = 'results';
  hudRoot.classList.add('hidden');
  overlay.className = '';
  renderResults(overlay, run, score,
    earned.map((id) => ACHIEVEMENTS.find((a) => a.id === id)).filter(Boolean));
  sound.objectiveDone();
}
overlay.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn || btn.disabled) return;
  sound.ensure();
  const { action, id } = btn.dataset;
  if (action === 'fly') startSortie(id);
  else if (action === 'board') showScreen('board');
  else if (action === 'hangar') showScreen('hangar');
  else if (action === 'menu') showScreen('menu');
  else if (action === 'resume') showScreen('flying');
  else if (action === 'restart') startSortie(run.sortie.id);
  else if (action === 'select-aircraft') {
    state.selectedAircraft = Number(id); refreshHandling();
    plane = newPlaneState(spec); saveState(); showScreen('hangar');
  } else if (action === 'buy-aircraft') {
    const price = [0, 1400, 2600, 2100][Number(id)];
    if (state.money >= price) {
      state.money -= price;
      state.ownedAircraft.push(AIRCRAFT[Number(id)].id);
      state.selectedAircraft = Number(id);
      refreshHandling(); plane = newPlaneState(spec);
      saveState(); showScreen('hangar'); toast(`${AIRCRAFT[Number(id)].name} joins the hangar`);
    }
  } else if (action === 'buy-upgrade') {
    const upgrade = UPGRADES.find((u) => u.id === id);
    if (upgrade && state.money >= upgrade.cost) {
      state.money -= upgrade.cost;
      state.ownedUpgrades.push(id);
      refreshHandling(); saveState(); showScreen('hangar');
      toast(`${upgrade.name} fitted`);
    }
  }
});

// ---------- dynamic scene: aircraft, sling load, rings, weather ----------
const ORANGE = [1.0, 0.48, 0.08], WHITE = [0.97, 0.97, 0.95], DARK = [0.12, 0.15, 0.19];
function buildDynamicScene() {
  const g = new GeoBuilder();
  const objective = currentObjective(run);
  // Objective marker: pulsing orange ring, or a ground target with beacon.
  if (objective && (screen === 'flying' || screen === 'paused' || shotMode)) {
    const pulse = 1 + Math.sin(time * 3.2) * 0.05;
    if (objective.kind === 'ring' || objective.kind === 'survey') {
      g.torus([objective.x, objective.y, objective.z], 30 * pulse, 2.6, ORANGE, [0, 0, 0], 40);
      g.torus([objective.x, objective.y, objective.z], 24 * pulse, 1.1, WHITE, [0, 0, 0], 40);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + time * 0.7;
        g.sphere([objective.x + Math.cos(a) * 30 * pulse,
                  objective.y + Math.sin(a) * 30 * pulse, objective.z],
                 2.6, [1.0, 0.85, 0.4], 8);
      }
    } else {
      const groundY = Math.max(terrainHeight(objective.x, objective.z), WORLD.waterY);
      const gy = objective.y > groundY + 34 ? objective.y - 4 : groundY;
      g.torus([objective.x, gy + 2.2, objective.z], objective.radius || 55, 2.2,
              ORANGE, [Math.PI / 2, 0, 0], 44);
      g.torus([objective.x, gy + 2.4, objective.z], (objective.radius || 55) * 0.62, 1.4,
              WHITE, [Math.PI / 2, 0, 0], 40);
      g.cylinder([objective.x, gy + 42, objective.z], 1.5, 1.5, 84,
                 [1.0, 0.62, 0.18], [0, 0, 0], 8);
      if (objective.kind === 'pickup' && !plane.load) {
        // The waiting crate with lifting straps.
        g.box([objective.x, gy + 6, objective.z], [6, 5, 6], [0.72, 0.48, 0.22]);
        g.box([objective.x, gy + 6, objective.z], [6.4, 1.2, 6.4], ORANGE);
        g.beam([objective.x - 5, gy + 10, objective.z - 5], [objective.x, gy + 17, objective.z], 0.35, DARK);
        g.beam([objective.x + 5, gy + 10, objective.z + 5], [objective.x, gy + 17, objective.z], 0.35, DARK);
        g.beam([objective.x + 5, gy + 10, objective.z - 5], [objective.x, gy + 17, objective.z], 0.35, DARK);
        g.beam([objective.x - 5, gy + 10, objective.z + 5], [objective.x, gy + 17, objective.z], 0.35, DARK);
      }
      if (objective.kind === 'rescue') {
        // Orange flare with a smoke column.
        g.sphere([objective.x + 14, gy + 3, objective.z + 8], 3.4, [1.0, 0.42, 0.08], 8);
        for (let i = 0; i < 6; i++)
          g.sphere([objective.x + 14 + i * 3.5, gy + 12 + i * 11, objective.z + 8],
                   4 + i * 1.8, [0.92, 0.55, 0.30], 8, 0.8);
      }
    }
  }
  // Fishing boat waiting in the swell south of the lighthouse.
  const boatY = WORLD.waterY + Math.sin(time * 0.9) * 0.7;
  g.box([160, boatY + 3, 1560], [7, 3.4, 22], [0.62, 0.18, 0.12], [0, 0.5, Math.sin(time * 0.7) * 0.05]);
  g.box([160, boatY + 8.5, 1552], [5.4, 3.4, 7], WHITE, [0, 0.5, 0]);
  g.cylinder([160, boatY + 18, 1568], 0.5, 0.35, 24, DARK, [0, 0, 0], 6);
  g.sphere([160, boatY + 31, 1568], 1.8, [1.0, 0.85, 0.4], 8);
  // Whale spouts in the southern water.
  for (let i = 0; i < 3; i++) {
    const phase = (time * 0.14 + i * 0.37) % 1;
    if (phase < 0.32) {
      const wx = 60 + i * 150, wz = 1330 + i * 190;
      g.cone([wx, WORLD.waterY, wz], 5 * (1 - phase), 26 * phase / 0.32, [0.9, 0.96, 1.0], 8);
      g.sphere([wx, WORLD.waterY + 1.5, wz], 9, [0.16, 0.24, 0.34], 10, 0.32);
    }
  }
  // Windsock by the strip, streaming with the wind.
  const sockA = Math.atan2(0.62, 0.30) + Math.sin(time * 1.7) * 0.14;
  g.cylinder([-468, 34, 1010], 0.45, 0.45, 24, DARK, [0, 0, 0], 6);
  g.cylinder([-468 + Math.sin(sockA) * 7, 45.4, 1010 - Math.cos(sockA) * 7],
             2.0, 0.7, 14, ORANGE, [Math.PI / 2, -sockA, 0], 10);
  // PAPI light boxes beside the threshold.
  const papi = papiState(plane);
  for (let i = 0; i < 4; i++) {
    const white = papi ? i < papi.whites : i < 2;
    g.box([WORLD.runway.x + 40 + i * 9, 25.4, WORLD.runway.z + WORLD.runway.length / 2 - 30],
          [3.2, 2.2, 2.2], white ? [1.0, 0.96, 0.86] : [0.92, 0.14, 0.08]);
  }
  // Approach light row south of the threshold.
  for (let i = 1; i <= 7; i++)
    g.sphere([WORLD.runway.x, 24.5, WORLD.runway.z + WORLD.runway.length / 2 + i * 62],
             1.7, [1.0, 0.88, 0.55], 8);
  // Birds circling the bridge and the glacier snout.
  for (let i = 0; i < 15; i++) {
    const a = time * 0.22 + i * 0.9;
    const bx = Math.cos(a) * (180 + i * 26), bz = -60 + Math.sin(a) * (150 + i * 20);
    const by = 215 + Math.sin(time * 1.3 + i) * 9 + (i % 4) * 13;
    const flap = Math.sin(time * 9 + i * 2) * 0.55;
    g.box([bx - 4.4, by, bz], [4.6, 0.26, 1.3], DARK, [0, -a, flap]);
    g.box([bx + 4.4, by, bz], [4.6, 0.26, 1.3], DARK, [0, -a, -flap]);
    g.box([bx, by - 0.4, bz], [1.1, 0.7, 2.6], WHITE, [0, -a, 0]);
  }
  // The aircraft and its swinging sling load.
  const belly = buildAircraft(g, plane, spec, time);
  if (plane.load) {
    const L = plane.load;
    const hook = belly(0, -1.5, 0.2);
    g.beam(hook, [L.x, L.y + 5.4, L.z], 0.26, DARK);
    g.sphere(hook, 0.85, ORANGE, 8);
    const tilt = [L.swingZ * 0.8, plane.heading, -L.swingX * 0.8];
    g.box([L.x, L.y + 2.0, L.z], [2.7, 2.0, 2.7], [0.72, 0.48, 0.22], tilt);
    g.box([L.x, L.y + 2.0, L.z], [2.9, 0.65, 2.9], ORANGE, tilt);
    g.box([L.x, L.y + 4.2, L.z], [1.2, 0.5, 1.2], DARK, tilt);
    for (const [sx, sz] of [[-2.3, -2.3], [2.3, 2.3], [2.3, -2.3], [-2.3, 2.3]])
      g.beam([L.x + sx, L.y + 3.8, L.z + sz], [L.x, L.y + 5.4, L.z], 0.22, DARK);
  }
  // Storm rain streaks around the aircraft.
  if (weather.rain) {
    let seed = 424242;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 440; i++) {
      const rx = plane.x + (rand() - 0.5) * 360;
      const rz = plane.z + (rand() - 0.5) * 360;
      const ry = plane.y - 46 + ((rand() * 170 + time * 95) % 170);
      g.beam([rx, ry, rz], [rx + 2.4, ry + 10.5, rz + 1.1], 0.13, [0.82, 0.90, 0.97]);
    }
  }
  return g.arrays();
}

// ---------- cameras ----------
function updateCamera(dt) {
  const fwd = [Math.sin(plane.heading), 0, -Math.cos(plane.heading)];
  const right = [Math.cos(plane.heading), 0, Math.sin(plane.heading)];
  let eye, target, fov = 1.02 + Math.min(0.14, plane.speed * 0.001);
  if (screen !== 'flying' && screen !== 'paused') {
    // Slow scenic drift for menu screens: strip, fjord and glacier beyond.
    const a = time * 0.016;
    eye = [-760 + Math.sin(a) * 130, 210 + Math.sin(time * 0.05) * 26, 1560];
    target = [120, 190, -900];
    fov = 0.94;
  } else if (cameraMode === 1) {
    eye = [plane.x + fwd[0] * 1.5, plane.y + 1.7, plane.z + fwd[2] * 1.5];
    target = [plane.x + fwd[0] * 300, plane.y + Math.sin(plane.pitch) * 300 - 12,
              plane.z + fwd[2] * 300];
    fov = 1.08;
  } else if (cameraMode === 2) {
    eye = [-640, 120, 1180];
    target = [plane.x, plane.y, plane.z];
    fov = 0.62;
  } else {
    // Close, low chase camera, offset to starboard so the aircraft flies
    // on the left third and the swinging sling load, the ground target
    // and the terrain ahead all stay in frame while you work.
    const dist = 28.5 * input.zoom, height = 8 * input.zoom;
    const yaw = plane.heading + input.lookYaw;
    const back = [Math.sin(yaw), 0, -Math.cos(yaw)];
    const side = [Math.cos(yaw), 0, Math.sin(yaw)];
    eye = [plane.x - back[0] * dist + side[0] * 9,
           plane.y + height + input.lookPitch * 26,
           plane.z - back[2] * dist + side[2] * 9];
    eye[1] = Math.max(eye[1], terrainHeight(eye[0], eye[2]) + 5);
    target = [plane.x + fwd[0] * 46, plane.y - 19, plane.z + fwd[2] * 46];
    // On the ground or low over the strip, level the view instead of
    // aiming the camera under the terrain.
    target[1] = Math.max(target[1], terrainHeight(target[0], target[2]) + 7);
  }
  const k = shotMode ? 1 : Math.min(1, dt * 4.2);
  camEye = camEye.map((v, i) => v + (eye[i] - v) * k);
  camTarget = camTarget.map((v, i) => v + (target[i] - v) * (shotMode ? 1 : Math.min(1, dt * 6)));
  camFov += (fov - camFov) * Math.min(1, dt * 3);
  return { eye: camEye, target: camTarget, fov: camFov };
}

// ---------- flying step ----------
function stepFlying(dt) {
  const controls = input.flightControls();
  const env = { wind: run.sortie.wind, gust: weather.gust * run.sortie.wind * 0.24,
                weather: run.sortie.weather, time };
  run.elapsed += dt;
  const events = stepFlight(plane, spec, handling, controls, env, dt);
  for (const event of events) {
    if (event === 'takeoff') {
      state.lifetime.takeoffs++;
      hud.showBanner('Airborne', 1.6);
    } else if (event === 'touchdown' || event === 'splash') {
      const touch = plane.lastTouch;
      if (touch) {
        const objective = currentObjective(run);
        touch.aimError = objective && (objective.kind === 'land' || objective.kind === 'rescue')
          ? Math.hypot(touch.x - objective.x, touch.z - objective.z) : undefined;
        run.landings.push(touch);
        if (touch.kind === 'water') state.lifetime.waterLandings++;
        hud.showBanner(landingGrade(touch), 2.4);
        sound.thud(0.25 + touch.sink * 0.12);
      }
    } else if (event === 'crash') {
      hud.showBanner('Crashed — rescue crew is on the way…', 3.4);
      sound.crash();
    } else if (event === 'chute-save') {
      hud.showBanner('Ballistic parachute saved the aircraft!', 3.2);
      sound.warning();
    }
  }
  if (plane.crashed && plane.crashTimer <= 0) {
    // Back to the strip, two seconds after the crash, sortie continues.
    const keepFuel = Math.max(plane.fuel, handling.fuelCap * 0.5);
    plane = newPlaneState(spec);
    plane.fuel = keepFuel;
    if (currentObjective(run)?.kind === 'deliver') run.objectiveIndex--;
    hud.showBanner('Repaired at the strip — fly it again', 2.8);
  }
  // Hook / release the sling load.
  if (input.wasPressed('e')) {
    const objective = currentObjective(run);
    if (plane.load) {
      const swing = loadSwingDegrees(plane);
      const result = toggleLoad(plane, objective, handling);
      run.lastDrop = { x: result.load.x, z: result.load.z, swing, mass: result.load.mass };
      sound.releaseClick();
      hud.showBanner(swing > 14 ? `Released with ${swing.toFixed(0)}° of swing!`
                                : 'Load away, clean and gentle', 2.2);
    } else {
      const result = toggleLoad(plane, objective, handling);
      if (result.action === 'hooked') {
        state.lifetime.hooks++;
        swingPeak = 0;
        sound.hookClunk();
        hud.showBanner(`${result.load.name} hooked — ${result.load.mass} kg on the cable`, 2.6);
      } else if (objective?.kind === 'pickup') {
        toast('Too far or too fast to hook — slow down over the crate');
        sound.warning();
      }
    }
  }
  // Swing recovery tracking for the Pendulum Tamer achievement.
  const swing = loadSwingDegrees(plane);
  if (plane.load) {
    swingPeak = Math.max(swingPeak, swing);
    if (swingPeak >= 25 && swing < 8) {
      state.lifetime.maxSwingRecovered = Math.max(state.lifetime.maxSwingRecovered, swingPeak);
      swingPeak = 0;
      toast('Pendulum tamed — swing recovered');
    }
  }
  // Under the bridge?
  const underBridge = Math.abs(plane.z + 60) < 26 && plane.y < 134 && Math.abs(plane.x) < 560
    && !plane.onGround;
  if (underBridge && !bridgeLatch) {
    bridgeLatch = true;
    state.lifetime.bridgePasses++;
    toast('Under the suspension bridge!');
  } else if (Math.abs(plane.z + 60) > 160) bridgeLatch = false;
  // Refuel and repair while stopped at the strip or base pad.
  if (plane.onGround && plane.speed < 2
      && Math.hypot(plane.x - WORLD.runway.x, plane.z - WORLD.runway.z) < 420) {
    plane.fuel = Math.min(handling.fuelCap, plane.fuel + dt * 26);
    for (const part of Object.keys(plane.parts))
      plane.parts[part] = Math.min(1, plane.parts[part] + dt * 0.05);
  }
  // Objective progress.
  const before = currentObjective(run);
  const result = checkObjective(run, plane, handling, dt);
  if (result === 'complete') {
    if (before?.kind === 'survey') state.lifetime.surveys++;
    if (before?.kind === 'ring') state.lifetime.rings++;
    sound.objectiveDone();
    if (run.finished) { finishSortie(); return; }
    hud.showBanner(`Objective complete — ${currentObjective(run).label}`, 2.8);
  } else if (result === 'retry') {
    hud.showBanner('That drop missed the ring — fetch the load again', 3);
  }
  hud.update(dt, plane, run, currentObjective(run), handling);
  sound.update(plane, true);
}

// ---------- screenshot poses (real renders of the game, deterministic) ----------
function setupShot(mode) {
  if (mode === 'cover') {
    run = newSortieRun(SORTIES[3]); // Bridge Crew Supplies, delivering
    run.objectiveIndex = 1;
    weather = WEATHERS.dusk;
    plane = newPlaneState(spec);
    Object.assign(plane, { x: -408, y: 218, z: 88, heading: 1.12, pitch: 0.03,
                           roll: -0.20, speed: 54, throttle: 0.72, onGround: false,
                           windNow: 5.2 });
    plane.load = { name: 'Cable reels', mass: 560, swingX: 0.17, swingZ: -0.10,
                   velX: 0, velZ: 0, x: plane.x + 7, y: plane.y - 19, z: plane.z - 3 };
    screen = 'flying';
    hudRoot.classList.remove('hidden');
    overlay.innerHTML = '';
    run.hint = 'Damp the swing, then set the reels on the bridge deck';
    hud.update(0, plane, run, currentObjective(run), handling);
  } else if (mode === 'storm') {
    run = newSortieRun(SORTIES[7]); // Storm Run to the Relay
    run.objectiveIndex = 1;
    weather = WEATHERS.storm;
    plane = newPlaneState(spec);
    Object.assign(plane, { x: WORLD.runway.x + 34, y: 85, z: 1406, heading: -0.04,
                           pitch: -0.05, roll: 0.14, speed: 44, throttle: 0.58,
                           onGround: false, fuel: 190, windNow: 13.5 });
    plane.load = { name: 'Relay battery', mass: 380, swingX: -0.22, swingZ: 0.08,
                   velX: 0, velZ: 0, x: plane.x - 4, y: plane.y - 19, z: plane.z - 6 };
    screen = 'flying';
    hudRoot.classList.remove('hidden');
    overlay.innerHTML = '';
    run.hint = 'Storm approach — follow the PAPI lights';
    hud.update(0, plane, run, currentObjective(run), handling);
  } else if (mode === 'board') {
    showScreen('board');
    plane = newPlaneState(spec);
  } else if (mode === 'hangar') {
    showScreen('hangar');
    plane = newPlaneState(spec);
  } else if (mode === 'menu') {
    showScreen('menu');
    plane = newPlaneState(spec);
    Object.assign(plane, { x: WORLD.runway.x + 6, y: 26.5, z: 1010, heading: 0.4 });
  }
  time = 12.5;
}

// ---------- main loop ----------
let lastTimestamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.08, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (shotMode) dt = 0;
  time += dt;
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) toastEl.classList.remove('show');
  }
  if (!shotMode) {
    if (screen === 'flying') {
      if (input.wasPressed('p', 'escape')) showScreen('paused');
      else if (input.wasPressed('c')) {
        cameraMode = (cameraMode + 1) % 3;
        toast(['Chase camera', 'Cockpit camera', 'Tower camera'][cameraMode]);
      } else stepFlying(dt);
    } else if (screen === 'paused') {
      if (input.wasPressed('p', 'escape')) showScreen('flying');
    } else if (screen === 'menu' && input.wasPressed('enter')) {
      const next = SORTIES.find((s) => !state.completed[s.id]) || SORTIES[0];
      startSortie(next.id);
    }
    if (input.wasPressed('m')) {
      sound.muted = !sound.muted;
      toast(sound.muted ? 'Sound off' : 'Sound on');
    }
  }
  const camera = updateCamera(Math.max(dt, 0.016));
  renderer.draw({ weather, camera, dynamic: buildDynamicScene(), emissiveDynamic: true });
  input.endFrame();
  if (shotMode) window.__shotReady = true;
}

refreshHandling();
plane = newPlaneState(spec);
if (shotMode) setupShot(shotMode);
else showScreen('menu');
requestAnimationFrame(frame);
