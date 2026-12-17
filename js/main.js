// AI TETRIS 3D — Main App Orchestrator
// Supports URL Params for OBS Browser Source:
//   ?obs=1         -> Clean OBS Mode (hides controls & exit button)
//   ?speed=normal  -> slow | normal | fast | turbo
//   ?theme=0       -> 0..4 starting theme index
//   ?mode=bot      -> bot | play
//   ?mute=1        -> Start muted

import { THEMES, hexToCss } from './themes.js';
import { TetrisGame, SHAPES } from './tetris.js';
import { TetrisBot, BOT_SPEEDS } from './bot.js';
import { SoundEngine } from './audio.js';
import { Renderer3D } from './renderer3d.js';

const params = new URLSearchParams(window.location.search);

// DOM Elements
const stageEl = document.getElementById('stage');
const canvasWrap = document.getElementById('canvas-wrap');
const valScore = document.getElementById('val-score');
const valLines = document.getElementById('val-lines');
const valLevel = document.getElementById('val-level');
const valBest = document.getElementById('val-best');
const badgeMode = document.getElementById('badge-mode');
const badgeTheme = document.getElementById('badge-theme');

const calloutEl = document.getElementById('callout');
const calloutTitle = document.getElementById('callout-title');
const calloutSub = document.getElementById('callout-sub');

const rebootOverlay = document.getElementById('reboot-overlay');
const rebootSummary = document.getElementById('reboot-summary');
const rebootTimerEl = document.getElementById('reboot-timer');

const pauseOverlay = document.getElementById('pause-overlay');
const btnResume = document.getElementById('btn-resume');

const btnPause = document.getElementById('btn-pause');
const iconPause = document.getElementById('icon-pause');
const btnAudio = document.getElementById('btn-audio');
const iconAudio = document.getElementById('icon-audio');
const btnFullscreen = document.getElementById('btn-fullscreen');
const iconFullscreen = document.getElementById('icon-fullscreen');
const btnMenu = document.getElementById('btn-menu');
const settingsPopover = document.getElementById('settings-popover');
const btnMode = document.getElementById('btn-mode');
const btnSpeed = document.getElementById('btn-speed');
const btnTheme = document.getElementById('btn-theme');
const btnGarbage = document.getElementById('btn-garbage');
const btnObs = document.getElementById('btn-obs');
const btnExitObs = document.getElementById('btn-exit-obs');
const obsToast = document.getElementById('obs-toast');

// State
const speedOrder = Object.keys(BOT_SPEEDS);
let themeIdx = Math.max(0, Math.min(THEMES.length - 1, Number(params.get('theme') || 0)));
let calloutTimeout = null;
let toastTimeout = null;
let rebootInterval = null;

function updateAudioButton(unlocked, muted) {
  if (muted) {
    btnAudio.classList.remove('active');
    btnAudio.classList.add('muted');
    btnAudio.title = 'Sound OFF (click or press M to unmute)';
    iconAudio.innerHTML =
      '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"></polygon>' +
      '<line x1="22" y1="9" x2="16" y2="15"></line><line x1="16" y1="9" x2="22" y2="15"></line>';
  } else {
    btnAudio.classList.remove('muted');
    btnAudio.classList.toggle('active', unlocked);
    btnAudio.title = unlocked ? 'Sound ON (M)' : 'Tap to enable sound';
    iconAudio.innerHTML =
      '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"></polygon>' +
      '<path d="M15.5 8.5a5 5 0 0 1 0 7"></path><path d="M18.8 5.8a9 9 0 0 1 0 12.4"></path>';
  }
}

const sound = new SoundEngine((unlocked, muted) => {
  updateAudioButton(unlocked, muted);
});

if (params.get('mute') === '1') {
  sound.setMuted(true);
}

// Attempt auto-init (works immediately in OBS Browser Source), and unlock on any user gesture in normal browsers
sound.init();
const unlockAudioHandler = () => {
  if (!sound.isUnlocked()) {
    sound.unlock();
  }
};
window.addEventListener('pointerdown', unlockAudioHandler);
window.addEventListener('click', unlockAudioHandler);
window.addEventListener('keydown', unlockAudioHandler);
updateAudioButton(sound.isUnlocked(), sound.muted);

// 3D Renderer
const renderer3d = new Renderer3D(canvasWrap, THEMES[themeIdx]);

