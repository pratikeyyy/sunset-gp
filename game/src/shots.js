// The screenshot scenes behind ?shot=start|play|duel|end. Each one plays the real rules
// forward from a fresh grid for a fixed number of steps, steered by the autopilot, so the
// frame is what a real race looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;
const PLAY_SECONDS = 34;
const DUEL_SECONDS = 52;
const END_LIMIT_SECONDS = 300;

/** Drive the player's car with the same brain the AI rivals use. */
function autopilotStep(world, dt) {
  const player = world.cars[0];
  world.autopilot(player);
  return world.step(dt, (car) => {
    car.steer = player.steer;
    car.throttle = player.throttle;
  });
}

function runFor(world, seconds) {
  let events = 0;
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    events |= autopilotStep(world, SAMPLE);
    if (world.cars[0].finished) break; // stop when the PLAYER finishes, not a rival
  }
  return events;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: cars on the grid under the title. play: mid-race, lap 2. duel: a late-race
 * side-by-side fight. end: the player's race finished, results on screen.
 */
export function stageShot(name, world) {
  world.reset();
  const player = world.cars[0];
  if (name !== 'play' && name !== 'duel' && name !== 'end') {
    return { screen: SCREEN_TITLE, bestMs: null, bestLapMs: null };
  }
  if (name === 'play') {
    runFor(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, bestMs: null, bestLapMs: world.bestLap(player) ? world.bestLap(player) * 1000 : null };
  }
  if (name === 'duel') {
    runFor(world, DUEL_SECONDS);
    return { screen: SCREEN_PLAY, bestMs: null, bestLapMs: world.bestLap(player) ? world.bestLap(player) * 1000 : null };
  }
  // end: race the whole 3 laps (or stop at the cap) and show the results.
  runFor(world, END_LIMIT_SECONDS);
  const finished = player.finished;
  if (!finished) {
    // The autopilot was too slow to finish in the cap: show the late-race chase instead.
    return { screen: SCREEN_PLAY, bestMs: null, bestLapMs: world.bestLap(player) ? world.bestLap(player) * 1000 : null };
  }
  return { screen: SCREEN_OVER, bestMs: player.finishTime * 1000, bestLapMs: world.bestLap(player) ? world.bestLap(player) * 1000 : null };
}
