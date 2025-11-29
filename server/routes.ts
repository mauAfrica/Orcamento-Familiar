import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertEntitySchema, insertCategorySchema, insertBudgetSchema, insertAccountSchema, insertTransactionSchema, updateUserSchema, type UserRole } from "@shared/schema";
import { z } from "zod";
import { setupAuth, isAuthenticated } from "./replitAuth";

// Role-based authorization middleware
const requireRole = (...allowedRoles: UserRole[]) => {
  return async (req: any, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.claims?.sub;
      if (!userId) {
        return res.status(401).json({ message: "Não autenticado" });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(401).json({ message: "Utilizador não encontrado" });
      }

      if (user.isBlocked) {
        return res.status(403).json({ message: "Utilizador bloqueado" });
      }

      if (!allowedRoles.includes(user.role as UserRole)) {
        return res.status(403).json({ message: "Sem permissão para esta ação" });
      }

      // Attach user to request for later use
      req.dbUser = user;
      next();
    } catch (error) {
      console.error("Error checking role:", error);
      res.status(500).json({ message: "Erro ao verificar permissões" });
    }
  };
};

// Middleware for view-only access (all roles can view)
const canView = requireRole("admin", "user", "guest");

// Middleware for edit access (admin and user can edit)
const canEdit = requireRole("admin", "user");

