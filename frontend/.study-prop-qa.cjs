const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { PNG } = require('pngjs');
const WS = require('ws');

const origin = 'http://localhost:8098';
const route = origin + '/dev/chibi-artwork';
const work = path.resolve('../docs/design/phase-00-3-1b-step-6-3');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chibi-study-qa-'));
const port = 9483;
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-gpu-compositing',
  '--disable-background-networking', '--no-first-run', '--hide-scrollbars',
  '--no-default-browser-check', '--disable-extensions',
  '--remote-debugging-port=' + port, '--user-data-dir=' + tmp, 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });

let socket;
let id = 0;
const queue = new Map();
const errors = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function cdp(method, params = {}) {
  return new Promise((resolve, reject) => {
    const requestId = ++id;
    queue.set(requestId, { resolve, reject });
    socket.send(JSON.stringify({ id: requestId, method, params }));
  });
}

async function until(fn, label, timeout = 30000) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    try {
      const value = await fn();
      if (value) return value;
    } catch (error) {
      last = error;
    }
    await sleep(60);
  }
  throw Error(label + ' timeout ' + (last?.message || ''));
}

async function run(fn, ...args) {
  const out = await cdp('Runtime.evaluate', {
    expression: '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')',
    returnByValue: true,
    awaitPromise: true,
  });
  if (out.exceptionDetails) {
    throw Error(out.exceptionDetails.exception?.description || out.exceptionDetails.text);
  }
  return out.result.value;
}

async function connect() {
  const webSocketDebuggerUrl = await until(async () => {
    const response = await fetch('http://localhost:' + port + '/json/list');
    return (await response.json()).find((tab) => tab.type === 'page')?.webSocketDebuggerUrl;
  }, 'Chrome startup', 60000);
  socket = new WS(webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.on('open', resolve);
    socket.on('error', reject);
  });
  socket.on('message', (raw) => {
    const message = JSON.parse(raw);
    if (message.method === 'Runtime.exceptionThrown') {
      errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
    }
    const job = queue.get(message.id);
    if (!job) return;
    queue.delete(message.id);
    if (message.error) job.reject(Error(message.error.message));
    else job.resolve(message.result);
  });
  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Network.enable');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false,
  });
}

async function go(url) {
  await cdp('Page.navigate', { url });
  await until(() => run(() => location.pathname === '/dev/chibi-artwork'), 'route');
}

async function clickText(text) {
  await until(() => run((label) => {
    const nodes = [...document.querySelectorAll('button,[role="button"],[tabindex="0"]')];
    const node = nodes.find((item) => (item.getAttribute('aria-label') || item.textContent.trim()) === label);
    if (!node) return false;
    node.click();
    return true;
  }, text), 'click ' + text);
}

async function clickId(testId) {
  await until(() => run((id) => {
    const node = document.querySelector('[data-testid="' + id + '"]');
    if (!node) return false;
    node.click();
    return true;
  }, testId), 'click ' + testId);
}

