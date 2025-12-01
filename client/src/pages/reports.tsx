import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  FileSpreadsheet,
  FileText,
  Download,
  Calendar,
  Filter,
  Folder,
  Home,
  Utensils,
  Car,
  HeartPulse,
  Gamepad2,
  GraduationCap,
  Wrench,
  ShoppingBag,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { TransactionWithEntity, Category, BudgetWithDetails, Account, Entity } from "@shared/schema";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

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

function formatCurrency(value: number, currency: string = "AOA"): string {
  return new Intl.NumberFormat("pt-AO", {
    style: "currency",
    currency: currency,
  }).format(value);
}

function formatDate(dateStr: string): string {
  if (!dateStr) return "";

  const parseDate = (s: string): Date | null => {
    let date = new Date(s);
    if (!isNaN(date.getTime())) return date;

    const ptMatch = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (ptMatch) {
      const [, day, month, year] = ptMatch;
      date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      if (!isNaN(date.getTime())) return date;
    }

    return null;
  };

  const date = parseDate(dateStr);
  if (!date) return dateStr;

  return date.toLocaleDateString("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function getTransactionDate(dateStr: string): Date | null {
  let date = new Date(dateStr);
  if (!isNaN(date.getTime())) return date;

  const ptMatch = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (ptMatch) {
    const [, day, month, year] = ptMatch;
    date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    if (!isNaN(date.getTime())) return date;
  }

  const shortYearMatch = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2})$/);
  if (shortYearMatch) {
    const [, day, month, shortYear] = shortYearMatch;
    const year = parseInt(shortYear) + 2000;
    date = new Date(year, parseInt(month) - 1, parseInt(day));
    if (!isNaN(date.getTime())) return date;
  }

  return null;
}

