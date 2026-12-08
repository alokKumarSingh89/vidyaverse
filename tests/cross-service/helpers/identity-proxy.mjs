import { createServer, request } from 'node:http';

export async function startIdentityProxy(target) {
  const upstream = new URL(target);

  if (upstream.protocol !== 'http:' || upstream.hostname !== '127.0.0.1') {
    throw new Error('Unsafe proxy target');
  }

  let mode = 'normal';

  const sockets = new Set();
  const upstreamRequests = new Set();

  const server = createServer((req, res) => {
    if (mode === 'timeout' && req.url?.startsWith('/api/v1/users/me/authentication-context')) {
      req.resume();
      return;
    }

    const forwarded = request(
      {
        hostname: upstream.hostname,
        port: upstream.port,
        path: req.url,
        method: req.method,
        headers: {
          ...req.headers,
          host: upstream.host,
        },
      },
      (response) => {
        res.writeHead(response.statusCode ?? 502, response.headers);

        response.pipe(res);
      },
    );

    upstreamRequests.add(forwarded);

    forwarded.once('close', () => {
      upstreamRequests.delete(forwarded);
    });

    forwarded.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(502);
        res.end();
      } else {
        res.destroy();
      }
    });

    res.once('close', () => forwarded.destroy());

    req.pipe(forwarded);
  });

  server.on('connection', (socket) => {
    sockets.add(socket);

    socket.once('close', () => {
      sockets.delete(socket);
    });
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const address = server.address();

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,

    setMode(value) {
      if (!['normal', 'timeout'].includes(value)) {
        throw new Error('Invalid proxy mode');
      }

      mode = value;
    },

    async close() {
      for (const request of upstreamRequests) {
        request.destroy();
      }

      for (const socket of sockets) {
        socket.destroy();
      }

      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    },
  };
}
