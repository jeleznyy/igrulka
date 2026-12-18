import './style.css';
import { Sound } from './audio.js';
import { Rhythm } from './rhythm.js';
import { setupSettings } from './settings.js';
import { World } from './world.js';

const modes = {
  bus: {
    name: 'Запецинг', place: 'Городской маршрут · 27', board: 'Прицепиться к автобусу',
    track: 'DJ UNIVXRSEL — TURN THE FUCK UP', cutLength: 11,
    result: ['Доставлен в участок', 'Автобус ушёл по маршруту. За тобой приехал наряд.'],
  },
  train: {
    name: 'Электричка', place: 'Пригородная линия · ЭД4М', board: 'Забраться на вагон',
    track: 'Гера — На куски в лепестки разрывает ветер', cutLength: 6.4,
    result: ['Разряд', 'Концентрация сорвалась. Последнее, что ты увидел на крыше, — вспышка.'],
    actions: '<div><kbd>W</kbd><kbd>S</kbd><span>Пантограф вверх / вниз</span></div>',
  },
  bike: {
    name: 'Питбайк', place: 'Ночная погоня · стант', board: 'Сесть на питбайк',
    track: 'DJ Butylych — Газява', cutLength: 7.3,
    result: ['Погоня окончена', 'Ты потерял баланс в вилли. Мигалки уже рядом.'],
    actions: '<div><kbd>A</kbd><kbd>D</kbd><span>Баланс в вилли</span></div><div><kbd>E</kbd><span>Пить газяву</span></div>',
  },
};

const $ = id => document.getElementById(id);
const canvas = $('dial');
const dial = canvas.getContext('2d');
const concentration = $('concentration');
const timingFeedback = $('timing-feedback');
const percentLabel = $('percent');
const meter = $('meter');
const meterFill = $('meter-fill');
const nowPlaying = $('now-playing');
const runTime = $('run-time');
const sound = new Sound();
const held = new Set();
const introLength = 4.25;
const tau = Math.PI * 2;
const dialCenter = 214;
const dialRadius = 145;
const dialBackdrop = makeDialBackdrop();
let world;
let stage = 'menu';
let mode = 'bus';
let elapsed = 0;
let rhythm;
let previousFrame = performance.now();
let pendingFrame = 0;
let feedbackUntil = 0;
let nextHeart = 0;
let nextSparkAudio = 0;
let paused = false;
let lastPauseStage;
let pumpDirection = -1;

const settings = setupSettings(sound, () => {
  $(stage === 'menu' ? 'menu' : 'paused').inert = true;
}, () => {
  $(stage === 'menu' ? 'menu' : 'paused').inert = false;
});

