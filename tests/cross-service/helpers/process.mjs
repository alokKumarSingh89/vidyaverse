import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer } from 'node:net';

async function assertPortAvailable(port) {
  const server = createServer();

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(Number(port), '127.0.0.1', resolve);
  });

  await new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

export async function startService(configuration, readinessPath) {
  await assertPortAvailable(configuration.env.PORT);

  const child = spawn(
    process.execPath,
    ['dist/main.js'],
    {
      cwd: configuration.cwd,
      env: configuration.env,
      stdio: ['ignore', 'ignore', 'ignore'],
    },
  );

  let startupError;

  child.on('error', (error) => {
    startupError = error;
  });

  try {
    const deadline = Date.now() + 30000;

    while (Date.now() < deadline) {
      if (startupError) throw startupError;

      if (child.exitCode !== null || child.signalCode !== null) {
        throw new Error('Service exited during startup');
      }

      try {
        const response = await fetch(
          `${configuration.baseUrl}${readinessPath}`,
          { signal: AbortSignal.timeout(1000) },
        );

        await response.body?.cancel();

        if (response.ok) return child;
      } catch {
        // Service is still starting.
      }

      await delay(250);
    }

    throw new Error(`Service startup timeout: ${configuration.baseUrl}`);
  } catch (error) {
    await stopService(child);
    throw error;
  }
}

export async function stopService(child) {
  if (
    !child ||
    child.exitCode !== null ||
    child.signalCode !== null ||
    !child.pid
  ) {
    return;
  }

  const exited = once(child, 'exit');

  child.kill('SIGTERM');

  const graceful = await Promise.race([
    exited.then(() => true),
    delay(5000, false, { ref: false }),
  ]);

  if (!graceful) {
    child.kill('SIGKILL');
    await exited;
  }
}
