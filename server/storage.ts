import { randomUUID } from "crypto";
import { eq, desc, and, isNull } from "drizzle-orm";
import { db } from "./db";

// Normalize any date format to DD/MM/YYYY (Portuguese standard)
function normalizeDate(dateString: string): string {
  if (!dateString) return dateString;
  
  // Try ISO format (YYYY-MM-DD)
  const isoMatch = dateString.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`;
  }
  
  // Try DD-MM-YYYY format
  const dashMatch = dateString.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (dashMatch) {
    const [, day, month, year] = dashMatch;
    return `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`;
  }
  
  // Try DD.MM.YYYY format
  const dotMatch = dateString.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (dotMatch) {
    const [, day, month, year] = dotMatch;
    return `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`;
  }
  
  // Already DD/MM/YYYY or unrecognized - return with proper padding
  const slashMatch = dateString.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    const [, day, month, year] = slashMatch;
    return `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`;
  }
  
  return dateString;
}

import {
  entities,
  transactions,
  categories,
  budgets,
  users,
  accounts,
  defaultCategories,
  defaultAccounts,
  type Entity,
  type InsertEntity,
  type Transaction,
  type InsertTransaction,
  type TransactionWithEntity,
  type DashboardStats,
  type MonthlySummary,
  type MonthlyCategoryExpenses,
  type EntitySummary,
  type Category,
  type InsertCategory,
  type CategorySummary,
  type EntityWithCategory,
  type Budget,
  type InsertBudget,
  type BudgetWithDetails,
  type BulkImportResult,
  type User,
  type UpsertUser,
  type UpdateUser,
  type Account,
  type InsertAccount,
  type UserRole,
} from "@shared/schema";

export interface IStorage {
  // Users (required for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getUsers(): Promise<User[]>;
  updateUserRole(id: string, update: UpdateUser): Promise<User | undefined>;
  getUserCount(): Promise<number>;
  isFirstUser(): Promise<boolean>;

  // Categories
  getCategories(): Promise<Category[]>;
  getCategory(id: string): Promise<Category | undefined>;
  createCategory(category: InsertCategory): Promise<Category>;
  updateCategory(id: string, category: InsertCategory): Promise<Category | undefined>;
  deleteCategory(id: string): Promise<boolean>;
  initializeDefaultCategories(): Promise<void>;

  // Accounts
  getAccounts(): Promise<Account[]>;
  getAccount(id: string): Promise<Account | undefined>;
  createAccount(account: InsertAccount): Promise<Account>;
  updateAccount(id: string, account: InsertAccount): Promise<Account | undefined>;
  deleteAccount(id: string): Promise<boolean>;
  initializeDefaultAccounts(): Promise<void>;
  getAccountBalances(): Promise<Map<string, number>>;
  recalculateAndUpdateBalances(): Promise<{ updated: number; balances: Map<string, number> }>;

  // Entities
  getEntities(): Promise<EntityWithCategory[]>;
  getEntity(id: string): Promise<Entity | undefined>;
  createEntity(entity: InsertEntity): Promise<Entity>;
  updateEntity(id: string, entity: InsertEntity): Promise<Entity | undefined>;
  deleteEntity(id: string): Promise<boolean>;

  // Transactions
  getTransactions(): Promise<TransactionWithEntity[]>;
  getTransaction(id: string): Promise<Transaction | undefined>;
  createTransaction(transaction: InsertTransaction): Promise<Transaction>;
  updateTransaction(id: string, transaction: Partial<InsertTransaction>): Promise<Transaction | undefined>;
  deleteTransaction(id: string): Promise<boolean>;
  createTransactionsBulk(transactions: InsertTransaction[]): Promise<BulkImportResult>;
  checkTransactionExists(accountId: string, date: string, documentNumber: string | null, operationNumber: string | null): Promise<boolean>;
  assignEntityToTransaction(transactionId: string, entityId: string): Promise<Transaction | undefined>;
  assignCategoryToTransaction(transactionId: string, categoryId: string): Promise<Transaction | undefined>;

  // Budgets
  getBudgets(year: number, month: number): Promise<BudgetWithDetails[]>;
  getBudgetsForYear(year: number): Promise<BudgetWithDetails[]>;
  getBudget(id: string): Promise<Budget | undefined>;
  createBudget(budget: InsertBudget): Promise<Budget>;
  updateBudget(id: string, budget: InsertBudget): Promise<Budget | undefined>;
  deleteBudget(id: string): Promise<boolean>;
  getBudgetByCategoryAndMonth(categoryId: string, year: number, month: number): Promise<Budget | undefined>;

  // Stats
  getDashboardStats(): Promise<DashboardStats>;
  getMonthlySummary(): Promise<MonthlySummary[]>;
  getMonthlyCategoryExpenses(): Promise<MonthlyCategoryExpenses[]>;
  getEntitySummary(): Promise<EntitySummary[]>;
  getCategorySummary(): Promise<CategorySummary[]>;
  getCategorySpendingForMonth(year: number, month: number): Promise<Map<string, number>>;

  // Pattern matching
  findEntityByPattern(description: string): Promise<Entity | undefined>;
  
  // Re-recognize entities in existing transactions
  recognizeEntities(): Promise<{ recognized: number; total: number }>;
}

export class DatabaseStorage implements IStorage {
  private normalizeText(text: string): string {
    return text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  private parseDate(dateStr: string): Date | null {
    if (!dateStr) return null;

    // Try ISO format first (YYYY-MM-DD)
    let date = new Date(dateStr);
    if (!isNaN(date.getTime())) return date;

    // Try Portuguese format DD/MM/YYYY or DD-MM-YYYY
    const ptMatch = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (ptMatch) {
      const [, day, month, year] = ptMatch;
      date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      if (!isNaN(date.getTime())) return date;
    }

    // Try DD/MM/YY format
    const shortYearMatch = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2})$/);
    if (shortYearMatch) {
      const [, day, month, shortYear] = shortYearMatch;
      const year = parseInt(shortYear) + 2000; // Assume 20xx
      date = new Date(year, parseInt(month) - 1, parseInt(day));
      if (!isNaN(date.getTime())) return date;
    }

    return null;
  }

  // Users (required for Replit Auth)
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    // Check if this is the first user - they become admin
    const isFirst = await this.isFirstUser();
    const role = isFirst ? "admin" : (userData.role || "guest");
    
    const [user] = await db
      .insert(users)
      .values({ ...userData, role: role as "admin" | "user" | "guest" })
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async getUsers(): Promise<User[]> {
    return db.select().from(users).orderBy(users.createdAt);
  }

  async updateUserRole(id: string, update: UpdateUser): Promise<User | undefined> {
    const updateData: Partial<User> = { updatedAt: new Date() };
    if (update.role !== undefined) {
      updateData.role = update.role;
    }
    if (update.isBlocked !== undefined) {
      updateData.isBlocked = update.isBlocked;
    }
    
    const [user] = await db
      .update(users)
      .set(updateData)
      .where(eq(users.id, id))
      .returning();
    return user || undefined;
  }

  async getUserCount(): Promise<number> {
    const result = await db.select().from(users);
    return result.length;
  }

  async isFirstUser(): Promise<boolean> {
    const count = await this.getUserCount();
    return count === 0;
  }

  // Categories
  async getCategories(): Promise<Category[]> {
    return db.select().from(categories).orderBy(categories.name);
  }

  async getCategory(id: string): Promise<Category | undefined> {
    const [category] = await db.select().from(categories).where(eq(categories.id, id));
    return category || undefined;
  }

  async createCategory(insertCategory: InsertCategory): Promise<Category> {
    const id = randomUUID();
    const [category] = await db
      .insert(categories)
      .values({ ...insertCategory, id })
      .returning();
    return category;
  }

  async updateCategory(id: string, insertCategory: InsertCategory): Promise<Category | undefined> {
    const [category] = await db
      .update(categories)
      .set(insertCategory)
      .where(eq(categories.id, id))
      .returning();
    return category || undefined;
  }

  async deleteCategory(id: string): Promise<boolean> {
    const result = await db.delete(categories).where(eq(categories.id, id)).returning();
    if (result.length === 0) return false;

    // Remove category association from entities and transactions
    await db.update(entities).set({ categoryId: null }).where(eq(entities.categoryId, id));
    await db.update(transactions).set({ categoryId: null }).where(eq(transactions.categoryId, id));

    return true;
  }

  async initializeDefaultCategories(): Promise<void> {
    const existing = await db.select().from(categories);
    if (existing.length === 0) {
      for (const cat of defaultCategories) {
        await this.createCategory(cat);
      }
    }
  }

  // Accounts
  async getAccounts(): Promise<Account[]> {
    return db.select().from(accounts).orderBy(accounts.name);
  }

  async getAccount(id: string): Promise<Account | undefined> {
    const [account] = await db.select().from(accounts).where(eq(accounts.id, id));
    return account || undefined;
  }

  async createAccount(insertAccount: InsertAccount): Promise<Account> {
    const id = randomUUID();
    const initialBal = insertAccount.initialBalance ?? insertAccount.balance ?? 0;
    const [account] = await db
      .insert(accounts)
      .values({
        id,
        name: insertAccount.name,
        type: insertAccount.type as "bancário" | "numerário",
        currency: insertAccount.currency || "AOA",
        description: insertAccount.description || null,
        initialBalance: initialBal,
        balance: initialBal,
      })
      .returning();
    return account;
  }

  async updateAccount(id: string, insertAccount: InsertAccount): Promise<Account | undefined> {
    const initialBal = insertAccount.initialBalance ?? insertAccount.balance ?? 0;
    
    // Calculate the new balance based on new initialBalance + transactions
    const allTransactions = await db.select().from(transactions).where(eq(transactions.accountId, id));
    let calculatedBalance = initialBal;
    for (const tx of allTransactions) {
      calculatedBalance += tx.amount;
    }
    
    const [account] = await db
      .update(accounts)
      .set({
        name: insertAccount.name,
        type: insertAccount.type as "bancário" | "numerário",
        currency: insertAccount.currency || "AOA",
        description: insertAccount.description || null,
        initialBalance: initialBal,
        balance: calculatedBalance,
      })
      .where(eq(accounts.id, id))
      .returning();
    return account || undefined;
  }

  async deleteAccount(id: string): Promise<boolean> {
    const result = await db.delete(accounts).where(eq(accounts.id, id)).returning();
    if (result.length === 0) return false;

    // Remove account association from transactions
    await db.update(transactions).set({ accountId: null }).where(eq(transactions.accountId, id));

    return true;
  }

  async initializeDefaultAccounts(): Promise<void> {
    const existing = await db.select().from(accounts);
    if (existing.length === 0) {
      for (const acc of defaultAccounts) {
        await this.createAccount(acc);
      }
    }
  }

  async getAccountBalances(): Promise<Map<string, number>> {
    const allAccounts = await db.select().from(accounts);
    const allTransactions = await db.select().from(transactions);
    
    const balanceMap = new Map<string, number>();
    
    for (const account of allAccounts) {
      let balance = account.initialBalance || 0;
      
      for (const tx of allTransactions) {
        if (tx.accountId === account.id) {
          balance += tx.amount;
        }
      }
      
      balanceMap.set(account.id, balance);
    }
    
    return balanceMap;
  }

  async recalculateAndUpdateBalances(): Promise<{ updated: number; balances: Map<string, number> }> {
    const allAccounts = await db.select().from(accounts);
    const allTransactions = await db.select().from(transactions);
    
    const balanceMap = new Map<string, number>();
    let updated = 0;
    
    for (const account of allAccounts) {
      const initialBalance = account.initialBalance || 0;
      let transactionSum = 0;
      
      for (const tx of allTransactions) {
        if (tx.accountId === account.id) {
          transactionSum += tx.amount;
        }
      }
      
      const totalBalance = initialBalance + transactionSum;
      balanceMap.set(account.id, totalBalance);
      
      await db
        .update(accounts)
        .set({ balance: totalBalance })
        .where(eq(accounts.id, account.id));
      updated++;
    }
    
    return { updated, balances: balanceMap };
  }

  // Entities
  async getEntities(): Promise<EntityWithCategory[]> {
    const allEntities = await db.select().from(entities).orderBy(entities.name);
    const allCategories = await db.select().from(categories);
    const categoryMap = new Map(allCategories.map(c => [c.id, c]));

    return allEntities.map(entity => ({
      ...entity,
      category: entity.categoryId ? categoryMap.get(entity.categoryId) || null : null,
    }));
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
        categoryId: insertEntity.categoryId || null,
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
        categoryId: insertEntity.categoryId || null,
      })
      .where(eq(entities.id, id))
      .returning();
    return entity || undefined;
  }

  async deleteEntity(id: string): Promise<boolean> {
    const result = await db.delete(entities).where(eq(entities.id, id)).returning();
    if (result.length === 0) return false;

    await db.update(transactions).set({ entityId: null }).where(eq(transactions.entityId, id));

    return true;
  }

  // Transactions
  async getTransactions(): Promise<TransactionWithEntity[]> {
    const allTransactions = await db.select().from(transactions);
    const allEntities = await db.select().from(entities);
    const allCategories = await db.select().from(categories);
    const allAccounts = await db.select().from(accounts);

    const entityMap = new Map(allEntities.map(e => [e.id, e]));
    const categoryMap = new Map(allCategories.map(c => [c.id, c]));
    const accountMap = new Map(allAccounts.map(a => [a.id, a]));

    // Convert DD/MM/YYYY to sortable Date for proper chronological sorting
    const parseDbDate = (dateStr: string): Date => {
      if (!dateStr) return new Date(0);
      const match = dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (match) {
        const [, day, month, year] = match;
        return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      }
      return new Date(dateStr);
    };

    // Sort transactions by date descending (most recent first)
    const sortedTransactions = [...allTransactions].sort((a, b) => {
      const dateA = parseDbDate(a.date);
      const dateB = parseDbDate(b.date);
      return dateB.getTime() - dateA.getTime();
    });

    return sortedTransactions.map(tx => ({
      ...tx,
      entity: tx.entityId ? entityMap.get(tx.entityId) || null : null,
      category: tx.categoryId ? categoryMap.get(tx.categoryId) || null : null,
      account: tx.accountId ? accountMap.get(tx.accountId) || null : null,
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
      .values({ 
        ...insertTransaction, 
        id,
        date: normalizeDate(insertTransaction.date),
      })
      .returning();
    return transaction;
  }

  async updateTransaction(id: string, updateData: Partial<InsertTransaction>): Promise<Transaction | undefined> {
    // Normalize date if provided
    const normalizedData = updateData.date 
      ? { ...updateData, date: normalizeDate(updateData.date) }
      : updateData;
    
    const [transaction] = await db
      .update(transactions)
      .set(normalizedData)
      .where(eq(transactions.id, id))
      .returning();
    return transaction || undefined;
  }

  async deleteTransaction(id: string): Promise<boolean> {
    const result = await db.delete(transactions).where(eq(transactions.id, id)).returning();
    return result.length > 0;
  }

  async checkTransactionExists(
    accountId: string,
    date: string,
    documentNumber: string | null,
    operationNumber: string | null
  ): Promise<boolean> {
    // Only check for duplicates if we have document/operation numbers
    if (!documentNumber && !operationNumber) {
      return false;
    }

    const existing = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(
          eq(transactions.accountId, accountId),
          eq(transactions.date, date),
          documentNumber ? eq(transactions.documentNumber, documentNumber) : undefined,
          operationNumber ? eq(transactions.operationNumber, operationNumber) : undefined
        )
      )
      .limit(1);

    return existing.length > 0;
  }

  async createTransactionsBulk(insertTransactions: InsertTransaction[]): Promise<BulkImportResult> {
    const created: Transaction[] = [];
    let skipped = 0;
    let recognized = 0;

    for (const insertTx of insertTransactions) {
      // Normalize the date before processing
      const normalizedDate = normalizeDate(insertTx.date);
      
      // Check for duplicates if we have document/operation numbers and an account
      if (insertTx.accountId && (insertTx.documentNumber || insertTx.operationNumber)) {
        const exists = await this.checkTransactionExists(
          insertTx.accountId,
          normalizedDate,
          insertTx.documentNumber || null,
          insertTx.operationNumber || null
        );
        if (exists) {
          skipped++;
          continue;
        }
      }

      const matchedEntity = await this.findEntityByPattern(insertTx.description);
      if (matchedEntity) {
        recognized++;
      }

      const id = randomUUID();
      const resolvedEntityId = matchedEntity?.id ?? insertTx.entityId ?? null;
      // If we matched an entity with a category, inherit that category
      const resolvedCategoryId = matchedEntity?.categoryId ?? insertTx.categoryId ?? null;

      const [transaction] = await db
        .insert(transactions)
        .values({
          id,
          date: normalizedDate,
          description: insertTx.description,
          amount: insertTx.amount,
          originalDescription: insertTx.originalDescription,
          entityId: resolvedEntityId,
          categoryId: resolvedCategoryId,
          accountId: insertTx.accountId || null,
          currency: insertTx.currency || "AOA",
          documentNumber: insertTx.documentNumber || null,
          operationNumber: insertTx.operationNumber || null,
        })
        .returning();

      created.push(transaction);
    }

    return {
      imported: created.length,
      skipped,
      recognized,
      transactions: created,
    };
  }

  async assignEntityToTransaction(transactionId: string, entityId: string): Promise<Transaction | undefined> {
    const entity = await this.getEntity(entityId);
    if (!entity) return undefined;

    const [transaction] = await db
      .update(transactions)
      .set({ entityId, categoryId: entity.categoryId })
      .where(eq(transactions.id, transactionId))
      .returning();

    return transaction || undefined;
  }

  async assignCategoryToTransaction(transactionId: string, categoryId: string): Promise<Transaction | undefined> {
    const category = await this.getCategory(categoryId);
    if (!category) return undefined;

    const [transaction] = await db
      .update(transactions)
      .set({ categoryId })
      .where(eq(transactions.id, transactionId))
      .returning();

    return transaction || undefined;
  }

  // Stats
  async getDashboardStats(): Promise<DashboardStats> {
    const allTransactions = await db.select().from(transactions);
    const allAccounts = await db.select().from(accounts);

    let totalIncome = 0;
    let totalExpenses = 0;
    let recognizedCount = 0;
    let unrecognizedCount = 0;

    // Group transactions by currency (using account's currency)
    const accountCurrencyMap = new Map<string, string>();
    for (const acc of allAccounts) {
      accountCurrencyMap.set(acc.id, acc.currency || "AOA");
    }

    const currencyStats = new Map<string, { income: number; expenses: number }>();

    for (const tx of allTransactions) {
      // Get currency from transaction or account
      const currency = tx.currency || accountCurrencyMap.get(tx.accountId || "") || "AOA";
      
      if (!currencyStats.has(currency)) {
        currencyStats.set(currency, { income: 0, expenses: 0 });
      }
      
      const stats = currencyStats.get(currency)!;
      
      if (tx.amount > 0) {
        totalIncome += tx.amount;
        stats.income += tx.amount;
      } else {
        totalExpenses += tx.amount;
        stats.expenses += tx.amount;
      }

      if (tx.entityId) {
        recognizedCount++;
      } else {
        unrecognizedCount++;
      }
    }

    // Build balances by currency array
    const balancesByCurrency = Array.from(currencyStats.entries()).map(([currency, stats]) => ({
      currency,
      income: stats.income,
      expenses: stats.expenses,
      balance: stats.income + stats.expenses,
    }));

    return {
      totalIncome,
      totalExpenses,
      balance: totalIncome + totalExpenses,
      transactionCount: allTransactions.length,
      recognizedCount,
      unrecognizedCount,
      balancesByCurrency,
    };
  }

  async getMonthlySummary(): Promise<MonthlySummary[]> {
    const allTransactions = await db.select().from(transactions);
    const monthlyData = new Map<string, { income: number; expenses: number }>();

    for (const tx of allTransactions) {
      const date = this.parseDate(tx.date);
      if (!date) continue;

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

  async getMonthlyCategoryExpenses(): Promise<MonthlyCategoryExpenses[]> {
    const allTransactions = await db.select().from(transactions);
    const allCategories = await db.select().from(categories);
    const categoryMap = new Map(allCategories.map(c => [c.id, c]));

    const monthlyData = new Map<string, {
      income: number;
      categoryExpenses: Map<string, number>;
    }>();

    for (const tx of allTransactions) {
      const date = this.parseDate(tx.date);
      if (!date) continue;

      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const existing = monthlyData.get(monthKey) || { 
        income: 0, 
        categoryExpenses: new Map<string, number>() 
      };

      if (tx.amount > 0) {
        existing.income += tx.amount;
      } else {
        const categoryId = tx.categoryId || "uncategorized";
        const currentExpense = existing.categoryExpenses.get(categoryId) || 0;
        existing.categoryExpenses.set(categoryId, currentExpense + Math.abs(tx.amount));
      }

      monthlyData.set(monthKey, existing);
    }

    return Array.from(monthlyData.entries())
      .map(([month, data]) => ({
        month,
        income: data.income,
        categories: Array.from(data.categoryExpenses.entries()).map(([categoryId, expenses]) => {
          const category = categoryMap.get(categoryId);
          return {
            categoryId,
            categoryName: category?.name || "Sem categoria",
            categoryColor: category?.color || "#71717a",
            expenses,
          };
        }),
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

  async getCategorySummary(): Promise<CategorySummary[]> {
    const allTransactions = await db.select().from(transactions);
    const allCategories = await db.select().from(categories);
    const categoryMap = new Map(allCategories.map(c => [c.id, c]));

    const categoryData = new Map<string, { total: number; count: number }>();

    for (const tx of allTransactions) {
      if (!tx.categoryId) continue;

      const existing = categoryData.get(tx.categoryId) || { total: 0, count: 0 };
      existing.total += tx.amount;
      existing.count++;
      categoryData.set(tx.categoryId, existing);
    }

    return Array.from(categoryData.entries())
      .map(([categoryId, data]) => {
        const category = categoryMap.get(categoryId);
        return {
          categoryId,
          categoryName: category?.name || "Sem Categoria",
          categoryColor: category?.color || "#71717a",
          categoryIcon: category?.icon || "folder",
          total: data.total,
          count: data.count,
        };
      })
      .sort((a, b) => a.total - b.total);
  }

  async getCategorySpendingForMonth(year: number, month: number): Promise<Map<string, number>> {
    const allTransactions = await db.select().from(transactions);
    const spending = new Map<string, number>();

    for (const tx of allTransactions) {
      if (!tx.categoryId || tx.amount >= 0) continue;

      const date = this.parseDate(tx.date);
      if (!date) continue;
      if (date.getFullYear() !== year || date.getMonth() + 1 !== month) continue;

      const existing = spending.get(tx.categoryId) || 0;
      spending.set(tx.categoryId, existing + Math.abs(tx.amount));
    }

    return spending;
  }

  // Budgets
  async getBudgets(year: number, month: number): Promise<BudgetWithDetails[]> {
    const allBudgets = await db
      .select()
      .from(budgets)
      .where(and(eq(budgets.year, year), eq(budgets.month, month)));

    const allCategories = await db.select().from(categories);
    const categoryMap = new Map(allCategories.map(c => [c.id, c]));

    const spending = await this.getCategorySpendingForMonth(year, month);

    return allBudgets.map(budget => {
      const category = categoryMap.get(budget.categoryId);
      const spent = spending.get(budget.categoryId) || 0;
      const remaining = budget.amount - spent;
      const percentage = budget.amount > 0 ? (spent / budget.amount) * 100 : 0;

      return {
        id: budget.id,
        categoryId: budget.categoryId,
        categoryName: category?.name || "Sem Categoria",
        categoryColor: category?.color || "#71717a",
        categoryIcon: category?.icon || "folder",
        year: budget.year,
        month: budget.month,
        amount: budget.amount,
        spent,
        remaining,
        percentage: Math.min(percentage, 100),
      };
    });
  }

  async getBudgetsForYear(year: number): Promise<BudgetWithDetails[]> {
    const allBudgets = await db
      .select()
      .from(budgets)
      .where(eq(budgets.year, year));

    const allCategories = await db.select().from(categories);
    const categoryMap = new Map(allCategories.map(c => [c.id, c]));

    const allTransactions = await db.select().from(transactions);
    const monthlySpending = new Map<number, Map<string, number>>();

    for (const tx of allTransactions) {
      if (!tx.categoryId || tx.amount >= 0) continue;
      const date = this.parseDate(tx.date);
      if (!date || date.getFullYear() !== year) continue;
      const month = date.getMonth() + 1;
      if (!monthlySpending.has(month)) {
        monthlySpending.set(month, new Map());
      }
      const existing = monthlySpending.get(month)!.get(tx.categoryId) || 0;
      monthlySpending.get(month)!.set(tx.categoryId, existing + Math.abs(tx.amount));
    }

    return allBudgets.map(budget => {
      const category = categoryMap.get(budget.categoryId);
      const spent = monthlySpending.get(budget.month)?.get(budget.categoryId) || 0;
      const remaining = budget.amount - spent;
      const percentage = budget.amount > 0 ? (spent / budget.amount) * 100 : 0;

      return {
        id: budget.id,
        categoryId: budget.categoryId,
        categoryName: category?.name || "Sem Categoria",
        categoryColor: category?.color || "#71717a",
        categoryIcon: category?.icon || "folder",
        year: budget.year,
        month: budget.month,
        amount: budget.amount,
        spent,
        remaining,
        percentage: Math.min(percentage, 100),
      };
    });
  }

  async getBudget(id: string): Promise<Budget | undefined> {
    const [budget] = await db.select().from(budgets).where(eq(budgets.id, id));
    return budget || undefined;
  }

  async createBudget(insertBudget: InsertBudget): Promise<Budget> {
    const id = randomUUID();
    const [budget] = await db
      .insert(budgets)
      .values({ ...insertBudget, id })
      .returning();
    return budget;
  }

  async updateBudget(id: string, insertBudget: InsertBudget): Promise<Budget | undefined> {
    const [budget] = await db
      .update(budgets)
      .set(insertBudget)
      .where(eq(budgets.id, id))
      .returning();
    return budget || undefined;
  }

  async deleteBudget(id: string): Promise<boolean> {
    const result = await db.delete(budgets).where(eq(budgets.id, id)).returning();
    return result.length > 0;
  }

  async getBudgetByCategoryAndMonth(categoryId: string, year: number, month: number): Promise<Budget | undefined> {
    const [budget] = await db
      .select()
      .from(budgets)
      .where(
        and(
          eq(budgets.categoryId, categoryId),
          eq(budgets.year, year),
          eq(budgets.month, month)
        )
      );
    return budget || undefined;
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

  // Re-recognize entities in existing transactions without entity assignment
  async recognizeEntities(): Promise<{ recognized: number; total: number }> {
    // Get all transactions without entity assignment
    const unassignedTransactions = await db
      .select()
      .from(transactions)
      .where(isNull(transactions.entityId));

    const total = unassignedTransactions.length;
    let recognized = 0;

    for (const transaction of unassignedTransactions) {
      const matchedEntity = await this.findEntityByPattern(transaction.description);
      if (matchedEntity) {
        await db
          .update(transactions)
          .set({
            entityId: matchedEntity.id,
            categoryId: matchedEntity.categoryId || transaction.categoryId,
          })
          .where(eq(transactions.id, transaction.id));
        recognized++;
      }
    }

    return { recognized, total };
  }
}

export const storage = new DatabaseStorage();
