// Slingline Fjord — data declarations: 14 sorties, 28 objectives, 4 aircraft,
// 18 upgrades, 20 achievements, 8 gauges. Signature mechanic: the swinging
// sling load on a cable (pendulum physics that changes how the aircraft flies).
export const VOLUME = {
  sorties: 14, objectives: 28, aircraft: 4,
  upgrades: 18, achievements: 20, gauges: 8,
};
export const VOLUME_STRIP =
  '14 SORTIES · 28 OBJECTIVES · 4 AIRCRAFT · 18 UPGRADES · 20 ACHIEVEMENTS · 8 GAUGES';

// Objective kinds: ring (fly through), pickup (hook the sling load),
// deliver (drop the load in the target ring), land (touch down in the zone),
// survey (hold the camera ring steady), rescue (land beside the flare).
// Each sortie: two objectives, a weather profile, a par time and a briefing.
export const SORTIES = [
  { id: 's01', name: 'First Light over the Ice', type: 'Survey', weather: 'dawn', wind: 2, par: 150,
    brief: 'Thread the dawn rings from the strip to the glacier snout and back.',
    objectives: [
      { kind: 'ring', label: 'Ring 1 — harbour mouth', x: -180, y: 150, z: 420 },
      { kind: 'ring', label: 'Ring 2 — glacier snout', x: 60, y: 210, z: -1150 } ] },
  { id: 's02', name: 'Generator for the Lighthouse', type: 'Sling load', weather: 'dawn', wind: 3, par: 210,
    brief: 'Hook the generator crate at the base pad and set it down by the lighthouse.',
    objectives: [
      { kind: 'pickup', label: 'Hook the generator crate', x: -430, y: 26, z: 760, load: 'Generator crate', mass: 420 },
      { kind: 'deliver', label: 'Set it down at the lighthouse', x: 430, y: 60, z: 1180, radius: 55 } ] },
  { id: 's03', name: 'Climber on the Blue Shelf', type: 'Rescue', weather: 'day', wind: 4, par: 200,
    brief: 'A climber waits by an orange flare on the ice shelf. Land close, then lift away.',
    objectives: [
      { kind: 'rescue', label: 'Land beside the flare', x: 300, y: 96, z: -760, radius: 70 },
      { kind: 'land', label: 'Bring them home to the strip', x: -520, y: 24, z: 900, radius: 90 } ] },
  { id: 's04', name: 'Bridge Crew Supplies', type: 'Sling load', weather: 'day', wind: 5, par: 220,
    brief: 'Carry steel cable reels to the suspension bridge crew mid-span.',
    objectives: [
      { kind: 'pickup', label: 'Hook the cable reels', x: -430, y: 26, z: 760, load: 'Cable reels', mass: 560 },
      { kind: 'deliver', label: 'Deliver to the bridge deck', x: 0, y: 150, z: -60, radius: 60 } ] },
  { id: 's05', name: 'Calving Front Survey', type: 'Survey', weather: 'day', wind: 4, par: 180,
    brief: 'Hold each survey ring steady for three seconds while the ice calves below.',
    objectives: [
      { kind: 'survey', label: 'Survey ring — west front', x: -240, y: 230, z: -1320, hold: 3 },
      { kind: 'survey', label: 'Survey ring — east front', x: 260, y: 250, z: -1400, hold: 3 } ] },
  { id: 's06', name: 'Fuel Drums to the Hut', type: 'Sling load', weather: 'dusk', wind: 6, par: 230,
    brief: 'Two fuel drums for the mountain hut. The load will swing — fly it gentle.',
    objectives: [
      { kind: 'pickup', label: 'Hook the fuel drums', x: -430, y: 26, z: 760, load: 'Fuel drums', mass: 640 },
      { kind: 'deliver', label: 'Set down at the hut clearing', x: -640, y: 210, z: -420, radius: 55 } ] },
  { id: 's07', name: 'Fishing Boat in the Swell', type: 'Rescue', weather: 'dusk', wind: 7, par: 210,
    brief: 'Touch down on the water beside the boat, take the crew aboard, lift off again.',
    objectives: [
      { kind: 'rescue', label: 'Alight beside the boat', x: 160, y: 4, z: 1560, radius: 80, water: true },
      { kind: 'land', label: 'Land back at the strip', x: -520, y: 24, z: 900, radius: 90 } ] },
  { id: 's08', name: 'Storm Run to the Relay', type: 'Storm haul', weather: 'storm', wind: 13, par: 240,
    brief: 'A storm is closing the fjord. Get the relay battery to the ridge mast anyway.',
    objectives: [
      { kind: 'pickup', label: 'Hook the relay battery', x: -430, y: 26, z: 760, load: 'Relay battery', mass: 380 },
      { kind: 'deliver', label: 'Deliver to the ridge mast', x: 660, y: 330, z: -260, radius: 60 } ] },
  { id: 's09', name: 'Night Approach Practice', type: 'Survey', weather: 'night', wind: 3, par: 170,
    brief: 'Follow the lit rings down the fjord and land on the PAPI lights.',
    objectives: [
      { kind: 'ring', label: 'Night ring — mid fjord', x: -60, y: 180, z: 60 },
      { kind: 'land', label: 'Land on the PAPI approach', x: -520, y: 24, z: 900, radius: 80 } ] },
  { id: 's10', name: 'Ice Road Markers', type: 'Sling load', weather: 'day', wind: 5, par: 225,
    brief: 'Drop marker poles along the frozen inlet so the snowcat can find the road.',
    objectives: [
      { kind: 'pickup', label: 'Hook the marker poles', x: -430, y: 26, z: 760, load: 'Marker poles', mass: 300 },
      { kind: 'deliver', label: 'Drop at the inlet flags', x: 380, y: 40, z: -980, radius: 65 } ] },
  { id: 's11', name: 'Whale Watch Transect', type: 'Survey', weather: 'dawn', wind: 3, par: 185,
    brief: 'Fly the transect rings low over the water where the whales surface.',
    objectives: [
      { kind: 'ring', label: 'Transect ring — south', x: 120, y: 90, z: 1420 },
      { kind: 'ring', label: 'Transect ring — north', x: -140, y: 110, z: 240 } ] },
  { id: 's12', name: 'Avalanche Probe Team', type: 'Rescue', weather: 'day', wind: 6, par: 215,
    brief: 'Land the probe team on the high snowfield, then return for the evening.',
    objectives: [
      { kind: 'rescue', label: 'Land on the snowfield', x: -560, y: 300, z: -980, radius: 75 },
      { kind: 'land', label: 'Return to the strip', x: -520, y: 24, z: 900, radius: 90 } ] },
  { id: 's13', name: 'Storm: Medicine to the Village', type: 'Storm haul', weather: 'storm', wind: 15, par: 250,
    brief: 'The village clinic needs the medicine chest before the storm peaks.',
    objectives: [
      { kind: 'pickup', label: 'Hook the medicine chest', x: -430, y: 26, z: 760, load: 'Medicine chest', mass: 240 },
      { kind: 'deliver', label: 'Deliver to the village green', x: 560, y: 46, z: 640, radius: 60 } ] },
  { id: 's14', name: 'The Long Dusk Circuit', type: 'Survey', weather: 'dusk', wind: 5, par: 260,
    brief: 'One circuit of the whole fjord at last light: glacier, bridge, lighthouse, home.',
    objectives: [
      { kind: 'ring', label: 'Circuit ring — glacier', x: 0, y: 260, z: -1500 },
      { kind: 'land', label: 'Land home before dark', x: -520, y: 24, z: 900, radius: 85 } ] },
];

