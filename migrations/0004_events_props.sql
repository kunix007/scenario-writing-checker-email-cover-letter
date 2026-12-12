-- The event log's props column was stored as props_json by an earlier
-- version; the record is read with the canonical column name props.
-- The Worker's own handler runs the same rename idempotently, so a fresh
-- database without this migration still works.

ALTER TABLE shipsite_events RENAME COLUMN props_json TO props;