export default function Reports() {
  const now = new Date();
  const [, navigate] = useLocation();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState<number | "all">("all");
  const [reportType, setReportType] = useState<"transactions" | "budgets">("transactions");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [accountFilter, setAccountFilter] = useState<string>("all");
  const [entityFilter, setEntityFilter] = useState<string>("all");
  const { toast } = useToast();

  const handleCategoryClick = (categoryId: string, currency: string) => {
    const params = new URLSearchParams();
    params.set("category", categoryId);
    params.set("year", year.toString());
    params.set("month", month.toString());
    params.set("currency", currency);
    navigate(`/movimentos?${params.toString()}`);
  };

  const { data: transactions, isLoading: loadingTransactions } = useQuery<TransactionWithEntity[]>({
    queryKey: ["/api/transactions"],
  });

  const { data: budgets, isLoading: loadingBudgets } = useQuery<BudgetWithDetails[]>({
    queryKey: ["/api/budgets", year, month],
    queryFn: async () => {
      if (month === "all") {
        const res = await fetch(`/api/budgets/year/${year}`);
        if (!res.ok) throw new Error("Failed to fetch yearly budgets");
        return res.json();
      }
      const res = await fetch(`/api/budgets?year=${year}&month=${month}`);
      if (!res.ok) throw new Error("Failed to fetch budgets");
      return res.json();
    },
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ["/api/categories"],
  });

  const { data: accounts = [] } = useQuery<Account[]>({
    queryKey: ["/api/accounts"],
  });

  const { data: entities = [] } = useQuery<Entity[]>({
    queryKey: ["/api/entities"],
  });

  const filteredTransactions = transactions?.filter((tx) => {
    const date = getTransactionDate(tx.date);
    if (!date) return false;
    if (date.getFullYear() !== year) return false;
    if (month !== "all" && date.getMonth() + 1 !== month) return false;
    if (categoryFilter !== "all" && tx.categoryId !== categoryFilter) return false;
    if (accountFilter !== "all" && tx.accountId !== accountFilter) return false;
    if (entityFilter !== "all" && tx.entityId !== entityFilter) return false;
    return true;
  }) || [];

  const filteredBudgets = budgets?.filter((b) => {
    if (categoryFilter !== "all" && b.categoryId !== categoryFilter) return false;
    return true;
  }) || [];

  // Get unique currencies from transactions
  const currencies = Array.from(new Set(filteredTransactions.map(tx => tx.currency || "AOA"))).sort();

  // Type definitions for grouped data
  type CategoryGroup = {
    categoryId: string;
    categoryName: string;
    categoryColor: string;
    transactions: TransactionWithEntity[];
    totalIncome: number;
    totalExpenses: number;
  };

  type CurrencyGroup = {
    currency: string;
    categories: CategoryGroup[];
    totalIncome: number;
    totalExpenses: number;
    transactionCount: number;
  };

  // Group transactions by currency first, then by category
  const groupedByCurrency = currencies.reduce<Record<string, CurrencyGroup>>((acc, currency) => {
    const currencyTransactions = filteredTransactions.filter(tx => (tx.currency || "AOA") === currency);
    
    const groupedByCategory = currencyTransactions.reduce<Record<string, CategoryGroup>>((catAcc, tx) => {
      const categoryId = tx.categoryId || "uncategorized";
      const categoryName = tx.category?.name || "Sem categoria";
      const categoryColor = tx.category?.color || "#71717a";
      
      if (!catAcc[categoryId]) {
        catAcc[categoryId] = {
          categoryId,
          categoryName,
          categoryColor,
          transactions: [],
          totalIncome: 0,
          totalExpenses: 0,
        };
      }
      
      catAcc[categoryId].transactions.push(tx);
      if (tx.amount > 0) {
        catAcc[categoryId].totalIncome += tx.amount;
      } else {
        catAcc[categoryId].totalExpenses += tx.amount;
      }
      
      return catAcc;
    }, {});

    const categoryArray = Object.values(groupedByCategory).sort((a, b) => 
      a.categoryName.localeCompare(b.categoryName)
    );

    const totalIncome = currencyTransactions.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0);
    const totalExpenses = currencyTransactions.filter(t => t.amount < 0).reduce((s, t) => s + t.amount, 0);

    acc[currency] = {
      currency,
      categories: categoryArray,
      totalIncome,
      totalExpenses,
      transactionCount: currencyTransactions.length,
    };

    return acc;
  }, {});

  const currencyGroups: CurrencyGroup[] = Object.values(groupedByCurrency);

  const periodLabel = month === "all" ? `Todos os meses de ${year}` : `${MONTHS_PT[month as number - 1]} ${year}`;
  const filenameSuffix = month === "all" ? `${year}_todos` : `${year}_${String(month).padStart(2, "0")}`;

  const exportTransactionsPDF = () => {
    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text(`Relatório de Movimentos - ${periodLabel}`, 14, 22);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Gerado em: ${new Date().toLocaleDateString("pt-PT")}`, 14, 30);

    let yOffset = 45;

    currencyGroups.forEach((currencyGroup, currencyIndex) => {
      if (currencyIndex > 0) {
        doc.addPage();
        yOffset = 20;
      }

      // Currency header
      doc.setFontSize(14);
      doc.setTextColor(0);
      doc.text(`Moeda: ${currencyGroup.currency}`, 14, yOffset);
      yOffset += 8;

      doc.setFontSize(11);
      doc.text(`Receitas: ${formatCurrency(currencyGroup.totalIncome, currencyGroup.currency)}`, 14, yOffset);
      doc.text(`Despesas: ${formatCurrency(currencyGroup.totalExpenses, currencyGroup.currency)}`, 80, yOffset);
      doc.text(`Saldo: ${formatCurrency(currencyGroup.totalIncome + currencyGroup.totalExpenses, currencyGroup.currency)}`, 150, yOffset);
      yOffset += 12;

      currencyGroup.categories.forEach((group) => {
        if (yOffset > 250) {
          doc.addPage();
          yOffset = 20;
        }

        doc.setFontSize(12);
        doc.setTextColor(0);
        doc.text(`${group.categoryName} (${formatCurrency(group.totalExpenses, currencyGroup.currency)})`, 14, yOffset);
        yOffset += 5;

        const tableData = group.transactions.map((tx) => [
          formatDate(tx.date),
          tx.description.length > 40 ? tx.description.substring(0, 40) + "..." : tx.description,
          tx.entity?.name || "-",
          formatCurrency(tx.amount, currencyGroup.currency),
        ]);

        autoTable(doc, {
          startY: yOffset,
          head: [["Data", "Descrição", "Entidade", "Valor"]],
          body: tableData,
          headStyles: { fillColor: [99, 102, 241] },
          styles: { fontSize: 9 },
          columnStyles: {
            0: { cellWidth: 25 },
            1: { cellWidth: 70 },
            2: { cellWidth: 40 },
            3: { cellWidth: 35, halign: "right" },
          },
          didDrawPage: (data) => {
            yOffset = data.cursor?.y || 0;
          },
        });

        yOffset = (doc as any).lastAutoTable.finalY + 10;
      });
    });

    doc.save(`movimentos_${filenameSuffix}.pdf`);

    toast({
      title: "PDF exportado",
      description: "O relatório foi guardado com sucesso.",
    });
  };

  const exportTransactionsExcel = () => {
    const wb = XLSX.utils.book_new();

    currencyGroups.forEach((currencyGroup) => {
      // Add sheets for each category within this currency
      currencyGroup.categories.forEach((group) => {
        const data = group.transactions.map((tx) => ({
          Data: formatDate(tx.date),
          Descrição: tx.description,
          "Descrição Original": tx.originalDescription,
          Entidade: tx.entity?.name || "",
          Moeda: currencyGroup.currency,
          Valor: tx.amount,
        }));

        data.push(
          { Data: "", Descrição: "", "Descrição Original": "", Entidade: "", Moeda: "", Valor: 0 },
          { Data: "", Descrição: "Total Receitas", "Descrição Original": "", Entidade: "", Moeda: currencyGroup.currency, Valor: group.totalIncome },
          { Data: "", Descrição: "Total Despesas", "Descrição Original": "", Entidade: "", Moeda: currencyGroup.currency, Valor: group.totalExpenses },
          { Data: "", Descrição: "Saldo", "Descrição Original": "", Entidade: "", Moeda: currencyGroup.currency, Valor: group.totalIncome + group.totalExpenses }
        );

        // Create sheet name with currency prefix
        const sheetName = `${currencyGroup.currency}_${group.categoryName}`.substring(0, 31);
        const ws = XLSX.utils.json_to_sheet(data);
        XLSX.utils.book_append_sheet(wb, ws, sheetName);
      });

      // Add summary sheet for this currency
      const summaryData = currencyGroup.categories.map(g => ({
        Categoria: g.categoryName,
        Moeda: currencyGroup.currency,
        Receitas: g.totalIncome,
        Despesas: g.totalExpenses,
        Saldo: g.totalIncome + g.totalExpenses,
      }));

      summaryData.push(
        { Categoria: "", Moeda: "", Receitas: 0, Despesas: 0, Saldo: 0 },
        { Categoria: "TOTAL", Moeda: currencyGroup.currency, Receitas: currencyGroup.totalIncome, Despesas: currencyGroup.totalExpenses, Saldo: currencyGroup.totalIncome + currencyGroup.totalExpenses }
      );

      const summaryWs = XLSX.utils.json_to_sheet(summaryData);
      XLSX.utils.book_append_sheet(wb, summaryWs, `Resumo_${currencyGroup.currency}`);
    });

    XLSX.writeFile(wb, `movimentos_${filenameSuffix}.xlsx`);

    toast({
      title: "Excel exportado",
      description: "O relatório foi guardado com sucesso.",
    });
  };

  const exportBudgetsPDF = () => {
    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text(`Relatório de Orçamentos - ${periodLabel}`, 14, 22);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Gerado em: ${new Date().toLocaleDateString("pt-PT")}`, 14, 30);

    const totalBudget = filteredBudgets.reduce((s, b) => s + b.amount, 0);
    const totalSpent = filteredBudgets.reduce((s, b) => s + b.spent, 0);

    doc.setFontSize(11);
    doc.setTextColor(0);
    doc.text(`Orçamento Total: ${formatCurrency(totalBudget)}`, 14, 40);
    doc.text(`Total Gasto: ${formatCurrency(totalSpent)}`, 100, 40);

    const tableData = filteredBudgets.map((b) => [
      b.categoryName,
      formatCurrency(b.amount),
      formatCurrency(b.spent),
      formatCurrency(b.remaining),
      `${b.percentage.toFixed(1)}%`,
      b.percentage >= 100 ? "Excedido" : b.percentage >= 80 ? "Atenção" : "OK",
    ]);

    autoTable(doc, {
      startY: 50,
      head: [["Categoria", "Orçamento", "Gasto", "Restante", "Utilização", "Estado"]],
      body: tableData,
      headStyles: { fillColor: [99, 102, 241] },
      styles: { fontSize: 10 },
      columnStyles: {
        0: { cellWidth: 35 },
        1: { cellWidth: 30, halign: "right" },
        2: { cellWidth: 30, halign: "right" },
        3: { cellWidth: 30, halign: "right" },
        4: { cellWidth: 25, halign: "center" },
        5: { cellWidth: 25, halign: "center" },
      },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 5) {
          const value = data.cell.raw as string;
          if (value === "Excedido") {
            data.cell.styles.textColor = [220, 38, 38];
            data.cell.styles.fontStyle = "bold";
          } else if (value === "Atenção") {
            data.cell.styles.textColor = [217, 119, 6];
          }
        }
      },
    });

    doc.save(`orcamentos_${filenameSuffix}.pdf`);

    toast({
      title: "PDF exportado",
      description: "O relatório foi guardado com sucesso.",
    });
  };

  const exportBudgetsExcel = () => {
    const data = filteredBudgets.map((b) => ({
      Categoria: b.categoryName,
      Orçamento: b.amount,
      Gasto: b.spent,
      Restante: b.remaining,
      "Utilização (%)": b.percentage.toFixed(1),
      Estado: b.percentage >= 100 ? "Excedido" : b.percentage >= 80 ? "Atenção" : "OK",
    }));

    const totalBudget = filteredBudgets.reduce((s, b) => s + b.amount, 0);
    const totalSpent = filteredBudgets.reduce((s, b) => s + b.spent, 0);

    data.push(
      { Categoria: "", Orçamento: 0, Gasto: 0, Restante: 0, "Utilização (%)": "", Estado: "" },
      { Categoria: "TOTAL", Orçamento: totalBudget, Gasto: totalSpent, Restante: totalBudget - totalSpent, "Utilização (%)": totalBudget > 0 ? ((totalSpent / totalBudget) * 100).toFixed(1) : "0", Estado: "" }
    );

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Orçamentos");
    XLSX.writeFile(wb, `orcamentos_${filenameSuffix}.xlsx`);

    toast({
      title: "Excel exportado",
      description: "O relatório foi guardado com sucesso.",
    });
  };

  const isLoading = loadingTransactions || loadingBudgets;
  const currentData = reportType === "transactions" ? filteredTransactions : filteredBudgets;

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i);

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-semibold" data-testid="text-page-title">
          Relatórios
        </h1>
        <p className="text-muted-foreground mt-1">
          Exporte os seus dados financeiros em PDF ou Excel
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Filter className="h-5 w-5" />
              Filtros
            </CardTitle>
            <CardDescription>Selecione o período e tipo de relatório</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="report-type">Tipo de Relatório</Label>
                <Select value={reportType} onValueChange={(v) => setReportType(v as "transactions" | "budgets")}>
                  <SelectTrigger data-testid="select-report-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="transactions">Movimentos</SelectItem>
                    <SelectItem value="budgets">Orçamentos</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="category-filter">Categoria</Label>
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger data-testid="select-category-filter">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as categorias</SelectItem>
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

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="year">Ano</Label>
                <Select value={year.toString()} onValueChange={(v) => setYear(parseInt(v))}>
                  <SelectTrigger data-testid="select-year">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map((y) => (
                      <SelectItem key={y} value={y.toString()}>
                        {y}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="month">Mês</Label>
                <Select value={month.toString()} onValueChange={(v) => setMonth(v === "all" ? "all" : parseInt(v))}>
                  <SelectTrigger data-testid="select-month">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os meses</SelectItem>
                    {MONTHS_PT.map((name, idx) => (
                      <SelectItem key={idx} value={(idx + 1).toString()}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="account-filter">Conta</Label>
                <Select value={accountFilter} onValueChange={setAccountFilter}>
                  <SelectTrigger data-testid="select-account-filter">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as contas</SelectItem>
                    {accounts?.map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.name} ({account.currency})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="entity-filter">Entidade</Label>
                <Select value={entityFilter} onValueChange={setEntityFilter}>
                  <SelectTrigger data-testid="select-entity-filter">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as entidades</SelectItem>
                    {entities?.map((entity) => (
                      <SelectItem key={entity.id} value={entity.id}>
                        {entity.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="h-5 w-5" />
              Exportar
            </CardTitle>
            <CardDescription>Escolha o formato de exportação</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center gap-3">
                <Calendar className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="font-medium">
                    {month === "all" ? `Todos os meses de ${year}` : `${MONTHS_PT[month - 1]} ${year}`}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {reportType === "transactions" 
                      ? `${filteredTransactions.length} movimentos`
                      : `${filteredBudgets.length} orçamentos`
                    }
                  </p>
                </div>
              </div>
              {categoryFilter !== "all" && (
                <Badge variant="outline">
                  {categories.find(c => c.id === categoryFilter)?.name || "Filtrado"}
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Button
                variant="outline"
                className="h-20 flex-col gap-2"
                onClick={reportType === "transactions" ? exportTransactionsPDF : exportBudgetsPDF}
                disabled={isLoading || currentData.length === 0}
                data-testid="button-export-pdf"
              >
                <FileText className="h-6 w-6" />
                <span>Exportar PDF</span>
              </Button>
              <Button
                variant="outline"
                className="h-20 flex-col gap-2"
                onClick={reportType === "transactions" ? exportTransactionsExcel : exportBudgetsExcel}
                disabled={isLoading || currentData.length === 0}
                data-testid="button-export-excel"
              >
                <FileSpreadsheet className="h-6 w-6" />
                <span>Exportar Excel</span>
              </Button>
            </div>

            {currentData.length === 0 && !isLoading && (
              <p className="text-sm text-muted-foreground text-center py-2">
                Não há dados para exportar neste período
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Pré-visualização</CardTitle>
          <CardDescription>
            {reportType === "transactions" 
              ? "Movimentos que serão incluídos no relatório"
              : "Orçamentos que serão incluídos no relatório"
            }
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : reportType === "transactions" ? (
            <div className="space-y-6">
              {currencyGroups.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Sem movimentos neste período
                </div>
              ) : (
                currencyGroups.map((currencyGroup) => (
                  <div key={currencyGroup.currency} className="space-y-4">
                    {/* Currency Header */}
                    <div className="flex items-center justify-between border-b pb-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-base font-semibold">
                          {currencyGroup.currency}
                        </Badge>
                        <span className="text-sm text-muted-foreground">
                          {currencyGroup.transactionCount} movimento(s)
                        </span>
                      </div>
                      <div className="flex gap-4 text-sm">
                        <span className="text-emerald-600 font-semibold tabular-nums">
                          Receitas: {formatCurrency(currencyGroup.totalIncome, currencyGroup.currency)}
                        </span>
                        <span className="text-red-600 font-semibold tabular-nums">
                          Despesas: {formatCurrency(currencyGroup.totalExpenses, currencyGroup.currency)}
                        </span>
                        <span className="font-semibold tabular-nums">
                          Saldo: {formatCurrency(currencyGroup.totalIncome + currencyGroup.totalExpenses, currencyGroup.currency)}
                        </span>
                      </div>
                    </div>

                    {/* Categories Grid */}
                    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                      {currencyGroup.categories.map((group) => {
                        const Icon = iconMap[categories.find(c => c.id === group.categoryId)?.icon || "folder"] || Folder;
                        return (
                          <div 
                            key={group.categoryId} 
                            className="p-4 border rounded-lg cursor-pointer hover-elevate transition-colors"
                            style={{ borderLeftColor: group.categoryColor, borderLeftWidth: "4px" }}
                            onClick={() => handleCategoryClick(group.categoryId, currencyGroup.currency)}
                            data-testid={`card-category-${group.categoryId}-${currencyGroup.currency}`}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => e.key === 'Enter' && handleCategoryClick(group.categoryId, currencyGroup.currency)}
                          >
                            <div className="flex items-center gap-2 mb-2">
                              <Icon className="h-4 w-4" style={{ color: group.categoryColor }} />
                              <span className="font-medium">{group.categoryName}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-sm">
                              <div>
                                <span className="text-muted-foreground">Despesas:</span>
                                <p className="font-semibold tabular-nums text-red-600">
                                  {formatCurrency(group.totalExpenses, currencyGroup.currency)}
                                </p>
                              </div>
                              <div>
                                <span className="text-muted-foreground">Receitas:</span>
                                <p className="font-semibold tabular-nums text-emerald-600">
                                  {formatCurrency(group.totalIncome, currencyGroup.currency)}
                                </p>
                              </div>
                            </div>
                            <p className="text-xs text-muted-foreground mt-2">
                              {group.transactions.length} movimento(s) - clique para ver
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 px-2">Categoria</th>
                    <th className="text-right py-2 px-2">Orçamento</th>
                    <th className="text-right py-2 px-2">Gasto</th>
                    <th className="text-right py-2 px-2">Restante</th>
                    <th className="text-center py-2 px-2">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBudgets.map((b) => (
                    <tr key={b.id} className="border-b border-border/50">
                      <td className="py-2 px-2">{b.categoryName}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{formatCurrency(b.amount)}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{formatCurrency(b.spent)}</td>
                      <td className={`py-2 px-2 text-right tabular-nums ${b.remaining >= 0 ? "" : "text-red-600"}`}>
                        {formatCurrency(b.remaining)}
                      </td>
                      <td className="py-2 px-2 text-center">
                        {b.percentage >= 100 ? (
                          <Badge variant="destructive">Excedido</Badge>
                        ) : b.percentage >= 80 ? (
                          <Badge variant="outline" className="border-amber-500 text-amber-500">Atenção</Badge>
                        ) : (
                          <Badge variant="outline" className="border-emerald-500 text-emerald-500">OK</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredBudgets.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-muted-foreground">
                        Sem orçamentos definidos para este período
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