// Four aircraft: a floatplane, a ski-plane, a heavy lifter and a fast scout.
// mass and power feed the flight model; slingCap is the heaviest load it hooks.
export const AIRCRAFT = [
  { id: 'a1', name: 'Kittiwake Floatplane', role: 'Water and strip all-rounder',
    mass: 1450, power: 1.0, cruise: 52, stall: 24, slingCap: 700, fuel: 320,
    paint: [0.96, 0.95, 0.92], trim: [0.95, 0.42, 0.10], gear: 'floats', wing: 11.5 },
  { id: 'a2', name: 'Ptarmigan Ski-Plane', role: 'Snowfields and glacier shelves',
    mass: 1280, power: 0.94, cruise: 49, stall: 22, slingCap: 560, fuel: 280,
    paint: [0.88, 0.92, 0.96], trim: [0.10, 0.35, 0.62], gear: 'skis', wing: 11.0 },
  { id: 'a3', name: 'Musk Ox Lifter', role: 'Heavy sling loads, slow and steady',
    mass: 2100, power: 1.28, cruise: 47, stall: 26, slingCap: 1100, fuel: 460,
    paint: [0.93, 0.80, 0.42], trim: [0.16, 0.20, 0.24], gear: 'wheels', wing: 13.5 },
  { id: 'a4', name: 'Saker Scout', role: 'Fast survey work, light loads only',
    mass: 980, power: 1.12, cruise: 68, stall: 28, slingCap: 320, fuel: 240,
    paint: [0.20, 0.24, 0.30], trim: [0.98, 0.62, 0.12], gear: 'wheels', wing: 9.5 },
];

