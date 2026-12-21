// Slingline Fjord — menu, mission board, hangar and results screens.
// 14 sorties · 28 objectives · 4 aircraft · 18 upgrades · 20 achievements ·
// 8 gauges, with the swinging sling load as the signature mechanic.
import { AIRCRAFT, ACHIEVEMENTS, SORTIES, UPGRADES, VOLUME_STRIP, WEATHERS } from './data-14-sorties-4-aircraft-18-upgrades.js';
import { CONTROLS_HELP } from './keyboard-mouse-controls.js';

const esc = (s) => String(s).replace(/[&<>"]/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const stars = (n) => '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n);
const weatherBadge = (w) => `<span class="badge weather-${w}">${WEATHERS[w].label}</span>`;
const rgb = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;

// Side-profile art for each aircraft, drawn from its own paint, trim,
// wing span and landing gear, with a sling crate on the cable.
export function aircraftArt(a) {
  const paint = rgb(a.paint), trim = rgb(a.trim);
  const wingTipX = 118 + (a.wing - 9.5) * 7;
  const bulk = a.mass > 1800 ? 9 : a.mass < 1100 ? -5 : 0;
  const gear = a.gear === 'floats'
    ? `<path d="M96 78 L104 94 M168 78 L160 94" stroke="#22303e" stroke-width="4"/>
       <rect x="72" y="94" width="128" height="11" rx="5.5" fill="${trim}"/>
       <rect x="86" y="86" width="104" height="7" rx="3.5" fill="${trim}" opacity="0.55"/>`
    : a.gear === 'skis'
      ? `<path d="M104 78 L100 96 M164 78 L168 96" stroke="#22303e" stroke-width="4"/>
         <path d="M70 100 L196 100 L208 92" fill="none" stroke="#b8331f" stroke-width="6" stroke-linecap="round"/>`
      : `<path d="M112 78 L108 92 M170 78 L174 92" stroke="#22303e" stroke-width="4"/>
         <circle cx="108" cy="96" r="10" fill="#1c242e"/><circle cx="108" cy="96" r="4" fill="#c8d4de"/>
         <circle cx="176" cy="96" r="10" fill="#1c242e"/><circle cx="176" cy="96" r="4" fill="#c8d4de"/>`;
  return `<svg class="aircraft-art" viewBox="0 0 260 112" role="img" aria-label="${esc(a.name)}">
    <line x1="132" y1="76" x2="132" y2="94" stroke="#22303e" stroke-width="3"/>
    <rect x="120" y="94" width="24" height="15" rx="2" fill="#f26d0d"/>
    <rect x="120" y="99" width="24" height="4" fill="#8a4d16"/>
    ${gear}
    <path d="M28 ${64 + bulk / 2} Q84 ${40 - bulk} 168 ${44 - bulk} L230 54 Q240 60 232 67
             L162 ${76 + bulk} Q82 ${84 + bulk} 34 72 Z" fill="${paint}" stroke="#22303e" stroke-width="2.5"/>
    <path d="M40 68 Q120 78 224 62" fill="none" stroke="${trim}" stroke-width="7"/>
    <polygon points="118,52 ${wingTipX},16 ${wingTipX + 20},16 152,54" fill="${trim}" stroke="#22303e" stroke-width="2"/>
    <polygon points="122,66 104,88 122,88 140,68" fill="${trim}" opacity="0.75"/>
    <polygon points="36,62 20,26 46,26 54,58" fill="${trim}" stroke="#22303e" stroke-width="2"/>
    <polygon points="30,68 12,80 44,80 50,66" fill="${paint}" stroke="#22303e" stroke-width="2"/>
    <path d="M142 ${46 - bulk} Q164 ${38 - bulk} 182 48 L176 56 L146 56 Z" fill="#18344e"/>
    <ellipse cx="240" cy="60" rx="4" ry="30" fill="#22303e" opacity="0.85"/>
    <circle cx="236" cy="60" r="6" fill="${trim}"/>
  </svg>`;
}

export function renderMenu(el, state) {
  const done = Object.keys(state.completed).length;
  const next = SORTIES.find((s) => !state.completed[s.id]) || SORTIES[0];
  el.innerHTML = `
  <div class="menu-hero">
    <div class="menu-kicker">GLACIER FJORD RESCUE FLYING</div>
    <h1 class="game-title">SLINGLINE<br>FJORD</h1>
    <p class="menu-tagline">Hook a crate under your belly and fly the swinging
      sling load through a dusk-lit fjord — past the glacier, under the bridge,
      down to the lighthouse — without letting the pendulum win.</p>
    <div class="volume-strip">${VOLUME_STRIP}</div>
    <div class="menu-actions">
      <button class="btn primary" data-action="fly" data-id="${next.id}">
        Fly next sortie — ${esc(next.name)}</button>
      <button class="btn" data-action="board">Mission board · 14 sorties</button>
      <button class="btn" data-action="hangar">Hangar · aircraft &amp; upgrades</button>
    </div>
    <div class="menu-stats">
      <span>Sorties done <strong>${done}/14</strong></span>
      <span>Earnings <strong>$${state.money}</strong></span>
      <span>Achievements <strong>${state.achievements.length}/20</strong></span>
      <span>Aircraft <strong>${esc(AIRCRAFT[state.selectedAircraft].name)}</strong></span>
    </div>
    <div class="fleet-strip" aria-label="Four aircraft in the hangar">
      ${AIRCRAFT.map((a) => `<figure>${aircraftArt(a)}<figcaption>${esc(a.name)}</figcaption></figure>`).join('')}
    </div>
  </div>
  <div class="menu-side">
    <h2>Four ways to work the fjord</h2>
    <ul class="feature-list">
      <li><strong>Sling load</strong> — a true pendulum on a cable; mass raises
        your stall speed and every turn starts it swinging.</li>
      <li><strong>Rescue</strong> — alight on water, ice and snow beside the flare.</li>
      <li><strong>Survey</strong> — hold the ring steady while the glacier calves.</li>
      <li><strong>Storm haul</strong> — gusts, rain and icing on the ridge run.</li>
    </ul>
    <h2>Controls</h2>
    <table class="controls-table">
      ${CONTROLS_HELP.slice(0, 6).map(([k, v]) =>
        `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}
    </table>
  </div>`;
}

export function renderBoard(el, state) {
  el.innerHTML = `
  <div class="screen-head compact">
    <h2>Mission board</h2>
    <div class="volume-strip small">${VOLUME_STRIP}</div>
    <button class="btn" data-action="menu">Back</button>
  </div>
  <div class="sortie-grid">
    ${SORTIES.map((s, i) => `
    <article class="sortie-card ${state.completed[s.id] ? 'done' : ''}">
      <div class="sortie-top">
        <span class="sortie-num">${String(i + 1).padStart(2, '0')}</span>
        <span class="badge">${esc(s.type)}</span>${weatherBadge(s.weather)}
        <span class="sortie-stars">${state.completed[s.id] ? stars(state.completed[s.id]) : ''}</span>
      </div>
      <h3>${esc(s.name)}</h3>
      <p>${esc(s.brief)}</p>
      <div class="sortie-meta">2 objectives · par ${Math.floor(s.par / 60)}:${String(s.par % 60).padStart(2, '0')} · wind ${s.wind}</div>
      <button class="btn primary small" data-action="fly" data-id="${s.id}">Fly this sortie</button>
    </article>`).join('')}
  </div>`;
}

export function renderHangar(el, state) {
  el.innerHTML = `
  <div class="screen-head compact">
    <h2>Hangar</h2>
    <div class="volume-strip small">${VOLUME_STRIP}</div>
    <div class="menu-stats"><span>Earnings <strong>$${state.money}</strong></span>
    <span>Upgrades <strong>${state.ownedUpgrades.length}/18</strong></span></div>
    <button class="btn" data-action="menu">Back</button>
  </div>
  <h3 class="section-title compact">Aircraft — 4</h3>
  <div class="aircraft-row">
    ${AIRCRAFT.map((a, i) => {
      const owned = state.ownedAircraft.includes(a.id);
      const price = [0, 1400, 2600, 2100][i];
      return `<article class="aircraft-card ${state.selectedAircraft === i ? 'selected' : ''}">
        ${aircraftArt(a)}
        <h4>${esc(a.name)}</h4><p>${esc(a.role)}</p>
        <div class="spec-grid">
          <span>Cruise <strong>${Math.round(a.cruise * 1.944)} kt</strong></span>
          <span>Stall <strong>${Math.round(a.stall * 1.944)} kt</strong></span>
          <span>Sling cap <strong>${a.slingCap} kg</strong></span>
          <span>Fuel <strong>${a.fuel} L</strong></span>
        </div>
        ${owned
          ? `<button class="btn small ${state.selectedAircraft === i ? '' : 'primary'}"
               data-action="select-aircraft" data-id="${i}">
               ${state.selectedAircraft === i ? 'Selected' : 'Select'}</button>`
          : `<button class="btn primary small" data-action="buy-aircraft" data-id="${i}"
               ${state.money < price ? 'disabled' : ''}>Buy $${price}</button>`}
      </article>`;
    }).join('')}
  </div>
  <h3 class="section-title compact">Upgrades — 18</h3>
  <div class="upgrade-grid">
    ${UPGRADES.map((u, i) => {
      const owned = state.ownedUpgrades.includes(u.id);
      return `<article class="upgrade-card ${owned ? 'owned' : ''}">
        <span class="upgrade-num">${String(i + 1).padStart(2, '0')}</span>
        <h4>${esc(u.name)}</h4><p>${esc(u.note)}</p>
        ${owned ? '<span class="owned-tag">Fitted</span>'
          : `<button class="btn small" data-action="buy-upgrade" data-id="${u.id}"
               ${state.money < u.cost ? 'disabled' : ''}>$${u.cost}</button>`}
      </article>`;
    }).join('')}
  </div>
  <h3 class="section-title">Achievements — ${state.achievements.length}/20</h3>
  <div class="achievement-grid">
    ${ACHIEVEMENTS.map((a) => `
      <div class="achievement ${state.achievements.includes(a.id) ? 'got' : ''}">
        <strong>${esc(a.name)}</strong><span>${esc(a.note)}</span>
      </div>`).join('')}
  </div>`;
}

export function renderResults(el, run, score, newAchievements) {
  const mins = Math.floor(run.elapsed / 60), secs = Math.floor(run.elapsed % 60);
  el.innerHTML = `
  <div class="results-card">
    <div class="menu-kicker">SORTIE COMPLETE</div>
    <h2>${esc(run.sortie.name)}</h2>
    <div class="results-stars">${stars(score.stars)}</div>
    <table class="score-table">
      <tr><td>Base pay</td><td>$${score.base}</td></tr>
      <tr><td>Time ${mins}:${String(secs).padStart(2, '0')} (par ${Math.floor(run.sortie.par / 60)}:${String(run.sortie.par % 60).padStart(2, '0')})</td><td>$${score.timeBonus}</td></tr>
      <tr><td>Gentle load handling</td><td>$${score.gentleBonus}</td></tr>
      <tr><td>Landing quality</td><td>$${score.landingBonus}</td></tr>
      <tr><td>Fuel remaining</td><td>$${score.fuelBonus}</td></tr>
      <tr><td>Damage repairs</td><td>−$${score.damageCost}</td></tr>
      <tr class="total"><td>Earned</td><td>$${score.total}</td></tr>
    </table>
    ${newAchievements.length ? `<div class="new-achievements">New achievements:
      ${newAchievements.map((a) => `<span>${esc(a.name)}</span>`).join('')}</div>` : ''}
    <div class="menu-actions">
      <button class="btn primary" data-action="board">Mission board</button>
      <button class="btn" data-action="hangar">Hangar</button>
      <button class="btn" data-action="menu">Main menu</button>
    </div>
  </div>`;
}

export function renderPause(el) {
  el.innerHTML = `
  <div class="results-card">
    <h2>Paused</h2>
    <table class="controls-table">
      ${CONTROLS_HELP.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}
    </table>
    <div class="menu-actions">
      <button class="btn primary" data-action="resume">Resume flying</button>
      <button class="btn" data-action="restart">Restart sortie</button>
      <button class="btn" data-action="board">Abandon to board</button>
    </div>
  </div>`;
}
