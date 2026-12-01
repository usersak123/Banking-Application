CREATE TABLE customer (
  customer_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  email       VARCHAR(150) NOT NULL UNIQUE,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE account (
  account_id  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id BIGINT        NOT NULL REFERENCES customer,
  account_no  VARCHAR(20)   NOT NULL UNIQUE,
  balance     NUMERIC(19,2) NOT NULL DEFAULT 0 CHECK (balance >= 0),
  status      VARCHAR(10)   NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','INACTIVE'))
);
CREATE INDEX ix_account_customer ON account (customer_id);

CREATE TABLE bank_transaction (
  id                     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  transaction_id         VARCHAR(40)   NOT NULL UNIQUE,
  type                   VARCHAR(10)   NOT NULL CHECK (type IN ('DEPOSIT','WITHDRAWAL','TRANSFER')),
  amount                 NUMERIC(19,2) NOT NULL,
  status                 VARCHAR(10)   NOT NULL CHECK (status IN ('PENDING','SUCCESS','FAILED','REJECTED')),
  requested_source       VARCHAR(20),
  requested_destination  VARCHAR(20),
  source_account_id      BIGINT REFERENCES account,
  destination_account_id BIGINT REFERENCES account,
  payload_hash           CHAR(64)    NOT NULL,
  initiated_by           VARCHAR(50) NOT NULL,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (status <> 'SUCCESS' OR amount > 0)
);
CREATE INDEX ix_txn_source  ON bank_transaction (source_account_id, created_at);
CREATE INDEX ix_txn_dest    ON bank_transaction (destination_account_id, created_at);
CREATE INDEX ix_txn_created ON bank_transaction (created_at);

CREATE TABLE transaction_audit (
  audit_id    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  txn_id      BIGINT       NOT NULL REFERENCES bank_transaction,
  outcome     VARCHAR(10)  NOT NULL,
  thread_name VARCHAR(100) NOT NULL,
  duration_ms BIGINT       NOT NULL,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_audit_txn ON transaction_audit (txn_id);

CREATE TABLE failed_transaction (
  failure_id     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  txn_id         BIGINT       NOT NULL UNIQUE REFERENCES bank_transaction,
  error_category VARCHAR(40)  NOT NULL,
  reason         VARCHAR(255) NOT NULL,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_failed_reason ON failed_transaction (error_category, reason);

CREATE TABLE app_user (
  user_id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username        VARCHAR(50)  NOT NULL UNIQUE,
  password_hash   VARCHAR(100) NOT NULL,
  role            VARCHAR(10)  NOT NULL CHECK (role IN ('ADMIN','TELLER','AUDITOR')),
  failed_attempts INT          NOT NULL DEFAULT 0,
  locked_until    TIMESTAMPTZ
);

-- A finished transaction can never be edited, even by a buggy application.
CREATE FUNCTION forbid_finished_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status <> 'PENDING' THEN
    RAISE EXCEPTION 'finished transaction % cannot be changed', OLD.transaction_id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_txn_final BEFORE UPDATE ON bank_transaction
  FOR EACH ROW EXECUTE FUNCTION forbid_finished_change();
