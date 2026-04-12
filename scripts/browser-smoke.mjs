import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

const PREVIEW_URL = process.env.OTTER_XONIX_SMOKE_URL ?? 'http://127.0.0.1:4173/';
const CDP_HOST = '127.0.0.1';
const DEFAULT_TIMEOUT_MS = 15000;
const POLL_INTERVAL_MS = 100;
const BROWSER_LAUNCH_CANDIDATES = {
  win32: [
    { command: 'msedge', args: [] },
    { command: 'chrome', args: [] },
    { command: 'google-chrome', args: [] },
    { command: 'chromium', args: [] },
    { command: 'chromium-browser', args: [] },
  ],
  darwin: [
    { command: 'open', args: ['-na', 'Microsoft Edge', '--args'] },
    { command: 'open', args: ['-na', 'Google Chrome', '--args'] },
    { command: 'open', args: ['-na', 'Chromium', '--args'] },
    { command: 'microsoft-edge', args: [] },
    { command: 'google-chrome', args: [] },
    { command: 'chromium', args: [] },
    { command: 'chromium-browser', args: [] },
  ],
  default: [
    { command: 'microsoft-edge', args: [] },
    { command: 'msedge', args: [] },
    { command: 'google-chrome', args: [] },
    { command: 'chrome', args: [] },
    { command: 'chromium', args: [] },
    { command: 'chromium-browser', args: [] },
  ],
};

const KEY_DEFINITIONS = {
  Enter: {
    key: 'Enter',
    code: 'Enter',
    windowsVirtualKeyCode: 13,
  },
  ArrowLeft: {
    key: 'ArrowLeft',
    code: 'ArrowLeft',
    windowsVirtualKeyCode: 37,
  },
  ArrowUp: {
    key: 'ArrowUp',
    code: 'ArrowUp',
    windowsVirtualKeyCode: 38,
  },
  ArrowRight: {
    key: 'ArrowRight',
    code: 'ArrowRight',
    windowsVirtualKeyCode: 39,
  },
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function processExists(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function spawnCommand(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: repoRoot,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    child.on('error', reject);
    child.on('close', (code) => {
      resolve({ code, stdout, stderr });
    });
  });
}

async function killProcessTree(pid) {
  if (!pid || !processExists(pid)) {
    return;
  }

  if (os.platform() === 'win32') {
    await spawnCommand('taskkill', ['/PID', String(pid), '/T', '/F']);
    return;
  }

  try {
    process.kill(-pid, 'SIGTERM');
  } catch {
    process.kill(pid, 'SIGTERM');
  }
}

async function waitForProcessExit(pid, attempts = 20, delayMs = 250) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (!processExists(pid)) {
      return true;
    }

    await sleep(delayMs);
  }

  return !processExists(pid);
}

async function removeDirectoryWithRetries(directoryPath, attempts = 10, delayMs = 250) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      fs.rmSync(directoryPath, { recursive: true, force: true });
      return;
    } catch (error) {
      if (error?.code !== 'EPERM') {
        throw error;
      }

      await sleep(delayMs);
    }
  }

  fs.rmSync(directoryPath, { recursive: true, force: true });
}

async function getFreePort() {
  const { createServer } = await import('node:net');

  return new Promise((resolve, reject) => {
    const server = createServer();

    server.on('error', reject);
    server.listen(0, CDP_HOST, () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        server.close(() => reject(new Error('Unable to allocate a CDP port.')));
        return;
      }

      const { port } = address;
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(port);
      });
    });
  });
}

async function waitForHttpOk(url, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        return;
      }
    } catch {
      // Keep polling until the timeout is hit.
    }

    await sleep(POLL_INTERVAL_MS);
  }

  throw new Error(
    `Preview at ${url} is not reachable. Start the managed preview first and rerun the smoke check.`
  );
}

