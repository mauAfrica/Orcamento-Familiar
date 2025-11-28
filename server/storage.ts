import { randomUUID } from "crypto";
import { eq, sql, desc } from "drizzle-orm";
import { db } from "./db";
import {
  entities,
  transactions,
  type Entity,
  type InsertEntity,
  type Transaction,
  type InsertTransaction,
  type TransactionWithEntity,
  type DashboardStats,
  type MonthlySummary,
  type EntitySummary,
} from "@shared/schema";

export interface IStorage {
  // Entities
  getEntities(): Promise<Entity[]>;
  getEntity(id: string): Promise<Entity | undefined>;
  createEntity(entity: InsertEntity): Promise<Entity>;
  updateEntity(id: string, entity: InsertEntity): Promise<Entity | undefined>;
  deleteEntity(id: string): Promise<boolean>;

  // Transactions
  getTransactions(): Promise<TransactionWithEntity[]>;
  getTransaction(id: string): Promise<Transaction | undefined>;
  createTransaction(transaction: InsertTransaction): Promise<Transaction>;
  createTransactionsBulk(transactions: InsertTransaction[]): Promise<Transaction[]>;
  assignEntityToTransaction(transactionId: string, entityId: string): Promise<Transaction | undefined>;

  // Stats
  getDashboardStats(): Promise<DashboardStats>;
  getMonthlySummary(): Promise<MonthlySummary[]>;
  getEntitySummary(): Promise<EntitySummary[]>;

  // Pattern matching
  findEntityByPattern(description: string): Promise<Entity | undefined>;
}

