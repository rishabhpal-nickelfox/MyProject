const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/app');
const { createStore } = require('../src/store');

let server, base, dir, file;

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ec2-demo-'));
  file = path.join(dir, 'todos.json');
  server = createApp(createStore(file)).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

const send = (method, url, body) =>
  fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

test('health check', async () => {
  const res = await fetch(`${base}/health`);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).status, 'ok');
});

test('create, read, update, persist and delete a todo', async () => {
  const created = await send('POST', '/api/todos', { title: 'Learn EC2' });
  assert.equal(created.status, 201);
  const { id } = await created.json();

  assert.equal((await (await fetch(`${base}/api/todos/${id}`)).json()).title, 'Learn EC2');

  const updated = await send('PATCH', `/api/todos/${id}`, { done: true });
  assert.equal((await updated.json()).done, true);

  // A fresh store reading the same file is what happens after a restart.
  assert.equal(createStore(file).get(id).done, true);

  assert.equal((await send('DELETE', `/api/todos/${id}`)).status, 204);
  assert.equal((await fetch(`${base}/api/todos/${id}`)).status, 404);
});

test('lists restaurants', async () => {
  const res = await fetch(`${base}/api/restaurants`);
  assert.equal(res.status, 200);
  const list = await res.json();
  assert.ok(list.length > 0);
  for (const key of ['id', 'name', 'cuisine', 'city', 'rating']) assert.ok(key in list[0]);
});

test('rejects bad input', async () => {
  assert.equal((await send('POST', '/api/todos', {})).status, 400);
  assert.equal((await send('POST', '/api/todos', { title: 5 })).status, 400);
  assert.equal((await send('POST', '/api/todos', '{broken')).status, 400);
  assert.equal((await fetch(`${base}/nope`)).status, 404);
});
