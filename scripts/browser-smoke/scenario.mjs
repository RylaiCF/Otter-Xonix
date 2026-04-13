import process from 'node:process';

import {
  connectCdp,
  createPageSession,
  evaluateExpression,
  pressKey,
  waitForTruthyExpression,
} from './cdpClient.mjs';
import {
  closeBrowserSession,
  openBrowserSession,
  waitForHttpOk,
} from './browserLauncher.mjs';
import { sleep } from './shared.mjs';

const PREVIEW_URL = process.env.OTTER_XONIX_SMOKE_URL ?? 'http://127.0.0.1:4173/';
const DEBUG_PREVIEW_URL = appendDebugQueryParam(PREVIEW_URL);

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export async function runBrowserSmokeCheck() {
  await waitForHttpOk(PREVIEW_URL);

  const browserSession = await openBrowserSession();
  let client = null;

  try {
    client = await connectCdp(browserSession.browserWsUrl);

    const sessionId = await createPageSession(client, DEBUG_PREVIEW_URL);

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
      "window.__otterXonixDebug?.sceneKey === 'GameScene'",
      'GameScene did not become active after pressing Enter.'
    );
    await sleep(250);

    await verifyPlayerFacing(client, sessionId);
    await verifyEnemyFacing(client, sessionId);

    console.log(`Smoke check passed against ${PREVIEW_URL}.`);
  } finally {
    if (client) {
      await client.close();
    }

    await closeBrowserSession(browserSession);
  }
}

async function verifyPlayerFacing(client, sessionId) {
  const initialFacing = await evaluateExpression(
    client,
    sessionId,
    `(() => ({
      currentDirection: window.__otterXonixDebug.player.currentDirection,
      flipX: window.__otterXonixDebug.player.spriteFlipX,
    }))()`
  );

  assert(initialFacing.flipX === false, 'Player should start facing right.');

  await pressKey(client, sessionId, 'ArrowLeft');
  await waitForTruthyExpression(
    client,
    sessionId,
    "window.__otterXonixDebug?.player?.currentDirection === 'left'",
    'Player never switched to the left direction.'
  );
  await waitForTruthyExpression(
    client,
    sessionId,
    'window.__otterXonixDebug?.player?.spriteFlipX === true',
    'Player sprite did not flip left.'
  );

  await pressKey(client, sessionId, 'ArrowUp');
  await waitForTruthyExpression(
    client,
    sessionId,
    "window.__otterXonixDebug?.player?.currentDirection === 'up'",
    'Player never switched to the up direction.'
  );

  const verticalFacing = await evaluateExpression(
    client,
    sessionId,
    'window.__otterXonixDebug?.player?.spriteFlipX'
  );

  assert(
    verticalFacing === true,
    'Player should preserve the last horizontal facing while moving vertically.'
  );

  await pressKey(client, sessionId, 'ArrowRight');
  await waitForTruthyExpression(
    client,
    sessionId,
    "window.__otterXonixDebug?.player?.currentDirection === 'right'",
    'Player never switched to the right direction.'
  );
  await waitForTruthyExpression(
    client,
    sessionId,
    'window.__otterXonixDebug?.player?.spriteFlipX === false',
    'Player sprite did not flip right.'
  );
}

async function verifyEnemyFacing(client, sessionId) {
  const enemyFacingChecks = await evaluateExpression(
    client,
    sessionId,
    'window.__otterXonixDebug?.enemies ?? []'
  );

  assert(enemyFacingChecks.length > 0, 'Expected enemy sprites to exist.');

  for (const enemy of enemyFacingChecks) {
    if (!enemy.currentDirection) {
      continue;
    }

    if (enemy.currentDirection.endsWith('Left')) {
      assert(
        enemy.spriteFlipX === true,
        `Enemy ${enemy.id} should face left for ${enemy.currentDirection}.`
      );
    }

    if (enemy.currentDirection.endsWith('Right')) {
      assert(
        enemy.spriteFlipX === false,
        `Enemy ${enemy.id} should face right for ${enemy.currentDirection}.`
      );
    }
  }
}

function appendDebugQueryParam(url) {
  const parsedUrl = new URL(url);

  parsedUrl.searchParams.set('otter-debug', '1');

  return parsedUrl.toString();
}
