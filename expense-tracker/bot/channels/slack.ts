import { slackChannel } from "@grok/agent-sdk/channels/slack";

export default slackChannel({
  envPrefix: "EXPENSE_TRACKER",
  suggestedPrompts: [
    { title: "Log a purchase", message: "$14.50 Chipotle lunch" },
    { title: "This week", message: "How much did I spend this week?" },
    { title: "Food this month", message: "Show my food spending this month" },
  ],
});