function applyThemeByIndex(idx, announce = false) {
  themeIdx = ((idx % THEMES.length) + THEMES.length) % THEMES.length;
  const theme = THEMES[themeIdx];
  document.documentElement.style.setProperty('--accent', theme.accent);
  document.documentElement.style.setProperty('--secondary', theme.secondary);
  document.documentElement.style.setProperty('--bg-top', theme.bgTop);
  document.documentElement.style.setProperty('--bg-bottom', theme.bgBottom);
  badgeTheme.textContent = theme.name;
  renderer3d.applyTheme(theme, !announce);
  drawMiniPreviews();
  if (announce) {
    showCallout(theme.name, 'THEME SHIFT');
  }
}

function showCallout(title, sub = '', duration = 1250) {
  calloutTitle.textContent = title;
  calloutSub.textContent = sub;
  calloutEl.classList.add('show');
  clearTimeout(calloutTimeout);
  calloutTimeout = setTimeout(() => {
    calloutEl.classList.remove('show');
  }, duration);
}

let game = null;
let bot = null;

// Core Tetris Game
game = new TetrisGame({
  onMove: (dx) => {
    if (dx !== 0) sound.playMove();
  },
  onRotate: () => {
    sound.playRotate();
  },
  onHardDrop: ({ type, cells, distance }) => {
    sound.playHardDrop();
    renderer3d.spawnHardDropEffect(type, cells, distance);
  },
  onLineClear: (info) => {
    sound.playLineClear(info.count, Math.max(0, info.combo));
    renderer3d.spawnLineClearEffect(info);

    if (info.isTetris) {
      showCallout(
        info.backToBack ? 'B2B TETRIS!' : 'TETRIS!',
        `+${info.points.toLocaleString()} PTS`,
        1500
      );
    } else if (info.count === 3) {
      showCallout('TRIPLE!', `+${info.points.toLocaleString()} PTS`, 1100);
    } else if (info.combo >= 2) {
      showCallout(`COMBO ×${info.combo}`, `+${info.points.toLocaleString()} PTS`, 1000);
    }

    updateHUD();
  },
  onLevelUp: (lvl) => {
    sound.playLevelUp();
    if (lvl % 2 === 1) {
      applyThemeByIndex(themeIdx + 1, true);
    } else {
      showCallout(`LEVEL ${lvl}`, 'LEVEL UP!', 1200);
    }
    updateHUD();
  },
  onHold: () => {
    sound.playRotate();
    drawMiniPreviews();
  },
  onSpawn: () => {
    drawMiniPreviews();
    updateHUD();
  },
  onGarbage: (count) => {
    renderer3d.shake = Math.max(renderer3d.shake, 0.35);
    showCallout('GIFT ATTACK!', `+${count} GARBAGE`, 1100);
  },
  onGameOver: (g) => {
    sound.playGameOver();
    startInfinityReboot(g);
  },
  onReset: () => {
    bot?.resetPlan();
    drawMiniPreviews();
    updateHUD();
  },
});

// AI Bot
const initialSpeed = params.get('speed') || 'normal';
bot = new TetrisBot(game, initialSpeed);
if (params.get('mode') === 'play') {
  bot.enabled = false;
}

function startInfinityReboot(g) {
  rebootSummary.textContent = `SCORE ${g.score.toLocaleString()} • ${g.lines} LINES • LVL ${g.level}`;
  rebootOverlay.classList.remove('hidden');

  let countdown = 3;
  rebootTimerEl.textContent = `REBOOTING IN ${countdown}...`;

  clearInterval(rebootInterval);
  rebootInterval = setInterval(() => {
    countdown -= 1;
    if (countdown > 0) {
      rebootTimerEl.textContent = `REBOOTING IN ${countdown}...`;
    } else {
      clearInterval(rebootInterval);
      rebootOverlay.classList.add('hidden');
      applyThemeByIndex(themeIdx + 1, false);
      game.reset(true);
    }
  }, 1000);
}

function updateHUD() {
  if (!game) return;
  valScore.textContent = game.score.toLocaleString();
  valLines.textContent = game.lines.toLocaleString();
  valLevel.textContent = String(game.level);
  valBest.textContent = Math.max(game.highScore, game.score).toLocaleString();

  if (game.paused) {
    btnPause.classList.add('active');
    iconPause.innerHTML = '<polygon points="7 5 19 12 7 19 7 5"></polygon>';
    pauseOverlay.classList.remove('hidden');
  } else {
    btnPause.classList.remove('active');
    iconPause.innerHTML = '<rect x="6" y="5" width="4" height="14" rx="1.2"></rect><rect x="14" y="5" width="4" height="14" rx="1.2"></rect>';
    pauseOverlay.classList.add('hidden');
  }

  if (!bot) return;
  if (bot.enabled) {
    badgeMode.innerHTML = '<span class="dot"></span>BOT ∞';
    btnMode.textContent = 'BOT ∞';
    btnMode.classList.add('active');
  } else {
    badgeMode.innerHTML = '<span class="dot"></span>PLAYER';
    btnMode.textContent = 'PLAY';
    btnMode.classList.remove('active');
  }

  btnSpeed.textContent = BOT_SPEEDS[bot.speedKey].label;
}