// Middleware for admin-only access
const isAdmin = requireRole("admin");

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Setup authentication
  await setupAuth(app);

  // Initialize default categories and accounts on startup
  await storage.initializeDefaultCategories();
  await storage.initializeDefaultAccounts();

  // ==================== AUTH ====================

  // Get current authenticated user
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // ==================== USER MANAGEMENT (Admin Only) ====================

  // Get all users
  app.get("/api/users", isAuthenticated, isAdmin, async (_req, res) => {
    try {
      const users = await storage.getUsers();
      res.json(users);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ error: "Falha ao obter utilizadores" });
    }
  });

  // Update user role or block status
  app.patch("/api/users/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const validation = updateUserSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: "Dados inválidos",
          details: validation.error.errors,
        });
      }

      // Prevent admin from modifying their own role
      const currentUserId = req.user.claims.sub;
      if (req.params.id === currentUserId && validation.data.role) {
        return res.status(400).json({
          error: "Não pode alterar o seu próprio nível de acesso",
        });
      }

      const user = await storage.updateUserRole(req.params.id, validation.data);
      if (!user) {
        return res.status(404).json({ error: "Utilizador não encontrado" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error updating user:", error);
      res.status(500).json({ error: "Falha ao atualizar utilizador" });
    }
  });

  // ==================== CATEGORIES ====================

  // Get all categories (all roles can view)
  app.get("/api/categories", isAuthenticated, canView, async (_req, res) => {
    try {
      const categories = await storage.getCategories();
      res.json(categories);
    } catch (error) {
      console.error("Error fetching categories:", error);
      res.status(500).json({ error: "Failed to fetch categories" });
    }
  });

  // Get single category (all roles can view)
  app.get("/api/categories/:id", isAuthenticated, canView, async (req, res) => {
    try {
      const category = await storage.getCategory(req.params.id);
      if (!category) {
        return res.status(404).json({ error: "Category not found" });
      }
      res.json(category);
    } catch (error) {
      console.error("Error fetching category:", error);
      res.status(500).json({ error: "Failed to fetch category" });
    }
  });

  // Create category (admin and user can create)
  app.post("/api/categories", isAuthenticated, canEdit, async (req, res) => {
    try {
      const validation = insertCategorySchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: "Invalid category data",
          details: validation.error.errors,
        });
      }

      const category = await storage.createCategory(validation.data);
      res.status(201).json(category);
    } catch (error) {
      console.error("Error creating category:", error);
      res.status(500).json({ error: "Failed to create category" });
    }
  });

  // Update category (admin and user can update)
  app.patch("/api/categories/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      const validation = insertCategorySchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: "Invalid category data",
          details: validation.error.errors,
        });
      }

      const category = await storage.updateCategory(req.params.id, validation.data);
      if (!category) {
        return res.status(404).json({ error: "Category not found" });
      }
      res.json(category);
    } catch (error) {
      console.error("Error updating category:", error);
      res.status(500).json({ error: "Failed to update category" });
    }
  });

  // Delete category (admin and user can delete)
  app.delete("/api/categories/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      const deleted = await storage.deleteCategory(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Category not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting category:", error);
      res.status(500).json({ error: "Failed to delete category" });
    }
  });

  // ==================== ACCOUNTS ====================

  // Get all accounts (all roles can view)
  app.get("/api/accounts", isAuthenticated, canView, async (_req, res) => {
    try {
      const accounts = await storage.getAccounts();
      res.json(accounts);
    } catch (error) {
      console.error("Error fetching accounts:", error);
      res.status(500).json({ error: "Failed to fetch accounts" });
    }
  });

  // Get calculated account balances (initial + transactions)
  app.get("/api/accounts/balances", isAuthenticated, canView, async (_req, res) => {
    try {
      const balanceMap = await storage.getAccountBalances();
      const balances: Record<string, number> = {};
      balanceMap.forEach((value, key) => {
        balances[key] = value;
      });
      res.json(balances);
    } catch (error) {
      console.error("Error fetching account balances:", error);
      res.status(500).json({ error: "Failed to fetch account balances" });
    }
  });

  // Force recalculate and update all account balances in database
  app.post("/api/accounts/recalculate", isAuthenticated, canEdit, async (_req, res) => {
    try {
      const result = await storage.recalculateAndUpdateBalances();
      const balances: Record<string, number> = {};
      result.balances.forEach((value, key) => {
        balances[key] = value;
      });
      res.json({ 
        updated: result.updated, 
        balances,
        message: `Saldos de ${result.updated} contas recalculados com sucesso` 
      });
    } catch (error) {
      console.error("Error recalculating account balances:", error);
      res.status(500).json({ error: "Failed to recalculate account balances" });
    }
  });

  // Get single account (all roles can view)
  app.get("/api/accounts/:id", isAuthenticated, canView, async (req, res) => {
    try {
      const account = await storage.getAccount(req.params.id);
      if (!account) {
        return res.status(404).json({ error: "Account not found" });
      }
      res.json(account);
    } catch (error) {
      console.error("Error fetching account:", error);
      res.status(500).json({ error: "Failed to fetch account" });
    }
  });

  // Create account (admin and user can create)
  app.post("/api/accounts", isAuthenticated, canEdit, async (req, res) => {
    try {
      const validation = insertAccountSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: "Invalid account data",
          details: validation.error.errors,
        });
      }

      const account = await storage.createAccount(validation.data);
      res.status(201).json(account);
    } catch (error) {
      console.error("Error creating account:", error);
      res.status(500).json({ error: "Failed to create account" });
    }
  });

  // Update account (admin and user can update)
  app.patch("/api/accounts/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      const validation = insertAccountSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: "Invalid account data",
          details: validation.error.errors,
        });
      }

      const account = await storage.updateAccount(req.params.id, validation.data);
      if (!account) {
        return res.status(404).json({ error: "Account not found" });
      }
      res.json(account);
    } catch (error) {
      console.error("Error updating account:", error);
      res.status(500).json({ error: "Failed to update account" });
    }
  });

  // Delete account (admin and user can delete)
  app.delete("/api/accounts/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      const deleted = await storage.deleteAccount(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Account not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting account:", error);
      res.status(500).json({ error: "Failed to delete account" });
    }
  });

  // ==================== ENTITIES ====================

  // Get all entities (all roles can view)
  app.get("/api/entities", isAuthenticated, canView, async (_req, res) => {
    try {
      const entities = await storage.getEntities();
      res.json(entities);
    } catch (error) {
      console.error("Error fetching entities:", error);
      res.status(500).json({ error: "Failed to fetch entities" });
    }
  });

  // Get single entity (all roles can view)
  app.get("/api/entities/:id", isAuthenticated, canView, async (req, res) => {
    try {
      const entity = await storage.getEntity(req.params.id);
      if (!entity) {
        return res.status(404).json({ error: "Entity not found" });
      }
      res.json(entity);
    } catch (error) {
      console.error("Error fetching entity:", error);
      res.status(500).json({ error: "Failed to fetch entity" });
    }
  });

  // Create entity (admin and user can create)
  app.post("/api/entities", isAuthenticated, canEdit, async (req, res) => {
    try {
      const validation = insertEntitySchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: "Invalid entity data",
          details: validation.error.errors,
        });
      }

      const entity = await storage.createEntity(validation.data);
      res.status(201).json(entity);
    } catch (error) {
      console.error("Error creating entity:", error);
      res.status(500).json({ error: "Failed to create entity" });
    }
  });

  // Update entity (admin and user can update)
  app.patch("/api/entities/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      const validation = insertEntitySchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: "Invalid entity data",
          details: validation.error.errors,
        });
      }

      const entity = await storage.updateEntity(req.params.id, validation.data);
      if (!entity) {
        return res.status(404).json({ error: "Entity not found" });
      }
      res.json(entity);
    } catch (error) {
      console.error("Error updating entity:", error);
      res.status(500).json({ error: "Failed to update entity" });
    }
  });

  // Delete entity (admin and user can delete)
  app.delete("/api/entities/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      const deleted = await storage.deleteEntity(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Entity not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting entity:", error);
      res.status(500).json({ error: "Failed to delete entity" });
    }
  });

  // Re-recognize entities in existing transactions (admin and user can trigger)
  app.post("/api/entities/recognize", isAuthenticated, canEdit, async (_req, res) => {
    try {
      const result = await storage.recognizeEntities();
      res.json({
        recognized: result.recognized,
        total: result.total,
        message: `${result.recognized} de ${result.total} movimentos foram reconhecidos.`,
      });
    } catch (error) {
      console.error("Error recognizing entities:", error);
      res.status(500).json({ error: "Falha ao reconhecer entidades" });
    }
  });

  // ==================== TRANSACTIONS ====================

  // Get all transactions (all roles can view)
  app.get("/api/transactions", isAuthenticated, canView, async (_req, res) => {
    try {
      const transactions = await storage.getTransactions();
      res.json(transactions);
    } catch (error) {
      console.error("Error fetching transactions:", error);
      res.status(500).json({ error: "Failed to fetch transactions" });
    }
  });

  // Get single transaction (all roles can view)
  app.get("/api/transactions/:id", isAuthenticated, canView, async (req, res) => {
    try {
      const transaction = await storage.getTransaction(req.params.id);
      if (!transaction) {
        return res.status(404).json({ error: "Transaction not found" });
      }
      res.json(transaction);
    } catch (error) {
      console.error("Error fetching transaction:", error);
      res.status(500).json({ error: "Failed to fetch transaction" });
    }
  });

  // Create single transaction (manual entry) (admin and user can create)
  app.post("/api/transactions", isAuthenticated, canEdit, async (req, res) => {
    try {
      const validation = insertTransactionSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: "Invalid transaction data",
          details: validation.error.errors,
        });
      }

      const transaction = await storage.createTransaction(validation.data);
      res.status(201).json(transaction);
    } catch (error) {
      console.error("Error creating transaction:", error);
      res.status(500).json({ error: "Failed to create transaction" });
    }
  });

  // Update transaction (admin and user can update)
  app.patch("/api/transactions/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      const updateSchema = z.object({
        date: z.string().optional(),
        description: z.string().optional(),
        amount: z.number().optional(),
        entityId: z.string().nullable().optional(),
        categoryId: z.string().nullable().optional(),
        accountId: z.string().nullable().optional(),
        currency: z.string().optional(),
        originalDescription: z.string().optional(),
      });

      const validation = updateSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: "Invalid transaction data",
          details: validation.error.errors,
        });
      }

      const transaction = await storage.updateTransaction(req.params.id, validation.data);
      if (!transaction) {
        return res.status(404).json({ error: "Transaction not found" });
      }
      res.json(transaction);
    } catch (error) {
      console.error("Error updating transaction:", error);
      res.status(500).json({ error: "Failed to update transaction" });
    }
  });

  // Delete transaction (admin and user can delete)
  app.delete("/api/transactions/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      const deleted = await storage.deleteTransaction(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Transaction not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting transaction:", error);
      res.status(500).json({ error: "Failed to delete transaction" });
    }
  });

  // Bulk import transactions (admin and user can import)
  app.post("/api/transactions/bulk", isAuthenticated, canEdit, async (req, res) => {
    try {
      const schema = z.object({
        transactions: z.array(
          z.object({
            date: z.string().min(1, "Data é obrigatória"),
            description: z.string().min(1, "Descrição é obrigatória"),
            amount: z.number().refine((val) => !isNaN(val) && val !== 0, {
              message: "Valor deve ser um número válido diferente de zero",
            }),
            accountId: z.string().optional(),
            currency: z.string().optional(),
            documentNumber: z.string().optional(),
            operationNumber: z.string().optional(),
          })
        ),
      });

      const validation = schema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: "Dados de transação inválidos",
          details: validation.error.errors,
        });
      }

      const validTransactions = validation.data.transactions.filter(
        (t) => t.date.trim() && t.description.trim() && !isNaN(t.amount) && t.amount !== 0
      );

      if (validTransactions.length === 0) {
        return res.status(400).json({
          error: "Nenhuma transação válida encontrada no ficheiro",
        });
      }

      const insertTransactions = validTransactions.map((t) => ({
        date: t.date.trim(),
        description: t.description.trim(),
        amount: t.amount,
        originalDescription: t.description.trim(),
        entityId: null,
        categoryId: null,
        accountId: t.accountId || null,
        currency: t.currency || "AOA",
        documentNumber: t.documentNumber?.trim() || null,
        operationNumber: t.operationNumber?.trim() || null,
      }));

      const result = await storage.createTransactionsBulk(insertTransactions);
      const invalidCount = validation.data.transactions.length - validTransactions.length;

      res.status(201).json({
        imported: result.imported,
        recognized: result.recognized,
        skipped: result.skipped + invalidCount,
        duplicates: result.skipped,
      });
    } catch (error) {
      console.error("Error bulk importing transactions:", error);
      res.status(500).json({ error: "Falha ao importar transações" });
    }
  });

  // Assign entity to transaction (admin and user can assign)
  app.patch("/api/transactions/:id/assign", isAuthenticated, canEdit, async (req, res) => {
    try {
      const schema = z.object({
        entityId: z.string(),
      });

      const validation = schema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: "Invalid request",
          details: validation.error.errors,
        });
      }

      const transaction = await storage.assignEntityToTransaction(
        req.params.id,
        validation.data.entityId
      );

      if (!transaction) {
        return res.status(404).json({ error: "Transaction or entity not found" });
      }

      res.json(transaction);
    } catch (error) {
      console.error("Error assigning entity:", error);
      res.status(500).json({ error: "Failed to assign entity" });
    }
  });

  // Assign category to transaction (admin and user can assign)
  app.patch("/api/transactions/:id/category", isAuthenticated, canEdit, async (req, res) => {
    try {
      const schema = z.object({
        categoryId: z.string(),
      });

      const validation = schema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: "Invalid request",
          details: validation.error.errors,
        });
      }

      const transaction = await storage.assignCategoryToTransaction(
        req.params.id,
        validation.data.categoryId
      );

      if (!transaction) {
        return res.status(404).json({ error: "Transaction or category not found" });
      }

      res.json(transaction);
    } catch (error) {
      console.error("Error assigning category:", error);
      res.status(500).json({ error: "Failed to assign category" });
    }
  });

  // ==================== STATS ====================

  // Get dashboard stats (all roles can view)
  app.get("/api/stats", isAuthenticated, canView, async (_req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching stats:", error);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  // Get monthly summary (all roles can view)
  app.get("/api/stats/monthly", isAuthenticated, canView, async (_req, res) => {
    try {
      const summary = await storage.getMonthlySummary();
      res.json(summary);
    } catch (error) {
      console.error("Error fetching monthly summary:", error);
      res.status(500).json({ error: "Failed to fetch monthly summary" });
    }
  });

  // Get monthly expenses by category (all roles can view)
  app.get("/api/stats/monthly-category", isAuthenticated, canView, async (_req, res) => {
    try {
      const summary = await storage.getMonthlyCategoryExpenses();
      res.json(summary);
    } catch (error) {
      console.error("Error fetching monthly category expenses:", error);
      res.status(500).json({ error: "Failed to fetch monthly category expenses" });
    }
  });

  // Get entity summary (all roles can view)
  app.get("/api/stats/entities", isAuthenticated, canView, async (_req, res) => {
    try {
      const summary = await storage.getEntitySummary();
      res.json(summary);
    } catch (error) {
      console.error("Error fetching entity summary:", error);
      res.status(500).json({ error: "Failed to fetch entity summary" });
    }
  });

  // Get category summary (all roles can view)
  app.get("/api/stats/categories", isAuthenticated, canView, async (_req, res) => {
    try {
      const summary = await storage.getCategorySummary();
      res.json(summary);
    } catch (error) {
      console.error("Error fetching category summary:", error);
      res.status(500).json({ error: "Failed to fetch category summary" });
    }
  });

  // ==================== BUDGETS ====================

  // Get budgets for a specific month (all roles can view)
  app.get("/api/budgets", isAuthenticated, canView, async (req, res) => {
    try {
      const now = new Date();
      const year = parseInt(req.query.year as string) || now.getFullYear();
      const month = parseInt(req.query.month as string) || now.getMonth() + 1;

      const budgets = await storage.getBudgets(year, month);
      res.json(budgets);
    } catch (error) {
      console.error("Error fetching budgets:", error);
      res.status(500).json({ error: "Failed to fetch budgets" });
    }
  });

  // Get all budgets for a year (all roles can view)
  app.get("/api/budgets/year/:year", isAuthenticated, canView, async (req, res) => {
    try {
      const year = parseInt(req.params.year);
      if (isNaN(year)) {
        return res.status(400).json({ error: "Invalid year" });
      }

      const budgets = await storage.getBudgetsForYear(year);
      res.json(budgets);
    } catch (error) {
      console.error("Error fetching yearly budgets:", error);
      res.status(500).json({ error: "Failed to fetch yearly budgets" });
    }
  });

  // Get single budget (all roles can view)
  app.get("/api/budgets/:id", isAuthenticated, canView, async (req, res) => {
    try {
      const budget = await storage.getBudget(req.params.id);
      if (!budget) {
        return res.status(404).json({ error: "Budget not found" });
      }
      res.json(budget);
    } catch (error) {
      console.error("Error fetching budget:", error);
      res.status(500).json({ error: "Failed to fetch budget" });
    }
  });

  // Create budget (admin and user can create)
  app.post("/api/budgets", isAuthenticated, canEdit, async (req, res) => {
    try {
      const validation = insertBudgetSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: "Invalid budget data",
          details: validation.error.errors,
        });
      }

      // Check if budget already exists for this category/month
      const existing = await storage.getBudgetByCategoryAndMonth(
        validation.data.categoryId,
        validation.data.year,
        validation.data.month
      );

      if (existing) {
        // Update existing budget instead
        const updated = await storage.updateBudget(existing.id, validation.data);
        return res.json(updated);
      }

      const budget = await storage.createBudget(validation.data);
      res.status(201).json(budget);
    } catch (error) {
      console.error("Error creating budget:", error);
      res.status(500).json({ error: "Failed to create budget" });
    }
  });

  // Update budget (admin and user can update)
  app.patch("/api/budgets/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      const validation = insertBudgetSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: "Invalid budget data",
          details: validation.error.errors,
        });
      }

      const budget = await storage.updateBudget(req.params.id, validation.data);
      if (!budget) {
        return res.status(404).json({ error: "Budget not found" });
      }
      res.json(budget);
    } catch (error) {
      console.error("Error updating budget:", error);
      res.status(500).json({ error: "Failed to update budget" });
    }
  });

  // Delete budget (admin and user can delete)
  app.delete("/api/budgets/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      const deleted = await storage.deleteBudget(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Budget not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting budget:", error);
      res.status(500).json({ error: "Failed to delete budget" });
    }
  });

  return httpServer;
}
