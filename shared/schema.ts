import { pgTable, text, varchar, real, integer, timestamp, jsonb, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { sql } from "drizzle-orm";

// Session storage table for Replit Auth
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User roles
export const userRoles = ["admin", "user", "guest"] as const;
export type UserRole = typeof userRoles[number];

// User storage table for Replit Auth
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  role: varchar("role").notNull().default("guest").$type<UserRole>(),
  isBlocked: integer("is_blocked").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

// Update user schema for admin management
export const updateUserSchema = z.object({
  role: z.enum(userRoles).optional(),
  isBlocked: z.number().min(0).max(1).optional(),
});
export type UpdateUser = z.infer<typeof updateUserSchema>;

// Entity types
export const entityTypes = ["credor", "devedor"] as const;
export type EntityType = typeof entityTypes[number];

// Account types (bank or cash)
export const accountTypes = ["bancário", "numerário"] as const;
export type AccountType = typeof accountTypes[number];

// Categories table (expense categories)
export const categories = pgTable("categories", {
  id: varchar("id").primaryKey(),
  name: text("name").notNull(),
  icon: text("icon").notNull().default("folder"),
  color: text("color").notNull().default("#6366f1"),
});

export const insertCategorySchema = createInsertSchema(categories).omit({ id: true });
export type InsertCategory = z.infer<typeof insertCategorySchema>;
export type Category = typeof categories.$inferSelect;

// Accounts table (bank accounts and cash)
export const accounts = pgTable("accounts", {
  id: varchar("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull().$type<AccountType>(),
  currency: text("currency").notNull().default("AOA"),
  description: text("description"),
  initialBalance: real("initial_balance").notNull().default(0),
  balance: real("balance").notNull().default(0),
});

export const insertAccountSchema = createInsertSchema(accounts).omit({ id: true });
export type InsertAccount = z.infer<typeof insertAccountSchema>;
export type Account = typeof accounts.$inferSelect;

// Entities table (creditors/debtors)
export const entities = pgTable("entities", {
  id: varchar("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull().$type<EntityType>(),
  patterns: text("patterns").array().notNull().default([]),
  categoryId: varchar("category_id"),
});

export const insertEntitySchema = createInsertSchema(entities).omit({ id: true });
export type InsertEntity = z.infer<typeof insertEntitySchema>;
export type Entity = typeof entities.$inferSelect;

// Transactions table (bank movements)
export const transactions = pgTable(
  "transactions",
  {
    id: varchar("id").primaryKey(),
    date: text("date").notNull(),
    description: text("description").notNull(),
    amount: real("amount").notNull(),
    entityId: varchar("entity_id"),
    originalDescription: text("original_description").notNull(),
    categoryId: varchar("category_id"),
    accountId: varchar("account_id"),
    currency: text("currency").notNull().default("AOA"),
    // Bank statement identification fields for deduplication
    documentNumber: text("document_number"),
    operationNumber: text("operation_number"),
  },
  (table) => [
    // Unique index to prevent duplicate imports from bank statements
    index("idx_transaction_dedup").on(
      table.accountId,
      table.date,
      table.documentNumber,
      table.operationNumber
    ),
  ],
);

export const insertTransactionSchema = createInsertSchema(transactions).omit({ id: true });
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type Transaction = typeof transactions.$inferSelect;

// CSV Upload schema for validation
export const csvRowSchema = z.object({
  date: z.string(),
  description: z.string(),
  amount: z.number(),
  documentNumber: z.string().optional(),
  operationNumber: z.string().optional(),
  accountId: z.string().optional(),
});

export type CSVRow = z.infer<typeof csvRowSchema>;

// Bulk import result
export interface BulkImportResult {
  imported: number;
  skipped: number;
  recognized: number;
  transactions: Transaction[];
}

// Transaction with entity, category, and account info for frontend
export type TransactionWithEntity = Transaction & {
  entity?: Entity | null;
  category?: Category | null;
  account?: Account | null;
};

// Entity with category info for frontend
export type EntityWithCategory = Entity & {
  category?: Category | null;
};

// Currency balance for multi-currency support
export interface CurrencyBalance {
  currency: string;
  income: number;
  expenses: number;
  balance: number;
}

// Dashboard stats
export interface DashboardStats {
  totalIncome: number;
  totalExpenses: number;
  balance: number;
  transactionCount: number;
  recognizedCount: number;
  unrecognizedCount: number;
  balancesByCurrency: CurrencyBalance[];
}

// Monthly summary for charts
export interface MonthlySummary {
  month: string;
  income: number;
  expenses: number;
}

// Entity summary for charts
export interface EntitySummary {
  entityId: string;
  entityName: string;
  entityType: EntityType;
  total: number;
  count: number;
}

// Category summary for charts
export interface CategorySummary {
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  total: number;
  count: number;
}

// Monthly category expenses for stacked bar chart
export interface MonthlyCategoryExpenses {
  month: string;
  income: number;
  categories: {
    categoryId: string;
    categoryName: string;
    categoryColor: string;
    expenses: number;
  }[];
}

// Monthly budgets table
export const budgets = pgTable("budgets", {
  id: varchar("id").primaryKey(),
  categoryId: varchar("category_id").notNull(),
  year: integer("year").notNull(),
  month: integer("month").notNull(),
  amount: real("amount").notNull(),
});

export const insertBudgetSchema = createInsertSchema(budgets).omit({ id: true });
export type InsertBudget = z.infer<typeof insertBudgetSchema>;
export type Budget = typeof budgets.$inferSelect;

// Budget with category info and spending for frontend
export interface BudgetWithDetails {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  year: number;
  month: number;
  amount: number;
  spent: number;
  remaining: number;
  percentage: number;
}

// Default categories for Portuguese usage
export const defaultCategories = [
  { name: "Casa", icon: "home", color: "#6366f1" },
  { name: "Alimentação", icon: "utensils", color: "#10b981" },
  { name: "Transportes", icon: "car", color: "#f59e0b" },
  { name: "Saúde", icon: "heart-pulse", color: "#ef4444" },
  { name: "Lazer", icon: "gamepad-2", color: "#8b5cf6" },
  { name: "Educação", icon: "graduation-cap", color: "#3b82f6" },
  { name: "Serviços", icon: "wrench", color: "#64748b" },
  { name: "Compras", icon: "shopping-bag", color: "#ec4899" },
  { name: "Outros", icon: "folder", color: "#71717a" },
];

// Default accounts for initial setup (Angola - AKZ as primary currency)
export const defaultAccounts = [
  { name: "Conta Principal", type: "bancário" as AccountType, currency: "AOA", description: "Conta bancária principal" },
  { name: "Numerário", type: "numerário" as AccountType, currency: "AOA", description: "Dinheiro em caixa" },
];

// Supported currencies (AOA/Kwanza Angolano as primary, plus common international currencies)
export const currencies = ["AOA", "USD", "EUR", "GBP", "CHF", "BRL", "ZAR", "CNY", "JPY"] as const;
export type Currency = typeof currencies[number];
