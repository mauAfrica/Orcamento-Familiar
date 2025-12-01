import { useState, useEffect, useMemo } from "react";
import { useLocation, useSearch } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { 
  Search, 
  Users, 
  ArrowRightLeft, 
  Plus, 
  Pencil, 
  Trash2,
  Building,
  UserPlus,
  FolderPlus,
  Tag,
  Calendar,
  Folder,
} from "lucide-react";
import { formatCurrency, formatDate, toIsoDate, fromIsoDate } from "@/lib/format";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { TransactionWithEntity, Entity, Account, Category, InsertEntity, InsertCategory } from "@shared/schema";

function TransactionRow({
  transaction,
  accounts,
  onEdit,
  onDelete,
}: {
  transaction: TransactionWithEntity;
  accounts: Account[];
  onEdit: (transaction: TransactionWithEntity) => void;
  onDelete: (transaction: TransactionWithEntity) => void;
}) {
  const isPositive = transaction.amount > 0;
  const account = accounts.find(a => a.id === transaction.accountId);

  return (
    <TableRow className="hover-elevate" data-testid={`row-transaction-${transaction.id}`}>
      <TableCell className="font-medium whitespace-nowrap" data-testid={`text-date-${transaction.id}`}>
        {formatDate(transaction.date)}
      </TableCell>
      <TableCell className="max-w-[400px] truncate" data-testid={`text-description-${transaction.id}`}>
        {transaction.description}
      </TableCell>
      <TableCell data-testid={`text-entity-${transaction.id}`}>
        {transaction.entity ? (
          <Badge variant={transaction.entity.type === "credor" ? "default" : "secondary"}>
            {transaction.entity.name}
          </Badge>
        ) : (
          <span className="text-muted-foreground text-sm">-</span>
        )}
      </TableCell>
      <TableCell data-testid={`text-category-${transaction.id}`}>
        {transaction.category ? (
          <div className="flex items-center gap-1">
            <div 
              className="w-2 h-2 rounded-full shrink-0" 
              style={{ backgroundColor: transaction.category.color }}
            />
            <span className="text-sm truncate max-w-[100px]">{transaction.category.name}</span>
          </div>
        ) : (
          <span className="text-muted-foreground text-sm">-</span>
        )}
      </TableCell>
      <TableCell data-testid={`text-account-${transaction.id}`}>
        {account ? (
          <div className="flex items-center gap-1">
            <Building className="h-3 w-3 text-muted-foreground" />
            <span className="text-sm truncate max-w-[100px]">{account.name}</span>
          </div>
        ) : (
          <span className="text-muted-foreground text-sm">-</span>
        )}
      </TableCell>
      <TableCell className="text-center" data-testid={`text-currency-${transaction.id}`}>
        <Badge variant="outline" className="text-xs">
          {transaction.currency || "AOA"}
        </Badge>
      </TableCell>
      <TableCell
        className={`text-right font-semibold tabular-nums whitespace-nowrap ${
          isPositive
            ? "text-green-600 dark:text-green-400"
            : "text-red-600 dark:text-red-400"
        }`}
        data-testid={`text-amount-${transaction.id}`}
      >
        {formatCurrency(transaction.amount, transaction.currency || "AOA")}
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-1 justify-end">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onEdit(transaction)}
            data-testid={`button-edit-${transaction.id}`}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onDelete(transaction)}
            className="text-destructive hover:text-destructive"
            data-testid={`button-delete-${transaction.id}`}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}

