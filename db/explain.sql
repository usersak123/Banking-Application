-- Query plans for three reports. Run as bank_owner, after a full benchmark run (50,000 requests).
SET search_path = bank;
ANALYZE customer, account, bank_transaction, transaction_audit, failed_transaction;

\echo ===== Report 1: top accounts =====
EXPLAIN (ANALYZE, BUFFERS)
SELECT a.account_no, count(*) AS txn_count, sum(x.amount) AS total_amount
FROM (SELECT source_account_id AS account_id, amount, status
        FROM bank_transaction WHERE source_account_id IS NOT NULL
      UNION ALL
      SELECT destination_account_id, amount, status
        FROM bank_transaction WHERE destination_account_id IS NOT NULL) x
JOIN account a ON a.account_id = x.account_id
WHERE x.status = 'SUCCESS'
GROUP BY a.account_id, a.account_no
ORDER BY txn_count DESC, total_amount DESC
LIMIT 10;

\echo ===== Report 3: daily amounts, last 1 day =====
EXPLAIN (ANALYZE, BUFFERS)
SELECT (created_at AT TIME ZONE 'UTC')::date AS day, type,
       count(*) AS txn_count, sum(amount) AS total_amount
FROM bank_transaction
WHERE status = 'SUCCESS' AND created_at >= now() - (1 * interval '1 day')
GROUP BY 1, 2
ORDER BY 1 DESC, 2;

\echo ===== Report 5: customer history WITH the indexes =====
EXPLAIN (ANALYZE, BUFFERS)
SELECT t.transaction_id, t.type, t.amount, t.status, t.created_at
FROM account a JOIN bank_transaction t ON t.source_account_id = a.account_id
WHERE a.customer_id = (SELECT customer_id FROM customer WHERE email = 'sim050@example.com')
UNION
SELECT t.transaction_id, t.type, t.amount, t.status, t.created_at
FROM account a JOIN bank_transaction t ON t.destination_account_id = a.account_id
WHERE a.customer_id = (SELECT customer_id FROM customer WHERE email = 'sim050@example.com')
ORDER BY created_at DESC;

\echo ===== Report 5 again WITHOUT the two transaction indexes (undone afterwards) =====
BEGIN;
DROP INDEX ix_txn_source;
DROP INDEX ix_txn_dest;
EXPLAIN (ANALYZE, BUFFERS)
SELECT t.transaction_id, t.type, t.amount, t.status, t.created_at
FROM account a JOIN bank_transaction t ON t.source_account_id = a.account_id
WHERE a.customer_id = (SELECT customer_id FROM customer WHERE email = 'sim050@example.com')
UNION
SELECT t.transaction_id, t.type, t.amount, t.status, t.created_at
FROM account a JOIN bank_transaction t ON t.destination_account_id = a.account_id
WHERE a.customer_id = (SELECT customer_id FROM customer WHERE email = 'sim050@example.com')
ORDER BY created_at DESC;
ROLLBACK;
