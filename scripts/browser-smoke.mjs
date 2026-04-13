import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { runBrowserSmokeCheck as runBrowserSmokeCheckImplementation } from './browser-smoke/scenario.mjs';

const __filename = fileURLToPath(import.meta.url);
const PREVIEW_URL = process.env.OTTER_XONIX_SMOKE_URL ?? 'http://127.0.0.1:4173/';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function ensureSmokeTempRoot() {
  const smokeTempRoot = path.join(repoRoot, '.tmp', 'browser-smoke');

  fs.mkdirSync(smokeTempRoot, { recursive: true });

  return smokeTempRoot;
}

function getExistingBrowserDebuggerUrl() {
  const explicitWsUrl = process.env.OTTER_XONIX_CDP_WS_URL?.trim();

  if (explicitWsUrl) {
    return explicitWsUrl;
  }

  return null;
}

function getExistingBrowserDebuggerPort() {
  const rawPort = process.env.OTTER_XONIX_CDP_PORT?.trim();

  if (!rawPort) {
    return null;
  }

  const port = Number(rawPort);

  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`OTTER_XONIX_CDP_PORT is invalid: ${rawPort}`);
  }

  return port;
}

function processExists(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function spawnCommand(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: repoRoot,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      ...options,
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

function dedupeLaunchCandidates(candidates) {
  const seen = new Set();

  return candidates.filter((candidate) => {
    const candidateId = `${candidate.command}::${candidate.args.join('\0')}`.toLowerCase();

    if (seen.has(candidateId)) {
      return false;
    }

    seen.add(candidateId);
    return true;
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
      if (
        error?.code !== 'EPERM' &&
        error?.code !== 'EBUSY' &&
        error?.code !== 'ENOTEMPTY'
      ) {
        throw error;
      }

      await sleep(delayMs);
    }
  }

  try {
    fs.rmSync(directoryPath, { recursive: true, force: true });
  } catch (error) {
    if (
      error?.code === 'EPERM' ||
      error?.code === 'EBUSY' ||
      error?.code === 'ENOTEMPTY'
    ) {
      return;
    }

    throw error;
  }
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

function toPowerShellLiteral(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function encodePowerShellCommand(command) {
  return Buffer.from(command, 'utf16le').toString('base64');
}

function getExistingWindowsBrowserCandidates() {
  const installRoots = [
    process.env.ProgramFiles,
    process.env['ProgramFiles(x86)'],
    process.env.LocalAppData,
  ].filter(Boolean);
  const candidates = [];

  WINDOWS_BROWSER_INSTALLATIONS.forEach((installation) => {
    installRoots.forEach((installRoot) => {
      const executablePath = path.join(installRoot, ...installation.relativeSegments);

      if (fs.existsSync(executablePath)) {
        candidates.push({ command: executablePath, args: [] });
      }
    });
  });

  return dedupeLaunchCandidates(candidates);
}

async function getWindowsPathBrowserCandidates() {
  const candidates = [];

  for (const installation of WINDOWS_BROWSER_INSTALLATIONS) {
    try {
      const result = await spawnCommand('where.exe', [installation.executableName]);

      if (result.code !== 0) {
        continue;
      }

      result.stdout
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .forEach((executablePath) => {
          candidates.push({ command: executablePath, args: [] });
        });
    } catch {
      // Keep the fallback chain running when "where.exe" is unavailable.
    }
  }

  return dedupeLaunchCandidates(candidates);
}

async function getBrowserLaunchCandidates() {
  if (process.env.OTTER_XONIX_BROWSER) {
    return [{ command: process.env.OTTER_XONIX_BROWSER, args: [] }];
  }

  if (os.platform() === 'win32') {
    const windowsCandidates = dedupeLaunchCandidates([
      ...getExistingWindowsBrowserCandidates(),
      ...(await getWindowsPathBrowserCandidates()),
    ]);

    if (windowsCandidates.length > 0) {
      return windowsCandidates;
    }
  }

  return (
    BROWSER_LAUNCH_CANDIDATES[os.platform()] ??
    BROWSER_LAUNCH_CANDIDATES.default
  );
}

async function launchBrowserWithPowerShell(command, baseArgs, cdpPort, userDataDir) {
  const browserFlags = getBrowserFlags(cdpPort, userDataDir);
  const argumentLiterals = [...baseArgs, ...browserFlags]
    .map((value) => toPowerShellLiteral(value))
    .join(', ');
  const launchScript = [
    `$process = Start-Process -FilePath ${toPowerShellLiteral(command)} -ArgumentList @(${argumentLiterals}) -WorkingDirectory ${toPowerShellLiteral(repoRoot)} -WindowStyle Hidden -PassThru`,
    '$process.Id',
  ].join('; ');
  const encodedCommand = encodePowerShellCommand(launchScript);
  const result = await spawnCommand(WINDOWS_CMD_PATH, [
    '/d',
    '/s',
    '/c',
    `"${WINDOWS_POWERSHELL_PATH}" -NoProfile -EncodedCommand ${encodedCommand}`,
  ]);

  if (result.code !== 0) {
    throw new Error(
      result.stderr.trim() ||
      result.stdout.trim() ||
      'PowerShell could not launch the browser process.'
    );
  }

  const pid = Number(
    result.stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .pop()
  );

  if (!Number.isInteger(pid) || pid <= 0) {
    throw new Error('PowerShell did not return a valid browser PID.');
  }

  return { pid };
}

async function launchBrowser(command, baseArgs, cdpPort, userDataDir) {
  if (os.platform() === 'win32') {
    return launchBrowserWithPowerShell(command, baseArgs, cdpPort, userDataDir);
  }

  const browserFlags = getBrowserFlags(cdpPort, userDataDir);

  return spawn(command, [...baseArgs, ...browserFlags], {
    cwd: repoRoot,
    stdio: ['ignore', 'ignore', 'pipe'],
    windowsHide: true,
  });
}

function waitForBrowserSpawn(browserProcess) {
  return new Promise((resolve, reject) => {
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
}

async function startBrowser(cdpPort, userDataDirRoot) {
  const launchCandidates = await getBrowserLaunchCandidates();
  let lastError = null;

  for (let index = 0; index < launchCandidates.length; index += 1) {
    const candidate = launchCandidates[index];
    const userDataDir = path.join(userDataDirRoot, `candidate-${index + 1}`);
    let browserProcess = null;

    try {
      fs.mkdirSync(userDataDir, { recursive: true });
      browserProcess = await launchBrowser(candidate.command, candidate.args, cdpPort, userDataDir);

      if (typeof browserProcess.once === 'function') {
        await waitForBrowserSpawn(browserProcess);
      }

      const browserWsUrl = await waitForWebSocketDebuggerUrl(
        browserProcess,
        cdpPort,
        BROWSER_CDP_TIMEOUT_MS
      );

      return {
        browserProcess,
        browserWsUrl,
      };
    } catch (error) {
      lastError = error;

      if (browserProcess?.pid) {
        await killProcessTree(browserProcess.pid);
        await waitForProcessExit(browserProcess.pid, 12, 200);
      }
    }
  }

  const errorDetails = lastError?.message ? ` Last error: ${lastError.message}` : '';
  throw new Error(
    `No supported Chromium browser launch command was available. Set OTTER_XONIX_BROWSER if needed.${errorDetails} If browser launch is blocked in this environment, start Chromium manually with --remote-debugging-port and set OTTER_XONIX_CDP_PORT or OTTER_XONIX_CDP_WS_URL.`
  );
}

async function waitForWebSocketDebuggerUrl(
  browserProcess,
  cdpPort,
  timeoutMs = DEFAULT_TIMEOUT_MS
) {
  const deadline = Date.now() + timeoutMs;
  const versionUrl = `http://${CDP_HOST}:${cdpPort}/json/version`;
  let stderrOutput = '';
  let processExited = false;
  let processExitCode = null;

  browserProcess?.stderr?.on('data', (chunk) => {
    stderrOutput += chunk.toString();
  });
  browserProcess?.once?.('exit', (code) => {
    processExited = true;
    processExitCode = code;
  });

  while (Date.now() < deadline) {
    const stderrMatch = stderrOutput.match(/DevTools listening on (ws:\/\/[^\s]+)/);

    if (stderrMatch) {
      return stderrMatch[1];
    }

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

    if (browserProcess?.pid && !processExists(browserProcess.pid)) {
      processExited = true;
    }

    if (processExited) {
      break;
    }

    await sleep(POLL_INTERVAL_MS);
  }

  const stderrTail = stderrOutput
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(-20)
    .join('\n');

  if (stderrTail) {
    throw new Error(stderrTail);
  }

  if (processExited) {
    throw new Error(
      `Browser exited before exposing a CDP websocket (exit code ${processExitCode ?? 'unknown'}).`
    );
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

  const dispatchPayload = {
    code: keyDefinition.code,
    key: keyDefinition.key,
    keyCode: keyDefinition.windowsVirtualKeyCode,
    nativeVirtualKeyCode: keyDefinition.windowsVirtualKeyCode,
    windowsVirtualKeyCode: keyDefinition.windowsVirtualKeyCode,
  };

  await client.send(
    'Input.dispatchKeyEvent',
    {
      type: 'rawKeyDown',
      ...dispatchPayload,
    },
    sessionId
  );
  await sleep(30);
  await client.send(
    'Input.dispatchKeyEvent',
    {
      type: 'keyUp',
      ...dispatchPayload,
    },
    sessionId
  );
}

export async function runBrowserSmokeCheck() {
  return runBrowserSmokeCheckImplementation();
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