function timeString(time) {
  const seconds = Math.floor(time);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function show(stageName) {
  stage = stageName;
  document.body.dataset.stage = stageName;
  document.body.classList.toggle('riding', stageName === 'ride');
  document.body.classList.toggle('cinematic', stageName === 'cut');
  $('menu').hidden = stageName !== 'menu';
  $('hud').hidden = stageName !== 'intro' && stageName !== 'ride';
  $('intro').hidden = stageName !== 'intro';
  $('concentration').hidden = stageName !== 'ride';
  $('cutscene').hidden = stageName !== 'cut';
  $('results').hidden = stageName !== 'results';
  $('actions').hidden = stageName !== 'ride' || !modes[mode].actions;
  $('now-playing').hidden = stageName !== 'ride';
  if (stageName !== 'cut') {
    $('injury').style.opacity = '0';
    $('flash').style.opacity = '0';
  }
  syncFrameLoop();
}

function syncFrameLoop() {
  const active = !paused && stage !== 'menu' && stage !== 'results';
  if (active && !pendingFrame) {
    previousFrame = performance.now();
    pendingFrame = requestAnimationFrame(frame);
  } else if (!active && pendingFrame) {
    cancelAnimationFrame(pendingFrame);
    pendingFrame = 0;
  }
}

function start(id) {
  sound.unlock();
  try {
    world ??= new World($('view'));
    world.start(id);
  } catch (error) {
    console.error(error);
    $('fatal').querySelector('p').textContent = world ? 'Не удалось создать трёхмерную сцену.' : 'Графический движок не смог запуститься.';
    $('fatal').hidden = false;
    $('menu').inert = true;
    return;
  }
  mode = id;
  const config = modes[id];
  sound.prepare(id);
  elapsed = 0;
  pumpDirection = -1;
  $('hud-mode').textContent = config.name;
  $('hud-place').textContent = config.place;
  $('board').innerHTML = `<kbd>E</kbd>${config.board}`;
  $('intro-time').textContent = Math.ceil(introLength);
  $('actions').innerHTML = config.actions || '';
  nowPlaying.querySelector('strong').textContent = config.track;
  nowPlaying.style.opacity = '1';
  runTime.textContent = '00:00';
  document.activeElement?.blur();
  show('intro');
}

function board() {
  if (stage !== 'intro' || paused) return;
  world.boardFrom = elapsed;
  elapsed = 0;
  rhythm = new Rhythm();
  feedbackUntil = 0;
  timingFeedback.textContent = '';
  concentration.className = '';
  document.activeElement?.blur();
  sound.board();
  show('ride');
  drawRhythm();
}

function beginCut() {
  elapsed = 0;
  nextHeart = .25;
  nextSparkAudio = 0;
  world.crashSpeed = world.speed;
  sound.stopTrack();
  if (mode !== 'train') sound.impact();
  show('cut');
}

function endRun() {
  sound.silence();
  const config = modes[mode];
  $('result-mode').querySelector('b').textContent = config.name.toUpperCase();
  $('result-title').textContent = config.result[0];
  $('result-text').textContent = config.result[1];
  $('result-time').textContent = timeString(rhythm.time);
  $('result-hits').textContent = rhythm.hits;
  show('results');
  $('retry').focus({ preventScroll: true });
}

function mainMenu() {
  held.clear();
  sound.stopTrack();
  sound.silence();
  if (paused) resume();
  elapsed = 0;
  world?.dispose();
  show('menu');
}

function pause() {
  if (paused || !['intro', 'ride', 'cut'].includes(stage)) return;
  paused = true;
  lastPauseStage = stage;
  held.clear();
  sound.pause();
  syncFrameLoop();
  $('hud').inert = $('cutscene').inert = true;
  $('paused').hidden = false;
  document.body.classList.add('show-cursor');
  $('resume').focus({ preventScroll: true });
}

function resume() {
  if (!paused) return;
  paused = false;
  sound.resume();
  $('hud').inert = $('cutscene').inert = false;
  $('paused').hidden = true;
  document.body.classList.remove('show-cursor');
  show(lastPauseStage);
  document.activeElement?.blur();
}

function angle(turn) { return turn * tau - Math.PI / 2; }

function makeDialBackdrop() {
  const backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  const layer = backdrop.getContext('2d');
  const r = dialRadius;
  layer.translate(dialCenter, dialCenter);
  layer.beginPath();
  layer.arc(0, 0, r + 31, 0, tau);
  layer.fillStyle = '#0c1415b8';
  layer.fill();
  layer.beginPath();
  layer.arc(0, 0, r + 29, 0, tau);
  layer.lineWidth = 2;
  layer.strokeStyle = '#d6d3bc55';
  layer.stroke();
  layer.beginPath();
  layer.arc(0, 0, r, 0, tau);
  layer.lineWidth = 5;
  layer.strokeStyle = '#e9e9d582';
  layer.stroke();
  for (let i = 0; i < 32; i++) {
    const theta = angle(i / 32);
    const x = Math.cos(theta), y = Math.sin(theta);
    layer.beginPath();
    layer.moveTo(x * (r - 14), y * (r - 14));
    const tip = r - (i % 4 === 0 ? 31 : 21);
    layer.lineTo(x * tip, y * tip);
    layer.lineWidth = i % 4 === 0 ? 3 : 2;
    layer.strokeStyle = '#e4dfc972';
    layer.stroke();
  }
  return backdrop;
}

function drawRhythm() {
  const radius = dialRadius;
  const energy = Math.ceil(rhythm.energy);
  const targetAngle = angle(rhythm.target);
  const dotAngle = angle(rhythm.phase % 1);
  const status = feedbackUntil > elapsed ? concentration.className : '';
  if (!status && concentration.className) {
    concentration.className = '';
    timingFeedback.textContent = '';
  }
  const accent = status === 'hit' ? '#baffbd' : status === 'miss' ? '#ff817d' : '#ffc180';
  dial.clearRect(0, 0, canvas.width, canvas.height);
  dial.drawImage(dialBackdrop, 0, 0);
  dial.save();
  dial.translate(dialCenter, dialCenter);
  const targetX = Math.cos(targetAngle) * radius;
  const targetY = Math.sin(targetAngle) * radius;
  const ringRadius = Math.max(12, 2 * radius * Math.sin(Math.PI * rhythm.window));
  dial.beginPath();
  dial.arc(targetX, targetY, ringRadius, 0, tau);
  dial.strokeStyle = accent;
  dial.lineWidth = 4.5;
  dial.fillStyle = '#46362bba';
  dial.fill();
  dial.stroke();
  const trail = Math.min(.95, .19 + elapsed * .007);
  const gradient = dial.createLinearGradient(Math.cos(dotAngle - trail) * radius, Math.sin(dotAngle - trail) * radius, Math.cos(dotAngle) * radius, Math.sin(dotAngle) * radius);
  gradient.addColorStop(0, '#fff3d300');
  gradient.addColorStop(1, '#fff3d3de');
  dial.beginPath();
  dial.arc(0, 0, radius, dotAngle - trail, dotAngle);
  dial.lineWidth = 7;
  dial.strokeStyle = gradient;
  dial.stroke();
  dial.shadowBlur = 17;
  dial.shadowColor = '#fff6db';
  dial.fillStyle = '#fff8e7';
  dial.beginPath();
  dial.arc(Math.cos(dotAngle) * radius, Math.sin(dotAngle) * radius, 9.5, 0, tau);
  dial.fill();
  dial.restore();
  const percent = `${energy}%`;
  if (percentLabel.textContent !== percent) {
    percentLabel.textContent = percent;
    meter.setAttribute('aria-valuenow', energy);
    meterFill.style.transform = `scaleX(${energy / 100})`;
  }
}

function movePantograph(direction) {
  if (world.pump(direction)) {
    pumpDirection = direction;
    sound.spark();
  }
}

function timing() {
  const hit = rhythm.click();
  if (hit === null) return;
  feedbackUntil = elapsed + .36;
  concentration.className = hit ? 'hit' : 'miss';
  timingFeedback.textContent = hit ? 'В РИТМ' : 'МИМО';
  if (hit) sound.hit();
  else sound.miss();
  if (mode === 'train') movePantograph(-pumpDirection);
}

function showCut(dt) {
  let title = '', text = '', injury = 0, flash = 0, fade = 1;
  const t = elapsed;
  if (mode === 'train') {
    title = t < 2.8 ? 'Сбой контакта' : 'Последний разряд';
    flash = t < 4.9 ? (.09 + .30 * Math.pow((Math.cos(t * tau * 2.25) + 1) / 2, 4)) : 0;
    injury = t < 4.9 ? .14 : Math.min(.76, (t - 4.9) * .58);
    fade = t > 5.3 ? Math.max(.09, 1 - (t - 5.3) * .85) : 1;
    if (t >= nextSparkAudio && t < 4.9) {
      sound.spark(true);
      nextSparkAudio = t + .28 + Math.random() * .23;
    }
  } else {
    const beat = (Math.cos((t - .25) * tau * 1.23) + 1) / 2;
    injury = .66 * Math.exp(-t * 1.55) + .29 + .20 * beat ** 4;
    if (mode === 'bike') {
      title = t < 2.4 ? 'Падение' : 'Полиция рядом';
      text = t < 2.4 ? '' : '— Заглуши мотор. Руки на виду.';
      if (t >= nextHeart) {
        sound.heartbeat();
        nextHeart = t + .79;
      }
    } else if (t < 3.75) {
      title = 'Мигалки';
      text = t > 1.1 ? '— Спокойно. Поедем в участок.' : '';
      fade = t < 3.22 ? 1 : Math.max(.06, 1 - (t - 3.22) * 1.94);
    } else if (t < 8.5) {
      title = 'В бобике';
      text = 'Машина едет в отдел.';
      injury = .14;
      fade = Math.min(1, .07 + (t - 3.75) * 3, .11 + (8.5 - t) * 2.6);
    } else {
      title = 'Участок';
      text = '— Приехали. Выходи.';
      injury = .07;
      fade = Math.min(1, .16 + (t - 8.5) * 2.6);
    }
  }
  $('view').style.filter = fade < .99 ? `brightness(${fade})` : '';
  $('injury').style.opacity = injury;
  $('flash').style.opacity = flash;
  $('cut-title').textContent = title;
  $('cut-text').textContent = text;
  world.update('cut', t, dt, 1);
  if (t >= modes[mode].cutLength) endRun();
}

function frame(stamp) {
  const dt = Math.min(Math.max(0, (stamp - previousFrame) / 1000), .1);
  previousFrame = stamp;
  pendingFrame = requestAnimationFrame(frame);
  elapsed += dt;
  if (stage === 'intro') {
    $('view').style.filter = '';
    const count = String(Math.max(1, Math.ceil(introLength - elapsed)));
    if ($('intro-time').textContent !== count) $('intro-time').textContent = count;
    world.update('intro', elapsed, dt, 0);
    if (elapsed >= introLength) board();
  } else if (stage === 'ride') {
    rhythm.tick(dt);
    const time = timeString(elapsed);
    if (runTime.textContent !== time) runTime.textContent = time;
    if (elapsed > 4 && nowPlaying.style.opacity !== '0') nowPlaying.style.opacity = '0';
    if (elapsed > 4.6 && !nowPlaying.hidden) nowPlaying.hidden = true;
    drawRhythm();
    const steer = Number(held.has('KeyD') || held.has('ArrowRight')) - Number(held.has('KeyA') || held.has('ArrowLeft'));
    world.update('ride', elapsed, dt, 1 - rhythm.energy / 100, steer);
    if (rhythm.energy <= 0) beginCut();
  } else {
    showCut(dt);
  }
  sound.update(mode, stage, elapsed, world.speed);
}

document.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => start(button.dataset.mode)));
$('board').addEventListener('click', board);
$('skip').addEventListener('click', endRun);
$('retry').addEventListener('click', () => start(mode));
$('result-menu').addEventListener('click', mainMenu);
$('pause-menu').addEventListener('click', mainMenu);
$('pause').addEventListener('click', pause);
$('resume').addEventListener('click', resume);
for (const id of ['quit', 'fatal-quit']) $(id).addEventListener('click', () => window.desktop ? window.desktop.quit() : window.close());

