// A tiny file-based store, so the demo needs no database.
// To learn more later, replace this file with one that talks to Postgres (AWS RDS).
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

function createStore(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let todos = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];

  // Write to a temp file, then rename, so a crash cannot leave a half-written file.
  function save(next) {
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2));
    fs.renameSync(tmp, file);
    todos = next;
  }

  return {
    list: () => todos,
    get: (id) => todos.find((t) => t.id === id),
    create(title) {
      const todo = { id: randomUUID(), title, done: false, createdAt: new Date().toISOString() };
      save([...todos, todo]);
      return todo;
    },
    update(id, changes) {
      const existing = todos.find((t) => t.id === id);
      if (!existing) return undefined;
      const updated = { ...existing, ...changes };
      save(todos.map((t) => (t.id === id ? updated : t)));
      return updated;
    },
    remove(id) {
      if (!todos.some((t) => t.id === id)) return false;
      save(todos.filter((t) => t.id !== id));
      return true;
    },
  };
}

module.exports = { createStore };