function getBrowserFlags(cdpPort, userDataDir) {
  return [
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${userDataDir}`,
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ];
}

function getBrowserLaunchCandidates() {
  if (process.env.OTTER_XONIX_BROWSER) {
    return [{ command: process.env.OTTER_XONIX_BROWSER, args: [] }];
  }

  return (
    BROWSER_LAUNCH_CANDIDATES[os.platform()] ??
    BROWSER_LAUNCH_CANDIDATES.default
  );
}

function launchBrowser(command, baseArgs, cdpPort, userDataDir) {
  const browserFlags = getBrowserFlags(cdpPort, userDataDir);

  return spawn(command, [...baseArgs, ...browserFlags], {
    cwd: repoRoot,
    stdio: 'ignore',
    windowsHide: true,
  });
}

async function startBrowser(cdpPort, userDataDir) {
  const launchCandidates = getBrowserLaunchCandidates();
  let lastError = null;

  for (const candidate of launchCandidates) {
    try {
      const browserProcess = launchBrowser(candidate.command, candidate.args, cdpPort, userDataDir);

      await new Promise((resolve, reject) => {
        let settled = false;

        browserProcess.once('spawn', () => {
          settled = true;
          resolve();
        });

        browserProcess.once('error', (error) => {
          if (settled) {
            return;
          }

          settled = true;
          reject(error);
        });
      });

      return browserProcess;
    } catch (error) {
      lastError = error;
    }
  }

  const errorDetails = lastError?.message ? ` Last error: ${lastError.message}` : '';
  throw new Error(
    `No supported Chromium browser launch command was available. Set OTTER_XONIX_BROWSER if needed.${errorDetails}`
  );
}

async function waitForWebSocketDebuggerUrl(cdpPort, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const deadline = Date.now() + timeoutMs;
  const versionUrl = `http://${CDP_HOST}:${cdpPort}/json/version`;

  while (Date.now() < deadline) {
    try {
      const response = await fetch(versionUrl);
      if (response.ok) {
        const payload = await response.json();
        if (payload.webSocketDebuggerUrl) {
          return payload.webSocketDebuggerUrl;
        }
      }
    } catch {
      // Browser is still warming up.
    }

    await sleep(POLL_INTERVAL_MS);
  }

  throw new Error('Chromium did not expose a CDP websocket in time.');
}

class CdpClient {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 1;
    this.pending = new Map();

    this.socket.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data));
      if (!('id' in message)) {
        return;
      }

      const pendingRequest = this.pending.get(message.id);
      if (!pendingRequest) {
        return;
      }

      this.pending.delete(message.id);

      if (message.error) {
        pendingRequest.reject(
          new Error(message.error.message ?? `CDP command failed: ${pendingRequest.method}`)
        );
        return;
      }

      pendingRequest.resolve(message.result ?? {});
    });

    const abortPending = () => {
      for (const { reject, method } of this.pending.values()) {
        reject(new Error(`CDP connection closed while waiting for ${method}.`));
      }

      this.pending.clear();
    };

    this.socket.addEventListener('close', abortPending);
    this.socket.addEventListener('error', abortPending);
  }

  send(method, params = {}, sessionId) {
    const id = this.nextId;
    this.nextId += 1;

    return new Promise((resolve, reject) => {
      this.pending.set(id, {
        resolve,
        reject,
        method,
      });

      this.socket.send(
        JSON.stringify({
          id,
          method,
          params,
          ...(sessionId ? { sessionId } : {}),
        })
      );
    });
  }

  async close() {
    if (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING) {
      this.socket.close();
    }
  }
}

async function connectCdp(webSocketUrl) {
  const socket = new WebSocket(webSocketUrl);

  await new Promise((resolve, reject) => {
    socket.addEventListener('open', () => resolve());
    socket.addEventListener('error', (error) => reject(error.error ?? error));
  });

  return new CdpClient(socket);
}

async function evaluate(client, sessionId, expression) {
  const { result, exceptionDetails } = await client.send(
    'Runtime.evaluate',
    {
      expression,
      returnByValue: true,
      awaitPromise: true,
    },
    sessionId
  );

  if (exceptionDetails) {
    throw new Error(`Runtime evaluation failed for expression: ${expression}`);
  }

  if ('value' in result) {
    return result.value;
  }

  return undefined;
}

async function waitForTruthyExpression(
  client,
  sessionId,
  expression,
  message,
  timeoutMs = DEFAULT_TIMEOUT_MS
) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const value = await evaluate(client, sessionId, expression);
    if (value) {
      return value;
    }

    await sleep(POLL_INTERVAL_MS);
  }

  throw new Error(message);
}

async function pressKey(client, sessionId, keyName) {
  const keyDefinition = KEY_DEFINITIONS[keyName];
  if (!keyDefinition) {
    throw new Error(`Unsupported key for smoke check: ${keyName}`);
  }

  const expression = `(() => {
    const event = {
      key: ${JSON.stringify(keyDefinition.key)},
      code: ${JSON.stringify(keyDefinition.code)},
      repeat: false,
      preventDefault() {},
    };
    const bootScene = window.__otterXonixGame?.scene?.keys?.BootScene;
    const gameScene = window.__otterXonixScene;

    if (gameScene?.keyDownHandler) {
      gameScene.keyDownHandler(event);
      gameScene.keyUpHandler?.(event);
      return 'game';
    }

    if (bootScene?.startHandler) {
      bootScene.startHandler(event);
      return 'boot';
    }

    return 'missing';
  })()`;

  const { result, exceptionDetails } = await client.send(
    'Runtime.evaluate',
    {
      expression,
      returnByValue: true,
      awaitPromise: true,
    },
    sessionId
  );

  if (exceptionDetails) {
    throw new Error(`Scene-level key dispatch failed for ${keyName}.`);
  }

  if (result?.value === 'missing') {
    throw new Error(`No active scene handler was available for ${keyName}.`);
  }
}

