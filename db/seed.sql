-- Demo data only. Run as bank_owner.
INSERT INTO bank.customer (name, email) VALUES
  ('Asha Rao','asha@example.com'), ('Vikram Shah','vikram@example.com');
INSERT INTO bank.account (customer_id, account_no, balance) VALUES
  (1,'ACC1001',10000), (2,'ACC2004',50000);

-- Demo logins. All three use the password Demo@12345 (change for anything real).
INSERT INTO bank.app_user (username, password_hash, role) VALUES
  ('admin',  extensions.crypt('Demo@12345', extensions.gen_salt('bf',10)), 'ADMIN'),
  ('teller', extensions.crypt('Demo@12345', extensions.gen_salt('bf',10)), 'TELLER'),
  ('auditor',extensions.crypt('Demo@12345', extensions.gen_salt('bf',10)), 'AUDITOR');
