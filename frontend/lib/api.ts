export interface User {
  id: string;
  email: string;
  display_name: string;
  created_at: string;
}

export interface PartnerBalance {
  user_id: string;
  display_name: string;
  email: string;
  balance: string;
  opening_capital: string;
  deposits: string;
  total_contributions: string;
  withdrawals: string;
  allocated_net_pnl: string;
  allocated_gross_profit: string;
  allocated_gross_loss: string;
  allocated_charges: string;
}

export interface DashboardData {
  partnership_name: string;
  currency: string;
  timezone: string;
  initial_capital: string;
  recorded_equity: string;
  net_pnl: string;
  gross_profit: string;
  gross_loss: string;
  charges: string;
  withdrawals: string;
  pending_approvals_count: number;
  partner_balances: PartnerBalance[];
}

export interface ApprovalItem {
  id: string;
  source_type: "daily_pnl" | "capital_transaction" | "reversal";
  source_id: string;
  submitter_id: string;
  submitter_name: string;
  created_at: string;
  status: string;
  details: {
    trading_date?: string;
    gross_profit?: string;
    gross_loss?: string;
    charges?: string;
    net_pnl?: string;
    source_mode?: string;
    kind?: string;
    amount?: string;
    transaction_date?: string;
    member_id?: string;
  };
}

export interface DailyPnLEntry {
  id: string;
  trading_date: string;
  source_mode: string;
  gross_profit: string;
  gross_loss: string;
  charges: string;
  net_pnl: string;
  status: string;
  revision: number;
  submitted_by_id: string;
  approved_by_id: string | null;
  created_at: string;
}

export interface LedgerEntryView {
  id: string;
  effective_date: string;
  source_type: string;
  description: string;
  reversal_of_id: string | null;
  created_at: string;
  entries: {
    id: string;
    account_name: string;
    account_type: string;
    debit: string;
    credit: string;
  }[];
  allocations: {
    member_id: string;
    gross_profit: string;
    gross_loss: string;
    charges: string;
    net_amount: string;
    ratio: string;
  }[];
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set("Content-Type", "application/json");

  const token = typeof window !== "undefined" ? localStorage.getItem("tradesync_token") : null;
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`/api/v1${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let errorDetail = "An unexpected error occurred";
    try {
      const rawText = await res.text();
      try {
        const err = JSON.parse(rawText);
        if (typeof err.detail === "string") {
          errorDetail = err.detail;
        } else if (Array.isArray(err.detail)) {
          errorDetail = err.detail.map((d: any) => d.msg || JSON.stringify(d)).join(", ");
        } else if (err.detail) {
          errorDetail = JSON.stringify(err.detail);
        } else if (err.message) {
          errorDetail = err.message;
        } else {
          errorDetail = rawText;
        }
      } catch {
        errorDetail = rawText || res.statusText || "Request failed";
      }
    } catch {
      errorDetail = res.statusText || "Request failed";
    }
    throw new Error(errorDetail);
  }

  return res.json();
}

export const api = {
  auth: {
    register: (data: { email: string; password: string; display_name: string }) =>
      request<{ user: User; session_token: string; csrf_token: string }>("/auth/register", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    login: (data: { email: string; password: string }) =>
      request<{ user: User; session_token: string; csrf_token: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    logout: () =>
      request<{ status: string }>("/auth/logout", {
        method: "POST",
      }),
    me: () => request<User>("/auth/me"),
  },
  partnerships: {
    list: () => request<any[]>("/partnerships"),
    get: (id: string) => request<any>(`/partnerships/${id}`),
    create: (data: any) =>
      request<any>("/partnerships", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    invite: (partnershipId: string, email: string) =>
      request<{ invitation_token: string }>(`/partnerships/${partnershipId}/invitations`, {
        method: "POST",
        body: JSON.stringify({ email }),
      }),
    acceptInvite: (token: string) =>
      request<{ partnership_id: string }>("/partnerships/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token }),
      }),
    confirmAgreement: (partnershipId: string) =>
      request<{ status: string; agreement_status: string }>(`/partnerships/${partnershipId}/agreement/confirm`, {
        method: "POST",
      }),
    updateAgreementCapital: (partnershipId: string, data: { capital_a?: number; capital_b?: number; notes?: string }) =>
      request<any>(`/partnerships/${partnershipId}/agreement`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
  },
  dashboard: {
    get: (partnershipId: string) => request<DashboardData>(`/partnerships/${partnershipId}/dashboard`),
  },
  trades: {
    quick: (partnershipId: string, data: { trading_date: string; gross_profit: number; gross_loss: number; charges: number; notes?: string }) =>
      request<any>(`/partnerships/${partnershipId}/daily-pnl/quick`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (partnershipId: string, dailyId: string, data: { gross_profit: number; gross_loss: number; charges: number; notes?: string }) =>
      request<any>(`/partnerships/${partnershipId}/daily-pnl/${dailyId}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    delete: (partnershipId: string, dailyId: string) =>
      request<any>(`/partnerships/${partnershipId}/daily-pnl/${dailyId}`, {
        method: "DELETE",
      }),
    list: (partnershipId: string) => request<DailyPnLEntry[]>(`/partnerships/${partnershipId}/daily-pnl`),
  },
  approvals: {
    list: (partnershipId: string) => request<ApprovalItem[]>(`/partnerships/${partnershipId}/approvals`),
    approve: (partnershipId: string, approvalId: string) =>
      request<{ status: string }>(`/partnerships/${partnershipId}/approvals/${approvalId}/approve`, {
        method: "POST",
      }),
    reject: (partnershipId: string, approvalId: string, reason?: string) =>
      request<{ status: string }>(`/partnerships/${partnershipId}/approvals/${approvalId}/reject`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      }),
  },
  capital: {
    submit: (partnershipId: string, data: { member_id: string; kind: "DEPOSIT" | "WITHDRAWAL"; amount: number; transaction_date: string; notes?: string }) =>
      request<any>(`/partnerships/${partnershipId}/capital`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (partnershipId: string, transactionId: string, data: { amount: number; kind?: "DEPOSIT" | "WITHDRAWAL"; notes?: string }) =>
      request<any>(`/partnerships/${partnershipId}/capital/${transactionId}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    cancel: (partnershipId: string, transactionId: string) =>
      request<any>(`/partnerships/${partnershipId}/capital/${transactionId}`, {
        method: "DELETE",
      }),
    list: (partnershipId: string) => request<any[]>(`/partnerships/${partnershipId}/capital`),
  },
  ledger: {
    get: (partnershipId: string) => request<LedgerEntryView[]>(`/partnerships/${partnershipId}/ledger`),
  },
};
