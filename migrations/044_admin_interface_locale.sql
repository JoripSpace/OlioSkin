ALTER TABLE admin_accounts ADD COLUMN interface_locale TEXT CHECK (interface_locale IS NULL OR interface_locale IN ('ko', 'en'));
