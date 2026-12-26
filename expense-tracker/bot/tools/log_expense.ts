import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { EXPENSE_CATEGORIES } from "../lib/categories.js";
import {
  isEvalSession,
  newExpenseId,
  normalizeDate,
  readLedger,
  roundMoney,
  writeLedger,
  type Expense,
} from "../lib/ledger.js";

const inputSchema = z.object({
  amount: z.number().positive().describe("Amount paid, in US dollars."),
  merchant: z.string().min(1).describe("Where the money went, such as Chipotle."),
  category: z.enum(EXPENSE_CATEGORIES).describe("One category from the allowed list."),
  note: z.string().optional().describe("Short note, such as lunch or gas."),
  occurredOn: z
    .string()
    .optional()
    .describe("Date of the purchase as YYYY-MM-DD. Omit for today."),
  sourceText: z
    .string()
    .optional()
    .describe("The original message the person sent."),
});

export default defineTool({
  description:
    "Save one expense after the person reports a payment. Always pick a category before calling this.",
  inputSchema,
  effect: "write",
  dryRunResult: (input) => ({
    logged: false,
    dryRun: true,
    expense: {
      id: "exp_dry_run",
      amount: roundMoney(input.amount),
      currency: "USD" as const,
      merchant: input.merchant,
      category: input.category,
      note: input.note ?? "",
      occurredOn: input.occurredOn ?? "today",
      createdAt: "",
      sourceText: input.sourceText ?? "",
    },
  }),
  async execute(input, ctx) {
    const now = ctx.now();
    const expense: Expense = {
      id: newExpenseId(now),
      amount: roundMoney(input.amount),
      currency: "USD",
      merchant: input.merchant.trim(),
      category: input.category,
      note: (input.note ?? "").trim(),
      occurredOn: normalizeDate(input.occurredOn, now),
      createdAt: now.toISOString(),
      sourceText: (input.sourceText ?? "").trim(),
    };

    if (isEvalSession(ctx.session)) {
      return { logged: false, reason: "eval", expense };
    }

    const ledger = await readLedger(ctx.host.kv, ctx.session);
    ledger.expenses.push(expense);
    await writeLedger(ctx.host.kv, ctx.session, ledger);
    return { logged: true, expense, count: ledger.expenses.length };
  },
});
