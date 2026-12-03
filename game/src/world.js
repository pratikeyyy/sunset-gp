// Sunset GP's rules and state, with no drawing and no browser in it: the cars, the arcade
// physics, lap and checkpoint counting, the AI rivals, nitro pads, skid marks and dust.
// step() advances one fixed step and returns what happened as bit flags, so the caller can
// react (sounds, announcements) without the world knowing about screens or sound.
import { CAR, FIELD, NITRO, NITRO_PADS, PLAYER, RACE, RIVALS, TRACK } from './config.js';
import { buildTrack } from './track.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_NITRO = 4;
export const EVENT_OFFROAD = 8;

const CHECKPOINTS = [0.25, 0.5, 0.75];

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createWorld(random) {
  const track = buildTrack();
  const pads = NITRO_PADS.map((f) => ({ dist: f * track.length, taken: false, cooldown: 0 }));

  const cars = [];
  function makeCar(def, isPlayer, gridSlot) {
    return {
      name: def.name,
      color: def.color,
      isPlayer,
      skill: def.skill ?? 1,
      offset: def.offset ?? 0,
      gridSlot,
      x: 0, y: 0, heading: 0, speed: 0,
      lap: 1,
      dist: 0, // distance along the current lap
      totalDist: 0, // distance along the whole race (laps * length + dist)
      sample: 0,
      checkpoints: 0,
      lapTimes: [],
      lapStart: 0,
      finished: false,
      finishTime: 0,
      nitro: 0,
      offroad: false,
      wrongWay: 0,
      steer: 0,
      throttle: 0,
    };
  }
  cars.push(makeCar(PLAYER, true, 0));
  RIVALS.forEach((def, i) => cars.push(makeCar(def, false, i + 1)));

  const skids = []; // {x1,y1,x2,y2,life}
  const puffs = []; // {x,y,vx,vy,life,max,size}
  const state = {
    cars,
    track,
    pads,
    skids,
    puffs,
    elapsed: 0,
    raceOver: false,
    winner: null,
    results: [], // cars in finish order
  };

  /** Put every car on the starting grid, two by two behind the finish line. */
  function reset() {
    const start = track.points[0];
    const dirX = Math.cos(start.angle);
    const dirY = Math.sin(start.angle);
    const nx = -dirY;
    const ny = dirX;
    cars.forEach((car, i) => {
      const row = Math.floor(i / 2);
      const side = i % 2 === 0 ? -1 : 1;
      const behind = 60 + row * 70;
      car.x = start.x - dirX * behind + nx * side * 42;
      car.y = start.y - dirY * behind + ny * side * 42;
      car.heading = start.angle;
      car.speed = 0;
      car.lap = 1;
      car.dist = -behind;
      car.totalDist = -behind;
      car.sample = 0;
      car.checkpoints = 0;
      car.lapTimes = [];
      car.lapStart = 0;
      car.finished = false;
      car.finishTime = 0;
      car.nitro = 0;
      car.offroad = false;
      car.wrongWay = 0;
      car.steer = 0;
      car.throttle = 0;
    });
    pads.forEach((p) => {
      p.taken = false;
      p.cooldown = 0;
    });
    skids.length = 0;
    puffs.length = 0;
    state.elapsed = 0;
    state.raceOver = false;
    state.winner = null;
    state.results = [];
  }

  /** Steer + throttle for an AI car: chase a point ahead on its own racing line. */
  function aiDrive(car) {
    const lookAhead = 130 + Math.abs(car.speed) * 0.45;
    const target = track.pointAt(car.dist, lookAhead);
    const px = -Math.sin(target.angle);
    const py = Math.cos(target.angle);
    const tx = target.x + px * car.offset;
    const ty = target.y + py * car.offset;
    const want = Math.atan2(ty - car.y, tx - car.x);
    const diff = angleDiff(want, car.heading);
    car.steer = clamp(diff * 2.2, -1, 1);
    const bend = Math.abs(track.bendAhead(car.dist, 260));
    const cornerSpeed = 540 - Math.min(330, bend * 620);
    const targetSpeed = Math.min(CAR.maxSpeed * car.skill, cornerSpeed);
    car.throttle = car.speed < targetSpeed ? 1 : car.speed > targetSpeed + 60 ? -0.6 : 0.15;
    if (car.offroad) car.throttle = 0.6;
  }

  /** The same driving brain, used by the screenshot autopilot for the player's car. */
  function autopilot(car) {
    const lookAhead = 150 + Math.abs(car.speed) * 0.5;
    const target = track.pointAt(car.dist, lookAhead);
    const want = Math.atan2(target.y - car.y, target.x - car.x);
    const diff = angleDiff(want, car.heading);
    car.steer = clamp(diff * 2.4, -1, 1);
    const bend = Math.abs(track.bendAhead(car.dist, 280));
    const cornerSpeed = 540 - Math.min(330, bend * 620);
    car.throttle = car.speed < cornerSpeed ? 1 : car.speed > cornerSpeed + 60 ? -0.6 : 0.2;
  }

  function stepCar(car, dt, drive) {
    if (car.finished) {
      // A finished car cruises on, slowing gently, so the results screen has a live scene.
      car.throttle = 0;
      car.steer *= 0.9;
    } else if (drive) {
      drive(car, dt);
    }
    const top = car.nitro > 0 ? CAR.maxSpeed * NITRO.boost : car.offroad ? CAR.offroadMax : CAR.maxSpeed;
    if (car.throttle > 0) car.speed += CAR.accel * car.throttle * dt;
    else if (car.throttle < 0) car.speed += CAR.brake * car.throttle * dt;
    car.speed -= car.speed * (car.offroad ? CAR.offroadDrag : CAR.drag) * dt;
    if (car.nitro > 0) car.nitro -= dt;
    car.speed = clamp(car.speed, -CAR.maxReverse, top);
    if (Math.abs(car.speed) < 4 && car.throttle === 0) car.speed = 0;

    const speedFactor = clamp(car.speed / CAR.maxSpeed, -1, 1);
    const prevX = car.x;
    const prevY = car.y;
    car.heading += car.steer * CAR.steerRate * speedFactor * dt;
    car.x += Math.cos(car.heading) * car.speed * dt;
    car.y += Math.sin(car.heading) * car.speed * dt;
    car.x = clamp(car.x, 30, FIELD.width - 30);
    car.y = clamp(car.y, 30, FIELD.height - 30);

    // Skid marks when steering hard at speed on tarmac.
    if (!car.offroad && Math.abs(car.steer) > 0.55 && Math.abs(car.speed) > 300) {
      const bx = Math.cos(car.heading + Math.PI / 2);
      const by = Math.sin(car.heading + Math.PI / 2);
      for (const s of [-9, 9]) {
        skids.push({ x1: prevX + bx * s, y1: prevY + by * s, x2: car.x + bx * s, y2: car.y + by * s, life: 1 });
      }
      if (skids.length > 420) skids.splice(0, skids.length - 420);
    }
    // Dust puffs when grinding through the grass.
    if (car.offroad && Math.abs(car.speed) > 60 && random() < 0.5) {
      puffs.push({
        x: car.x - Math.cos(car.heading) * 20, y: car.y - Math.sin(car.heading) * 20,
        vx: (random() - 0.5) * 40, vy: (random() - 0.5) * 40,
        life: 0.7, max: 0.7, size: 7 + random() * 8,
      });
    }
    if (car.nitro > 0 && random() < 0.7) {
      puffs.push({
        x: car.x - Math.cos(car.heading) * 26, y: car.y - Math.sin(car.heading) * 26,
        vx: -Math.cos(car.heading) * 90, vy: -Math.sin(car.heading) * 90,
        life: 0.35, max: 0.35, size: 6 + random() * 6,
      });
    }

    // Where am I on the track? The nearest centreline sample, tracked locally.
    const near = track.nearest(car.x, car.y, car.sample);
    let idxDelta = near.index - car.sample;
    const half = track.count / 2;
    if (idxDelta > half) idxDelta -= track.count;
    if (idxDelta < -half) idxDelta += track.count;
    car.sample = near.index;
    const lateral = Math.hypot(car.x - near.point.x, car.y - near.point.y);
    car.offroad = lateral > TRACK.halfWidth - 8;
    const prevDist = car.dist;
    car.dist += idxDelta * track.step;
    if (idxDelta < -2) car.wrongWay += dt;
    else if (idxDelta > 0) car.wrongWay = 0;
    car.totalDist += idxDelta * track.step;

    // Checkpoints, then the start/finish line.
    for (let c = 0; c < CHECKPOINTS.length; c += 1) {
      const mark = CHECKPOINTS[c] * track.length;
      if (prevDist < mark && car.dist >= mark) car.checkpoints |= 1 << c;
    }
    let events = 0;
    if (car.dist >= track.length) {
      if (car.checkpoints === 0b111) {
        car.dist -= track.length;
        car.lap += 1;
        car.checkpoints = 0;
        const lapTime = state.elapsed - car.lapStart;
        car.lapTimes.push(lapTime);
        car.lapStart = state.elapsed;
        if (car.lap > RACE.laps && !car.finished) {
          car.finished = true;
          car.finishTime = state.elapsed;
          state.results.push(car);
          events |= EVENT_FINISH;
          if (state.results.length === 1) state.winner = car;
        } else {
          events |= EVENT_LAP;
        }
      } else {
        // Crossed the line without the checkpoints: no lap, just wrap the distance.
        car.dist -= track.length;
      }
    }
    if (car.dist < 0 && car.totalDist < 0) car.dist = Math.max(car.dist, -400);
    return events;
  }

  /** One fixed step. `drive` steers the player's car (null = coast); AI drive themselves. */
  function step(dt, drive) {
    let events = 0;
    state.elapsed += dt;
    const player = cars[0];
    for (const car of cars) {
      if (car.isPlayer) events |= stepCar(car, dt, drive);
      else {
        aiDrive(car);
        events |= stepCar(car, dt, null);
      }
    }
    // Nitro pads: first car over a live pad takes it; it re-arms after 6 seconds.
    for (const pad of pads) {
      if (pad.cooldown > 0) {
        pad.cooldown -= dt;
        if (pad.cooldown <= 0) pad.taken = false;
        continue;
      }
      for (const car of cars) {
        if (car.finished) continue;
        const p = track.pointAt(pad.dist, 0);
        if (Math.hypot(car.x - p.x, car.y - p.y) < TRACK.halfWidth * 0.8) {
          car.nitro = NITRO.seconds;
          pad.taken = true;
          pad.cooldown = 6;
          if (car.isPlayer) events |= EVENT_NITRO;
          break;
        }
      }
    }
    // Car-to-car shunts: push apart, scrub a little speed.
    for (let i = 0; i < cars.length; i += 1) {
      for (let j = i + 1; j < cars.length; j += 1) {
        const a = cars[i];
        const b = cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = 44;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const ux = dx / d;
          const uy = dy / d;
          a.x -= ux * push;
          a.y -= uy * push;
          b.x += ux * push;
          b.y += uy * push;
          const avg = (a.speed + b.speed) / 2;
          a.speed = avg * 0.94;
          b.speed = avg * 0.94;
        }
      }
    }
    for (let i = skids.length - 1; i >= 0; i -= 1) {
      skids[i].life -= dt * 0.12;
      if (skids[i].life <= 0) skids.splice(i, 1);
    }
    for (let i = puffs.length - 1; i >= 0; i -= 1) {
      const p = puffs[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) puffs.splice(i, 1);
    }
    if (player.finished && !state.raceOver) {
      state.raceOver = true;
    }
    return events;
  }

  /** Race position of a car (1 = leading), by total distance along the race. */
  function positionOf(car) {
    let pos = 1;
    for (const other of cars) {
      if (other !== car && other.totalDist > car.totalDist) pos += 1;
    }
    return pos;
  }

  function bestLap(car) {
    return car.lapTimes.length === 0 ? null : Math.min(...car.lapTimes);
  }

  reset();
  return { state, cars, track, reset, step, autopilot, positionOf, bestLap };
}
