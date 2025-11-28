import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertEntitySchema, insertCategorySchema, insertBudgetSchema } from "@shared/schema";
import { z } from "zod";
import { setupAuth, isAuthenticated } from "./replitAuth";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Setup authentication
  await setupAuth(app);

  // Initialize default categories on startup
  await storage.initializeDefaultCategories();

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

  // ==================== CATEGORIES ====================

  // Get all categories
  app.get("/api/categories", isAuthenticated, async (_req, res) => {
    try {
      const categories = await storage.getCategories();
      res.json(categories);
    } catch (error) {
      console.error("Error fetching categories:", error);
      res.status(500).json({ error: "Failed to fetch categories" });
    }
  });

  // Get single category
  app.get("/api/categories/:id", isAuthenticated, async (req, res) => {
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

  // Create category
  app.post("/api/categories", isAuthenticated, async (req, res) => {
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

  // Update category
  app.patch("/api/categories/:id", isAuthenticated, async (req, res) => {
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

  // Delete category
  app.delete("/api/categories/:id", isAuthenticated, async (req, res) => {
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

  // ==================== ENTITIES ====================

  // Get all entities
  app.get("/api/entities", isAuthenticated, async (_req, res) => {
    try {
      const entities = await storage.getEntities();
      res.json(entities);
    } catch (error) {
      console.error("Error fetching entities:", error);
      res.status(500).json({ error: "Failed to fetch entities" });
    }
  });

  // Get single entity
  app.get("/api/entities/:id", isAuthenticated, async (req, res) => {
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

  // Create entity
  app.post("/api/entities", isAuthenticated, async (req, res) => {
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

  // Update entity
  app.patch("/api/entities/:id", isAuthenticated, async (req, res) => {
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

  // Delete entity
  app.delete("/api/entities/:id", isAuthenticated, async (req, res) => {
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

  // ==================== TRANSACTIONS ====================

  // Get all transactions
  app.get("/api/transactions", isAuthenticated, async (_req, res) => {
    try {
      const transactions = await storage.getTransactions();
      res.json(transactions);
    } catch (error) {
      console.error("Error fetching transactions:", error);
      res.status(500).json({ error: "Failed to fetch transactions" });
    }
  });

  // Bulk import transactions
  app.post("/api/transactions/bulk", isAuthenticated, async (req, res) => {
    try {
      const schema = z.object({
        transactions: z.array(
          z.object({
            date: z.string().min(1, "Data é obrigatória"),
            description: z.string().min(1, "Descrição é obrigatória"),
            amount: z.number().refine((val) => !isNaN(val) && val !== 0, {
              message: "Valor deve ser um número válido diferente de zero",
            }),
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
      }));

      const created = await storage.createTransactionsBulk(insertTransactions);
      const recognizedCount = created.filter((t) => t.entityId).length;

      res.status(201).json({
        imported: created.length,
        recognized: recognizedCount,
        skipped: validation.data.transactions.length - validTransactions.length,
      });
    } catch (error) {
      console.error("Error bulk importing transactions:", error);
      res.status(500).json({ error: "Falha ao importar transações" });
    }
  });

  // Assign entity to transaction
  app.patch("/api/transactions/:id/assign", isAuthenticated, async (req, res) => {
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

  // Assign category to transaction
  app.patch("/api/transactions/:id/category", isAuthenticated, async (req, res) => {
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

  // Get dashboard stats
  app.get("/api/stats", isAuthenticated, async (_req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching stats:", error);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  // Get monthly summary
  app.get("/api/stats/monthly", isAuthenticated, async (_req, res) => {
    try {
      const summary = await storage.getMonthlySummary();
      res.json(summary);
    } catch (error) {
      console.error("Error fetching monthly summary:", error);
      res.status(500).json({ error: "Failed to fetch monthly summary" });
    }
  });

  // Get entity summary
  app.get("/api/stats/entities", isAuthenticated, async (_req, res) => {
    try {
      const summary = await storage.getEntitySummary();
      res.json(summary);
    } catch (error) {
      console.error("Error fetching entity summary:", error);
      res.status(500).json({ error: "Failed to fetch entity summary" });
    }
  });

  // Get category summary
  app.get("/api/stats/categories", isAuthenticated, async (_req, res) => {
    try {
      const summary = await storage.getCategorySummary();
      res.json(summary);
    } catch (error) {
      console.error("Error fetching category summary:", error);
      res.status(500).json({ error: "Failed to fetch category summary" });
    }
  });

  // ==================== BUDGETS ====================

  // Get budgets for a specific month
  app.get("/api/budgets", isAuthenticated, async (req, res) => {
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

  // Get single budget
  app.get("/api/budgets/:id", isAuthenticated, async (req, res) => {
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

  // Create budget
  app.post("/api/budgets", isAuthenticated, async (req, res) => {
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

  // Update budget
  app.patch("/api/budgets/:id", isAuthenticated, async (req, res) => {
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

  // Delete budget
  app.delete("/api/budgets/:id", isAuthenticated, async (req, res) => {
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
