// Slingline Fjord — sortie objectives, scoring, PAPI approach lights and
// landing grades. Ring, pickup, deliver, land, survey and rescue targets
// across 14 sorties and 28 objectives, with 20 achievements.
import { loadSwingDegrees } from './sling-load-flight-model.js';
import { WORLD } from './glacier-fjord-world.js';

export function newSortieRun(sortie) {
  return {
    sortie, objectiveIndex: 0, startedAt: 0, elapsed: 0,
    surveyHold: 0, rescueTimer: 0, finished: false,
    ringsPassed: 0, deliveries: [], landings: [], messages: [],
  };
}
export function currentObjective(run) {
  return run.sortie.objectives[run.objectiveIndex] || null;
}
export function objectiveDistance(plane, objective) {
  if (!objective) return 0;
  return Math.hypot(plane.x - objective.x, plane.y - objective.y, plane.z - objective.z);
}
export function objectiveBearing(plane, objective) {
  if (!objective) return 0;
  const dx = objective.x - plane.x, dz = objective.z - plane.z;
  return ((Math.atan2(dx, -dz) * 180 / Math.PI) + 360) % 360;
}

// Checks the current objective each step. Returns 'complete' when it is met,
// 'hint' with run.hint set for near-miss guidance, or null.
export function checkObjective(run, plane, handling, dt) {
  const obj = currentObjective(run);
  if (!obj || run.finished) return null;
  run.hint = '';
  const dist2d = Math.hypot(plane.x - obj.x, plane.z - obj.z);
  const dist3d = objectiveDistance(plane, obj);
  if (obj.kind === 'ring') {
    if (dist3d < 42) { run.ringsPassed++; return complete(run); }
    if (dist3d < 160) run.hint = 'Ring ahead — line up the orange hoop';
  } else if (obj.kind === 'survey') {
    if (dist3d < 95 && Math.abs(plane.roll) < 0.35 && plane.speed > 26) {
      run.surveyHold += dt * handling.surveyRate;
      run.hint = `Holding the survey ring… ${Math.min(100, run.surveyHold / obj.hold * 100).toFixed(0)}%`;
      if (run.surveyHold >= obj.hold) { run.ringsPassed++; return complete(run); }
    } else {
      run.surveyHold = Math.max(0, run.surveyHold - dt * 0.6);
      if (dist3d < 220) run.hint = 'Enter the ring level and steady to survey';
    }
  } else if (obj.kind === 'pickup') {
    if (plane.load) return complete(run);
    if (dist2d < 150) run.hint = 'Slow over the crate, then press E to hook the sling load';
  } else if (obj.kind === 'deliver') {
    if (!plane.load) {
      // Released: success if the drop landed inside the target ring.
      if (run.lastDrop && Math.hypot(run.lastDrop.x - obj.x, run.lastDrop.z - obj.z) < obj.radius) {
        run.deliveries.push({ swing: run.lastDrop.swing, mass: run.lastDrop.mass });
        return complete(run);
      }
      run.hint = 'Load away outside the ring — hook it again from the pad';
      run.objectiveIndex = Math.max(0, run.objectiveIndex - 1);
      run.lastDrop = null;
      return 'retry';
    }
    const swing = loadSwingDegrees(plane);
    if (dist2d < obj.radius + 90)
      run.hint = swing > 12
        ? `Swing ${swing.toFixed(0)}° — damp it with gentle turns before release (E)`
        : 'Over the target ring — press E to set the load down';
  } else if (obj.kind === 'rescue' || obj.kind === 'land') {
    const stopped = plane.onGround && plane.speed < 6 && dist2d < obj.radius;
    if (stopped) {
      run.rescueTimer += dt * handling.rescueRate;
      run.hint = obj.kind === 'rescue'
        ? `Boarding… ${Math.min(100, run.rescueTimer / 2.4 * 100).toFixed(0)}%`
        : 'Touchdown in the zone — rolling to a stop';
      if (run.rescueTimer >= (obj.kind === 'rescue' ? 2.4 : 0.6)) return complete(run);
    } else {
      run.rescueTimer = Math.max(0, run.rescueTimer - dt);
      if (dist2d < 320 && !plane.onGround)
        run.hint = obj.water ? 'Alight on the water beside the flare'
                             : 'Land in the marked zone and stop';
    }
  }
  return null;
}
function complete(run) {
  run.objectiveIndex++;
  run.surveyHold = 0; run.rescueTimer = 0; run.lastDrop = null;
  if (run.objectiveIndex >= run.sortie.objectives.length) run.finished = true;
  return 'complete';
}

