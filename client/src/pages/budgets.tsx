import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  Wallet,
  Plus,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Folder,
  Home,
  Utensils,
  Car,
  HeartPulse,
  Gamepad2,
  GraduationCap,
  Wrench,
  ShoppingBag,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { BudgetWithDetails, Category, InsertBudget } from "@shared/schema";

const iconMap: Record<string, typeof Folder> = {
  folder: Folder,
  home: Home,
  utensils: Utensils,
  car: Car,
  "heart-pulse": HeartPulse,
  "gamepad-2": Gamepad2,
  "graduation-cap": GraduationCap,
  wrench: Wrench,
  "shopping-bag": ShoppingBag,
};

const MONTHS_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-AO", {
    style: "currency",
    currency: "AOA",
  }).format(value);
}

function BudgetCard({
  budget,
  onEdit,
  onDelete,
}: {
  budget: BudgetWithDetails;
  onEdit: (budget: BudgetWithDetails) => void;
  onDelete: (budget: BudgetWithDetails) => void;
}) {
  const Icon = iconMap[budget.categoryIcon] || Folder;
  const isOverBudget = budget.percentage >= 100;
  const isWarning = budget.percentage >= 80 && budget.percentage < 100;

  return (
    <Card
      className={`hover-elevate ${isOverBudget ? "border-destructive/50" : isWarning ? "border-amber-500/50" : ""}`}
      data-testid={`card-budget-${budget.id}`}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-md flex items-center justify-center"
              style={{ backgroundColor: `${budget.categoryColor}20` }}
            >
              <Icon className="h-4 w-4" style={{ color: budget.categoryColor }} />
            </div>
            <div>
              <h3 className="font-medium" data-testid={`text-budget-category-${budget.id}`}>
                {budget.categoryName}
              </h3>
              <p className="text-sm text-muted-foreground tabular-nums">
                {formatCurrency(budget.spent)} / {formatCurrency(budget.amount)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {isOverBudget && (
              <Badge variant="destructive" className="gap-1">
                <AlertTriangle className="h-3 w-3" />
                Excedido
              </Badge>
            )}
            {isWarning && (
              <Badge variant="outline" className="gap-1 border-amber-500 text-amber-500">
                <AlertTriangle className="h-3 w-3" />
                Atenção
              </Badge>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(budget)}
              data-testid={`button-edit-budget-${budget.id}`}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDelete(budget)}
              className="text-destructive hover:text-destructive"
              data-testid={`button-delete-budget-${budget.id}`}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <Progress
            value={Math.min(budget.percentage, 100)}
            className={`h-2 ${isOverBudget ? "[&>div]:bg-destructive" : isWarning ? "[&>div]:bg-amber-500" : ""}`}
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              {budget.remaining >= 0 ? (
                <>
                  <TrendingDown className="h-3 w-3 text-emerald-500" />
                  Resta: {formatCurrency(budget.remaining)}
                </>
              ) : (
                <>
                  <TrendingUp className="h-3 w-3 text-destructive" />
                  Excesso: {formatCurrency(Math.abs(budget.remaining))}
                </>
              )}
            </span>
            <span>{budget.percentage.toFixed(0)}%</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function BudgetDialog({
  open,
  onOpenChange,
  budget,
  categories,
  year,
  month,
  onSave,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  budget?: BudgetWithDetails | null;
  categories: Category[];
  year: number;
  month: number;
  onSave: (data: InsertBudget) => void;
  isPending: boolean;
}) {
  const [categoryId, setCategoryId] = useState(budget?.categoryId || "");
  const [amount, setAmount] = useState(budget?.amount?.toString() || "");

  const isEditing = !!budget;

  useEffect(() => {
    if (open) {
      setCategoryId(budget?.categoryId || "");
      setAmount(budget?.amount?.toString() || "");
    }
  }, [open, budget]);

  const resetForm = () => {
    setCategoryId("");
    setAmount("");
  };

  const handleSave = () => {
    const parsedAmount = parseFloat(amount);
    if (categoryId && !isNaN(parsedAmount) && parsedAmount > 0) {
      onSave({
        categoryId,
        year,
        month,
        amount: parsedAmount,
      });
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(open) => {
        if (!open) resetForm();
        onOpenChange(open);
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Editar Orçamento" : "Novo Orçamento"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Atualize o valor do orçamento mensal"
              : `Defina um limite mensal para ${MONTHS_PT[month - 1]} ${year}`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="category">Categoria</Label>
            <Select
              value={categoryId}
              onValueChange={setCategoryId}
              disabled={isEditing}
            >
              <SelectTrigger data-testid="select-budget-category">
                <SelectValue placeholder="Selecionar categoria..." />
              </SelectTrigger>
              <SelectContent>
                {categories.map((cat) => {
                  const Icon = iconMap[cat.icon] || Folder;
                  return (
                    <SelectItem key={cat.id} value={cat.id}>
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4" style={{ color: cat.color }} />
                        {cat.name}
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="amount">Limite Mensal (AOA)</Label>
            <Input
              id="amount"
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Ex: 500.00"
              data-testid="input-budget-amount"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-budget">
            Cancelar
          </Button>
          <Button
            onClick={handleSave}
            disabled={!categoryId || !amount || parseFloat(amount) <= 0 || isPending}
            data-testid="button-save-budget"
          >
            {isPending ? "A guardar..." : isEditing ? "Guardar Alterações" : "Criar Orçamento"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Budgets() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedBudget, setSelectedBudget] = useState<BudgetWithDetails | null>(null);
  const { toast } = useToast();

  const { data: budgets, isLoading } = useQuery<BudgetWithDetails[]>({
    queryKey: ["/api/budgets", year, month],
    queryFn: () =>
      fetch(`/api/budgets?year=${year}&month=${month}`).then((res) => res.json()),
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ["/api/categories"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertBudget) => {
      return apiRequest("POST", "/api/budgets", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/budgets", year, month] });
      setDialogOpen(false);
      setSelectedBudget(null);
      toast({
        title: "Orçamento guardado",
        description: "O orçamento foi guardado com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Não foi possível guardar o orçamento.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/budgets/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/budgets", year, month] });
      setDeleteDialogOpen(false);
      setSelectedBudget(null);
      toast({
        title: "Orçamento eliminado",
        description: "O orçamento foi eliminado com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Não foi possível eliminar o orçamento.",
        variant: "destructive",
      });
    },
  });

  const handlePrevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear(year - 1);
    } else {
      setMonth(month - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear(year + 1);
    } else {
      setMonth(month + 1);
    }
  };

  const handleCreate = () => {
    setSelectedBudget(null);
    setDialogOpen(true);
  };

  const handleEdit = (budget: BudgetWithDetails) => {
    setSelectedBudget(budget);
    setDialogOpen(true);
  };

  const handleDelete = (budget: BudgetWithDetails) => {
    setSelectedBudget(budget);
    setDeleteDialogOpen(true);
  };

  const handleSave = (data: InsertBudget) => {
    createMutation.mutate(data);
  };

  const handleConfirmDelete = () => {
    if (selectedBudget) {
      deleteMutation.mutate(selectedBudget.id);
    }
  };

  // Filter categories that don't have a budget yet
  const availableCategories = categories.filter(
    (cat) => !budgets?.some((b) => b.categoryId === cat.id)
  );

  // Calculate totals
  const totalBudget = budgets?.reduce((sum, b) => sum + b.amount, 0) || 0;
  const totalSpent = budgets?.reduce((sum, b) => sum + b.spent, 0) || 0;
  const overBudgetCount = budgets?.filter((b) => b.percentage >= 100).length || 0;

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-semibold" data-testid="text-page-title">
            Orçamentos
          </h1>
          <p className="text-muted-foreground mt-1">
            Defina limites mensais por categoria e acompanhe os gastos
          </p>
        </div>
        <Button onClick={handleCreate} data-testid="button-new-budget" disabled={availableCategories.length === 0}>
          <Plus className="h-4 w-4 mr-2" />
          Novo Orçamento
        </Button>
      </div>

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={handlePrevMonth} data-testid="button-prev-month">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-[180px] text-center">
            <span className="text-lg font-medium" data-testid="text-current-month">
              {MONTHS_PT[month - 1]} {year}
            </span>
          </div>
          <Button variant="outline" size="icon" onClick={handleNextMonth} data-testid="button-next-month">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {budgets && budgets.length > 0 && (
          <div className="flex gap-4 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Orçamento Total:</span>
              <span className="font-medium tabular-nums" data-testid="text-total-budget">
                {formatCurrency(totalBudget)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Gasto:</span>
              <span
                className={`font-medium tabular-nums ${totalSpent > totalBudget ? "text-destructive" : ""}`}
                data-testid="text-total-spent"
              >
                {formatCurrency(totalSpent)}
              </span>
            </div>
            {overBudgetCount > 0 && (
              <Badge variant="destructive" className="gap-1">
                <AlertTriangle className="h-3 w-3" />
                {overBudgetCount} excedido{overBudgetCount > 1 ? "s" : ""}
              </Badge>
            )}
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : budgets && budgets.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {budgets.map((budget) => (
            <BudgetCard
              key={budget.id}
              budget={budget}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Wallet className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="font-medium mb-1">Sem orçamentos para este mês</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Defina limites mensais para controlar os seus gastos por categoria
            </p>
            <Button onClick={handleCreate} disabled={categories.length === 0}>
              <Plus className="h-4 w-4 mr-2" />
              Criar Orçamento
            </Button>
          </CardContent>
        </Card>
      )}

      <BudgetDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        budget={selectedBudget}
        categories={selectedBudget ? categories : availableCategories}
        year={year}
        month={month}
        onSave={handleSave}
        isPending={createMutation.isPending}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar Orçamento</AlertDialogTitle>
            <AlertDialogDescription>
              Tem a certeza que deseja eliminar o orçamento de "{selectedBudget?.categoryName}"? Esta
              ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "A eliminar..." : "Eliminar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