window.addEventListener('pointerdown', event => {
  if (event.button === 0 && !paused && stage === 'ride' && !event.target.closest('button')) timing();
});
window.addEventListener('pointermove', event => {
  if (!world || paused || stage !== 'ride') return;
  world.aim[0] = event.clientX / innerWidth * 2 - 1;
  world.aim[1] = 1 - event.clientY / innerHeight * 2;
});
window.addEventListener('keydown', event => {
  const { code } = event;
  if (code === 'Escape' && !event.repeat) {
    event.preventDefault();
    if (settings.opened) settings.close();
    else if (paused) resume();
    else if (stage === 'results') mainMenu();
    else pause();
    return;
  }
  if (paused || settings.opened) return;
  if (stage === 'menu' && !event.repeat) {
    const selected = { Digit1: 'bus', Digit2: 'train', Digit3: 'bike' }[code];
    if (selected) start(selected);
    return;
  }
  if (stage === 'intro' && code === 'KeyE' && !event.repeat) {
    board();
    return;
  }
  if (stage === 'cut' && code === 'Space') {
    event.preventDefault();
    endRun();
  }
  if (stage !== 'ride') return;
  held.add(code);
  if (event.repeat) return;
  if (mode === 'train') {
    if (code === 'KeyW' || code === 'ArrowUp') movePantograph(1);
    if (code === 'KeyS' || code === 'ArrowDown') movePantograph(-1);
  } else if (mode === 'bike' && code === 'KeyE' && world.drink()) {
    sound.drink();
  }
});
window.addEventListener('keyup', event => held.delete(event.code));
window.addEventListener('blur', () => {
  held.clear();
  if (document.visibilityState === 'hidden') pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') pause();
});

show('menu');