function TransactionDialog({
  open,
  onOpenChange,
  transaction,
  entities,
  accounts,
  categories,
  onSave,
  onCreateEntity,
  onCreateCategory,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction?: TransactionWithEntity | null;
  entities: Entity[];
  accounts: Account[];
  categories: Category[];
  onSave: (data: any) => void;
  onCreateEntity: (data: InsertEntity) => Promise<Entity>;
  onCreateCategory: (data: InsertCategory) => Promise<Category>;
  isPending: boolean;
}) {
  const [date, setDate] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [entityId, setEntityId] = useState<string>("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [accountId, setAccountId] = useState<string>("");
  const [currency, setCurrency] = useState("AOA");
  const [showNewEntity, setShowNewEntity] = useState(false);
  const [newEntityName, setNewEntityName] = useState("");
  const [newEntityType, setNewEntityType] = useState<"credor" | "devedor">("credor");
  const [newEntityCategoryId, setNewEntityCategoryId] = useState<string>("");
  const [creatingEntity, setCreatingEntity] = useState(false);
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryColor, setNewCategoryColor] = useState("#6366f1");
  const [creatingCategory, setCreatingCategory] = useState(false);

  const isEditing = !!transaction;

  useEffect(() => {
    if (open) {
      if (transaction) {
        // Convert DD/MM/YYYY to ISO for HTML date input
        setDate(toIsoDate(transaction.date) || "");
        setDescription(transaction.description || "");
        setAmount(transaction.amount?.toString() || "");
        setEntityId(transaction.entityId || "");
        setCategoryId(transaction.categoryId || "");
        setAccountId(transaction.accountId || "");
        setCurrency(transaction.currency || "AOA");
      } else {
        const today = new Date().toISOString().split('T')[0];
        setDate(today);
        setDescription("");
        setAmount("");
        setEntityId("");
        setCategoryId("");
        setAccountId(accounts[0]?.id || "");
        setCurrency("AOA");
      }
      setShowNewEntity(false);
      setNewEntityName("");
      setNewEntityType("credor");
      setNewEntityCategoryId("");
      setShowNewCategory(false);
      setNewCategoryName("");
      setNewCategoryColor("#6366f1");
    }
  }, [open, transaction, accounts]);

  const handleSave = () => {
    if (date && description.trim() && amount) {
      onSave({
        // Convert ISO date to DD/MM/YYYY for storage
        date: fromIsoDate(date),
        description: description.trim(),
        amount: parseFloat(amount),
        entityId: entityId || null,
        categoryId: categoryId || null,
        accountId: accountId || null,
        currency,
        originalDescription: transaction?.originalDescription || description.trim(),
      });
    }
  };

  const handleCreateEntity = async () => {
    if (!newEntityName.trim()) return;
    
    setCreatingEntity(true);
    try {
      const newEntity = await onCreateEntity({
        name: newEntityName.trim(),
        type: newEntityType,
        patterns: [],
        categoryId: newEntityCategoryId || null,
      });
      setEntityId(newEntity.id);
      setShowNewEntity(false);
      setNewEntityName("");
    } catch (error) {
      // Error handled in parent
    } finally {
      setCreatingEntity(false);
    }
  };
  
  const handleCancelNewEntity = () => {
    setShowNewEntity(false);
    setNewEntityName("");
    setNewEntityType("credor");
    setNewEntityCategoryId("");
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) return;
    
    setCreatingCategory(true);
    try {
      const newCategory = await onCreateCategory({
        name: newCategoryName.trim(),
        icon: "folder",
        color: newCategoryColor,
      });
      setCategoryId(newCategory.id);
      setShowNewCategory(false);
      setNewCategoryName("");
      setNewCategoryColor("#6366f1");
    } catch (error) {
      // Keep form visible on error so user can retry
      // Error toast is shown by the mutation's onError callback
    } finally {
      setCreatingCategory(false);
    }
  };
  
  const handleCancelNewCategory = () => {
    setShowNewCategory(false);
    setNewCategoryName("");
    setNewCategoryColor("#6366f1");
  };

  const currencyOptions = ["AOA", "USD", "EUR", "GBP", "CHF", "BRL", "ZAR", "CNY", "JPY"];
  
  const colorOptions = [
    { value: "#6366f1", label: "Índigo" },
    { value: "#10b981", label: "Esmeralda" },
    { value: "#f59e0b", label: "Âmbar" },
    { value: "#ef4444", label: "Vermelho" },
    { value: "#8b5cf6", label: "Violeta" },
    { value: "#3b82f6", label: "Azul" },
    { value: "#64748b", label: "Cinza" },
    { value: "#ec4899", label: "Rosa" },
    { value: "#71717a", label: "Zinco" },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Editar Movimento" : "Novo Movimento"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Atualize as informações do movimento"
              : "Crie um novo movimento manualmente"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="date">Data</Label>
              <Input
                id="date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                data-testid="input-transaction-date"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="amount">Valor</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Ex: -50.00"
                data-testid="input-transaction-amount"
              />
              <p className="text-xs text-muted-foreground">
                Use valor negativo para despesas
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descrição</Label>
            <Input
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Compras supermercado"
              data-testid="input-transaction-description"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Conta</Label>
              <Select value={accountId || "none"} onValueChange={(v) => setAccountId(v === "none" ? "" : v)}>
                <SelectTrigger data-testid="select-transaction-account">
                  <SelectValue placeholder="Selecione conta" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem conta</SelectItem>
                  {accounts.map((account) => (
                    <SelectItem key={account.id} value={account.id}>
                      {account.name} ({account.currency})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Moeda</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger data-testid="select-transaction-currency">
                  <SelectValue placeholder="Moeda" />
                </SelectTrigger>
                <SelectContent>
                  {currencyOptions.map((curr) => (
                    <SelectItem key={curr} value={curr}>
                      {curr}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Entidade</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={showNewEntity ? handleCancelNewEntity : () => setShowNewEntity(true)}
                data-testid="button-toggle-new-entity"
              >
                <UserPlus className="h-4 w-4 mr-1" />
                {showNewEntity ? "Cancelar" : "Nova"}
              </Button>
            </div>
            
            {showNewEntity ? (
              <div className="space-y-3 p-3 border rounded-md bg-muted/30">
                <div className="space-y-2">
                  <Label htmlFor="newEntityName">Nome da Entidade</Label>
                  <Input
                    id="newEntityName"
                    value={newEntityName}
                    onChange={(e) => setNewEntityName(e.target.value)}
                    placeholder="Ex: Supermercado X"
                    data-testid="input-new-entity-name"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Tipo</Label>
                    <Select value={newEntityType} onValueChange={(v: "credor" | "devedor") => setNewEntityType(v)}>
                      <SelectTrigger data-testid="select-new-entity-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="credor">Credor</SelectItem>
                        <SelectItem value="devedor">Devedor</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Categoria</Label>
                    <Select value={newEntityCategoryId || "none"} onValueChange={(v) => setNewEntityCategoryId(v === "none" ? "" : v)}>
                      <SelectTrigger data-testid="select-new-entity-category">
                        <SelectValue placeholder="Opcional" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Sem categoria</SelectItem>
                        {categories.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleCreateEntity}
                  disabled={!newEntityName.trim() || creatingEntity}
                  className="w-full"
                  data-testid="button-create-entity"
                >
                  {creatingEntity ? "A criar..." : "Criar Entidade"}
                </Button>
              </div>
            ) : (
              <Select 
                value={entityId || "none"} 
                onValueChange={(v) => {
                  const selectedEntityId = v === "none" ? "" : v;
                  setEntityId(selectedEntityId);
                  // Auto-assign entity's category if available
                  if (selectedEntityId) {
                    const selectedEntity = entities.find(e => e.id === selectedEntityId);
                    if (selectedEntity?.categoryId) {
                      setCategoryId(selectedEntity.categoryId);
                    }
                  }
                }}
              >
                <SelectTrigger data-testid="select-transaction-entity">
                  <SelectValue placeholder="Selecione entidade (opcional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem entidade</SelectItem>
                  {entities.map((entity) => (
                    <SelectItem key={entity.id} value={entity.id}>
                      <div className="flex items-center gap-2">
                        <span>{entity.name}</span>
                        <Badge variant="outline" className="text-xs">
                          {entity.type === "credor" ? "Credor" : "Devedor"}
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Categoria</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={showNewCategory ? handleCancelNewCategory : () => setShowNewCategory(true)}
                data-testid="button-toggle-new-category"
              >
                <FolderPlus className="h-4 w-4 mr-1" />
                {showNewCategory ? "Cancelar" : "Nova"}
              </Button>
            </div>
            
            {showNewCategory ? (
              <div className="space-y-3 p-3 border rounded-md bg-muted/30">
                <div className="space-y-2">
                  <Label htmlFor="newCategoryName">Nome da Categoria</Label>
                  <Input
                    id="newCategoryName"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Ex: Alimentação"
                    data-testid="input-new-category-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Cor</Label>
                  <Select value={newCategoryColor} onValueChange={setNewCategoryColor}>
                    <SelectTrigger data-testid="select-new-category-color">
                      <SelectValue>
                        <div className="flex items-center gap-2">
                          <div 
                            className="w-4 h-4 rounded-full" 
                            style={{ backgroundColor: newCategoryColor }}
                          />
                          {colorOptions.find(c => c.value === newCategoryColor)?.label}
                        </div>
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {colorOptions.map((color) => (
                        <SelectItem key={color.value} value={color.value}>
                          <div className="flex items-center gap-2">
                            <div 
                              className="w-4 h-4 rounded-full" 
                              style={{ backgroundColor: color.value }}
                            />
                            {color.label}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleCreateCategory}
                  disabled={!newCategoryName.trim() || creatingCategory}
                  className="w-full"
                  data-testid="button-create-category"
                >
                  {creatingCategory ? "A criar..." : "Criar Categoria"}
                </Button>
              </div>
            ) : (
              <Select value={categoryId || "none"} onValueChange={(v) => setCategoryId(v === "none" ? "" : v)}>
                <SelectTrigger data-testid="select-transaction-category">
                  <SelectValue placeholder="Selecione categoria (opcional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem categoria</SelectItem>
                  {categories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-3 h-3 rounded-full" 
                          style={{ backgroundColor: cat.color }}
                        />
                        {cat.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-transaction">
            Cancelar
          </Button>
          <Button
            onClick={handleSave}
            disabled={!date || !description.trim() || !amount || isPending}
            data-testid="button-save-transaction"
          >
            {isPending ? "A guardar..." : isEditing ? "Guardar Alterações" : "Criar Movimento"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const MONTHS_PT = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

function getTransactionDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  
  const isoMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    if (!isNaN(date.getTime())) return date;
  }

  const ptMatch = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (ptMatch) {
    const [, day, month, year] = ptMatch;
    const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    if (!isNaN(date.getTime())) return date;
  }

  const shortYearMatch = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2})$/);
  if (shortYearMatch) {
    const [, day, month, shortYear] = shortYearMatch;
    const year = parseInt(shortYear) + 2000;
    const date = new Date(year, parseInt(month) - 1, parseInt(day));
    if (!isNaN(date.getTime())) return date;
  }

  return null;
}

export default function Transactions() {
  const now = new Date();
  const searchString = useSearch();
  const searchParams = useMemo(() => new URLSearchParams(searchString), [searchString]);
  
  // Helper to parse year param safely
  const parseYearParam = (yearParam: string | null): number | "all" => {
    if (!yearParam || yearParam === "all") return "all";
    const parsed = parseInt(yearParam);
    return isNaN(parsed) ? "all" : parsed;
  };

  // Helper to parse month param safely
  const parseMonthParam = (monthParam: string | null): number | "all" => {
    if (!monthParam || monthParam === "all") return "all";
    const parsed = parseInt(monthParam);
    return isNaN(parsed) ? "all" : parsed;
  };
  
  // Initialize filters from URL params or defaults
  const [searchTerm, setSearchTerm] = useState("");
  const [filterEntity, setFilterEntity] = useState<string>("all");
  const [filterAccount, setFilterAccount] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>(() => searchParams.get("category") || "all");
  const [filterYear, setFilterYear] = useState<number | "all">(() => parseYearParam(searchParams.get("year")));
  const [filterMonth, setFilterMonth] = useState<number | "all">(() => parseMonthParam(searchParams.get("month")));
  const [filterCurrency, setFilterCurrency] = useState<string>(() => searchParams.get("currency") || "all");
  const [filterAmountFrom, setFilterAmountFrom] = useState<string>("");
  const [filterAmountTo, setFilterAmountTo] = useState<string>("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionWithEntity | null>(null);
  const { toast } = useToast();

  // Update filters when URL params change
  useEffect(() => {
    const categoryParam = searchParams.get("category");
    const yearParam = searchParams.get("year");
    const monthParam = searchParams.get("month");
    const currencyParam = searchParams.get("currency");
    
    // Reset all navigation-related filters when navigating
    setFilterCategory(categoryParam || "all");
    setFilterYear(parseYearParam(yearParam));
    setFilterMonth(parseMonthParam(monthParam));
    setFilterCurrency(currencyParam || "all");
  }, [searchParams]);

  const { data: transactions, isLoading: transactionsLoading } = useQuery<TransactionWithEntity[]>({
    queryKey: ["/api/transactions"],
  });

  const { data: entities } = useQuery<Entity[]>({
    queryKey: ["/api/entities"],
  });

  const { data: accounts } = useQuery<Account[]>({
    queryKey: ["/api/accounts"],
  });

  const { data: categories } = useQuery<Category[]>({
    queryKey: ["/api/categories"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest("POST", "/api/transactions", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/accounts/balances"] });
      setDialogOpen(false);
      setSelectedTransaction(null);
      toast({
        title: "Movimento criado",
        description: "O movimento foi criado com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Não foi possível criar o movimento.",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      return apiRequest("PATCH", `/api/transactions/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/accounts/balances"] });
      setDialogOpen(false);
      setSelectedTransaction(null);
      toast({
        title: "Movimento atualizado",
        description: "O movimento foi atualizado com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Não foi possível atualizar o movimento.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/transactions/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/accounts/balances"] });
      setDeleteDialogOpen(false);
      setSelectedTransaction(null);
      toast({
        title: "Movimento eliminado",
        description: "O movimento foi eliminado com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Não foi possível eliminar o movimento.",
        variant: "destructive",
      });
    },
  });

  const createEntityMutation = useMutation({
    mutationFn: async (data: InsertEntity) => {
      const response = await apiRequest("POST", "/api/entities", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/entities"] });
      toast({
        title: "Entidade criada",
        description: "A nova entidade foi criada com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Não foi possível criar a entidade.",
        variant: "destructive",
      });
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: async (data: InsertCategory) => {
      const response = await apiRequest("POST", "/api/categories", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/categories"] });
      toast({
        title: "Categoria criada",
        description: "A nova categoria foi criada com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Não foi possível criar a categoria.",
        variant: "destructive",
      });
    },
  });

  const handleCreate = () => {
    setSelectedTransaction(null);
    setDialogOpen(true);
  };

  const handleEdit = (transaction: TransactionWithEntity) => {
    setSelectedTransaction(transaction);
    setDialogOpen(true);
  };

  const handleDelete = (transaction: TransactionWithEntity) => {
    setSelectedTransaction(transaction);
    setDeleteDialogOpen(true);
  };

  const handleSave = (data: any) => {
    if (selectedTransaction) {
      updateMutation.mutate({ id: selectedTransaction.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleConfirmDelete = () => {
    if (selectedTransaction) {
      deleteMutation.mutate(selectedTransaction.id);
    }
  };

  const handleCreateEntity = async (data: InsertEntity): Promise<Entity> => {
    return createEntityMutation.mutateAsync(data);
  };

  const handleCreateCategory = async (data: InsertCategory): Promise<Category> => {
    return createCategoryMutation.mutateAsync(data);
  };

  // Generate years array from transactions
  const years = Array.from(
    new Set(
      transactions?.map((tx) => {
        const date = getTransactionDate(tx.date);
        return date ? date.getFullYear() : now.getFullYear();
      }) || [now.getFullYear()]
    )
  ).sort((a, b) => b - a);

  // Generate currencies array from transactions
  const currencies = Array.from(
    new Set(transactions?.map((tx) => tx.currency || "AOA") || ["AOA"])
  ).sort();

  const filteredTransactions = transactions?.filter((t) => {
    const matchesSearch =
      searchTerm === "" ||
      t.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesEntity =
      filterEntity === "all" ||
      (filterEntity === "unassigned" ? !t.entityId : t.entityId === filterEntity);
    const matchesAccount =
      filterAccount === "all" ||
      (filterAccount === "unassigned" ? !t.accountId : t.accountId === filterAccount);
    const matchesCategory =
      filterCategory === "all" ||
      (filterCategory === "unassigned" ? !t.categoryId : t.categoryId === filterCategory);
    const matchesCurrency =
      filterCurrency === "all" ||
      (t.currency || "AOA") === filterCurrency;
    
    // Date filters
    let matchesYear = true;
    let matchesMonth = true;
    if (filterYear !== "all" || filterMonth !== "all") {
      const date = getTransactionDate(t.date);
      if (date) {
        if (filterYear !== "all") {
          matchesYear = date.getFullYear() === filterYear;
        }
        if (filterMonth !== "all") {
          matchesMonth = date.getMonth() + 1 === filterMonth;
        }
      } else {
        matchesYear = false;
        matchesMonth = false;
      }
    }
    
    // Amount range filter
    let matchesAmount = true;
    const amountFrom = filterAmountFrom ? parseFloat(filterAmountFrom) : null;
    const amountTo = filterAmountTo ? parseFloat(filterAmountTo) : null;
    if (amountFrom !== null && !isNaN(amountFrom)) {
      matchesAmount = matchesAmount && t.amount >= amountFrom;
    }
    if (amountTo !== null && !isNaN(amountTo)) {
      matchesAmount = matchesAmount && t.amount <= amountTo;
    }
    
    return matchesSearch && matchesEntity && matchesAccount && matchesCategory && matchesCurrency && matchesYear && matchesMonth && matchesAmount;
  });

  // Calculate summary by currency for filtered transactions
  const filteredSummary = filteredTransactions?.reduce((acc, tx) => {
    const currency = tx.currency || "AOA";
    if (!acc[currency]) {
      acc[currency] = { income: 0, expenses: 0, count: 0 };
    }
    if (tx.amount > 0) {
      acc[currency].income += tx.amount;
    } else {
      acc[currency].expenses += tx.amount;
    }
    acc[currency].count += 1;
    return acc;
  }, {} as Record<string, { income: number; expenses: number; count: number }>);

  const summaryByCurrency = Object.entries(filteredSummary || {}).map(([currency, data]) => ({
    currency,
    ...data,
    balance: data.income + data.expenses,
  })).sort((a, b) => a.currency.localeCompare(b.currency));

  return (
    <div className="p-2 md:p-4 space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-semibold" data-testid="text-page-title">Movimentos</h1>
          <p className="text-muted-foreground mt-1">
            Visualize e gerencie todos os movimentos bancários
          </p>
        </div>
        <Button onClick={handleCreate} data-testid="button-new-transaction">
          <Plus className="h-4 w-4 mr-2" />
          Novo Movimento
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap space-y-0">
          <CardTitle className="text-lg font-medium">Lista de Movimentos</CardTitle>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Pesquisar..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 w-[200px]"
                data-testid="input-search"
              />
            </div>
            <Select value={filterEntity} onValueChange={setFilterEntity}>
              <SelectTrigger className="w-[180px]" data-testid="select-filter-entity">
                <Users className="h-4 w-4 mr-2 text-muted-foreground" />
                <SelectValue placeholder="Filtrar entidade" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas Entidades</SelectItem>
                <SelectItem value="unassigned">Sem Entidade</SelectItem>
                {entities?.map((entity) => (
                  <SelectItem key={entity.id} value={entity.id}>
                    {entity.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterAccount} onValueChange={setFilterAccount}>
              <SelectTrigger className="w-[180px]" data-testid="select-filter-account">
                <Building className="h-4 w-4 mr-2 text-muted-foreground" />
                <SelectValue placeholder="Filtrar conta" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas Contas</SelectItem>
                <SelectItem value="unassigned">Sem Conta</SelectItem>
                {accounts?.map((account) => (
                  <SelectItem key={account.id} value={account.id}>
                    {account.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="w-[180px]" data-testid="select-filter-category">
                <Folder className="h-4 w-4 mr-2 text-muted-foreground" />
                <SelectValue placeholder="Filtrar categoria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas Categorias</SelectItem>
                <SelectItem value="unassigned">Sem Categoria</SelectItem>
                {categories?.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterYear.toString()} onValueChange={(v) => setFilterYear(v === "all" ? "all" : parseInt(v))}>
              <SelectTrigger className="w-[120px]" data-testid="select-filter-year">
                <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
                <SelectValue placeholder="Ano" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos Anos</SelectItem>
                {years.map((y) => (
                  <SelectItem key={y} value={y.toString()}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterMonth.toString()} onValueChange={(v) => setFilterMonth(v === "all" ? "all" : parseInt(v))}>
              <SelectTrigger className="w-[140px]" data-testid="select-filter-month">
                <SelectValue placeholder="Mês" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos Meses</SelectItem>
                {MONTHS_PT.map((name, idx) => (
                  <SelectItem key={idx} value={(idx + 1).toString()}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterCurrency} onValueChange={setFilterCurrency}>
              <SelectTrigger className="w-[100px]" data-testid="select-filter-currency">
                <SelectValue placeholder="Moeda" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {currencies.map((currency) => (
                  <SelectItem key={currency} value={currency}>
                    {currency}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1">
              <span className="text-sm text-muted-foreground whitespace-nowrap">Valor:</span>
              <Input
                type="number"
                placeholder="De"
                value={filterAmountFrom}
                onChange={(e) => setFilterAmountFrom(e.target.value)}
                className="w-[100px] tabular-nums"
                data-testid="input-filter-amount-from"
              />
              <span className="text-muted-foreground">—</span>
              <Input
                type="number"
                placeholder="A"
                value={filterAmountTo}
                onChange={(e) => setFilterAmountTo(e.target.value)}
                className="w-[100px] tabular-nums"
                data-testid="input-filter-amount-to"
              />
            </div>
          </div>
        </CardHeader>
        
        {/* Summary section */}
        {filteredTransactions && filteredTransactions.length > 0 && (
          <div className="px-6 py-3 border-t border-b bg-muted/30">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Movimentos visualizados:</span>
                <span className="font-semibold tabular-nums" data-testid="text-transaction-count">
                  {filteredTransactions.length}
                </span>
              </div>
              <div className="flex items-center gap-6 flex-wrap">
                {summaryByCurrency.map((summary) => (
                  <div key={summary.currency} className="flex items-center gap-3 text-sm">
                    <Badge variant="outline" className="font-mono">
                      {summary.currency}
                    </Badge>
                    <span className="text-emerald-600 dark:text-emerald-400 tabular-nums" data-testid={`text-income-${summary.currency}`}>
                      +{formatCurrency(summary.income, summary.currency)}
                    </span>
                    <span className="text-red-600 dark:text-red-400 tabular-nums" data-testid={`text-expenses-${summary.currency}`}>
                      {formatCurrency(summary.expenses, summary.currency)}
                    </span>
                    <span className={`font-semibold tabular-nums ${summary.balance >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`} data-testid={`text-balance-${summary.currency}`}>
                      = {formatCurrency(summary.balance, summary.currency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        
        <CardContent>
          {transactionsLoading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !filteredTransactions || filteredTransactions.length === 0 ? (
            <div className="text-center py-12">
              <ArrowRightLeft className="h-12 w-12 mx-auto text-muted-foreground mb-4 opacity-50" />
              <p className="text-muted-foreground mb-4">
                {searchTerm || filterEntity !== "all" || filterAccount !== "all" || filterCategory !== "all" || filterYear !== "all" || filterMonth !== "all" || filterCurrency !== "all" || filterAmountFrom || filterAmountTo
                  ? "Nenhum movimento encontrado com os filtros aplicados"
                  : "Ainda não há movimentos."}
              </p>
              {!searchTerm && filterEntity === "all" && filterAccount === "all" && filterCategory === "all" && filterYear === "all" && filterMonth === "all" && filterCurrency === "all" && !filterAmountFrom && !filterAmountTo && (
                <Button onClick={handleCreate}>
                  <Plus className="h-4 w-4 mr-2" />
                  Criar Movimento
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[100px]">Data</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead className="w-[140px]">Entidade</TableHead>
                    <TableHead className="w-[120px]">Categoria</TableHead>
                    <TableHead className="w-[120px]">Conta</TableHead>
                    <TableHead className="w-[70px] text-center">Moeda</TableHead>
                    <TableHead className="w-[120px] text-right">Valor</TableHead>
                    <TableHead className="w-[80px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTransactions.map((transaction) => (
                    <TransactionRow
                      key={transaction.id}
                      transaction={transaction}
                      accounts={accounts || []}
                      onEdit={handleEdit}
                      onDelete={handleDelete}
                    />
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <TransactionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        transaction={selectedTransaction}
        entities={entities || []}
        accounts={accounts || []}
        categories={categories || []}
        onSave={handleSave}
        onCreateEntity={handleCreateEntity}
        onCreateCategory={handleCreateCategory}
        isPending={createMutation.isPending || updateMutation.isPending}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar Movimento</AlertDialogTitle>
            <AlertDialogDescription>
              Tem a certeza que deseja eliminar este movimento? Esta ação não pode ser desfeita.
              <div className="mt-3 p-3 rounded-md bg-muted/50">
                <p className="text-sm font-medium">{selectedTransaction?.description}</p>
                <p className={`text-sm font-semibold tabular-nums mt-1 ${
                  selectedTransaction && selectedTransaction.amount > 0
                    ? "text-green-600 dark:text-green-400"
                    : "text-red-600 dark:text-red-400"
                }`}>
                  {selectedTransaction && formatCurrency(selectedTransaction.amount, selectedTransaction.currency || "AOA")}
                </p>
              </div>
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
