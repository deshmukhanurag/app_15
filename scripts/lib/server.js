const { spawn } = require('child_process');
const path = require('path');

async function isServerUp(baseUrl) {
  try {
    const res = await fetch(baseUrl, { redirect: 'manual' });
    return res.status >= 200 && res.status < 500;
  } catch {
    return false;
  }
}

async function waitForServer(baseUrl, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await isServerUp(baseUrl)) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Server did not become ready at ${baseUrl} within ${timeoutMs}ms`);
}

async function ensureServer(baseUrl, { skipServerStart = false } = {}) {
  if (await isServerUp(baseUrl)) {
    console.log(`Reusing existing server at ${baseUrl}`);
    return null;
  }

  if (skipServerStart) {
    throw new Error(`Server not reachable at ${baseUrl}. Start it with "npm start" or remove --skip-server-start.`);
  }

  console.log(`Starting server for ${baseUrl}...`);
  const projectRoot = path.join(__dirname, '..', '..');
  const child = spawn('npm', ['start'], {
    cwd: projectRoot,
    stdio: 'pipe',
    shell: true,
    env: { ...process.env, PORT: new URL(baseUrl).port || '3005' },
  });

  child.stdout.on('data', (chunk) => process.stdout.write(`[server] ${chunk}`));
  child.stderr.on('data', (chunk) => process.stderr.write(`[server] ${chunk}`));

  try {
    await waitForServer(baseUrl);
    console.log(`Server ready at ${baseUrl}`);
    return child;
  } catch (err) {
    child.kill();
    throw err;
  }
}

module.exports = { ensureServer, isServerUp, waitForServer };
