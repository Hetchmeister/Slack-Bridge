import { perUser } from "@grok/agent-sdk/memory";
import type { HostKvApi, SessionInfo } from "@grok/agent-sdk";
import {
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
} from "./categories.js";

export type Expense = {
  id: string;
  amount: number;
  currency: "USD";
  merchant: string;
  category: ExpenseCategory;
  note: string;
  occurredOn: string;
  createdAt: string;
  sourceText: string;
};

export type Ledger = {
  expenses: Expense[];
};

export type Period = "today" | "week" | "month" | "all";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function ownerKey(session: SessionInfo): string {
  const user = perUser(session);
  if (user) {
    return user;
  }
  if (session.auth?.principalId) {
    return `principal/${session.auth.principalId}`;
  }
  return `session/${session.id}`;
}

export function ledgerKey(session: SessionInfo): string {
  return `expenses/${ownerKey(session)}`;
}

export function isEvalSession(session: SessionInfo): boolean {
  return session.purpose === "eval";
}

export function todayStamp(now: Date): string {
  return now.toISOString().slice(0, 10);
}

export function normalizeDate(value: string | undefined, now: Date): string {
  if (value === undefined || value.trim() === "") {
    return todayStamp(now);
  }
  const trimmed = value.trim();
  if (!DATE_RE.test(trimmed)) {
    throw new Error("Use a date like 2026-12-25.");
  }
  return trimmed;
}

export function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export function isCategory(value: string): value is ExpenseCategory {
  return (EXPENSE_CATEGORIES as readonly string[]).includes(value);
}

function isExpense(value: unknown): value is Expense {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.amount === "number" &&
    row.currency === "USD" &&
    typeof row.merchant === "string" &&
    typeof row.category === "string" &&
    isCategory(row.category) &&
    typeof row.note === "string" &&
    typeof row.occurredOn === "string" &&
    typeof row.createdAt === "string" &&
    typeof row.sourceText === "string"
  );
}

export async function readLedger(
  kv: HostKvApi,
  session: SessionInfo,
): Promise<Ledger> {
  const stored = await kv.get(ledgerKey(session));
  if (stored === undefined || stored === null || typeof stored !== "object") {
    return { expenses: [] };
  }
  const expenses = (stored as { expenses?: unknown }).expenses;
  if (!Array.isArray(expenses)) {
    return { expenses: [] };
  }
  return { expenses: expenses.filter(isExpense) };
}

export async function writeLedger(
  kv: HostKvApi,
  session: SessionInfo,
  ledger: Ledger,
): Promise<void> {
  await kv.put(ledgerKey(session), ledger);
}

export function inPeriod(
  occurredOn: string,
  period: Period,
  now: Date,
): boolean {
  if (period === "all") {
    return true;
  }
  const today = todayStamp(now);
  if (period === "today") {
    return occurredOn === today;
  }
  const start = new Date(`${today}T00:00:00.000Z`);
  if (period === "week") {
    start.setUTCDate(start.getUTCDate() - 6);
  } else {
    start.setUTCDate(1);
  }
  const startStamp = start.toISOString().slice(0, 10);
  return occurredOn >= startStamp && occurredOn <= today;
}

export function filterExpenses(
  expenses: Expense[],
  options: {
    period: Period;
    category?: ExpenseCategory;
    now: Date;
  },
): Expense[] {
  return expenses
    .filter((expense) => inPeriod(expense.occurredOn, options.period, options.now))
    .filter((expense) =>
      options.category === undefined ? true : expense.category === options.category,
    )
    .sort((a, b) => {
      if (a.occurredOn === b.occurredOn) {
        return b.createdAt.localeCompare(a.createdAt);
      }
      return b.occurredOn.localeCompare(a.occurredOn);
    });
}

export function summarize(expenses: Expense[]): {
  total: number;
  count: number;
  byCategory: { category: ExpenseCategory; total: number; count: number }[];
} {
  const totals = new Map<ExpenseCategory, { total: number; count: number }>();
  let total = 0;
  for (const expense of expenses) {
    total += expense.amount;
    const current = totals.get(expense.category) ?? { total: 0, count: 0 };
    current.total += expense.amount;
    current.count += 1;
    totals.set(expense.category, current);
  }
  const byCategory = EXPENSE_CATEGORIES.flatMap((category) => {
    const row = totals.get(category);
    if (row === undefined) {
      return [];
    }
    return [
      {
        category,
        total: roundMoney(row.total),
        count: row.count,
      },
    ];
  }).sort((a, b) => b.total - a.total);

  return {
    total: roundMoney(total),
    count: expenses.length,
    byCategory,
  };
}

export function newExpenseId(now: Date): string {
  return `exp_${now.getTime().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
