import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { EXPENSE_CATEGORIES } from "../lib/categories.js";
import {
  isEvalSession,
  normalizeDate,
  readLedger,
  roundMoney,
  writeLedger,
} from "../lib/ledger.js";

const inputSchema = z.object({
  id: z.string().min(1).describe("Expense id from list_expenses."),
  amount: z.number().positive().optional(),
  merchant: z.string().min(1).optional(),
  category: z.enum(EXPENSE_CATEGORIES).optional(),
  note: z.string().optional(),
  occurredOn: z.string().optional().describe("Date as YYYY-MM-DD."),
});

export default defineTool({
  description:
    "Correct a saved expense, including its category. Call list_expenses first if you do not already have the id.",
  inputSchema,
  effect: "write",
  dryRunResult: (input) => ({
    updated: false,
    dryRun: true,
    id: input.id,
  }),
  async execute(input, ctx) {
    if (isEvalSession(ctx.session)) {
      return { updated: false, reason: "eval", id: input.id };
    }

    const ledger = await readLedger(ctx.host.kv, ctx.session);
    const index = ledger.expenses.findIndex((expense) => expense.id === input.id);
    if (index === -1) {
      return { updated: false, reason: "not_found", id: input.id };
    }

    const current = ledger.expenses[index];
    const next = {
      ...current,
      amount: input.amount === undefined ? current.amount : roundMoney(input.amount),
      merchant: input.merchant === undefined ? current.merchant : input.merchant.trim(),
      category: input.category ?? current.category,
      note: input.note === undefined ? current.note : input.note.trim(),
      occurredOn:
        input.occurredOn === undefined
          ? current.occurredOn
          : normalizeDate(input.occurredOn, ctx.now()),
    };
    ledger.expenses[index] = next;
    await writeLedger(ctx.host.kv, ctx.session, ledger);
    return { updated: true, expense: next };
  },
});
