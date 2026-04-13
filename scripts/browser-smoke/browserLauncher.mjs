import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { DEFAULT_TIMEOUT_MS, POLL_INTERVAL_MS, sleep } from './shared.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..', '..');

const CDP_HOST = '127.0.0.1';
const BROWSER_CDP_TIMEOUT_MS = 7000;
const WINDOWS_CMD_PATH = process.env.SystemRoot
  ? path.join(process.env.SystemRoot, 'System32', 'cmd.exe')
  : 'cmd.exe';
const WINDOWS_POWERSHELL_PATH = process.env.SystemRoot
  ? path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  : 'powershell.exe';
const BROWSER_LAUNCH_CANDIDATES = {
  win32: [
    { command: 'msedge.exe', args: [] },
    { command: 'chrome.exe', args: [] },
    { command: 'chromium.exe', args: [] },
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
const WINDOWS_BROWSER_INSTALLATIONS = [
  {
    executableName: 'msedge.exe',
    relativeSegments: ['Microsoft', 'Edge', 'Application', 'msedge.exe'],
  },
  {
    executableName: 'chrome.exe',
    relativeSegments: ['Google', 'Chrome', 'Application', 'chrome.exe'],
  },
  {
    executableName: 'chromium.exe',
    relativeSegments: ['Chromium', 'Application', 'chromium.exe'],
  },
];

export async function waitForHttpOk(url, timeoutMs = DEFAULT_TIMEOUT_MS) {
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

export async function openBrowserSession() {
  const explicitWebSocketUrl = getExistingBrowserDebuggerUrl();

  if (explicitWebSocketUrl) {
    return {
      browserProcess: null,
      browserWsUrl: explicitWebSocketUrl,
      userDataDir: null,
    };
  }

  const existingDebuggerPort = getExistingBrowserDebuggerPort();

  if (existingDebuggerPort !== null) {
    return {
      browserProcess: null,
      browserWsUrl: await waitForWebSocketDebuggerUrl(null, existingDebuggerPort),
      userDataDir: null,
    };
  }

  const cdpPort = await getFreePort();
  const userDataDir = fs.mkdtempSync(path.join(ensureSmokeTempRoot(), 'otter-xonix-smoke-'));
  const browserLaunch = await startBrowser(cdpPort, userDataDir);

  return {
    browserProcess: browserLaunch.browserProcess,
    browserWsUrl: browserLaunch.browserWsUrl,
    userDataDir,
  };
}

export async function closeBrowserSession(session = null) {
  if (!session) {
    return;
  }

  if (session.browserProcess?.pid) {
    await killProcessTree(session.browserProcess.pid);
    await waitForProcessExit(session.browserProcess.pid);
  }

  if (session.userDataDir) {
    await removeDirectoryWithRetries(session.userDataDir);
  }
}

function ensureSmokeTempRoot() {
  const smokeTempRoot = path.join(repoRoot, '.tmp', 'browser-smoke');

  fs.mkdirSync(smokeTempRoot, { recursive: true });

  return smokeTempRoot;
}

function getExistingBrowserDebuggerUrl() {
  const explicitWsUrl = process.env.OTTER_XONIX_CDP_WS_URL?.trim();

  return explicitWsUrl || null;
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
