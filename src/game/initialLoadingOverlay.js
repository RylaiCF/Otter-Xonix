const OVERLAY_IDS = {
  overlay: 'game-loading-overlay',
  label: 'game-loading-label',
  progressBar: 'game-loading-progress-bar',
  progressText: 'game-loading-progress-text',
};

const overlayState = {
  hiddenForever: false,
};

function getOverlayElements() {
  return {
    overlay: document.querySelector(`#${OVERLAY_IDS.overlay}`),
    label: document.querySelector(`#${OVERLAY_IDS.label}`),
    progressBar: document.querySelector(`#${OVERLAY_IDS.progressBar}`),
    progressText: document.querySelector(`#${OVERLAY_IDS.progressText}`),
  };
}

function clampProgress(progress) {
  if (!Number.isFinite(progress)) {
    return 0;
  }

  return Math.max(0, Math.min(progress, 1));
}

export function initializeInitialLoadingOverlay() {
  if (typeof document === 'undefined') {
    return;
  }

  if (overlayState.hiddenForever) {
    hideInitialLoadingOverlay();
    return;
  }

  showInitialLoadingOverlay();
  setInitialLoadingMessage('LOADING MAIN SCREEN...');
  updateInitialLoadingProgress(0);
}

export function showInitialLoadingOverlay() {
  if (typeof document === 'undefined' || overlayState.hiddenForever) {
    return;
  }

  const { overlay } = getOverlayElements();

  if (!overlay) {
    return;
  }

  overlay.classList.remove('is-hidden');
  overlay.setAttribute('aria-hidden', 'false');
}

export function setInitialLoadingMessage(message) {
  if (typeof document === 'undefined' || overlayState.hiddenForever) {
    return;
  }

  const { label } = getOverlayElements();

  if (label) {
    label.textContent = message;
  }
}

export function updateInitialLoadingProgress(progress) {
  if (typeof document === 'undefined' || overlayState.hiddenForever) {
    return;
  }

  const normalizedProgress = clampProgress(progress);
  const percent = Math.round(normalizedProgress * 100);
  const { progressBar, progressText } = getOverlayElements();

  if (progressBar) {
    progressBar.style.width = `${percent}%`;
  }

  if (progressText) {
    progressText.textContent = `${percent}%`;
  }
}

export function completeInitialLoadingOverlay(message = 'MAIN SCREEN READY') {
  if (typeof document === 'undefined' || overlayState.hiddenForever) {
    return;
  }

  setInitialLoadingMessage(message);
  updateInitialLoadingProgress(1);
}

export function hideInitialLoadingOverlay() {
  if (typeof document === 'undefined') {
    return;
  }

  const { overlay } = getOverlayElements();

  if (!overlay) {
    return;
  }

  overlayState.hiddenForever = true;
  overlay.classList.add('is-hidden');
  overlay.setAttribute('aria-hidden', 'true');
}
