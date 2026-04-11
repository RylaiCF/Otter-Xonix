const MAX_HUD_LIVES = 5;

export function createHudRenderer() {
  const root = getRequiredElement('game-hud');
  const livesRoot = getRequiredElement('game-hud-lives');
  const levelValue = getRequiredElement('game-hud-level');

  if (livesRoot.childElementCount === 0) {
    for (let index = 0; index < MAX_HUD_LIVES; index += 1) {
      const icon = document.createElement('span');
      icon.className = 'game-frame__life-icon is-empty';
      icon.setAttribute('aria-hidden', 'true');
      livesRoot.append(icon);
    }
  }

  return {
    lastRenderKey: '',
    levelValue,
    lifeIcons: Array.from(livesRoot.children),
    root,
  };
}

export function renderHud(renderer, snapshot = {}) {
  const lives = clampLifeCount(snapshot.lives ?? 0);
  const levelNumber = Math.max(1, Math.floor(snapshot.levelNumber ?? 1));
  const renderKey = `${lives}|${levelNumber}`;

  if (renderer.lastRenderKey === renderKey && !renderer.root.classList.contains('is-hidden')) {
    return false;
  }

  renderer.lastRenderKey = renderKey;
  renderer.root.classList.remove('is-hidden');
  renderer.root.setAttribute('aria-hidden', 'false');
  renderer.levelValue.textContent = `LEVEL ${levelNumber}`;

  renderer.lifeIcons.forEach((icon, index) => {
    icon.classList.toggle('is-empty', index >= lives);
  });

  return true;
}

export function hideHud(renderer = null) {
  const root = renderer?.root ?? document.getElementById('game-hud');

  if (!root) {
    return false;
  }

  const wasVisible = !root.classList.contains('is-hidden');
  root.classList.add('is-hidden');
  root.setAttribute('aria-hidden', 'true');

  return wasVisible;
}

function clampLifeCount(value) {
  return Math.max(0, Math.min(MAX_HUD_LIVES, Math.floor(value)));
}

function getRequiredElement(id) {
  const element = document.getElementById(id);

  if (!element) {
    throw new Error(`Expected HUD element #${id} to exist.`);
  }

  return element;
}