// 18 upgrades bought with sortie earnings; each changes a flight-model number.
export const UPGRADES = [
  { id: 'u01', name: 'Turbocharger', cost: 900, stat: 'power', add: 0.10, note: '+10% engine power at altitude' },
  { id: 'u02', name: 'Longer sling cable', cost: 500, stat: 'cable', add: 6, note: 'Slower, gentler load swing' },
  { id: 'u03', name: 'Load damper winch', cost: 1100, stat: 'damp', add: 0.5, note: 'Pendulum swing settles twice as fast' },
  { id: 'u04', name: 'Aux fuel tank', cost: 700, stat: 'fuel', add: 120, note: '+120 litres of range' },
  { id: 'u05', name: 'Streamlined floats', cost: 650, stat: 'drag', add: -0.08, note: 'Less drag, higher cruise' },
  { id: 'u06', name: 'Reinforced airframe', cost: 800, stat: 'hull', add: 0.35, note: 'Harder landings forgiven' },
  { id: 'u07', name: 'Heated pitot and de-ice', cost: 600, stat: 'ice', add: 1, note: 'No icing slowdown in storm cloud' },
  { id: 'u08', name: 'Bright landing lights', cost: 350, stat: 'lights', add: 1, note: 'Night approaches read earlier' },
  { id: 'u09', name: 'Survey camera gimbal', cost: 750, stat: 'survey', add: 0.4, note: 'Survey rings hold 40% faster' },
  { id: 'u10', name: 'Cargo hook quick-release', cost: 450, stat: 'release', add: 1, note: 'Drop a swinging load instantly' },
  { id: 'u11', name: 'High-lift flaps', cost: 850, stat: 'stall', add: -3, note: 'Stall speed down 3 m/s' },
  { id: 'u12', name: 'Rugged skis', cost: 400, stat: 'snow', add: 1, note: 'Soft snow landings stay gentle' },
  { id: 'u13', name: 'Engine monitor', cost: 300, stat: 'temp', add: 1, note: 'Overheat warning comes sooner' },
  { id: 'u14', name: 'Windshield wipers', cost: 250, stat: 'rain', add: 1, note: 'Storm rain clears from the glass' },
  { id: 'u15', name: 'Rescue winch crew', cost: 950, stat: 'rescue', add: 0.5, note: 'Rescue pickups board in half the time' },
  { id: 'u16', name: 'Composite propeller', cost: 1000, stat: 'power', add: 0.07, note: '+7% thrust, quieter climb' },
  { id: 'u17', name: 'Ballistic parachute', cost: 1200, stat: 'chute', add: 1, note: 'One free save from a fatal crash' },
  { id: 'u18', name: 'Fjord charts and beacon kit', cost: 550, stat: 'nav', add: 1, note: 'Objectives show range and bearing' },
];

