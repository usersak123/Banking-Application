-- The five required reports. Run as bank_owner or bank_app. Change the numbers marked CHANGE.
SET search_path = bank;

-- 1. Top 10 accounts by number of successful transactions (a transfer counts for both accounts)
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

-- 2. Rejected and failed requests grouped by reason
SELECT error_category, reason, count(*) AS txn_count
FROM failed_transaction
GROUP BY error_category, reason
ORDER BY txn_count DESC;

-- 3. Successful amount per day and type, last 30 days (CHANGE 30)
SELECT (created_at AT TIME ZONE 'UTC')::date AS day, type,
       count(*) AS txn_count, sum(amount) AS total_amount
FROM bank_transaction
WHERE status = 'SUCCESS' AND created_at >= now() - (30 * interval '1 day')
GROUP BY 1, 2
ORDER BY 1 DESC, 2;

-- 4. Accounts that took part in more than N requests (CHANGE 5)
SELECT a.account_no, count(*) AS txn_count
FROM (SELECT source_account_id AS account_id
        FROM bank_transaction WHERE source_account_id IS NOT NULL
      UNION ALL
      SELECT destination_account_id
        FROM bank_transaction WHERE destination_account_id IS NOT NULL) x
JOIN account a ON a.account_id = x.account_id
GROUP BY a.account_id, a.account_no
HAVING count(*) > 5
ORDER BY txn_count DESC
LIMIT 100;

-- 5. Complete history for one customer (CHANGE 1, the customer id)
SELECT t.transaction_id, t.type, t.amount, t.status, t.created_at
FROM account a JOIN bank_transaction t ON t.source_account_id = a.account_id
WHERE a.customer_id = 1
UNION
SELECT t.transaction_id, t.type, t.amount, t.status, t.created_at
FROM account a JOIN bank_transaction t ON t.destination_account_id = a.account_id
WHERE a.customer_id = 1
ORDER BY created_at DESC;
