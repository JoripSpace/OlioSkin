-- NICEPAY Client ID and Secret Key are entered in the CMS and stored as encrypted JSON.
ALTER TABLE shop_payment_provider_configs ADD COLUMN credentials_cipher TEXT;