export class DatabaseStorage implements IStorage {
  // Normalize text for pattern matching (remove accents, normalize whitespace)
  private normalizeText(text: string): string {
    return text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  // Entities
  async getEntities(): Promise<Entity[]> {
    const result = await db.select().from(entities).orderBy(entities.name);
    return result;
  }

  async getEntity(id: string): Promise<Entity | undefined> {
    const [entity] = await db.select().from(entities).where(eq(entities.id, id));
    return entity || undefined;
  }

  async createEntity(insertEntity: InsertEntity): Promise<Entity> {
    const id = randomUUID();
    const [entity] = await db
      .insert(entities)
      .values({
        id,
        name: insertEntity.name,
        type: insertEntity.type as "credor" | "devedor",
        patterns: insertEntity.patterns || [],
      })
      .returning();
    return entity;
  }

  async updateEntity(id: string, insertEntity: InsertEntity): Promise<Entity | undefined> {
    const [entity] = await db
      .update(entities)
      .set({
        name: insertEntity.name,
        type: insertEntity.type as "credor" | "devedor",
        patterns: insertEntity.patterns || [],
      })
      .where(eq(entities.id, id))
      .returning();
    return entity || undefined;
  }

  async deleteEntity(id: string): Promise<boolean> {
    const result = await db.delete(entities).where(eq(entities.id, id)).returning();
    if (result.length === 0) return false;

    // Remove entity association from transactions
    await db
      .update(transactions)
      .set({ entityId: null })
      .where(eq(transactions.entityId, id));

    return true;
  }

  // Transactions
  async getTransactions(): Promise<TransactionWithEntity[]> {
    const allTransactions = await db
      .select()
      .from(transactions)
      .orderBy(desc(transactions.date));

    const allEntities = await db.select().from(entities);
    const entityMap = new Map(allEntities.map(e => [e.id, e]));

    return allTransactions.map(tx => ({
      ...tx,
      entity: tx.entityId ? entityMap.get(tx.entityId) || null : null,
    }));
  }

  async getTransaction(id: string): Promise<Transaction | undefined> {
    const [transaction] = await db.select().from(transactions).where(eq(transactions.id, id));
    return transaction || undefined;
  }

  async createTransaction(insertTransaction: InsertTransaction): Promise<Transaction> {
    const id = randomUUID();
    const [transaction] = await db
      .insert(transactions)
      .values({ ...insertTransaction, id })
      .returning();
    return transaction;
  }

  async createTransactionsBulk(insertTransactions: InsertTransaction[]): Promise<Transaction[]> {
    const created: Transaction[] = [];

    for (const insertTx of insertTransactions) {
      // Try to find matching entity based on description patterns
      const matchedEntity = await this.findEntityByPattern(insertTx.description);

      const id = randomUUID();
      // Build transaction - matched entity takes priority over input entityId
      const resolvedEntityId = matchedEntity?.id ?? insertTx.entityId ?? null;

      const [transaction] = await db
        .insert(transactions)
        .values({
          id,
          date: insertTx.date,
          description: insertTx.description,
          amount: insertTx.amount,
          originalDescription: insertTx.originalDescription,
          entityId: resolvedEntityId,
        })
        .returning();

      created.push(transaction);
    }

    return created;
  }

  async assignEntityToTransaction(transactionId: string, entityId: string): Promise<Transaction | undefined> {
    // Verify entity exists
    const entity = await this.getEntity(entityId);
    if (!entity) return undefined;

    const [transaction] = await db
      .update(transactions)
      .set({ entityId })
      .where(eq(transactions.id, transactionId))
      .returning();

    return transaction || undefined;
  }

  // Stats
  async getDashboardStats(): Promise<DashboardStats> {
    const allTransactions = await db.select().from(transactions);

    let totalIncome = 0;
    let totalExpenses = 0;
    let recognizedCount = 0;
    let unrecognizedCount = 0;

    for (const tx of allTransactions) {
      if (tx.amount > 0) {
        totalIncome += tx.amount;
      } else {
        totalExpenses += tx.amount;
      }

      if (tx.entityId) {
        recognizedCount++;
      } else {
        unrecognizedCount++;
      }
    }

    return {
      totalIncome,
      totalExpenses,
      balance: totalIncome + totalExpenses,
      transactionCount: allTransactions.length,
      recognizedCount,
      unrecognizedCount,
    };
  }

  async getMonthlySummary(): Promise<MonthlySummary[]> {
    const allTransactions = await db.select().from(transactions);
    const monthlyData = new Map<string, { income: number; expenses: number }>();

    for (const tx of allTransactions) {
      const date = new Date(tx.date);
      if (isNaN(date.getTime())) continue;

      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

      const existing = monthlyData.get(monthKey) || { income: 0, expenses: 0 };

      if (tx.amount > 0) {
        existing.income += tx.amount;
      } else {
        existing.expenses += tx.amount;
      }

      monthlyData.set(monthKey, existing);
    }

    return Array.from(monthlyData.entries())
      .map(([month, data]) => ({
        month,
        income: data.income,
        expenses: data.expenses,
      }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }

  async getEntitySummary(): Promise<EntitySummary[]> {
    const allTransactions = await db.select().from(transactions);
    const allEntities = await db.select().from(entities);
    const entityMap = new Map(allEntities.map(e => [e.id, e]));

    const entityData = new Map<string, { total: number; count: number }>();

    for (const tx of allTransactions) {
      if (!tx.entityId) continue;

      const existing = entityData.get(tx.entityId) || { total: 0, count: 0 };
      existing.total += tx.amount;
      existing.count++;
      entityData.set(tx.entityId, existing);
    }

    return Array.from(entityData.entries())
      .map(([entityId, data]) => {
        const entity = entityMap.get(entityId);
        return {
          entityId,
          entityName: entity?.name || "Desconhecido",
          entityType: entity?.type || "credor",
          total: data.total,
          count: data.count,
        };
      })
      .sort((a, b) => a.total - b.total);
  }

  // Pattern matching
  async findEntityByPattern(description: string): Promise<Entity | undefined> {
    const normalizedDescription = this.normalizeText(description);

    const allEntities = await db.select().from(entities);

    for (const entity of allEntities) {
      if (entity.patterns && entity.patterns.length > 0) {
        for (const pattern of entity.patterns) {
          const normalizedPattern = this.normalizeText(pattern);
          if (normalizedPattern && normalizedDescription.includes(normalizedPattern)) {
            return entity;
          }
        }
      }
    }

    return undefined;
  }
}

export const storage = new DatabaseStorage();
