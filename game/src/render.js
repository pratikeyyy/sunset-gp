// The renderer: a camera that follows the player's car over a pre-painted sunset circuit,
// the cars, skid marks and dust, and the HUD (lap, position, speed, time, minimap).
// The grass and the track itself never change, so both are painted once to offscreen canvases.
import { CAR, FIELD, NITRO, PALETTE, RACE, TRACK } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function formatTime(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '--:--.---';
  const total = Math.max(0, Math.round(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const rem = total % 1000;
  return `${m}:${String(s).padStart(2, '0')}.${String(rem).padStart(3, '0')}`;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');
  let cssW = 1280;
  let cssH = 720;
  let dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssW = window.innerWidth;
    cssH = window.innerHeight;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  // ---- Pre-painted layers -------------------------------------------------
  const grass = document.createElement('canvas');
  grass.width = FIELD.width;
  grass.height = FIELD.height;
  const trackLayer = document.createElement('canvas');
  trackLayer.width = FIELD.width;
  trackLayer.height = FIELD.height;

  function paintLayers(track, pads) {
    const g = grass.getContext('2d');
    const grad = g.createLinearGradient(0, 0, FIELD.width, FIELD.height);
    grad.addColorStop(0, PALETTE.grassLight);
    grad.addColorStop(0.55, PALETTE.grassDark);
    grad.addColorStop(1, PALETTE.grassWarm);
    g.fillStyle = grad;
    g.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun-warmed patches in the infield and outfield.
    for (let i = 0; i < 260; i += 1) {
      const x = random() * FIELD.width;
      const y = random() * FIELD.height;
      g.fillStyle = random() < 0.5 ? 'rgba(255, 190, 90, 0.05)' : 'rgba(30, 80, 30, 0.06)';
      g.beginPath();
      g.ellipse(x, y, 40 + random() * 120, 30 + random() * 80, random() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    // Trees, kept clear of the road.
    for (let i = 0; i < 90; i += 1) {
      const x = 60 + random() * (FIELD.width - 120);
      const y = 60 + random() * (FIELD.height - 120);
      const near = track.nearest(x, y, 0);
      if (near.distSq < (TRACK.halfWidth + 60) * (TRACK.halfWidth + 60)) continue;
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.beginPath();
      g.ellipse(x + 6, y + 8, 22, 12, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = i % 3 === 0 ? '#4e7d3a' : '#5d8f43';
      g.beginPath();
      g.arc(x, y, 20 + random() * 10, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#7fb069';
      g.beginPath();
      g.arc(x - 6, y - 6, 10 + random() * 6, 0, Math.PI * 2);
      g.fill();
    }
    // Grandstand blocks beside the start straight.
    const start = track.points[0];
    g.save();
    g.translate(start.x, start.y);
    g.rotate(start.angle);
    g.fillStyle = '#2f3542';
    rr(g, -260, -TRACK.halfWidth - 150, 520, 64, 8);
    g.fill();
    g.fillStyle = '#ffb020';
    for (let i = 0; i < 12; i += 1) g.fillRect(-250 + i * 44, -TRACK.halfWidth - 142, 30, 48);
    g.fillStyle = '#eef1f5';
    g.font = 'bold 26px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('SUNSET GP', 0, -TRACK.halfWidth - 100);
    g.restore();

    const t = trackLayer.getContext('2d');
    const pts = track.points;
    const trace = () => {
      t.beginPath();
      t.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i += 1) t.lineTo(pts[i].x, pts[i].y);
      t.closePath();
    };
    t.lineJoin = 'round';
    t.lineCap = 'round';
    trace();
    t.strokeStyle = PALETTE.asphaltEdge;
    t.lineWidth = TRACK.halfWidth * 2 + 20;
    t.stroke();
    trace();
    t.strokeStyle = PALETTE.asphalt;
    t.lineWidth = TRACK.halfWidth * 2;
    t.stroke();
    // Kerbs: alternating red/white dashes on both edges.
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < pts.length; i += 9) {
        const p = pts[i];
        const nx = -Math.sin(p.angle) * side;
        const ny = Math.cos(p.angle) * side;
        const q = pts[(i + 5) % pts.length];
        t.strokeStyle = Math.floor(i / 9) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
        t.lineWidth = 9;
        t.beginPath();
        t.moveTo(p.x + nx * (TRACK.halfWidth - 2), p.y + ny * (TRACK.halfWidth - 2));
        t.lineTo(q.x + nx * (TRACK.halfWidth - 2), q.y + ny * (TRACK.halfWidth - 2));
        t.stroke();
      }
    }
    // Centre dashed line.
    trace();
    t.strokeStyle = 'rgba(245, 242, 234, 0.55)';
    t.lineWidth = 3;
    t.setLineDash([26, 34]);
    t.stroke();
    t.setLineDash([]);
    // Checkered start/finish line across the road at sample 0.
    const s = pts[0];
    t.save();
    t.translate(s.x, s.y);
    t.rotate(s.angle);
    const cols = 8;
    const rows = 2;
    const cw = (TRACK.halfWidth * 2) / cols;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        t.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f2ea';
        t.fillRect(-TRACK.halfWidth + c * cw, -14 + r * 14, cw, 14);
      }
    }
    t.restore();
    // Nitro pads: cyan chevrons on the tarmac.
    for (const pad of pads) {
      const p = track.pointAt(pad.dist, 0);
      t.save();
      t.translate(p.x, p.y);
      t.rotate(p.angle);
      t.fillStyle = '#22d3ee';
      for (let k = -1; k <= 1; k += 1) {
        t.beginPath();
        t.moveTo(-16 + k * 22, -26);
        t.lineTo(2 + k * 22, 0);
        t.lineTo(-16 + k * 22, 26);
        t.lineTo(-6 + k * 22, 0);
        t.closePath();
        t.fill();
      }
      t.restore();
    }
  }

  function drawCar(car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);
    // Wheels.
    ctx.fillStyle = '#15181d';
    for (const [wx, wy] of [[-14, -13], [12, -13], [-14, 13], [12, 13]]) {
      rr(ctx, wx - 5, wy - 4, 12, 8, 2);
      ctx.fill();
    }
    // Body.
    ctx.fillStyle = car.color;
    rr(ctx, -CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    rr(ctx, -CAR.length / 2 + 4, -CAR.width / 2 + 3, CAR.length - 8, 6, 3);
    ctx.fill();
    // Cabin + stripe.
    ctx.fillStyle = '#1b2430';
    rr(ctx, -6, -9, 16, 18, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(2, -CAR.width / 2 + 2, 4, CAR.width - 4);
    // Headlights.
    ctx.fillStyle = '#fff7cc';
    ctx.fillRect(CAR.length / 2 - 3, -CAR.width / 2 + 3, 3, 5);
    ctx.fillRect(CAR.length / 2 - 3, CAR.width / 2 - 8, 3, 5);
    // Nitro flame.
    if (car.nitro > 0) {
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.moveTo(-CAR.length / 2, -8);
      ctx.lineTo(-CAR.length / 2 - 14 - Math.random() * 10, 0);
      ctx.lineTo(-CAR.length / 2, 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Name tag + YOU marker, on a dark pill so it stays readable in a pack.
    const label = car.isPlayer ? 'YOU' : car.name.toUpperCase();
    ctx.save();
    ctx.font = 'bold 13px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 12;
    ctx.fillStyle = 'rgba(12,16,24,0.65)';
    rr(ctx, car.x - w / 2, car.y - 40, w, 18, 9);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = car.isPlayer ? '#ffb020' : 'rgba(245,242,234,0.95)';
    ctx.fillText(label, car.x, car.y - 27);
    ctx.restore();
  }

  function drawHud(state, view) {
    const player = state.cars[0];
    const pos = view.position;
    const speedKmh = Math.round(Math.abs(player.speed) * 0.42);
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    // Top-left: lap / position / time.
    const panel = (x, y, w, h) => {
      ctx.fillStyle = PALETTE.hudPanel;
      rr(ctx, x, y, w, h, 10);
      ctx.fill();
    };
    panel(14, 14, 250, 96);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LAP', 28, 36);
    ctx.fillText('POSITION', 118, 36);
    ctx.fillText('TIME', 28, 82);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 28, 64);
    ctx.fillStyle = pos === 1 ? PALETTE.hudAccent : PALETTE.hudText;
    ctx.fillText(`P${pos}/4`, 118, 64);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(formatTime(state.elapsed * 1000), 88, 82);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(`BEST LAP  ${formatTime(view.bestLapMs)}`, 28, 100);
    // Speed, bottom-right.
    panel(cssW - 214, cssH - 96, 200, 82);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(speedKmh), cssW - 66, cssH - 40);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('km/h', cssW - 28, cssH - 40);
    const ratio = Math.min(1, Math.abs(player.speed) / (CAR.maxSpeed * NITRO.boost));
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    rr(ctx, cssW - 200, cssH - 28, 172, 8, 4);
    ctx.fill();
    ctx.fillStyle = player.nitro > 0 ? '#22d3ee' : PALETTE.hudAccent;
    rr(ctx, cssW - 200, cssH - 28, 172 * ratio, 8, 4);
    ctx.fill();
    if (player.nitro > 0) {
      ctx.fillStyle = '#22d3ee';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('NITRO!', cssW - 114, cssH - 104);
    }
    // Minimap, top-right.
    const mw = 190;
    const mh = 132;
    const mx = cssW - mw - 14;
    const my = 14;
    panel(mx, my, mw, mh);
    const sx = mw / FIELD.width;
    const sy = mh / FIELD.height;
    const s = Math.min(sx, sy) * 0.94;
    const ox = mx + (mw - FIELD.width * s) / 2;
    const oy = my + (mh - FIELD.height * s) / 2;
    ctx.strokeStyle = 'rgba(245,242,234,0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    state.track.points.forEach((p, i) => {
      const X = ox + p.x * s;
      const Y = oy + p.y * s;
      if (i === 0) ctx.moveTo(X, Y);
      else ctx.lineTo(X, Y);
    });
    ctx.closePath();
    ctx.stroke();
    for (const car of state.cars) {
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.arc(ox + car.x * s, oy + car.y * s, car.isPlayer ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (car.isPlayer) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    // Controls hint, bottom-left.
    ctx.fillStyle = 'rgba(12,16,24,0.55)';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Arrows / WASD to drive  •  P pause  •  M mute  •  R restart', 16, cssH - 16);
    // Centre banner (countdown, lap calls, warnings).
    if (view.banner) {
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(12,16,24,0.6)';
      const w = ctx.measureText(view.banner).width + 48;
      rr(ctx, cssW / 2 - w / 2, 118, w, 64, 12);
      ctx.fill();
      ctx.fillStyle = view.bannerColor || PALETTE.title;
      ctx.fillText(view.banner, cssW / 2, 164);
    }
    ctx.restore();
  }

  function drawTitle(state, view) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 8, 20, 0.55)';
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.title;
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('SUNSET GP', cssW / 2, cssH / 2 - 96);
    ctx.fillStyle = '#ffb020';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('3 LAPS  •  4 CARS  •  ONE SUNSET CIRCUIT', cssW / 2, cssH / 2 - 52);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Out-drive Maya, Ravi and Zoe. Stay on the tarmac, grab the nitro pads,', cssW / 2, cssH / 2 + 2);
    ctx.fillText('and be first across the chequered line.', cssW / 2, cssH / 2 + 30);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(view.blink ? 'Press SPACE or tap to race' : '', cssW / 2, cssH / 2 + 88);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Arrows / WASD — drive      P — pause      M — mute      R — restart', cssW / 2, cssH / 2 + 122);
    if (view.bestMs) {
      ctx.fillStyle = PALETTE.hudAccent;
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText(`Best race: ${formatTime(view.bestMs)}`, cssW / 2, cssH / 2 + 154);
    }
    ctx.restore();
  }

  function drawOver(state, view) {
    const player = state.cars[0];
    ctx.save();
    ctx.fillStyle = 'rgba(10, 8, 20, 0.62)';
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.title;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(view.position === 1 ? 'YOU WIN!' : `P${view.position} — RACE OVER`, cssW / 2, 150);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`Your time  ${formatTime(player.finishTime * 1000)}      Best lap  ${formatTime(view.bestLapMs)}`, cssW / 2, 196);
    // Results table, in finish order (unfinished cars by distance).
    const order = [...state.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalDist - a.totalDist;
    });
    const y0 = 250;
    order.forEach((car, i) => {
      const y = y0 + i * 46;
      ctx.fillStyle = i === 0 ? 'rgba(255,176,32,0.18)' : 'rgba(255,255,255,0.06)';
      rr(ctx, cssW / 2 - 260, y - 30, 520, 38, 8);
      ctx.fill();
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.arc(cssW / 2 - 232, y - 11, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}.  ${car.name}${car.isPlayer ? ' (you)' : ''}`, cssW / 2 - 210, y - 4);
      ctx.textAlign = 'right';
      ctx.fillText(car.finished ? formatTime(car.finishTime * 1000) : `Lap ${Math.min(car.lap, RACE.laps)}/${RACE.laps}`, cssW / 2 + 232, y - 4);
    });
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(view.blink ? 'Press R to race again' : '', cssW / 2, y0 + 4 * 46 + 36);
    ctx.restore();
  }

  function drawPaused() {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 8, 20, 0.55)';
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.fillStyle = PALETTE.title;
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', cssW / 2, cssH / 2);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press P or Space to keep racing', cssW / 2, cssH / 2 + 40);
    ctx.restore();
  }

  let layersPainted = false;

  function draw(state, view) {
    if (!layersPainted) {
      paintLayers(state.track, state.pads);
      layersPainted = true;
    }
    const player = state.cars[0];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#20242e';
    ctx.fillRect(0, 0, cssW, cssH);
    // Camera: follow the player, zoomed so ~800 world units fill the height.
    const scale = Math.max(cssH / 820, cssW / 1180);
    const camX = Math.max(0, Math.min(FIELD.width - cssW / scale, player.x - cssW / scale / 2));
    const camY = Math.max(0, Math.min(FIELD.height - cssH / scale, player.y - cssH / scale / 2));
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-camX, -camY);
    ctx.drawImage(grass, 0, 0);
    ctx.drawImage(trackLayer, 0, 0);
    // Live nitro pads glow while armed.
    for (const pad of state.pads) {
      if (pad.taken) continue;
      const p = state.track.pointAt(pad.dist, 0);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.globalAlpha = 0.35 + 0.25 * Math.sin(state.elapsed * 5);
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.ellipse(0, 0, 46, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Skid marks, then dust.
    ctx.strokeStyle = 'rgba(20, 20, 24, 0.5)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const s of state.skids) {
      ctx.globalAlpha = Math.max(0, s.life) * 0.55;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const p of state.puffs) {
      ctx.globalAlpha = (p.life / p.max) * 0.45;
      ctx.fillStyle = p.size > 9 ? '#c9b18a' : '#67e8f9';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - p.life / p.max), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Rivals first, the player's car on top so it is never hidden in a pack.
    for (const car of state.cars) if (!car.isPlayer) drawCar(car);
    drawCar(state.cars[0]);
    ctx.restore();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (view.screen === SCREEN_TITLE) {
      drawHud(state, view);
      drawTitle(state, view);
    } else if (view.screen === SCREEN_OVER) {
      drawHud(state, view);
      drawOver(state, view);
    } else if (view.screen === SCREEN_PAUSED) {
      drawHud(state, view);
      drawPaused();
    } else {
      drawHud(state, view);
    }
  }

  return { draw, resize };
}
