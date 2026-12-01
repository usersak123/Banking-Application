#!/bin/bash
# Runs once, when the database volume is first created.
set -e
psql -v ON_ERROR_STOP=1 -U "${POSTGRES_USER:-postgres}" -d "${POSTGRES_DB:-bank}" \
  -v owner_pw="$BANK_OWNER_PASSWORD" -v app_pw="$BANK_APP_PASSWORD" -v aud_pw="$BANK_AUDITOR_PASSWORD" <<'SQL'
CREATE ROLE bank_owner   LOGIN PASSWORD :'owner_pw';
CREATE ROLE bank_app     LOGIN PASSWORD :'app_pw';
CREATE ROLE bank_auditor LOGIN PASSWORD :'aud_pw';

REVOKE ALL ON DATABASE bank FROM PUBLIC;
GRANT CONNECT ON DATABASE bank TO bank_owner, bank_app, bank_auditor;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
CREATE SCHEMA bank AUTHORIZATION bank_owner;
CREATE SCHEMA extensions;                    -- kept apart so Flyway sees an empty bank schema
CREATE EXTENSION pgcrypto SCHEMA extensions;  -- used only to hash the demo passwords
GRANT USAGE ON SCHEMA extensions TO bank_owner;
GRANT USAGE ON SCHEMA bank TO bank_app, bank_auditor;

ALTER ROLE bank_owner   SET search_path = bank;
ALTER ROLE bank_app     SET search_path = bank;
ALTER ROLE bank_auditor SET search_path = bank;
SQL
