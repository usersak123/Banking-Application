-- Removes ONLY simulator data, so every benchmark run starts from the same state.
-- Run as bank_owner. The application user is not allowed to delete anything.
SET search_path = bank;
BEGIN;
DELETE FROM transaction_audit
 WHERE txn_id IN (SELECT id FROM bank_transaction WHERE transaction_id LIKE 'SIM-%');
DELETE FROM failed_transaction
 WHERE txn_id IN (SELECT id FROM bank_transaction WHERE transaction_id LIKE 'SIM-%');
DELETE FROM bank_transaction WHERE transaction_id LIKE 'SIM-%';
DELETE FROM account WHERE account_no LIKE 'SIM%';
DELETE FROM customer
 WHERE email ~ '^sim[0-9]{3}@example\.com$'
   AND NOT EXISTS (SELECT 1 FROM account a WHERE a.customer_id = customer.customer_id);
COMMIT;
VACUUM ANALYZE transaction_audit, failed_transaction, bank_transaction, account, customer;
