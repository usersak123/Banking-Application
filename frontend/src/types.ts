export type Role = 'ADMIN' | 'TELLER' | 'AUDITOR'
export interface User { username: string; role: Role }

export interface TxRow {
  transaction_id: string
  type: string
  amount: number
  status: 'SUCCESS' | 'REJECTED' | 'FAILED' | 'PENDING'
  source_account: string | null
  destination_account: string | null
  initiated_by: string
  created_at: string
  error_category: string | null
  reason: string | null
}
export interface AuditRow { outcome: string; thread_name: string; duration_ms: number; created_at: string }
export interface TxDetail extends TxRow { audit: AuditRow[] }
export interface TxResult { transactionId: string; status: string; duplicate: boolean }
export interface AccountRow { account_no: string; balance: number; status: string }
