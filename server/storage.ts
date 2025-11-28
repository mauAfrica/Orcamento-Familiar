import { randomUUID } from "crypto";
import type {
  Entity,
  InsertEntity,
  Transaction,
  InsertTransaction,
  TransactionWithEntity,
  DashboardStats,
  MonthlySummary,
  EntitySummary,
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

export class MemStorage implements IStorage {
  private entities: Map<string, Entity>;
  private transactions: Map<string, Transaction>;

  constructor() {
    this.entities = new Map();
    this.transactions = new Map();
  }

  // Entities
  async getEntities(): Promise<Entity[]> {
    return Array.from(this.entities.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }

  async getEntity(id: string): Promise<Entity | undefined> {
    return this.entities.get(id);
  }

  async createEntity(insertEntity: InsertEntity): Promise<Entity> {
    const id = randomUUID();
    const entity: Entity = { ...insertEntity, id };
    this.entities.set(id, entity);
    return entity;
  }

  async updateEntity(id: string, insertEntity: InsertEntity): Promise<Entity | undefined> {
    const existing = this.entities.get(id);
    if (!existing) return undefined;

    const updated: Entity = { ...insertEntity, id };
    this.entities.set(id, updated);
    return updated;
  }

  async deleteEntity(id: string): Promise<boolean> {
    if (!this.entities.has(id)) return false;
    this.entities.delete(id);
    
    // Remove entity association from transactions
    for (const [txId, tx] of this.transactions.entries()) {
      if (tx.entityId === id) {
        this.transactions.set(txId, { ...tx, entityId: null });
      }
    }
    
    return true;
  }

  // Transactions
  async getTransactions(): Promise<TransactionWithEntity[]> {
    const transactions = Array.from(this.transactions.values());
    
    return transactions
      .map((tx) => ({
        ...tx,
        entity: tx.entityId ? this.entities.get(tx.entityId) || null : null,
      }))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  async getTransaction(id: string): Promise<Transaction | undefined> {
    return this.transactions.get(id);
  }

  async createTransaction(insertTransaction: InsertTransaction): Promise<Transaction> {
    const id = randomUUID();
    const transaction: Transaction = { ...insertTransaction, id };
    this.transactions.set(id, transaction);
    return transaction;
  }

  async createTransactionsBulk(transactions: InsertTransaction[]): Promise<Transaction[]> {
    const created: Transaction[] = [];
    
    for (const insertTx of transactions) {
      // Try to find matching entity based on description patterns
      const matchedEntity = await this.findEntityByPattern(insertTx.description);
      
      const id = randomUUID();
      // Build transaction - matched entity takes priority over input entityId
      const resolvedEntityId = matchedEntity?.id ?? insertTx.entityId ?? null;
      
      const transaction: Transaction = {
        id,
        date: insertTx.date,
        description: insertTx.description,
        amount: insertTx.amount,
        originalDescription: insertTx.originalDescription,
        entityId: resolvedEntityId,
      };
      
      this.transactions.set(id, transaction);
      created.push(transaction);
    }
    
    return created;
  }

  async assignEntityToTransaction(transactionId: string, entityId: string): Promise<Transaction | undefined> {
    const transaction = this.transactions.get(transactionId);
    if (!transaction) return undefined;

    const entity = this.entities.get(entityId);
    if (!entity) return undefined;

    const updated: Transaction = { ...transaction, entityId };
    this.transactions.set(transactionId, updated);
    return updated;
  }

  // Stats
  async getDashboardStats(): Promise<DashboardStats> {
    const transactions = Array.from(this.transactions.values());
    
    let totalIncome = 0;
    let totalExpenses = 0;
    let recognizedCount = 0;
    let unrecognizedCount = 0;

    for (const tx of transactions) {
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
      transactionCount: transactions.length,
      recognizedCount,
      unrecognizedCount,
    };
  }

  async getMonthlySummary(): Promise<MonthlySummary[]> {
    const transactions = Array.from(this.transactions.values());
    const monthlyData = new Map<string, { income: number; expenses: number }>();

    for (const tx of transactions) {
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
    const transactions = Array.from(this.transactions.values());
    const entityData = new Map<string, { total: number; count: number }>();

    for (const tx of transactions) {
      if (!tx.entityId) continue;
      
      const existing = entityData.get(tx.entityId) || { total: 0, count: 0 };
      existing.total += tx.amount;
      existing.count++;
      entityData.set(tx.entityId, existing);
    }

    return Array.from(entityData.entries())
      .map(([entityId, data]) => {
        const entity = this.entities.get(entityId);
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

  // Normalize text for pattern matching (remove accents, normalize whitespace)
  private normalizeText(text: string): string {
    return text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "") // Remove accents
      .replace(/\s+/g, " ") // Normalize whitespace
      .trim();
  }

  // Pattern matching
  async findEntityByPattern(description: string): Promise<Entity | undefined> {
    const normalizedDescription = this.normalizeText(description);
    
    for (const entity of this.entities.values()) {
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

export const storage = new MemStorage();
