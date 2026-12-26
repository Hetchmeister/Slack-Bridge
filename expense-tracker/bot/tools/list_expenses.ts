import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { EXPENSE_CATEGORIES } from "../lib/categories.js";
import { filterExpenses, readLedger } from "../lib/ledger.js";

export default defineTool({
  description:
    "List saved expenses. Use this when the person asks what they bought, or before changing a past expense.",
  inputSchema: z.object({
    period: z
      .enum(["today", "week", "month", "all"])
      .optional()
      .describe("Time window. Defaults to week."),
    category: z
      .enum(EXPENSE_CATEGORIES)
      .optional()
      .describe("Limit the list to one category."),
    limit: z
      .number()
      .int()
      .positive()
      .max(50)
      .optional()
      .describe("Maximum rows to return. Defaults to 20."),
  }),
  effect: "read",
  async execute(input, ctx) {
    const period = input.period ?? "week";
    const ledger = await readLedger(ctx.host.kv, ctx.session);
    const matched = filterExpenses(ledger.expenses, {
      period,
      category: input.category,
      now: ctx.now(),
    });
    const limit = input.limit ?? 20;
    return {
      period,
      category: input.category ?? null,
      count: matched.length,
      expenses: matched.slice(0, limit),
    };
  },
});
