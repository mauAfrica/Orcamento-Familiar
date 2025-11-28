import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, Users, ArrowRightLeft, Plus } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { TransactionWithEntity, Entity } from "@shared/schema";

function TransactionRow({
  transaction,
  onAssign,
}: {
  transaction: TransactionWithEntity;
  onAssign: (transaction: TransactionWithEntity) => void;
}) {
  const isPositive = transaction.amount > 0;

  return (
    <TableRow className="hover-elevate">
      <TableCell className="font-medium whitespace-nowrap" data-testid={`text-date-${transaction.id}`}>
        {formatDate(transaction.date)}
      </TableCell>
      <TableCell className="max-w-[300px] truncate" data-testid={`text-description-${transaction.id}`}>
        {transaction.description}
      </TableCell>
      <TableCell data-testid={`text-entity-${transaction.id}`}>
        {transaction.entity ? (
          <Badge variant={transaction.entity.type === "credor" ? "default" : "secondary"}>
            {transaction.entity.name}
          </Badge>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onAssign(transaction)}
            className="text-muted-foreground"
            data-testid={`button-assign-${transaction.id}`}
          >
            <Plus className="h-3 w-3 mr-1" />
            Associar
          </Button>
        )}
      </TableCell>
      <TableCell
        className={`text-right font-semibold tabular-nums whitespace-nowrap ${
          isPositive
            ? "text-green-600 dark:text-green-400"
            : "text-red-600 dark:text-red-400"
        }`}
        data-testid={`text-amount-${transaction.id}`}
      >
        {formatCurrency(transaction.amount)}
      </TableCell>
    </TableRow>
  );
}

function AssignEntityDialog({
  open,
  onOpenChange,
  transaction,
  entities,
  onAssign,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction: TransactionWithEntity | null;
  entities: Entity[];
  onAssign: (entityId: string) => void;
  isPending: boolean;
}) {
  const [selectedEntityId, setSelectedEntityId] = useState<string>("");

  const handleAssign = () => {
    if (selectedEntityId) {
      onAssign(selectedEntityId);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Associar Entidade</DialogTitle>
          <DialogDescription>
            Selecione a entidade para associar a este movimento
          </DialogDescription>
        </DialogHeader>

        {transaction && (
          <div className="space-y-4">
            <div className="p-4 rounded-md bg-muted/50">
              <p className="text-sm text-muted-foreground mb-1">Descrição</p>
              <p className="font-medium">{transaction.description}</p>
              <p className="text-sm text-muted-foreground mt-2 mb-1">Valor</p>
              <p
                className={`font-semibold tabular-nums ${
                  transaction.amount > 0
                    ? "text-green-600 dark:text-green-400"
                    : "text-red-600 dark:text-red-400"
                }`}
              >
                {formatCurrency(transaction.amount)}
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Entidade</label>
              <Select value={selectedEntityId} onValueChange={setSelectedEntityId}>
                <SelectTrigger data-testid="select-entity">
                  <SelectValue placeholder="Selecione uma entidade" />
                </SelectTrigger>
                <SelectContent>
                  {entities.map((entity) => (
                    <SelectItem key={entity.id} value={entity.id} data-testid={`select-entity-option-${entity.id}`}>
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
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-assign">
            Cancelar
          </Button>
          <Button
            onClick={handleAssign}
            disabled={!selectedEntityId || isPending}
            data-testid="button-confirm-assign"
          >
            {isPending ? "A associar..." : "Associar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Transactions() {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterEntity, setFilterEntity] = useState<string>("all");
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionWithEntity | null>(null);
  const { toast } = useToast();

  const { data: transactions, isLoading: transactionsLoading } = useQuery<TransactionWithEntity[]>({
    queryKey: ["/api/transactions"],
  });

  const { data: entities } = useQuery<Entity[]>({
    queryKey: ["/api/entities"],
  });

  const assignMutation = useMutation({
    mutationFn: async ({ transactionId, entityId }: { transactionId: string; entityId: string }) => {
      return apiRequest("PATCH", `/api/transactions/${transactionId}/assign`, { entityId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      setAssignDialogOpen(false);
      setSelectedTransaction(null);
      toast({
        title: "Entidade associada",
        description: "O movimento foi associado à entidade com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Não foi possível associar a entidade ao movimento.",
        variant: "destructive",
      });
    },
  });

  const handleAssign = (transaction: TransactionWithEntity) => {
    setSelectedTransaction(transaction);
    setAssignDialogOpen(true);
  };

  const handleConfirmAssign = (entityId: string) => {
    if (selectedTransaction) {
      assignMutation.mutate({
        transactionId: selectedTransaction.id,
        entityId,
      });
    }
  };

  const filteredTransactions = transactions?.filter((t) => {
    const matchesSearch =
      searchTerm === "" ||
      t.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesEntity =
      filterEntity === "all" ||
      (filterEntity === "unassigned" ? !t.entityId : t.entityId === filterEntity);
    return matchesSearch && matchesEntity;
  });

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-semibold" data-testid="text-page-title">Movimentos</h1>
        <p className="text-muted-foreground mt-1">
          Visualize e gerencie todos os movimentos bancários
        </p>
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
                <SelectItem value="all">Todas</SelectItem>
                <SelectItem value="unassigned">Não associados</SelectItem>
                {entities?.map((entity) => (
                  <SelectItem key={entity.id} value={entity.id}>
                    {entity.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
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
              <p className="text-muted-foreground">
                {searchTerm || filterEntity !== "all"
                  ? "Nenhum movimento encontrado com os filtros aplicados"
                  : "Ainda não há movimentos. Carregue um ficheiro CSV para começar."}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[120px]">Data</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead className="w-[180px]">Entidade</TableHead>
                  <TableHead className="w-[140px] text-right">Valor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTransactions.map((transaction) => (
                  <TransactionRow
                    key={transaction.id}
                    transaction={transaction}
                    onAssign={handleAssign}
                  />
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <AssignEntityDialog
        open={assignDialogOpen}
        onOpenChange={setAssignDialogOpen}
        transaction={selectedTransaction}
        entities={entities || []}
        onAssign={handleConfirmAssign}
        isPending={assignMutation.isPending}
      />
    </div>
  );
}
