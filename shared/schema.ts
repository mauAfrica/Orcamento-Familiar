import { pgTable, text, varchar, real, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Entity types
export const entityTypes = ["credor", "devedor"] as const;
export type EntityType = typeof entityTypes[number];

// Entities table (creditors/debtors)
export const entities = pgTable("entities", {
  id: varchar("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull().$type<EntityType>(),
  patterns: text("patterns").array().notNull().default([]),
});

export const insertEntitySchema = createInsertSchema(entities).omit({ id: true });
export type InsertEntity = z.infer<typeof insertEntitySchema>;
export type Entity = typeof entities.$inferSelect;

// Transactions table (bank movements)
export const transactions = pgTable("transactions", {
  id: varchar("id").primaryKey(),
  date: text("date").notNull(),
  description: text("description").notNull(),
  amount: real("amount").notNull(),
  entityId: varchar("entity_id"),
  originalDescription: text("original_description").notNull(),
});

export const insertTransactionSchema = createInsertSchema(transactions).omit({ id: true });
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type Transaction = typeof transactions.$inferSelect;

// CSV Upload schema for validation
export const csvRowSchema = z.object({
  date: z.string(),
  description: z.string(),
  amount: z.number(),
});

export type CSVRow = z.infer<typeof csvRowSchema>;

// Transaction with entity info for frontend
export type TransactionWithEntity = Transaction & {
  entity?: Entity | null;
};

// Dashboard stats
export interface DashboardStats {
  totalIncome: number;
  totalExpenses: number;
  balance: number;
  transactionCount: number;
  recognizedCount: number;
  unrecognizedCount: number;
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
