-- Application: only what it needs. No DELETE, no DDL.
GRANT SELECT, INSERT ON customer, account, bank_transaction TO bank_app;
GRANT UPDATE (name, email) ON customer TO bank_app;
GRANT UPDATE (balance, status) ON account TO bank_app;
GRANT UPDATE (status, source_account_id, destination_account_id) ON bank_transaction TO bank_app;
-- Audit and failure records are append-only.
GRANT SELECT, INSERT ON transaction_audit, failed_transaction TO bank_app;
GRANT SELECT ON app_user TO bank_app;
GRANT UPDATE (failed_attempts, locked_until) ON app_user TO bank_app;

-- Auditor: read only, with personal data masked.
CREATE VIEW v_account_masked AS
  SELECT account_id, customer_id, 'XXXX' || right(account_no, 4) AS account_no, balance, status
  FROM account;
CREATE VIEW v_transaction_masked AS
  SELECT id, transaction_id, type, amount, status, source_account_id, destination_account_id,
         initiated_by, created_at
  FROM bank_transaction;
GRANT SELECT ON v_account_masked, v_transaction_masked, transaction_audit, failed_transaction TO bank_auditor;
