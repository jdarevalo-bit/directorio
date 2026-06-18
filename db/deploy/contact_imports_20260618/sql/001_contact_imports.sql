ALTER TABLE contacts ADD COLUMN contact_type TEXT NOT NULL DEFAULT 'persona';
ALTER TABLE contacts ADD COLUMN identification TEXT;
ALTER TABLE contacts ADD COLUMN business_name TEXT;
ALTER TABLE contacts ADD COLUMN first_names TEXT;
ALTER TABLE contacts ADD COLUMN last_names TEXT;

UPDATE contacts
SET first_names = name
WHERE contact_type = 'persona'
  AND (first_names IS NULL OR first_names = '')
  AND (business_name IS NULL OR business_name = '');

CREATE INDEX IF NOT EXISTS idx_contacts_identification ON contacts (identification);
CREATE INDEX IF NOT EXISTS idx_contacts_email ON contacts (email);
CREATE INDEX IF NOT EXISTS idx_contacts_business_name ON contacts (business_name);
CREATE INDEX IF NOT EXISTS idx_contacts_person_names ON contacts (first_names, last_names);

CREATE TABLE IF NOT EXISTS contact_import_audits (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  executed_by      TEXT NOT NULL,
  executed_at      TEXT NOT NULL DEFAULT (datetime('now')),
  import_type      TEXT NOT NULL,
  processed_count  INTEGER NOT NULL DEFAULT 0,
  inserted_count   INTEGER NOT NULL DEFAULT 0,
  duplicated_count INTEGER NOT NULL DEFAULT 0,
  rejected_count   INTEGER NOT NULL DEFAULT 0
);
