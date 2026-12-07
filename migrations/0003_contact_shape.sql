-- Contact messages also carry the standard shipsite row shape
-- (msg_id "msg_"+16hex, path, payload JSON) beside the site's own columns.
ALTER TABLE shipsite_contact_messages ADD COLUMN msg_id TEXT;
ALTER TABLE shipsite_contact_messages ADD COLUMN path TEXT;
ALTER TABLE shipsite_contact_messages ADD COLUMN payload TEXT;
CREATE INDEX IF NOT EXISTS idx_contact_msg_id ON shipsite_contact_messages (msg_id);