function drawMiniPreviews() {
  // Intentionally kept clean — no spoiler preview bar so gameplay feels natural & suspenseful
}

// Controls & Buttons
function togglePause() {
  if (game.gameOver) return;
  game.paused = !game.paused;
  updateHUD();
}

function toggleBotMode() {
  bot.enabled = !bot.enabled;
  bot.resetPlan();
  updateHUD();
  showCallout(bot.enabled ? 'AI BOT ON' : 'MANUAL PLAY', bot.enabled ? 'INFINITY MODE' : 'ARROW KEYS + SPACE', 1000);
}

function cycleSpeed() {
  const idx = (speedOrder.indexOf(bot.speedKey) + 1) % speedOrder.length;
  bot.setSpeed(speedOrder[idx]);
  updateHUD();
  showCallout(`SPEED: ${BOT_SPEEDS[bot.speedKey].label}`, 'AI TEMPO', 900);
}

function setObsClean(enabled, showToast = true) {
  stageEl.classList.toggle('obs-clean', enabled);
  clearTimeout(toastTimeout);
  if (enabled && showToast) {
    obsToast.classList.add('show');
    toastTimeout = setTimeout(() => obsToast.classList.remove('show'), 2800);
  } else {
    obsToast.classList.remove('show');
  }
}

function toggleObsClean(showToast = true) {
  const next = !stageEl.classList.contains('obs-clean');
  setObsClean(next, showToast);
}

function toggleFullscreen() {
  const docEl = document.documentElement;
  const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
  if (!fsEl) {
    const req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
    if (req) {
      req.call(docEl).catch(() => {});
    }
  } else {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (exit) {
      exit.call(document).catch(() => {});
    }
  }
}

function updateFullscreenIcon() {
  const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
  btnFullscreen.classList.toggle('active', isFs);
  if (isFs) {
    btnFullscreen.title = 'Exit Fullscreen (F)';
    iconFullscreen.innerHTML =
      '<polyline points="4 14 10 14 10 20"></polyline>' +
      '<polyline points="20 10 14 10 14 4"></polyline>' +
      '<line x1="14" y1="10" x2="21" y2="3"></line>' +
      '<line x1="3" y1="21" x2="10" y2="14"></line>';
  } else {
    btnFullscreen.title = 'Fullscreen (F)';
    iconFullscreen.innerHTML =
      '<polyline points="15 3 21 3 21 9"></polyline>' +
      '<polyline points="9 21 3 21 3 15"></polyline>' +
      '<line x1="21" y1="3" x2="14" y2="10"></line>' +
      '<line x1="3" y1="21" x2="10" y2="14"></line>';
  }
  setTimeout(() => renderer3d.resize(), 80);
}

document.addEventListener('fullscreenchange', updateFullscreenIcon);
document.addEventListener('webkitfullscreenchange', updateFullscreenIcon);

btnPause.addEventListener('click', togglePause);
btnResume.addEventListener('click', togglePause);
btnFullscreen.addEventListener('click', toggleFullscreen);
btnMenu.addEventListener('click', (e) => {
  e.stopPropagation();
  const isHidden = settingsPopover.classList.toggle('hidden');
  btnMenu.classList.toggle('active', !isHidden);
});
window.addEventListener('click', (e) => {
  if (!settingsPopover.classList.contains('hidden') && !settingsPopover.contains(e.target) && e.target !== btnMenu) {
    settingsPopover.classList.add('hidden');
    btnMenu.classList.remove('active');
  }
});
btnMode.addEventListener('click', toggleBotMode);
btnSpeed.addEventListener('click', cycleSpeed);
btnTheme.addEventListener('click', () => applyThemeByIndex(themeIdx + 1, true));
btnAudio.addEventListener('click', () => {
  if (!sound.isUnlocked() && !sound.muted) {
    sound.unlock();
    sound.playRotate();
  } else {
    sound.toggleMute();
  }
});
btnGarbage.addEventListener('click', () => {
  game.addGarbageLines(1);
});
btnObs.addEventListener('click', () => {
  settingsPopover.classList.add('hidden');
  btnMenu.classList.remove('active');
  setObsClean(true, true);
});
btnExitObs.addEventListener('click', () => setObsClean(false, false));

