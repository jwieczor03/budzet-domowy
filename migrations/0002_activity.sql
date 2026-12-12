CREATE TABLE IF NOT EXISTS activity_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL DEFAULT 0,
  document TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS activity_operations (
  id TEXT PRIMARY KEY,
  action_hash TEXT NOT NULL,
  revision INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS activity_calendar_key (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  token_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS activity_steps_key (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  token_hash TEXT NOT NULL
);
