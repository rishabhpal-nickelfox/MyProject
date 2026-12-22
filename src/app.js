const os = require('node:os');
const express = require('express');
const restaurants = require('./restaurants.json');

// Returns an error message, or null if the body is valid.
function validate(body, { titleRequired }) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'A JSON object is required';
  const { title, done } = body;
  if (titleRequired && title === undefined) return 'title is required';
  if (title !== undefined && (typeof title !== 'string' || !title.trim() || title.length > 200)) {
    return 'title must be a non-empty string of at most 200 characters';
  }
  if (done !== undefined && typeof done !== 'boolean') return 'done must be true or false';
  if (!titleRequired && title === undefined && done === undefined) return 'Send title and/or done';
  return null;
}

function createApp(store) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  // One log line per request. On EC2, view these with journalctl.
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`);
    });
    next();
  });

  app.get('/', (req, res) => {
    res.json({ message: 'Hello from my demo API!', host: os.hostname(), endpoints: ['/health', '/api/todos', '/api/restaurants'] });
  });

  app.get('/health', (req, res) => {
    res.json({ status: 'ok', uptimeSeconds: Math.round(process.uptime()) });
  });

  app.get('/api/todos', (req, res) => res.json(store.list()));

  app.get('/api/todos/:id', (req, res) => {
    const todo = store.get(req.params.id);
    if (!todo) return res.status(404).json({ error: 'Todo not found' });
    res.json(todo);
  });

  app.post('/api/todos', (req, res) => {
    const error = validate(req.body, { titleRequired: true });
    if (error) return res.status(400).json({ error });
    res.status(201).json(store.create(req.body.title.trim()));
  });

  app.patch('/api/todos/:id', (req, res) => {
    const error = validate(req.body, { titleRequired: false });
    if (error) return res.status(400).json({ error });
    const changes = {};
    if (req.body.title !== undefined) changes.title = req.body.title.trim();
    if (req.body.done !== undefined) changes.done = req.body.done;
    const todo = store.update(req.params.id, changes);
    if (!todo) return res.status(404).json({ error: 'Todo not found' });
    res.json(todo);
  });

  app.delete('/api/todos/:id', (req, res) => {
    if (!store.remove(req.params.id)) return res.status(404).json({ error: 'Todo not found' });
    res.status(204).end();
  });

  app.get('/api/restaurants', (req, res) => res.json(restaurants));

  app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

  // Express recognises error handlers by their four arguments.
  app.use((err, req, res, next) => {
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message });
  });

  return app;
}

module.exports = { createApp };
