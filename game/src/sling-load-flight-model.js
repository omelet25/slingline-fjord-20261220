// Slingline Fjord — flight model and the signature sling-load pendulum.
// The load hangs on a cable under the belly; it swings as a true pendulum,
// drags the aircraft sideways, raises the stall speed and must be damped
// by gentle flying before it can be set down. The close chase camera is
// framed so aircraft, cable, load and target stay visible together.
// 14 sorties · 28 objectives · 4 aircraft · 18 upgrades.
import { terrainHeight, surfaceKind, WORLD } from './glacier-fjord-world.js';

export const GRAVITY = 9.81;

export function newPlaneState(spec) {
  return {
    x: WORLD.runway.x, y: 26.5, z: WORLD.runway.z + 240,
    heading: 0, pitch: 0, roll: 0,
    speed: 0, vy: 0, throttle: 0,
    fuel: spec.fuel, temp: 62, damage: 0, // damage 0..1 across parts below
    parts: { engine: 1, wing: 1, gear: 1, tail: 1 },
    onGround: true, groundKind: 'runway', crashed: false, crashTimer: 0,
    load: null, // { name, mass, cable, swingX, swingZ, velX, velZ, x,y,z }
    airTime: 0, distance: 0,
  };
}

// Effective handling numbers after aircraft choice and bought upgrades.
export function handlingFor(spec, owned) {
  const h = {
    power: spec.power, stall: spec.stall, cruise: spec.cruise,
    fuelCap: spec.fuel, cable: 16, damp: 0.10, drag: 1, hull: 1,
    iceProof: false, lights: false, surveyRate: 1, quickRelease: false,
    snowProof: false, tempWarn: 118, wipers: false, rescueRate: 1,
    chute: false, navKit: false,
  };
  for (const u of owned) {
    if (u.stat === 'power') h.power += u.add;
    else if (u.stat === 'cable') h.cable += u.add;
    else if (u.stat === 'damp') h.damp += u.add;
    else if (u.stat === 'fuel') h.fuelCap += u.add;
    else if (u.stat === 'drag') h.drag += u.add;
    else if (u.stat === 'hull') h.hull += u.add;
    else if (u.stat === 'ice') h.iceProof = true;
    else if (u.stat === 'lights') h.lights = true;
    else if (u.stat === 'survey') h.surveyRate += u.add;
    else if (u.stat === 'release') h.quickRelease = true;
    else if (u.stat === 'stall') h.stall += u.add;
    else if (u.stat === 'snow') h.snowProof = true;
    else if (u.stat === 'temp') h.tempWarn -= 14;
    else if (u.stat === 'rain') h.wipers = true;
    else if (u.stat === 'rescue') h.rescueRate += u.add;
    else if (u.stat === 'chute') h.chute = true;
    else if (u.stat === 'nav') h.navKit = true;
  }
  return h;
}

export function forwardVector(plane) {
  return [Math.sin(plane.heading) * Math.cos(plane.pitch),
          Math.sin(plane.pitch),
          -Math.cos(plane.heading) * Math.cos(plane.pitch)];
}
export function headingDegrees(plane) {
  return ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
}
export function loadSwingDegrees(plane) {
  if (!plane.load) return 0;
  return Math.hypot(plane.load.swingX, plane.load.swingZ) * 180 / Math.PI;
}

