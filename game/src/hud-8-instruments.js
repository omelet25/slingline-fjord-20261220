// Slingline Fjord — HUD: big altitude / speed / heading numerals, the
// 8-gauge instrument strip, objective banner, PAPI lights and a fjord map.
// Panels stay small and translucent so the aircraft and terrain own the frame.
import { GAUGES } from './data-14-sorties-4-aircraft-18-upgrades.js';
import { headingDegrees, loadSwingDegrees } from './sling-load-flight-model.js';
import { objectiveBearing, objectiveDistance, papiState } from './sortie-targets-scoring.js';
import { channelCenterX, LANDMARKS } from './glacier-fjord-world.js';

export class Hud {
  constructor(root) {
    this.el = {};
    for (const id of ['hud-alt','hud-spd','hud-hdg','objective-title','objective-sub',
                      'banner','hint','papi','gauge-strip','minimap','load-chip',
                      'throttle-fill','warn'])
      this.el[id] = root.querySelector('#' + id);
    this.gaugeEls = {};
    for (const gauge of GAUGES) {
      const cell = document.createElement('div');
      cell.className = 'gauge';
      cell.innerHTML = `<span class="gauge-label">${gauge.label}</span>`
        + `<span class="gauge-value" id="gauge-${gauge.id}">0</span>`
        + `<span class="gauge-unit">${gauge.unit}</span>`;
      this.el['gauge-strip'].appendChild(cell);
      this.gaugeEls[gauge.id] = cell.querySelector('.gauge-value');
    }
    this.bannerTimer = 0;
    this.mapCtx = this.el.minimap.getContext('2d');
  }
  showBanner(text, seconds = 3.2) {
    this.el.banner.textContent = text;
    this.el.banner.classList.add('show');
    this.bannerTimer = seconds;
  }
  update(dt, plane, run, objective, handling) {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.el.banner.classList.remove('show');
    }
    const alt = Math.max(0, Math.round(plane.y - 2));
    const spdKt = Math.round(plane.speed * 1.944);
    const hdg = Math.round(headingDegrees(plane));
    this.el['hud-alt'].textContent = alt;
    this.el['hud-spd'].textContent = spdKt;
    this.el['hud-hdg'].textContent = String(hdg).padStart(3, '0') + '°';
    const values = {
      spd: spdKt, alt, hdg: String(hdg).padStart(3, '0'),
      vsi: (plane.vy >= 0 ? '+' : '') + plane.vy.toFixed(1),
      fuel: Math.round(plane.fuel),
      swing: plane.load ? loadSwingDegrees(plane).toFixed(0) : '—',
      temp: Math.round(plane.temp),
      wind: Math.round((plane.windNow || 0) * 1.944),
    };
    for (const gauge of GAUGES) this.gaugeEls[gauge.id].textContent = values[gauge.id];
    this.el['throttle-fill'].style.height = `${plane.throttle * 100}%`;

    if (objective) {
      const dist = Math.round(objectiveDistance(plane, objective));
      const bearing = Math.round(objectiveBearing(plane, objective));
      this.el['objective-title'].textContent =
        `${run.objectiveIndex + 1}/${run.sortie.objectives.length}  ${objective.label}`;
      this.el['objective-sub'].textContent = handling.navKit
        ? `${dist} m · bearing ${String(bearing).padStart(3, '0')}° · ${run.sortie.name}`
        : `${dist} m · ${run.sortie.name}`;
    } else {
      this.el['objective-title'].textContent = run.sortie.name;
      this.el['objective-sub'].textContent = 'Sortie complete';
    }
    this.el.hint.textContent = run.hint || '';

    if (plane.load) {
      const swing = loadSwingDegrees(plane);
      this.el['load-chip'].textContent =
        `SLING LOAD ${plane.load.mass} kg · swing ${swing.toFixed(0)}°`;
      this.el['load-chip'].classList.add('show');
      this.el['load-chip'].classList.toggle('danger', swing > 18);
    } else {
      this.el['load-chip'].classList.remove('show');
    }

    const warnings = [];
    if (!plane.onGround && plane.speed < (plane.stallSpeed || 24) * 1.12 && plane.speed > 4)
      warnings.push('STALL');
    if (plane.fuel < 45) warnings.push('LOW FUEL');
    if (plane.temp > handling.tempWarn) warnings.push('ENGINE HOT');
    if (plane.damage > 0.35) warnings.push('DAMAGE');
    this.el.warn.textContent = warnings.join(' · ');
    this.el.warn.classList.toggle('show', warnings.length > 0);

    const papi = papiState(plane);
    if (papi && !plane.onGround) {
      this.el.papi.classList.add('show');
      const lights = this.el.papi.querySelectorAll('.papi-light');
      lights.forEach((light, i) => {
        light.className = 'papi-light ' + (i < papi.whites ? 'white' : 'red');
      });
      this.el.papi.querySelector('.papi-label').textContent = 'PAPI ' + papi.label;
    } else {
      this.el.papi.classList.remove('show');
    }
    this.drawMap(plane, objective);
  }
  drawMap(plane, objective) {
    const ctx = this.mapCtx, W = 184, H = 230;
    const px = (x) => (x + 2300) / 4600 * W;
    const pz = (z) => (z + 2300) / 4600 * H;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(10,26,44,0.72)';
    ctx.fillRect(0, 0, W, H);
    // Fjord water channel.
    ctx.strokeStyle = 'rgba(90,170,220,0.9)';
    ctx.lineWidth = 13; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let z = -2100; z <= 2200; z += 150) {
      const x = px(channelCenterX(z)), y = pz(z);
      if (z === -2100) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Glacier cap.
    ctx.fillStyle = 'rgba(220,238,250,0.95)';
    ctx.fillRect(px(-380), pz(-2250), px(380) - px(-380), pz(-1280) - pz(-2250));
    // Landmark dots, then labels on dark pills so every word stays
    // inside the map and readable over ice, water and shore alike.
    for (const mark of LANDMARKS) {
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath(); ctx.arc(px(mark.x), pz(mark.z), 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.font = '800 11px system-ui, sans-serif';
    const label = (text, x, y, align = 'left') => {
      const w = ctx.measureText(text).width + 10;
      const lx = align === 'right' ? x - w : x;
      ctx.fillStyle = 'rgba(6,18,34,0.88)';
      ctx.beginPath(); ctx.roundRect(lx, y - 11, w, 16, 5); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(text, lx + 5, y + 1);
    };
    label('GLACIER', px(-330), pz(-1650));
    label('BRIDGE', px(0) + 8, pz(-60));
    label('STRIP', px(-520) - 8, pz(900), 'right');
    label('LIGHT', px(430) + 8, pz(1180));
    if (objective) {
      ctx.strokeStyle = '#ff7a1a'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(px(objective.x), pz(objective.z), 7, 0, Math.PI * 2); ctx.stroke();
    }
    // Aircraft arrow.
    ctx.save();
    ctx.translate(px(plane.x), pz(plane.z));
    ctx.rotate(plane.heading);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, W - 1, H - 1);
  }
}
