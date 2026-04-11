import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

const pidFile = path.join(repoRoot, '.codex-preview.pid');
const stdoutLog = path.join(repoRoot, '.codex-preview.out.log');
const stderrLog = path.join(repoRoot, '.codex-preview.err.log');
const previewHost = '127.0.0.1';
const previewPort = 4173;
const previewUrl = `http://${previewHost}:${previewPort}/`;
const readinessAttempts = 30;
const readinessDelayMs = 500;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clearManagedPreviewFiles() {
  for (const filePath of [pidFile, stdoutLog, stderrLog]) {
    if (!fs.existsSync(filePath)) {
      continue;
    }

    try {
      fs.rmSync(filePath, { force: true });
    } catch {
      fs.writeFileSync(filePath, '');
    }
  }
}

function readManagedPreviewPid() {
  if (!fs.existsSync(pidFile)) {
    return null;
  }

  const rawPid = fs.readFileSync(pidFile, 'utf8').trim();
  if (!rawPid) {
    return null;
  }

  if (!/^\d+$/.test(rawPid)) {
    throw new Error(`Managed preview PID file is invalid: ${pidFile}`);
  }

  return Number(rawPid);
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
      resolve({
        code,
        stdout,
        stderr,
      });
    });
  });
}

async function stopManagedPreviewProcess(pid) {
  if (!processExists(pid)) {
    return;
  }

  if (os.platform() === 'win32') {
    await spawnCommand('taskkill', ['/PID', String(pid), '/T', '/F']);
    return;
  }

  try {
    process.kill(-pid, 'SIGTERM');
  } catch {
    try {
      process.kill(pid, 'SIGTERM');
    } catch {
      return;
    }
  }
}

async function waitForProcessExit(pid, attempts, delayMs) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (!processExists(pid)) {
      return true;
    }

    await sleep(delayMs);
  }

  return !processExists(pid);
}

function isPortFree(port, host) {
  return new Promise((resolve) => {
    const tester = net.createServer();

    tester.once('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        resolve(false);
        return;
      }

      resolve(false);
    });

    tester.once('listening', () => {
      tester.close(() => resolve(true));
    });

    tester.listen(port, host);
  });
}

async function waitForPortToClear(port, host, attempts, delayMs) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (await isPortFree(port, host)) {
      return true;
    }

    await sleep(delayMs);
  }

  return isPortFree(port, host);
}

function probePreview(url) {
  return new Promise((resolve) => {
    const request = http.get(url, (response) => {
      response.resume();
      resolve(response.statusCode === 200);
    });

    request.on('error', () => resolve(false));
    request.setTimeout(1000, () => {
      request.destroy();
      resolve(false);
    });
  });
}

function startDetachedPreview() {
  fs.writeFileSync(stdoutLog, '');
  fs.writeFileSync(stderrLog, '');

  const child = spawn(
    process.execPath,
    [
      'node_modules/vite/bin/vite.js',
      'preview',
      '--host',
      previewHost,
      '--port',
      String(previewPort),
      '--strictPort',
    ],
    {
      cwd: repoRoot,
      detached: true,
      stdio: [
        'ignore',
        fs.openSync(stdoutLog, 'a'),
        fs.openSync(stderrLog, 'a'),
      ],
      windowsHide: true,
    }
  );

  child.unref();
  return child.pid;
}

async function startCommand() {
  const existingPid = readManagedPreviewPid();
  if (existingPid !== null) {
    await stopManagedPreviewProcess(existingPid);
    clearManagedPreviewFiles();

    const exited = await waitForProcessExit(existingPid, 20, 250);
    if (!exited) {
      throw new Error(`Managed preview stopped, but PID ${existingPid} did not exit in time.`);
    }

    const portCleared = await waitForPortToClear(previewPort, previewHost, 20, 250);
    if (!portCleared) {
      throw new Error(`Managed preview stopped, but port ${previewPort} did not become free in time.`);
    }
  } else {
    fs.writeFileSync(stdoutLog, '');
    fs.writeFileSync(stderrLog, '');
  }

  if (!(await isPortFree(previewPort, previewHost))) {
    throw new Error(`Managed preview could not start because port ${previewPort} is already in use by another process.`);
  }

  const previewPid = startDetachedPreview();
  fs.writeFileSync(pidFile, String(previewPid));

  let isReady = false;

  for (let attempt = 0; attempt < readinessAttempts; attempt += 1) {
    if (!processExists(previewPid)) {
      break;
    }

    if (await probePreview(previewUrl)) {
      isReady = true;
      break;
    }

    await sleep(readinessDelayMs);
  }

  if (!isReady) {
    const stderrTail = fs.existsSync(stderrLog)
      ? fs.readFileSync(stderrLog, 'utf8').split(/\r?\n/).slice(-20).join('\n').trim()
      : '';

    await stopManagedPreviewProcess(previewPid);
    clearManagedPreviewFiles();

    if (stderrTail) {
      throw new Error(`Managed preview failed readiness checks. Last stderr output:\n${stderrTail}`);
    }

    throw new Error(`Managed preview failed readiness checks before ${previewUrl} became available.`);
  }

  console.log(`Managed preview running at ${previewUrl} (PID ${previewPid}).`);
}

async function stopCommand() {
  const managedPid = readManagedPreviewPid();
  if (managedPid !== null) {
    await stopManagedPreviewProcess(managedPid);
    await waitForProcessExit(managedPid, 20, 250);
  }

  clearManagedPreviewFiles();
  console.log('Managed preview stopped.');
}

async function main() {
  const action = process.argv[2];

  if (action === 'start') {
    await startCommand();
    return;
  }

  if (action === 'stop') {
    await stopCommand();
    return;
  }

  throw new Error('Usage: node scripts/codex-managed-preview.mjs <start|stop>');
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
