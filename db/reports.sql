SET search_path = bank;
-- 1. Top 10 accounts by number of successful transactions
SELECT a.account_no, count(*) AS txn_count, sum(t.amount) AS total_amount
FROM account a
JOIN bank_transaction t ON a.account_id IN (t.source_account_id, t.destination_account_id)
WHERE t.status = 'SUCCESS'
GROUP BY a.account_id, a.account_no ORDER BY txn_count DESC LIMIT 10;
-- 2. Failed and rejected transactions by reason
SELECT error_category, reason, count(*) FROM failed_transaction
GROUP BY error_category, reason ORDER BY count(*) DESC;
-- 3. Daily amount by type
SELECT created_at::date AS day, type, sum(amount) FROM bank_transaction
WHERE status = 'SUCCESS' GROUP BY day, type ORDER BY day, type;
-- 4. Accounts with more than N transactions (change 5)
SELECT a.account_no, count(*) FROM account a
JOIN bank_transaction t ON a.account_id IN (t.source_account_id, t.destination_account_id)
GROUP BY a.account_id, a.account_no HAVING count(*) > 5;
-- 5. Full history for one customer (change 1)
SELECT t.transaction_id, t.type, t.amount, t.status, t.created_at
FROM bank_transaction t
WHERE EXISTS (SELECT 1 FROM account a WHERE a.customer_id = 1
              AND a.account_id IN (t.source_account_id, t.destination_account_id))
ORDER BY t.created_at;
