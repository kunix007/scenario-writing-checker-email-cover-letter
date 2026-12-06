-- The site's own event log (page_view, task_start, task_complete, task_error,
-- tool_job). Anonymous: no cross-visit identifier. Rows older than 90 days
-- are deleted by the Worker.

CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props_json TEXT,
  sid TEXT,
  visit TEXT,
  occurred_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shipsite_events_name_time ON shipsite_events (name, occurred_at);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_visit_time ON shipsite_events (visit, occurred_at);
