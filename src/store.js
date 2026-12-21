const { DatabaseSync } = require("node:sqlite");
function openStore(file) {
  const db = new DatabaseSync(file);
  db.exec(
    "PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS settings(id TEXT PRIMARY KEY, value TEXT); CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY, category TEXT, text TEXT, stamp INTEGER)",
  );
  const get = (id, fallback) =>
    JSON.parse(
      db.prepare("SELECT value FROM settings WHERE id=?").get(id)?.value ??
        "null",
    ) ?? fallback;
  const set = (id, val) =>
    db
      .prepare("INSERT OR REPLACE INTO settings VALUES(?,?)")
      .run(id, JSON.stringify(val));
  const add = (category, text) => {
    db.prepare("INSERT INTO entries(category,text,stamp) VALUES(?,?,?)").run(
      category,
      String(text).slice(0, 48000),
      Date.now(),
    );
    if (category !== "note")
      db.prepare(
        "DELETE FROM entries WHERE category=? AND id NOT IN (SELECT id FROM entries WHERE category=? ORDER BY id DESC LIMIT 250)",
      ).run(category, category);
  };
  const rows = (category) =>
    db
      .prepare("SELECT * FROM entries WHERE category=? ORDER BY id DESC")
      .all(category);
  const history = () =>
    db
      .prepare(
        "SELECT id,category AS role,text,stamp FROM entries WHERE category IN ('assistant','user') ORDER BY id DESC LIMIT 100",
      )
      .all()
      .reverse();
  const remove = (category, id) =>
    db
      .prepare("DELETE FROM entries WHERE category=? AND id=?")
      .run(category, id);
  function clear(category) {
    db.prepare("DELETE FROM entries WHERE category=?").run(category);
  }
  return {
    get,
    set,
    add,
    rows,
    history,
    remove,
    clear,
    close: () => db.close(),
  };
}
module.exports = { openStore };
