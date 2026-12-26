import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { isEvalSession, readLedger, writeLedger } from "../lib/ledger.js";

const inputSchema = z.object({
  id: z.string().min(1).describe("Expense id from list_expenses."),
});

export default defineTool({
  description:
    "Delete a saved expense. Call list_expenses first if you do not already have the id.",
  inputSchema,
  effect: "write",
  dryRunResult: (input) => ({
    deleted: false,
    dryRun: true,
    id: input.id,
  }),
  async execute(input, ctx) {
    if (isEvalSession(ctx.session)) {
      return { deleted: false, reason: "eval", id: input.id };
    }

    const ledger = await readLedger(ctx.host.kv, ctx.session);
    const next = ledger.expenses.filter((expense) => expense.id !== input.id);
    if (next.length === ledger.expenses.length) {
      return { deleted: false, reason: "not_found", id: input.id };
    }
    await writeLedger(ctx.host.kv, ctx.session, { expenses: next });
    return { deleted: true, id: input.id, count: next.length };
  },
});
