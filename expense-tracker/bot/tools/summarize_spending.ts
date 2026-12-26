import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { EXPENSE_CATEGORIES } from "../lib/categories.js";
import { filterExpenses, readLedger, summarize } from "../lib/ledger.js";

export default defineTool({
  description:
    "Total spending by category. Use this when the person asks how much they spent.",
  inputSchema: z.object({
    period: z
      .enum(["today", "week", "month", "all"])
      .optional()
      .describe("Time window. Defaults to week."),
    category: z
      .enum(EXPENSE_CATEGORIES)
      .optional()
      .describe("Limit the total to one category."),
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
    return {
      period,
      category: input.category ?? null,
      ...summarize(matched),
    };
  },
});
