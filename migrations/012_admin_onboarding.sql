PRAGMA foreign_keys = ON;

ALTER TABLE admin_accounts ADD COLUMN display_name TEXT NOT NULL DEFAULT '';
ALTER TABLE admin_accounts ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','disabled'));
ALTER TABLE admin_accounts ADD COLUMN setup_completed INTEGER NOT NULL DEFAULT 1 CHECK(setup_completed IN (0,1));
ALTER TABLE admin_accounts ADD COLUMN last_login_at INTEGER;
ALTER TABLE admin_accounts ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0;

UPDATE admin_accounts
SET role='super_admin',
    display_name=CASE WHEN display_name='' THEN username ELSE display_name END,
    created_at=CASE WHEN created_at=0 THEN updated_at ELSE created_at END
WHERE role='owner';

CREATE INDEX IF NOT EXISTS idx_admin_accounts_status_role ON admin_accounts(status, role);
