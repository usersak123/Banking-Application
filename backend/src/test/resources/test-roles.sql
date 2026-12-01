CREATE ROLE bank_owner LOGIN PASSWORD 'o';
CREATE ROLE bank_app LOGIN PASSWORD 'a';
CREATE ROLE bank_auditor LOGIN PASSWORD 'u';
CREATE SCHEMA bank AUTHORIZATION bank_owner;
GRANT USAGE ON SCHEMA bank TO bank_app, bank_auditor;
ALTER ROLE bank_owner SET search_path = bank;
ALTER ROLE bank_app SET search_path = bank;
ALTER ROLE bank_auditor SET search_path = bank;