async function ready() {
  await until(() => run(() => {
    const stage = document.querySelector('[data-testid="artwork-stage"]');
    const images = stage && [...stage.querySelectorAll('img')];
    return !!stage && !!images?.length && images.every((image) => image.complete && image.naturalWidth > 0);
  }), 'stage ready');
  await run(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function capture() {
  await ready();
  const rect = await run(() => {
    const node = document.querySelector('[data-testid="artwork-stage"]');
    node.scrollIntoView({ block: 'center', inline: 'center' });
    const box = node.getBoundingClientRect();
    return {
      x: Math.round(box.x + scrollX), y: Math.round(box.y + scrollY),
      width: box.width, height: box.height,
    };
  });
  const result = await cdp('Page.captureScreenshot', {
    format: 'png', clip: { ...rect, scale: 1 }, captureBeyondViewport: true, fromSurface: true,
  });
  return Buffer.from(result.data, 'base64');
}

function cut(image, x, y, width, height) {
  const source = PNG.sync.read(image);
  const result = new PNG({ width, height });
  PNG.bitblt(source, result, x, y, width, height, 0, 0);
  return PNG.sync.write(result);
}

function different(a, b, label) {
  assert.ok(!PNG.sync.read(a).data.equals(PNG.sync.read(b).data), label);
}

async function sheet(filename, title, cells, columns) {
  await cdp('Page.navigate', { url: 'about:blank' });
  await until(() => run(() => location.href === 'about:blank'), 'blank page');
  // Rebuild the sheet after returning base64 cells, keeping a separate browser call.
  await run((title, cells, columns) => {
    document.body.replaceChildren();
    Object.assign(document.body.style, {
      background: '#e9e0d3', font: '14px Arial', margin: '12px',
      width: 'max-content', color: '#302520',
    });
    const heading = document.createElement('h2');
    heading.textContent = title;
    heading.style.margin = '0 0 12px';
    document.body.append(heading);
    const grid = document.createElement('div');
    Object.assign(grid.style, { display: 'grid', gridTemplateColumns: `repeat(${columns}, 272px)`, gap: '8px' });
    document.body.append(grid);
    for (const cell of cells) {
      const tile = document.createElement('div');
      Object.assign(tile.style, { background: '#f7efe2', padding: '8px', textAlign: 'center' });
      const image = new Image();
      image.src = 'data:image/png;base64,' + cell.b64;
      image.style.maxWidth = cell.max || '256px';
      tile.append(image);
      const label = document.createElement('div');
      label.style.marginTop = '5px';
      label.textContent = cell.label;
      tile.append(label);
      grid.append(tile);
    }
  }, title, cells.map((cell) => ({ label: cell.label, b64: cell.image.toString('base64'), max: cell.max })), columns);
  await run(() => Promise.all([...document.querySelectorAll('img')].map((image) => image.decode())));
  const rect = await run(() => {
    const rect = document.body.getBoundingClientRect();
    return { width: Math.ceil(rect.right) + 12, height: Math.ceil(rect.bottom) + 12 };
  });
  const result = await cdp('Page.captureScreenshot', {
    format: 'png', captureBeyondViewport: true, fromSurface: true,
    clip: { x: 0, y: 0, width: rect.width, height: rect.height, scale: 1 },
  });
  fs.mkdirSync(work, { recursive: true });
  fs.writeFileSync(path.join(work, filename), Buffer.from(result.data, 'base64'));
}

async function main() {
  await connect();
  await go(route);
  await ready();
  const comparisons = [];
  const closeups = [];

  for (const body of ['Male', 'Female']) {
    await clickText(body);
    await clickId('artwork-pose-seated-studying');
    await until(() => run(() => !!document.querySelector('[data-testid="artwork-prop-desk"]')), 'prop controls');

    for (const size of [128, 256]) {
      await clickText(size + ' units');
      await ready();
      await clickId('artwork-prop-notebook');
      await clickId('artwork-prop-desk');
      await clickId('artwork-prop-textbook');
      await clickId('artwork-prop-pencil');
      await clickId('artwork-prop-guides');
      await until(() => run(() => document.querySelector('[data-testid="artwork-prop-status"]')?.textContent.includes('missing') ||
        document.querySelector('[data-testid="artwork-prop-status"]')?.textContent.includes('unavailable')), 'missing notebook diagnostic');
      const combined = await capture();
      comparisons.push({ label: body + ' / ' + size + ' / props + guides', image: combined });

      if (size === 256) {
        closeups.push({
          label: body + ' / desktop + hands',
          image: cut(combined, 40, 110, 176, 146),
          max: '176px',
        });
      }

      await clickId('artwork-prop-notebook');
      await clickId('artwork-prop-desk');
      await clickId('artwork-prop-textbook');
      await clickId('artwork-prop-pencil');
      await clickId('artwork-prop-guides');
    }
  }

  await sheet('study-prop-verification.png', 'Step 6.3 · male and female prop verification', comparisons, 2);
  await sheet('study-attachment-closeups.png', 'Step 6.3 · desktop and hand attachment close-ups', closeups, 2);

  assert.deepEqual(errors, []);
  console.log(JSON.stringify({
    maleFemaleFrames: comparisons.length,
    closeups: closeups.length,
    missingNotebookDiagnostic: true,
  }));
}

main().catch((error) => {
  console.error(error.stack);
  process.exitCode = 1;
}).finally(async () => {
  socket?.terminate();
  chrome.kill();
  try {
    fs.rmSync(tmp, { recursive: true, force: true });
  } catch {}
  await sleep(300);
});
