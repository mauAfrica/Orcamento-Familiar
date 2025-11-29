import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
  Users,
  Plus,
  Pencil,
  Trash2,
  X,
  Tag,
  Folder,
  Home,
  Utensils,
  Car,
  HeartPulse,
  Gamepad2,
  GraduationCap,
  Wrench,
  ShoppingBag,
  RefreshCw,
} from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { EntityWithCategory, InsertEntity, EntityType, Category } from "@shared/schema";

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

function EntityCard({
  entity,
  onEdit,
  onDelete,
}: {
  entity: EntityWithCategory;
  onEdit: (entity: EntityWithCategory) => void;
  onDelete: (entity: EntityWithCategory) => void;
}) {
  const CategoryIcon = entity.category ? iconMap[entity.category.icon] || Folder : null;

  return (
    <Card className="hover-elevate" data-testid={`card-entity-${entity.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <h3 className="font-medium truncate" data-testid={`text-entity-name-${entity.id}`}>
                {entity.name}
              </h3>
              <Badge variant={entity.type === "credor" ? "default" : "secondary"}>
                {entity.type === "credor" ? "Credor" : "Devedor"}
              </Badge>
              {entity.category && CategoryIcon && (
                <Badge
                  variant="outline"
                  className="gap-1"
                  style={{
                    borderColor: entity.category.color,
                    color: entity.category.color,
                  }}
                >
                  <CategoryIcon className="h-3 w-3" />
                  {entity.category.name}
                </Badge>
              )}
            </div>
            {entity.patterns && entity.patterns.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {entity.patterns.map((pattern, index) => (
                  <Badge key={index} variant="outline" className="text-xs font-normal">
                    <Tag className="h-3 w-3 mr-1" />
                    {pattern}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Sem padrões de reconhecimento</p>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(entity)}
              data-testid={`button-edit-entity-${entity.id}`}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDelete(entity)}
              className="text-destructive hover:text-destructive"
              data-testid={`button-delete-entity-${entity.id}`}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function EntityDialog({
  open,
  onOpenChange,
  entity,
  categories,
  onSave,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entity?: EntityWithCategory | null;
  categories: Category[];
  onSave: (data: InsertEntity) => void;
  isPending: boolean;
}) {
  const [name, setName] = useState(entity?.name || "");
  const [type, setType] = useState<EntityType>(entity?.type || "credor");
  const [patterns, setPatterns] = useState<string[]>(entity?.patterns || []);
  const [patternInput, setPatternInput] = useState("");
  const [categoryId, setCategoryId] = useState<string | undefined>(entity?.categoryId || undefined);

  const isEditing = !!entity;

  useEffect(() => {
    if (open) {
      setName(entity?.name || "");
      setType(entity?.type || "credor");
      setPatterns(entity?.patterns || []);
      setPatternInput("");
      setCategoryId(entity?.categoryId || undefined);
    }
  }, [open, entity]);

  const resetForm = () => {
    setName("");
    setType("credor");
    setPatterns([]);
    setPatternInput("");
    setCategoryId(undefined);
  };

  const handleAddPattern = () => {
    if (patternInput.trim() && !patterns.includes(patternInput.trim())) {
      setPatterns([...patterns, patternInput.trim()]);
      setPatternInput("");
    }
  };

  const handleRemovePattern = (pattern: string) => {
    setPatterns(patterns.filter((p) => p !== pattern));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddPattern();
    }
  };

  const handleSave = () => {
    if (name.trim()) {
      onSave({
        name: name.trim(),
        type,
        patterns,
        categoryId: categoryId || null,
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
          <DialogTitle>{isEditing ? "Editar Entidade" : "Nova Entidade"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Atualize as informações da entidade"
              : "Crie uma nova entidade para associar aos movimentos"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nome</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Supermercado Continente"
              data-testid="input-entity-name"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="type">Tipo</Label>
              <Select value={type} onValueChange={(v) => setType(v as EntityType)}>
                <SelectTrigger data-testid="select-entity-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="credor">Credor</SelectItem>
                  <SelectItem value="devedor">Devedor</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="category">Categoria</Label>
              <Select
                value={categoryId || "none"}
                onValueChange={(v) => setCategoryId(v === "none" ? undefined : v)}
              >
                <SelectTrigger data-testid="select-entity-category">
                  <SelectValue placeholder="Selecionar..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem categoria</SelectItem>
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
          </div>

          <div className="space-y-2">
            <Label htmlFor="patterns">Padrões de Reconhecimento</Label>
            <p className="text-xs text-muted-foreground mb-2">
              Adicione padrões de texto que aparecem nas descrições dos movimentos para identificar
              automaticamente esta entidade.
            </p>
            <div className="flex gap-2">
              <Input
                id="patterns"
                value={patternInput}
                onChange={(e) => setPatternInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ex: CONTINENTE"
                data-testid="input-pattern"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={handleAddPattern}
                data-testid="button-add-pattern"
              >
                Adicionar
              </Button>
            </div>
            {patterns.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {patterns.map((pattern, index) => (
                  <Badge key={index} variant="secondary" className="pr-1">
                    {pattern}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-4 w-4 ml-1 hover:bg-transparent"
                      onClick={() => handleRemovePattern(pattern)}
                      data-testid={`button-remove-pattern-${index}`}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-entity">
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={!name.trim() || isPending} data-testid="button-save-entity">
            {isPending ? "A guardar..." : isEditing ? "Guardar Alterações" : "Criar Entidade"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Entities() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState<EntityWithCategory | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const { toast } = useToast();

  const { data: entities, isLoading } = useQuery<EntityWithCategory[]>({
    queryKey: ["/api/entities"],
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ["/api/categories"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertEntity) => {
      return apiRequest("POST", "/api/entities", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/entities"] });
      setDialogOpen(false);
      setSelectedEntity(null);
      toast({
        title: "Entidade criada",
        description: "A entidade foi criada com sucesso.",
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

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: InsertEntity }) => {
      return apiRequest("PATCH", `/api/entities/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/entities"] });
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      setDialogOpen(false);
      setSelectedEntity(null);
      toast({
        title: "Entidade atualizada",
        description: "A entidade foi atualizada com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Não foi possível atualizar a entidade.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/entities/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/entities"] });
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      setDeleteDialogOpen(false);
      setSelectedEntity(null);
      toast({
        title: "Entidade eliminada",
        description: "A entidade foi eliminada com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Não foi possível eliminar a entidade.",
        variant: "destructive",
      });
    },
  });

  const recognizeMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/entities/recognize");
      return response.json();
    },
    onSuccess: (data: { recognized: number; total: number; message: string }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      toast({
        title: "Reconhecimento concluído",
        description: data.message,
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Não foi possível executar o reconhecimento automático.",
        variant: "destructive",
      });
    },
  });

  const handleCreate = () => {
    setSelectedEntity(null);
    setDialogOpen(true);
  };

  const handleEdit = (entity: EntityWithCategory) => {
    setSelectedEntity(entity);
    setDialogOpen(true);
  };

  const handleDelete = (entity: EntityWithCategory) => {
    setSelectedEntity(entity);
    setDeleteDialogOpen(true);
  };

  const handleSave = (data: InsertEntity) => {
    if (selectedEntity) {
      updateMutation.mutate({ id: selectedEntity.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleConfirmDelete = () => {
    if (selectedEntity) {
      deleteMutation.mutate(selectedEntity.id);
    }
  };

  const filteredEntities = entities?.filter((e) =>
    e.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-semibold" data-testid="text-page-title">
            Entidades
          </h1>
          <p className="text-muted-foreground mt-1">
            Gerencie credores e devedores com padrões de reconhecimento automático
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => recognizeMutation.mutate()}
            disabled={recognizeMutation.isPending}
            data-testid="button-recognize-entities"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${recognizeMutation.isPending ? "animate-spin" : ""}`} />
            {recognizeMutation.isPending ? "A reconhecer..." : "Reconhecer Entidades"}
          </Button>
          <Button onClick={handleCreate} data-testid="button-new-entity">
            <Plus className="h-4 w-4 mr-2" />
            Nova Entidade
          </Button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Input
          placeholder="Pesquisar entidades..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-9"
          data-testid="input-search-entities"
        />
        <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : filteredEntities && filteredEntities.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredEntities.map((entity) => (
            <EntityCard
              key={entity.id}
              entity={entity}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Users className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="font-medium mb-1">
              {searchTerm ? "Nenhuma entidade encontrada" : "Sem entidades"}
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              {searchTerm
                ? "Tente ajustar os termos de pesquisa"
                : "Crie a sua primeira entidade para começar"}
            </p>
            {!searchTerm && (
              <Button onClick={handleCreate}>
                <Plus className="h-4 w-4 mr-2" />
                Criar Entidade
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <EntityDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        entity={selectedEntity}
        categories={categories}
        onSave={handleSave}
        isPending={createMutation.isPending || updateMutation.isPending}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar Entidade</AlertDialogTitle>
            <AlertDialogDescription>
              Tem a certeza que deseja eliminar a entidade "{selectedEntity?.name}"? Esta ação não
              pode ser desfeita. Os movimentos associados perderão esta associação.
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
