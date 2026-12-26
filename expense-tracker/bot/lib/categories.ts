export const EXPENSE_CATEGORIES = [
  "food",
  "groceries",
  "transport",
  "housing",
  "utilities",
  "shopping",
  "entertainment",
  "health",
  "education",
  "travel",
  "subscriptions",
  "other",
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
