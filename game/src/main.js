// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is there.
// The race moves between five screens: title, countdown, play, paused and race over.
//
// ?seed=N fixes the rival behaviour. ?shot=start|play|duel|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, RACE, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FINISH, EVENT_LAP, EVENT_NITRO } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, formatTime } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;
const COUNTDOWN_SECONDS = 3;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, createRandom(seed ^ 0x9e3779b9));
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  const player = world.cars[0];
  const view = {
    screen: scene.screen,
    position: world.positionOf(player),
    bestMs: scene.bestMs,
    bestLapMs: scene.bestLapMs,
    banner: null,
    bannerColor: undefined,
    blink: true,
  };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, view);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let bestLapMs = null;
  let accumulator = 0;
  let last = performance.now();
  let countdownLeft = COUNTDOWN_SECONDS;
  let countdownShown = -1;
  let banner = null;
  let bannerColor = undefined;
  let bannerUntil = 0;
  let blinkOn = true;
  let blinkTimer = 0;

  function announce(message) {
    status.textContent = message;
  }

  function showBanner(text, seconds, color) {
    banner = text;
    bannerColor = color;
    bannerUntil = world.state.elapsed + seconds;
  }

  function startRace() {
    world.reset();
    accumulator = 0;
    countdownLeft = COUNTDOWN_SECONDS;
    countdownShown = -1;
    bestLapMs = null;
    screen = SCREEN_COUNTDOWN;
    audio.resume();
    announce('Sunset GP. 3, 2, 1, go!');
  }

  function endRace() {
    screen = SCREEN_OVER;
    const player = world.cars[0];
    if (player.finished) {
      const ms = Math.round(player.finishTime * 1000);
      if (best === 0 || ms < best) {
        best = ms;
        saveBest(best);
      }
      bestLapMs = world.bestLap(player) === null ? null : Math.round(world.bestLap(player) * 1000);
    }
    audio.fanfare();
    announce(`Race over. You finished P${world.positionOf(player)} in ${formatTime(player.finishTime * 1000)}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_OVER || screen === SCREEN_PAUSED || screen === SCREEN_COUNTDOWN)) {
      startRace();
      return;
    }
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) {
      audio.resume();
      startRace();
    } else if (actions & ACTION_CONFIRM && screen === SCREEN_OVER) {
      startRace();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
  }

  function drivePlayer(car) {
    car.steer = input.steer();
    car.throttle = input.throttle();
  }

  function step() {
    if (screen === SCREEN_COUNTDOWN) {
      countdownLeft -= STEP;
      const shown = Math.ceil(countdownLeft);
      if (shown !== countdownShown && shown > 0) {
        countdownShown = shown;
        audio.beep(false);
      }
      if (countdownLeft <= 0) {
        screen = SCREEN_PLAY;
        audio.beep(true);
        showBanner('GO!', 1.2, '#4ade80');
        announce('Go!');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const player = world.cars[0];
    const events = world.step(STEP, drivePlayer);
    const speedRatio = Math.abs(player.speed) / 540;
    audio.setEngine(speedRatio, true);
    audio.setSkid(!player.offroad && Math.abs(player.steer) > 0.55 && Math.abs(player.speed) > 300 ? 1 : 0);
    if (events & EVENT_LAP) {
      const lapTime = player.lapTimes[player.lapTimes.length - 1];
      if (lapTime !== undefined) {
        bestLapMs = bestLapMs === null ? Math.round(lapTime * 1000) : Math.min(bestLapMs, Math.round(lapTime * 1000));
      }
      audio.chime();
      if (player.lap === RACE.laps) showBanner('FINAL LAP!', 2, '#ffb020');
      else showBanner(`LAP ${player.lap}`, 1.6, '#fff3d6');
      announce(`Lap ${player.lap} of ${RACE.laps}.`);
    }
    if (events & EVENT_NITRO) {
      audio.nitro();
      showBanner('NITRO!', 1.2, '#22d3ee');
    }
    if (player.wrongWay > 1.2 && !player.finished) {
      banner = 'WRONG WAY!';
      bannerColor = '#e5484d';
      bannerUntil = world.state.elapsed + 0.5;
    }
    if (events & EVENT_FINISH) endRace();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    blinkTimer += Math.min((now - (frame.prev ?? now)) / 1000, 0.1);
    frame.prev = now;
    if (blinkTimer > 0.6) {
      blinkTimer = 0;
      blinkOn = !blinkOn;
    }
    handleActions();
    if (screen === SCREEN_TITLE) {
      // The title screen sits over a live, gently circling backdrop: rivals cruise the track.
      world.step(STEP, (car) => {
        world.autopilot(car);
      });
    } else if (screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      audio.setEngine(0, false);
      audio.setSkid(0);
    }
    const player = world.cars[0];
    const view = {
      screen,
      position: world.positionOf(player),
      bestMs: best || null,
      bestLapMs,
      banner: null,
      bannerColor: undefined,
      blink: blinkOn,
    };
    if (screen === SCREEN_COUNTDOWN) {
      view.banner = countdownLeft > 0 ? String(Math.ceil(countdownLeft)) : 'GO!';
      view.bannerColor = '#ffb020';
    } else if (banner && world.state.elapsed < bannerUntil) {
      view.banner = banner;
      view.bannerColor = bannerColor;
    }
    renderer.draw(world.state, view);
  }

  // Leaving the tab pauses a running race rather than letting rivals drive off unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunset GP. Press Space or tap to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