// 20 achievements checked after every sortie and landing.
export const ACHIEVEMENTS = [
  { id: 'ac01', name: 'First Hook', note: 'Pick up a sling load' },
  { id: 'ac02', name: 'Gentle Hands', note: 'Deliver a load with swing under 4 degrees' },
  { id: 'ac03', name: 'Pendulum Tamer', note: 'Recover a load swinging past 25 degrees' },
  { id: 'ac04', name: 'Greased It', note: 'Land with a sink rate under 0.8 m/s' },
  { id: 'ac05', name: 'Water Baby', note: 'Alight on the fjord and lift off again' },
  { id: 'ac06', name: 'Glacier Guest', note: 'Land on the ice shelf' },
  { id: 'ac07', name: 'Storm Runner', note: 'Finish a storm sortie' },
  { id: 'ac08', name: 'Night Owl', note: 'Finish a night sortie' },
  { id: 'ac09', name: 'Ring Threader', note: 'Pass 10 rings in total' },
  { id: 'ac10', name: 'Surveyor', note: 'Hold 4 survey rings steady' },
  { id: 'ac11', name: 'Lifeline', note: 'Complete 3 rescue sorties' },
  { id: 'ac12', name: 'Heavy Hauler', note: 'Deliver a load over 600 kg' },
  { id: 'ac13', name: 'Fuel Miser', note: 'Finish a sortie with 60% fuel left' },
  { id: 'ac14', name: 'On the Numbers', note: 'Touch down within 30 m of the aim point' },
  { id: 'ac15', name: 'Bridge Threader', note: 'Fly under the suspension bridge' },
  { id: 'ac16', name: 'Lighthouse Keeper', note: 'Deliver to the lighthouse' },
  { id: 'ac17', name: 'Full Hangar', note: 'Own all 4 aircraft' },
  { id: 'ac18', name: 'Fitted Out', note: 'Buy 9 upgrades' },
  { id: 'ac19', name: 'Fjord Veteran', note: 'Finish all 14 sorties' },
  { id: 'ac20', name: 'Golden Hour', note: 'Finish the Long Dusk Circuit under par' },
];

// The 8 cockpit gauges shown on the instrument strip.
export const GAUGES = [
  { id: 'spd', label: 'SPD', unit: 'kt' },
  { id: 'alt', label: 'ALT', unit: 'm' },
  { id: 'hdg', label: 'HDG', unit: '°' },
  { id: 'vsi', label: 'VSI', unit: 'm/s' },
  { id: 'fuel', label: 'FUEL', unit: 'L' },
  { id: 'swing', label: 'SWING', unit: '°' },
  { id: 'temp', label: 'ENG', unit: '°C' },
  { id: 'wind', label: 'WIND', unit: 'kt' },
];

export const WEATHERS = {
  dawn:  { label: 'Dawn',  sun: [0.55, 0.28, -0.79], skyTop: [0.16, 0.30, 0.55], skyLow: [0.98, 0.62, 0.34],
           fog: [0.72, 0.62, 0.58], fogNear: 900, fogFar: 5200, ambient: 0.64, rain: 0, gust: 0.4 },
  day:   { label: 'Day',   sun: [0.45, 0.78, -0.44], skyTop: [0.20, 0.45, 0.78], skyLow: [0.78, 0.86, 0.94],
           fog: [0.74, 0.82, 0.90], fogNear: 1200, fogFar: 6400, ambient: 0.68, rain: 0, gust: 0.5 },
  dusk:  { label: 'Dusk',  sun: [-0.42, 0.20, -0.88], skyTop: [0.22, 0.30, 0.58], skyLow: [0.99, 0.56, 0.28],
           fog: [0.66, 0.52, 0.52], fogNear: 900, fogFar: 5200, ambient: 0.60, rain: 0, gust: 0.6 },
  night: { label: 'Night', sun: [-0.30, 0.55, 0.78], skyTop: [0.015, 0.03, 0.09], skyLow: [0.10, 0.16, 0.30],
           fog: [0.05, 0.08, 0.16], fogNear: 500, fogFar: 3400, ambient: 0.40, rain: 0, gust: 0.3 },
  storm: { label: 'Storm', sun: [0.20, 0.35, -0.60], skyTop: [0.16, 0.20, 0.28], skyLow: [0.42, 0.48, 0.55],
           fog: [0.40, 0.46, 0.53], fogNear: 300, fogFar: 2400, ambient: 0.58, rain: 1, gust: 2.6 },
};
