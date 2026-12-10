const http = require('http');

const users = new Map();

function createApp() {
  return http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');
      let parsed = {};
      try {
        parsed = body ? JSON.parse(body) : {};
      } catch {
        res.statusCode = 400;
        return res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }

      if (req.method === 'GET' && req.url === '/health') {
        res.statusCode = 200;
        return res.end(JSON.stringify({ ok: true }));
      }

      if (req.method === 'POST' && req.url === '/register') {
        const { email, password } = parsed;
        if (!email || !password) {
          res.statusCode = 400;
          return res.end(JSON.stringify({ error: 'email and password required' }));
        }
        users.set(email, password);
        res.statusCode = 201;
        return res.end(JSON.stringify({ created: true, email }));
      }

      if (req.method === 'POST' && req.url === '/login') {
        const { email, password } = parsed;
        if (users.get(email) === password) {
          res.statusCode = 200;
          return res.end(JSON.stringify({ authenticated: true, token: 'demo-session' }));
        }
        res.statusCode = 401;
        return res.end(JSON.stringify({ authenticated: false }));
      }

      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'Not found' }));
    });
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 4050);
  createApp().listen(port, () => {
    console.log(`Demo Auth API listening on ${port}`);
  });
}

module.exports = { createApp };