// Double-click anywhere on stage to exit OBS Clean Mode (unless locked via ?obs=1)
stageEl.addEventListener('dblclick', () => {
  if (stageEl.classList.contains('obs-clean') && !stageEl.classList.contains('obs-url-locked')) {
    setObsClean(false, false);
  }
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyP') {
    togglePause();
    return;
  }
  if (e.code === 'KeyF') {
    toggleFullscreen();
    return;
  }
  if (e.code === 'Escape') {
    if (stageEl.classList.contains('obs-clean')) {
      setObsClean(false, false);
    } else if (game.paused) {
      togglePause();
    }
    return;
  }
  if (e.code === 'KeyH') {
    toggleObsClean(true);
    return;
  }
  if (e.code === 'KeyB') {
    toggleBotMode();
    return;
  }
  if (e.code === 'KeyT') {
    applyThemeByIndex(themeIdx + 1, true);
    return;
  }
  if (e.code === 'KeyS') {
    cycleSpeed();
    return;
  }
  if (e.code === 'KeyM') {
    sound.toggleMute();
    return;
  }
  if (e.code === 'KeyG') {
    game.addGarbageLines(1);
    return;
  }

  // Manual play controls (active when Bot is OFF and not paused)
  if (!bot.enabled && !game.gameOver && !game.paused) {
    if (e.code === 'ArrowLeft') {
      e.preventDefault();
      game.move(-1, 0);
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      game.move(1, 0);
    } else if (e.code === 'ArrowDown') {
      e.preventDefault();
      game.move(0, 1);
    } else if (e.code === 'ArrowUp' || e.code === 'KeyX') {
      e.preventDefault();
      game.rotate(1);
    } else if (e.code === 'KeyZ') {
      e.preventDefault();
      game.rotate(-1);
    } else if (e.code === 'Space') {
      e.preventDefault();
      game.hardDrop();
    } else if (e.code === 'KeyC' || e.code === 'ShiftLeft') {
      e.preventDefault();
      game.hold();
    }
  }
});

// Android / Mobile Touch & Swipe Controls (active when in Manual Play mode)
let touchStartX = 0;
let touchStartY = 0;
let touchStartTime = 0;
let touchMoved = false;

canvasWrap.addEventListener(
  'touchstart',
  (e) => {
    sound.unlock();
    if (bot.enabled || game.gameOver || game.paused || e.touches.length !== 1) return;
    const t = e.touches[0];
    touchStartX = t.clientX;
    touchStartY = t.clientY;
    touchStartTime = performance.now();
    touchMoved = false;
  },
  { passive: true }
);

canvasWrap.addEventListener(
  'touchmove',
  (e) => {
    if (bot.enabled || game.gameOver || game.paused || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - touchStartX;
    const dy = t.clientY - touchStartY;

    if (Math.abs(dx) > 28) {
      game.move(dx > 0 ? 1 : -1, 0);
      touchStartX = t.clientX;
      touchMoved = true;
    } else if (dy > 34) {
      game.move(0, 1);
      touchStartY = t.clientY;
      touchMoved = true;
    }
  },
  { passive: true }
);

canvasWrap.addEventListener(
  'touchend',
  (e) => {
    if (bot.enabled || game.gameOver || game.paused) return;
    const t = e.changedTouches[0];
    const dy = t.clientY - touchStartY;
    const elapsed = performance.now() - touchStartTime;

    if (!touchMoved && elapsed < 260 && Math.abs(dy) < 18) {
      game.rotate(1);
    } else if (dy > 75 && elapsed < 260) {
      game.hardDrop();
    } else if (dy < -65 && elapsed < 300) {
      game.hold();
    }
  },
  { passive: true }
);

// Apply initial URL options
if (params.get('obs') === '1') {
  stageEl.classList.add('obs-url-locked');
  setObsClean(true, false);
}

applyThemeByIndex(themeIdx, false);
updateHUD();
drawMiniPreviews();

// Expose global API for future TikTok Live / TikFinity WebSocket integration
window.AITetris = {
  game,
  bot,
  renderer3d,
  addGarbage: (lines = 1) => game.addGarbageLines(lines),
  nextTheme: () => applyThemeByIndex(themeIdx + 1, true),
  setSpeed: (s) => {
    bot.setSpeed(s);
    updateHUD();
  },
  togglePause,
  showCallout,
};

// Main 60fps Animation Loop
let lastTime = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dtMs = Math.min(50, now - lastTime);
  lastTime = now;

  if (bot.enabled) {
    bot.update(dtMs);
  }
  game.update(dtMs);
  renderer3d.syncGame(game);
  renderer3d.render(dtMs / 1000);
}

requestAnimationFrame(loop);