// One physics step. input: { pitch, roll, throttleDelta, brake }
// env: { wind, gust, weather }  returns events: 'takeoff' | 'touchdown' |
// 'crash' | 'splash' with details on plane.lastTouch.
export function stepFlight(plane, spec, handling, input, env, dt) {
  const events = [];
  if (plane.crashed) {
    plane.crashTimer -= dt;
    plane.speed = Math.max(0, plane.speed - 30 * dt);
    return events;
  }
  const loadMass = plane.load ? plane.load.mass : 0;
  const massRatio = (spec.mass + loadMass) / spec.mass;
  const stall = handling.stall * Math.sqrt(massRatio)
    / Math.max(0.55, Math.cos(plane.roll));
  plane.stallSpeed = stall;

  // Throttle and engine temperature.
  plane.throttle = Math.max(0, Math.min(1, plane.throttle + input.throttleDelta * dt));
  if (plane.fuel <= 0) plane.throttle = 0;
  const burn = plane.throttle * (0.55 + massRatio * 0.35) * dt;
  plane.fuel = Math.max(0, plane.fuel - burn);
  const targetTemp = 58 + plane.throttle * 74 - plane.speed * 0.22;
  plane.temp += (targetTemp - plane.temp) * Math.min(1, dt * 0.25);
  if (plane.temp > 132) plane.parts.engine = Math.max(0.35, plane.parts.engine - dt * 0.01);

  // Attitude: control authority grows with airspeed; the load fights roll.
  const authority = Math.max(0.25, Math.min(1.15, plane.speed / 34)) / Math.sqrt(massRatio);
  const targetRoll = input.roll * 0.95;
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 2.6 * authority);
  if (plane.load) plane.roll += plane.load.swingX * dt * 0.35 / massRatio;
  const targetPitch = input.pitch * 0.42;
  plane.pitch += (targetPitch - plane.pitch) * Math.min(1, dt * 2.2 * authority);
  if (plane.speed < stall && !plane.onGround)
    plane.pitch -= dt * 0.55; // nose drops in the stall
  plane.pitch = Math.max(-0.65, Math.min(0.55, plane.pitch));

  // Turn rate from bank; wind drifts the ground track.
  if (!plane.onGround || plane.speed > 8)
    plane.heading += Math.tan(plane.roll) * GRAVITY / Math.max(18, plane.speed) * dt;

  // Speed: thrust against drag and gravity along the flight path.
  const thrust = plane.throttle * 15.5 * handling.power * plane.parts.engine / massRatio;
  const drag = 0.0038 * handling.drag * plane.speed * plane.speed
    * (1 + Math.abs(plane.roll) * 0.7) / massRatio;
  const icing = env.weather === 'storm' && plane.y > 260 && !handling.iceProof ? 1.6 : 0;
  plane.speed += (thrust - drag - Math.sin(plane.pitch) * GRAVITY - icing) * dt;
  plane.speed = Math.max(0, Math.min(112, plane.speed));
  if (input.brake && plane.onGround) plane.speed = Math.max(0, plane.speed - 14 * dt);

  // Vertical speed from pitch and lift margin over the stall.
  const liftMargin = plane.speed / Math.max(10, stall);
  let vy = Math.sin(plane.pitch) * plane.speed * 0.92;
  if (liftMargin < 1 && !plane.onGround) vy -= (1 - liftMargin) * 26;
  if (plane.onGround && plane.speed > stall * 1.08 && plane.pitch > 0.04) {
    plane.onGround = false;
    events.push('takeoff');
  }
  plane.vy = plane.onGround ? 0 : vy;

  // Wind and gusts (storm sorties push the aircraft and excite the load).
  const gustPhase = env.time * 0.9 + plane.x * 0.002;
  const gust = Math.sin(gustPhase) * env.gust + Math.sin(env.time * 2.7) * env.gust * 0.4;
  const windX = env.wind * 0.62 + gust, windZ = env.wind * 0.30 + gust * 0.4;
  plane.windNow = Math.hypot(windX, windZ);

  const fwd = forwardVector(plane);
  const prevY = plane.y;
  plane.x += (fwd[0] * plane.speed + windX * (plane.onGround ? 0 : 0.55)) * dt;
  plane.z += (fwd[2] * plane.speed + windZ * (plane.onGround ? 0 : 0.55)) * dt;
  plane.y += plane.vy * dt;
  plane.distance += plane.speed * dt;
  if (!plane.onGround) plane.airTime += dt;

  // Sling-load pendulum: swing angles driven by aircraft acceleration.
  if (plane.load) {
    const L = plane.load, cable = handling.cable;
    const accelX = Math.tan(plane.roll) * GRAVITY * 0.8 + gust * 1.4;
    const accelZ = -Math.sin(plane.pitch) * GRAVITY * 0.7
      - (input.throttleDelta > 0 ? 1.2 : 0);
    const omega2 = GRAVITY / cable;
    L.velX += (-omega2 * Math.sin(L.swingX) - handling.damp * L.velX
               - accelX / cable) * dt;
    L.velZ += (-omega2 * Math.sin(L.swingZ) - handling.damp * L.velZ
               - accelZ / cable) * dt;
    L.swingX += L.velX * dt;
    L.swingZ += L.velZ * dt;
    const drop = Math.cos(Math.hypot(L.swingX, L.swingZ)) * cable;
    const sideX = Math.sin(L.swingX) * cable, sideZ = Math.sin(L.swingZ) * cable;
    const right = [Math.cos(plane.heading), 0, Math.sin(plane.heading)];
    const fwdH = [Math.sin(plane.heading), 0, -Math.cos(plane.heading)];
    L.x = plane.x + right[0] * sideX + fwdH[0] * sideZ;
    L.z = plane.z + right[2] * sideX + fwdH[2] * sideZ;
    L.y = plane.y - 1.6 - drop;
    // A load dragged through terrain or water snags and damages the hook.
    const loadGround = Math.max(terrainHeight(L.x, L.z), WORLD.waterY);
    if (L.y < loadGround + 1.2 && plane.speed > 16) {
      plane.parts.gear = Math.max(0.3, plane.parts.gear - dt * 0.08);
      L.velX *= 0.92; L.velZ *= 0.92;
      L.y = loadGround + 1.2;
    }
  }

  // Ground contact: runway, water, ice, snow or rough land.
  const groundY = groundHeightAt(plane);
  const gearClearance = 2.3;
  if (plane.y <= groundY + gearClearance) {
    const sink = -Math.min(0, plane.vy);
    const wasAirborne = !plane.onGround;
    plane.y = groundY + gearClearance;
    if (wasAirborne && prevY > groundY + gearClearance) {
      const kind = surfaceKind(plane.x, plane.z);
      const onRunway = Math.abs(plane.x - WORLD.runway.x) < WORLD.runway.width / 2 + 6
        && Math.abs(plane.z - WORLD.runway.z) < WORLD.runway.length / 2;
      const gentle = sink < 2.6 && Math.abs(plane.roll) < 0.22;
      const rough = !onRunway && kind === 'land';
      const snowBite = kind === 'snow' && !handling.snowProof ? 1.8 : 1;
      plane.lastTouch = { sink, kind: onRunway ? 'runway' : kind, speed: plane.speed,
                          x: plane.x, z: plane.z, gentle };
      if (sink > 7.5 * handling.hull / snowBite || (rough && sink > 4.2)
          || Math.abs(plane.roll) > 0.62) {
        if (handling.chute && !plane.chuteUsed) {
          plane.chuteUsed = true;
          plane.parts.wing = Math.max(0.4, plane.parts.wing - 0.3);
          events.push('chute-save');
        } else {
          plane.crashed = true; plane.crashTimer = 2.2;
          plane.damage = 1;
          events.push('crash');
          return events;
        }
      }
      if (sink > 3.4) {
        plane.parts.gear = Math.max(0.25, plane.parts.gear - (sink - 3) * 0.09 / handling.hull);
        plane.parts.wing = Math.max(0.4, plane.parts.wing - (sink - 3.4) * 0.04);
      }
      events.push(kind === 'water' && !onRunway ? 'splash' : 'touchdown');
    }
    plane.onGround = true;
    plane.vy = 0;
    if (plane.speed < 3) plane.pitch *= 0.8;
    const friction = surfaceKind(plane.x, plane.z) === 'water' ? 0.55 : 0.30;
    if (plane.throttle < 0.25) plane.speed = Math.max(0, plane.speed - friction * 9 * dt);
  } else if (plane.y > groundY + gearClearance + 1.5) {
    plane.onGround = false;
  }

  // World bounds: turn back gently at the fjord mouth and the ice cap.
  const R = 2150;
  plane.x = Math.max(-R, Math.min(R, plane.x));
  plane.z = Math.max(-R, Math.min(R, plane.z));
  plane.y = Math.min(1500, plane.y);
  plane.damage = 1 - (plane.parts.engine + plane.parts.wing
                      + plane.parts.gear + plane.parts.tail) / 4;
  return events;
}

export function groundHeightAt(plane) {
  const terrain = terrainHeight(plane.x, plane.z);
  const onRunway = Math.abs(plane.x - WORLD.runway.x) < WORLD.runway.width / 2 + 8
    && Math.abs(plane.z - WORLD.runway.z) < WORLD.runway.length / 2 + 10;
  if (onRunway) return 22.8;
  return Math.max(terrain, WORLD.waterY);
}

// Hook or release the sling load. Returns a message key for the HUD.
export function toggleLoad(plane, objective, handling) {
  if (plane.load) {
    const dropped = plane.load;
    plane.load = null;
    return { action: 'released', load: dropped };
  }
  if (!objective || objective.kind !== 'pickup') return { action: 'none' };
  const dist = Math.hypot(plane.x - objective.x, plane.z - objective.z);
  const heightAbove = plane.y - objective.y;
  if (dist > 80 || heightAbove > handling.cable + 36 || plane.speed > 34)
    return { action: 'too-far', dist };
  plane.load = {
    name: objective.load, mass: objective.mass,
    swingX: 0.06, swingZ: -0.04, velX: 0, velZ: 0,
    x: objective.x, y: objective.y + 2, z: objective.z,
  };
  return { action: 'hooked', load: plane.load };
}
