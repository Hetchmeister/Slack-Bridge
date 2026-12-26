import { defineEval, includes } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["smoke"],
  description: "A short payment text is logged and categorized.",
  async test(t) {
    await t.send("$14.50 Chipotle lunch");
    t.succeeded();
    t.calledTool("log_expense");
    t.check(
      t.reply,
      includes(/food|Chipotle|14\.50/i),
    );
  },
});
