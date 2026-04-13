import { DEFAULT_TIMEOUT_MS, POLL_INTERVAL_MS, sleep } from './shared.mjs';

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

const SMOKE_VIEWPORT = {
  width: 1280,
  height: 1040,
  deviceScaleFactor: 1,
  mobile: false,
};

export async function connectCdp(webSocketUrl) {
  const socket = new WebSocket(webSocketUrl);

  await new Promise((resolve, reject) => {
    socket.addEventListener('open', () => resolve());
    socket.addEventListener('error', (error) => reject(error.error ?? error));
  });

  return new CdpClient(socket);
}

export async function createPageSession(client, pageUrl) {
  const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await client.send(
    'Target.attachToTarget',
    { targetId, flatten: true }
  );

  await client.send('Page.enable', {}, sessionId);
  await client.send('Runtime.enable', {}, sessionId);
  await client.send('Emulation.setDeviceMetricsOverride', SMOKE_VIEWPORT, sessionId);
  await client.send('Page.bringToFront', {}, sessionId);
  await client.send('Page.navigate', { url: pageUrl }, sessionId);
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

  return sessionId;
}

export async function evaluateExpression(client, sessionId, expression) {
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

export async function waitForTruthyExpression(
  client,
  sessionId,
  expression,
  message,
  timeoutMs = DEFAULT_TIMEOUT_MS
) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const value = await evaluateExpression(client, sessionId, expression);

    if (value) {
      return value;
    }

    await sleep(POLL_INTERVAL_MS);
  }

  throw new Error(message);
}

export async function pressKey(client, sessionId, keyName) {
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
    if (
      this.socket.readyState === WebSocket.OPEN ||
      this.socket.readyState === WebSocket.CONNECTING
    ) {
      this.socket.close();
    }
  }
}
