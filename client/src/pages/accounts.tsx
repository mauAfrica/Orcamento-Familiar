import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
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
  Building,
  Wallet,
  Plus,
  Pencil,
  Trash2,
  Search,
  Banknote,
  RefreshCcw,
} from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Account, InsertAccount } from "@shared/schema";

const accountTypeOptions = [
  { value: "bancário", label: "Bancário", Icon: Building },
  { value: "numerário", label: "Numerário (Caixa)", Icon: Banknote },
];

const currencyOptions = ["AOA", "USD", "EUR", "GBP", "CHF", "BRL", "ZAR", "CNY", "JPY"];

function formatCurrency(amount: number, currency: string = "AOA") {
  return new Intl.NumberFormat("pt-AO", {
    style: "currency",
    currency: currency,
  }).format(amount);
}

function AccountCard({
  account,
  calculatedBalance,
  onEdit,
  onDelete,
}: {
  account: Account;
  calculatedBalance?: number;
  onEdit: (account: Account) => void;
  onDelete: (account: Account) => void;
}) {
  const IconComponent = account.type === "bancário" ? Building : Banknote;
  const displayBalance = calculatedBalance !== undefined ? calculatedBalance : account.balance;

  return (
    <Card className="hover-elevate" data-testid={`card-account-${account.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 shrink-0">
              <IconComponent className="h-5 w-5 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-medium truncate" data-testid={`text-account-name-${account.id}`}>
                  {account.name}
                </span>
                <Badge variant="secondary" className="shrink-0">
                  {account.type === "bancário" ? "Banco" : "Caixa"}
                </Badge>
                <Badge variant="outline" className="shrink-0">
                  {account.currency}
                </Badge>
              </div>
              {account.description && (
                <p className="text-sm text-muted-foreground mt-1 truncate">
                  {account.description}
                </p>
              )}
              <p className={`text-lg font-semibold tabular-nums mt-2 ${displayBalance < 0 ? "text-destructive" : ""}`} data-testid={`text-account-balance-${account.id}`}>
                {formatCurrency(displayBalance, account.currency)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(account)}
              data-testid={`button-edit-account-${account.id}`}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDelete(account)}
              className="text-destructive hover:text-destructive"
              data-testid={`button-delete-account-${account.id}`}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function AccountDialog({
  open,
  onOpenChange,
  account,
  onSave,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account?: Account | null;
  onSave: (data: InsertAccount) => void;
  isPending: boolean;
}) {
  const [name, setName] = useState(account?.name || "");
  const [type, setType] = useState<string>(account?.type || "bancário");
  const [currency, setCurrency] = useState(account?.currency || "AOA");
  const [description, setDescription] = useState(account?.description || "");
  const [initialBalance, setInitialBalance] = useState(account?.initialBalance?.toString() || "0");

  const isEditing = !!account;

  useEffect(() => {
    if (open) {
      setName(account?.name || "");
      setType(account?.type || "bancário");
      setCurrency(account?.currency || "AOA");
      setDescription(account?.description || "");
      setInitialBalance(account?.initialBalance?.toString() || "0");
    }
  }, [open, account]);

  const resetForm = () => {
    setName("");
    setType("bancário");
    setCurrency("AOA");
    setDescription("");
    setInitialBalance("0");
  };

  const handleSave = () => {
    if (name.trim()) {
      onSave({
        name: name.trim(),
        type: type as "bancário" | "numerário",
        currency,
        description: description.trim() || null,
        initialBalance: parseFloat(initialBalance) || 0,
        balance: parseFloat(initialBalance) || 0,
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
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Editar Conta" : "Nova Conta"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Atualize as informações da conta"
              : "Crie uma nova conta para registar movimentos"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nome</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Conta Corrente CGD"
              data-testid="input-account-name"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger data-testid="select-account-type">
                  <SelectValue placeholder="Selecione o tipo" />
                </SelectTrigger>
                <SelectContent>
                  {accountTypeOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      <div className="flex items-center gap-2">
                        <opt.Icon className="h-4 w-4" />
                        {opt.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Moeda</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger data-testid="select-account-currency">
                  <SelectValue placeholder="Selecione a moeda" />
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
            <Label htmlFor="initialBalance">Saldo Inicial</Label>
            <Input
              id="initialBalance"
              type="number"
              step="0.01"
              value={initialBalance}
              onChange={(e) => setInitialBalance(e.target.value)}
              placeholder="0.00"
              data-testid="input-account-initial-balance"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descrição (opcional)</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Conta principal para despesas familiares"
              rows={2}
              data-testid="input-account-description"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-account">
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={!name.trim() || isPending} data-testid="button-save-account">
            {isPending ? "A guardar..." : isEditing ? "Guardar Alterações" : "Criar Conta"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Accounts() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const { toast } = useToast();

  const { data: accounts, isLoading } = useQuery<Account[]>({
    queryKey: ["/api/accounts"],
  });

  const { data: balances } = useQuery<Record<string, number>>({
    queryKey: ["/api/accounts/balances"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertAccount) => {
      return apiRequest("POST", "/api/accounts", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/accounts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/accounts/balances"] });
      setDialogOpen(false);
      setSelectedAccount(null);
      toast({
        title: "Conta criada",
        description: "A conta foi criada com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Não foi possível criar a conta.",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: InsertAccount }) => {
      return apiRequest("PATCH", `/api/accounts/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/accounts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/accounts/balances"] });
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      setDialogOpen(false);
      setSelectedAccount(null);
      toast({
        title: "Conta atualizada",
        description: "A conta foi atualizada com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Não foi possível atualizar a conta.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/accounts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/accounts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/accounts/balances"] });
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      setDeleteDialogOpen(false);
      setSelectedAccount(null);
      toast({
        title: "Conta eliminada",
        description: "A conta foi eliminada com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Não foi possível eliminar a conta.",
        variant: "destructive",
      });
    },
  });

  const [isRecalculating, setIsRecalculating] = useState(false);

  const handleRecalculateBalances = async () => {
    setIsRecalculating(true);
    try {
      const response = await apiRequest("POST", "/api/accounts/recalculate");
      const result = await response.json();
      
      await queryClient.invalidateQueries({ queryKey: ["/api/accounts"] });
      await queryClient.invalidateQueries({ queryKey: ["/api/accounts/balances"] });
      
      toast({
        title: "Saldos recalculados",
        description: result.message || `${result.updated} contas atualizadas.`,
      });
    } catch (error) {
      toast({
        title: "Erro",
        description: "Não foi possível recalcular os saldos.",
        variant: "destructive",
      });
    } finally {
      setIsRecalculating(false);
    }
  };

  const handleCreate = () => {
    setSelectedAccount(null);
    setDialogOpen(true);
  };

  const handleEdit = (account: Account) => {
    setSelectedAccount(account);
    setDialogOpen(true);
  };

  const handleDelete = (account: Account) => {
    setSelectedAccount(account);
    setDeleteDialogOpen(true);
  };

  const handleSave = (data: InsertAccount) => {
    if (selectedAccount) {
      updateMutation.mutate({ id: selectedAccount.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleConfirmDelete = () => {
    if (selectedAccount) {
      deleteMutation.mutate(selectedAccount.id);
    }
  };

  const filteredAccounts = accounts?.filter((a) =>
    a.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Group balances by currency
  const balancesByCurrency = accounts?.reduce((acc, account) => {
    const calculatedBalance = balances?.[account.id] ?? account.balance;
    const currency = account.currency || "AOA";
    if (!acc[currency]) {
      acc[currency] = 0;
    }
    acc[currency] += calculatedBalance;
    return acc;
  }, {} as Record<string, number>) || {};

  const currenciesWithBalances = Object.entries(balancesByCurrency);

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-semibold" data-testid="text-page-title">
            Contas
          </h1>
          <p className="text-muted-foreground mt-1">
            Gerencie as suas contas bancárias e de caixa
          </p>
        </div>
        <Button onClick={handleCreate} data-testid="button-new-account">
          <Plus className="h-4 w-4 mr-2" />
          Nova Conta
        </Button>
      </div>

      {accounts && accounts.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-6 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10">
                    <Wallet className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Saldos Totais</p>
                  </div>
                </div>
                <div className="flex items-center gap-4 flex-wrap">
                  {currenciesWithBalances.map(([currency, balance]) => (
                    <div key={currency} className="text-center" data-testid={`text-total-balance-${currency}`}>
                      <p className={`text-xl font-bold tabular-nums ${balance < 0 ? "text-destructive" : ""}`}>
                        {formatCurrency(balance, currency)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRecalculateBalances}
                  disabled={isRecalculating}
                  data-testid="button-recalculate-balances"
                >
                  <RefreshCcw className={`h-4 w-4 mr-2 ${isRecalculating ? "animate-spin" : ""}`} />
                  {isRecalculating ? "A calcular..." : "Recalcular Saldos"}
                </Button>
                <div className="text-sm text-muted-foreground">
                  {accounts.length} {accounts.length === 1 ? "conta" : "contas"}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="relative max-w-sm">
        <Input
          placeholder="Pesquisar contas..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-9"
          data-testid="input-search-accounts"
        />
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : filteredAccounts && filteredAccounts.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredAccounts.map((account) => (
            <AccountCard
              key={account.id}
              account={account}
              calculatedBalance={balances?.[account.id]}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Wallet className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="font-medium mb-1">
              {searchTerm ? "Nenhuma conta encontrada" : "Sem contas"}
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              {searchTerm
                ? "Tente ajustar os termos de pesquisa"
                : "Crie a sua primeira conta para registar movimentos"}
            </p>
            {!searchTerm && (
              <Button onClick={handleCreate}>
                <Plus className="h-4 w-4 mr-2" />
                Criar Conta
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <AccountDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        account={selectedAccount}
        onSave={handleSave}
        isPending={createMutation.isPending || updateMutation.isPending}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar Conta</AlertDialogTitle>
            <AlertDialogDescription>
              Tem a certeza que deseja eliminar a conta "{selectedAccount?.name}"? Esta ação
              não pode ser desfeita. Os movimentos associados perderão esta
              associação.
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