export async function runBrowserSmokeCheck() {
  await waitForHttpOk(PREVIEW_URL);

  const cdpPort = await getFreePort();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'otter-xonix-smoke-'));
  const browserProcess = await startBrowser(cdpPort, userDataDir);

  let client;

  try {
    const browserWsUrl = await waitForWebSocketDebuggerUrl(cdpPort);
    client = await connectCdp(browserWsUrl);

    const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await client.send(
      'Target.attachToTarget',
      { targetId, flatten: true }
    );

    await client.send('Page.enable', {}, sessionId);
    await client.send('Runtime.enable', {}, sessionId);
    await client.send(
      'Emulation.setDeviceMetricsOverride',
      {
        width: 1280,
        height: 1040,
        deviceScaleFactor: 1,
        mobile: false,
      },
      sessionId
    );
    await client.send('Page.bringToFront', {}, sessionId);
    await client.send('Page.navigate', { url: PREVIEW_URL }, sessionId);

    await waitForTruthyExpression(
      client,
      sessionId,
      "document.readyState === 'complete'",
      'Page did not finish loading in time.'
    );
    await client.send(
      'Runtime.evaluate',
      {
        expression: 'window.focus(); document.body?.focus?.();',
      },
      sessionId
    );
    await waitForTruthyExpression(
      client,
      sessionId,
      'Boolean(window.__otterXonixMenuState)',
      'BootScene did not finish initializing in time.'
    );

    await pressKey(client, sessionId, 'Enter');

    await waitForTruthyExpression(
      client,
      sessionId,
      "window.__otterXonixScene?.scene?.key === 'GameScene'",
      'GameScene did not become active after pressing Enter.'
    );
    await sleep(250);

    const initialFacing = await evaluate(
      client,
      sessionId,
      `(() => ({
        currentDirection: window.__otterXonixScene.player.currentDirection,
        flipX: window.__otterXonixScene.renderer.playerSprite.flipX,
      }))()`
    );

    assert(initialFacing.flipX === false, 'Player should start facing right.');

    await pressKey(client, sessionId, 'ArrowLeft');
    await waitForTruthyExpression(
      client,
      sessionId,
      "window.__otterXonixScene.player.currentDirection === 'left'",
      'Player never switched to the left direction.'
    );
    await waitForTruthyExpression(
      client,
      sessionId,
      'window.__otterXonixScene.renderer.playerSprite.flipX === true',
      'Player sprite did not flip left.'
    );

    await pressKey(client, sessionId, 'ArrowUp');
    await waitForTruthyExpression(
      client,
      sessionId,
      "window.__otterXonixScene.player.currentDirection === 'up'",
      'Player never switched to the up direction.'
    );
    const verticalFacing = await evaluate(
      client,
      sessionId,
      'window.__otterXonixScene.renderer.playerSprite.flipX'
    );
    assert(
      verticalFacing === true,
      'Player should preserve the last horizontal facing while moving vertically.'
    );

    await pressKey(client, sessionId, 'ArrowRight');
    await waitForTruthyExpression(
      client,
      sessionId,
      "window.__otterXonixScene.player.currentDirection === 'right'",
      'Player never switched to the right direction.'
    );
    await waitForTruthyExpression(
      client,
      sessionId,
      'window.__otterXonixScene.renderer.playerSprite.flipX === false',
      'Player sprite did not flip right.'
    );

    const enemyFacingChecks = await evaluate(
      client,
      sessionId,
      `(() => {
        const scene = window.__otterXonixScene;
        return scene.enemies.map((enemy) => {
          const sprite = scene.renderer.enemySprites.get(enemy.id);
          return {
            id: enemy.id,
            direction: enemy.currentDirection,
            flipX: sprite?.flipX ?? null,
          };
        });
      })()`
    );

    assert(enemyFacingChecks.length > 0, 'Expected enemy sprites to exist.');

    for (const enemy of enemyFacingChecks) {
      if (!enemy.direction) {
        continue;
      }

      if (enemy.direction.endsWith('Left')) {
        assert(enemy.flipX === true, `Enemy ${enemy.id} should face left for ${enemy.direction}.`);
      }

      if (enemy.direction.endsWith('Right')) {
        assert(enemy.flipX === false, `Enemy ${enemy.id} should face right for ${enemy.direction}.`);
      }
    }

    console.log(`Smoke check passed against ${PREVIEW_URL}.`);
  } finally {
    if (client) {
      await client.close();
    }

    await killProcessTree(browserProcess.pid);
    await waitForProcessExit(browserProcess.pid);
    await removeDirectoryWithRetries(userDataDir);
  }
}

const executedDirectly = process.argv[1]
  ? path.resolve(process.argv[1]) === __filename
  : false;

if (executedDirectly) {
  runBrowserSmokeCheck().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