// Score a finished sortie: base pay, time bonus, gentle handling, fuel left.
export function scoreSortie(run, plane, spec) {
  const base = 420 + run.sortie.objectives.length * 160
    + (run.sortie.weather === 'storm' ? 380 : run.sortie.weather === 'night' ? 220 : 0);
  const timeBonus = Math.max(0, Math.round((run.sortie.par - run.elapsed) * 2.2));
  const gentleBonus = run.deliveries.reduce(
    (sum, d) => sum + (d.swing < 4 ? 180 : d.swing < 10 ? 90 : 0), 0);
  const landingBonus = run.landings.reduce(
    (sum, l) => sum + (l.sink < 0.8 ? 160 : l.sink < 1.8 ? 80 : 0), 0);
  const fuelBonus = Math.round(Math.max(0, plane.fuel) / spec.fuel * 120);
  const damageCost = Math.round(plane.damage * 500);
  const total = Math.max(60, base + timeBonus + gentleBonus + landingBonus + fuelBonus - damageCost);
  const stars = total > base + 520 ? 3 : total > base + 240 ? 2 : 1;
  return { base, timeBonus, gentleBonus, landingBonus, fuelBonus, damageCost, total, stars };
}

export function landingGrade(touch) {
  if (!touch) return '';
  if (touch.sink < 0.8) return 'Greased it — barely a ripple';
  if (touch.sink < 1.8) return 'Smooth touchdown';
  if (touch.sink < 3.4) return 'Firm arrival';
  return 'Heavy landing — check the gear';
}

// PAPI: four lights beside the runway threshold; two red two white on slope.
export function papiState(plane) {
  const thresholdZ = WORLD.runway.z + WORLD.runway.length / 2;
  const dist = plane.z - thresholdZ; // approaching from the south, heading north
  if (dist < 0 || dist > 2400 || Math.abs(plane.x - WORLD.runway.x) > 420) return null;
  const slope = Math.atan2(plane.y - 24, Math.max(60, dist)) * 180 / Math.PI;
  const whites = slope > 3.9 ? 4 : slope > 3.35 ? 3 : slope > 2.65 ? 2 : slope > 2.1 ? 1 : 0;
  return { whites, reds: 4 - whites, slope,
           label: whites === 2 ? 'On slope' : whites > 2 ? 'Too high' : 'Too low' };
}

// Achievement ids earned by a finished run plus lifetime counters.
export function achievementsFor(run, plane, spec, lifetime) {
  const got = [];
  const has = (id) => lifetime.achievements.includes(id);
  const award = (id, cond) => { if (cond && !has(id)) got.push(id); };
  award('ac01', lifetime.hooks >= 1);
  award('ac02', run.deliveries.some((d) => d.swing < 4));
  award('ac03', lifetime.maxSwingRecovered >= 25);
  award('ac04', run.landings.some((l) => l.sink < 0.8));
  award('ac05', lifetime.waterLandings >= 1 && lifetime.takeoffs >= 2);
  award('ac06', run.landings.some((l) => l.kind === 'ice'));
  award('ac07', run.sortie.weather === 'storm' && run.finished);
  award('ac08', run.sortie.weather === 'night' && run.finished);
  award('ac09', lifetime.rings >= 10);
  award('ac10', lifetime.surveys >= 4);
  award('ac11', lifetime.rescues >= 3);
  award('ac12', run.deliveries.some((d) => d.mass > 600));
  award('ac13', run.finished && plane.fuel > spec.fuel * 0.6);
  award('ac14', run.landings.some((l) => l.aimError !== undefined && l.aimError < 30));
  award('ac15', lifetime.bridgePasses >= 1);
  award('ac16', run.sortie.id === 's02' && run.finished);
  award('ac17', lifetime.aircraftOwned >= 4);
  award('ac18', lifetime.upgradesOwned >= 9);
  award('ac19', lifetime.sortiesFinished >= 14);
  award('ac20', run.sortie.id === 's14' && run.finished && run.elapsed < run.sortie.par);
  return got;
}
