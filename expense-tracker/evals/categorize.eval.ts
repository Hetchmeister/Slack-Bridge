import { defineEval } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["categorize"],
  cases: [
    {
      id: "rideshare",
      description: "An Uber ride is logged as transport.",
      async test(t) {
        await t.send("Uber to campus $18.20");
        t.succeeded();
        t.calledTool("log_expense", {
          input: { category: "transport" },
        });
      },
    },
    {
      id: "groceries",
      description: "A supermarket run is logged as groceries.",
      async test(t) {
        await t.send("Spent 62 dollars at Trader Joe's on groceries");
        t.succeeded();
        t.calledTool("log_expense", {
          input: { category: "groceries" },
        });
      },
    },
    {
      id: "summary",
      description: "A spending question uses the summary tool.",
      async test(t) {
        await t.send("How much did I spend this week?");
        t.succeeded();
        t.calledTool("summarize_spending");
        t.notCalledTool("log_expense");
      },
    },
  ],
});
