import { useState, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Upload, FileSpreadsheet, Check, AlertCircle, ArrowRight, Building, AlertTriangle } from "lucide-react";
import { formatCurrency, formatDate, parseAmount, parseDateWithFormat, DATE_FORMAT_OPTIONS, type DateFormatType } from "@/lib/format";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import type { Account } from "@shared/schema";

interface CSVPreview {
  headers: string[];
  rows: string[][];
  rawContent: string;
}

interface ColumnMapping {
  date: string;
  description: string;
  amount: string;
  documentNumber: string;
  operationNumber: string;
}

interface ParsedTransaction {
  date: string;
  description: string;
  amount: number;
  documentNumber?: string;
  operationNumber?: string;
  accountId?: string;
  currency?: string;
}

interface ImportResult {
  imported: number;
  recognized: number;
  skipped: number;
  duplicates: number;
}

export default function UploadPage() {
  const [, setLocation] = useLocation();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<CSVPreview | null>(null);
  const [columnMapping, setColumnMapping] = useState<ColumnMapping>({
    date: "",
    description: "",
    amount: "",
    documentNumber: "",
    operationNumber: "",
  });
  const [parsedData, setParsedData] = useState<ParsedTransaction[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>("");
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [step, setStep] = useState<"upload" | "mapping" | "account" | "preview" | "success">("upload");
  const [dateFormat, setDateFormat] = useState<DateFormatType>("DD/MM/YYYY");
  const { toast } = useToast();

  const { data: accounts } = useQuery<Account[]>({
    queryKey: ["/api/accounts"],
  });

  const parseCSV = (content: string): CSVPreview => {
    const lines = content.split(/\r?\n/).filter((line) => line.trim());
    const delimiter = content.includes(";") ? ";" : ",";
    
    const parseRow = (row: string): string[] => {
      const result: string[] = [];
      let current = "";
      let inQuotes = false;
      
      for (let i = 0; i < row.length; i++) {
        const char = row[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === delimiter && !inQuotes) {
          result.push(current.trim());
          current = "";
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };

    const headers = parseRow(lines[0]);
    const rows = lines.slice(1, 11).map(parseRow);

    return { headers, rows, rawContent: content };
  };

  const handleFileDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile && droppedFile.name.endsWith(".csv")) {
      processFile(droppedFile);
    } else {
      toast({
        title: "Ficheiro inválido",
        description: "Por favor selecione um ficheiro CSV.",
        variant: "destructive",
      });
    }
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      processFile(selectedFile);
    }
  };

  const processFile = (file: File) => {
    setFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      const csvPreview = parseCSV(content);
      setPreview(csvPreview);
      setStep("mapping");
      
      // Try to auto-detect columns
      const lowerHeaders = csvPreview.headers.map((h) => h.toLowerCase());
      const dateIndex = lowerHeaders.findIndex((h) => 
        h.includes("data") || h.includes("date")
      );
      const descIndex = lowerHeaders.findIndex((h) => 
        h.includes("descri") || h.includes("movimento") || h.includes("description")
      );
      const amountIndex = lowerHeaders.findIndex((h) => 
        h.includes("valor") || h.includes("montante") || h.includes("amount") || h.includes("quantia")
      );
      // Auto-detect document and operation number columns
      const docIndex = lowerHeaders.findIndex((h) => 
        h.includes("documento") || h.includes("doc") || h.includes("nº doc") || h.includes("n doc")
      );
      const opIndex = lowerHeaders.findIndex((h) => 
        h.includes("operação") || h.includes("operacao") || h.includes("op") || h.includes("nº op") || h.includes("n op")
      );

      setColumnMapping({
        date: dateIndex >= 0 ? csvPreview.headers[dateIndex] : "",
        description: descIndex >= 0 ? csvPreview.headers[descIndex] : "",
        amount: amountIndex >= 0 ? csvPreview.headers[amountIndex] : "",
        documentNumber: docIndex >= 0 ? csvPreview.headers[docIndex] : "",
        operationNumber: opIndex >= 0 ? csvPreview.headers[opIndex] : "",
      });
    };
    reader.readAsText(file, "utf-8");
  };

  const handleMappingComplete = () => {
    if (!preview || !columnMapping.date || !columnMapping.description || !columnMapping.amount) {
      toast({
        title: "Mapeamento incompleto",
        description: "Por favor selecione todas as colunas obrigatórias (Data, Descrição, Valor).",
        variant: "destructive",
      });
      return;
    }

    const dateIndex = preview.headers.indexOf(columnMapping.date);
    const descIndex = preview.headers.indexOf(columnMapping.description);
    const amountIndex = preview.headers.indexOf(columnMapping.amount);
    const docIndex = columnMapping.documentNumber ? preview.headers.indexOf(columnMapping.documentNumber) : -1;
    const opIndex = columnMapping.operationNumber ? preview.headers.indexOf(columnMapping.operationNumber) : -1;

    // Parse all rows from rawContent
    const lines = preview.rawContent.split(/\r?\n/).filter((line) => line.trim());
    const delimiter = preview.rawContent.includes(";") ? ";" : ",";
    
    const parseRow = (row: string): string[] => {
      const result: string[] = [];
      let current = "";
      let inQuotes = false;
      
      for (let i = 0; i < row.length; i++) {
        const char = row[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === delimiter && !inQuotes) {
          result.push(current.trim());
          current = "";
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };

    const allRows = lines.slice(1).map(parseRow);
    
    const parsed = allRows
      .filter((row) => row.length > Math.max(dateIndex, descIndex, amountIndex))
      .map((row) => ({
        date: parseDateWithFormat(row[dateIndex], dateFormat),
        description: row[descIndex],
        amount: parseAmount(row[amountIndex]),
        documentNumber: docIndex >= 0 ? row[docIndex] : undefined,
        operationNumber: opIndex >= 0 ? row[opIndex] : undefined,
      }))
      .filter((t) => t.description && !isNaN(t.amount) && t.amount !== 0);

    setParsedData(parsed);
    
    // If document/operation numbers are mapped, we need an account for deduplication
    // Always ask for account selection
    setStep("account");
  };

  const handleAccountSelected = () => {
    if (!selectedAccountId) {
      toast({
        title: "Conta não selecionada",
        description: "Por favor selecione a conta bancária para esta importação.",
        variant: "destructive",
      });
      return;
    }

    // Get the selected account's currency
    const account = accounts?.find((a) => a.id === selectedAccountId);
    const accountCurrency = account?.currency || "AOA";

    // Add account ID and currency to all parsed transactions
    const transactionsWithAccount = parsedData.map((t) => ({
      ...t,
      accountId: selectedAccountId,
      currency: accountCurrency,
    }));
    setParsedData(transactionsWithAccount);
    setStep("preview");
  };

  const uploadMutation = useMutation({
    mutationFn: async (transactions: ParsedTransaction[]) => {
      const response = await apiRequest("POST", "/api/transactions/bulk", { transactions });
      return response.json();
    },
    onSuccess: (data: ImportResult) => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/accounts/balances"] });
      setImportResult(data);
      setStep("success");
      
      let description = `${data.imported} movimentos importados`;
      if (data.recognized > 0) {
        description += `, ${data.recognized} reconhecidos automaticamente`;
      }
      if (data.duplicates > 0) {
        description += `, ${data.duplicates} duplicados ignorados`;
      }
      
      toast({
        title: "Importação concluída",
        description,
      });
    },
    onError: () => {
      toast({
        title: "Erro na importação",
        description: "Não foi possível importar os movimentos.",
        variant: "destructive",
      });
    },
  });

  const handleUpload = () => {
    uploadMutation.mutate(parsedData);
  };

  const handleReset = () => {
    setFile(null);
    setPreview(null);
    setColumnMapping({ date: "", description: "", amount: "", documentNumber: "", operationNumber: "" });
    setParsedData([]);
    setSelectedAccountId("");
    setImportResult(null);
    setStep("upload");
    setDateFormat("DD/MM/YYYY");
  };

  const selectedAccount = accounts?.find((a) => a.id === selectedAccountId);

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-semibold" data-testid="text-page-title">Carregar CSV</h1>
        <p className="text-muted-foreground mt-1">
          Importe movimentos bancários a partir de ficheiros CSV
        </p>
      </div>

      {/* Progress Steps */}
      <div className="flex items-center justify-center gap-2 flex-wrap">
        <Badge variant={step === "upload" ? "default" : "secondary"} className="px-3 py-1">
          1. Selecionar
        </Badge>
        <ArrowRight className="h-4 w-4 text-muted-foreground" />
        <Badge variant={step === "mapping" ? "default" : "secondary"} className="px-3 py-1">
          2. Mapear
        </Badge>
        <ArrowRight className="h-4 w-4 text-muted-foreground" />
        <Badge variant={step === "account" ? "default" : "secondary"} className="px-3 py-1">
          3. Conta
        </Badge>
        <ArrowRight className="h-4 w-4 text-muted-foreground" />
        <Badge variant={step === "preview" ? "default" : "secondary"} className="px-3 py-1">
          4. Confirmar
        </Badge>
        <ArrowRight className="h-4 w-4 text-muted-foreground" />
        <Badge variant={step === "success" ? "default" : "secondary"} className="px-3 py-1">
          5. Concluído
        </Badge>
      </div>

      {step === "upload" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Selecionar Ficheiro</CardTitle>
            <CardDescription>
              Arraste um ficheiro CSV ou clique para selecionar
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div
              className="border-2 border-dashed rounded-lg p-12 text-center cursor-pointer transition-colors hover:border-primary hover:bg-muted/30"
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleFileDrop}
              onClick={() => document.getElementById("file-input")?.click()}
              data-testid="dropzone-csv"
            >
              <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-lg font-medium mb-1">Arraste o ficheiro CSV aqui</p>
              <p className="text-sm text-muted-foreground mb-4">
                ou clique para selecionar
              </p>
              <input
                id="file-input"
                type="file"
                accept=".csv"
                className="hidden"
                onChange={handleFileSelect}
                data-testid="input-file"
              />
              <Button variant="outline" type="button" data-testid="button-select-file">
                <FileSpreadsheet className="h-4 w-4 mr-2" />
                Selecionar Ficheiro
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === "mapping" && preview && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Mapear Colunas</CardTitle>
            <CardDescription>
              Indique quais colunas do ficheiro correspondem aos dados necessários
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Required columns */}
            <div>
              <h4 className="text-sm font-medium mb-3">Colunas Obrigatórias</h4>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="date-column">Coluna de Data *</Label>
                  <Select
                    value={columnMapping.date}
                    onValueChange={(v) => setColumnMapping({ ...columnMapping, date: v })}
                  >
                    <SelectTrigger data-testid="select-date-column">
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent>
                      {preview.headers.filter(h => h && h.trim()).map((header) => (
                        <SelectItem key={header} value={header}>
                          {header}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="desc-column">Coluna de Descrição *</Label>
                  <Select
                    value={columnMapping.description}
                    onValueChange={(v) => setColumnMapping({ ...columnMapping, description: v })}
                  >
                    <SelectTrigger data-testid="select-description-column">
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent>
                      {preview.headers.filter(h => h && h.trim()).map((header) => (
                        <SelectItem key={header} value={header}>
                          {header}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="amount-column">Coluna de Valor *</Label>
                  <Select
                    value={columnMapping.amount}
                    onValueChange={(v) => setColumnMapping({ ...columnMapping, amount: v })}
                  >
                    <SelectTrigger data-testid="select-amount-column">
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent>
                      {preview.headers.filter(h => h && h.trim()).map((header) => (
                        <SelectItem key={header} value={header}>
                          {header}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Date format selection */}
            <div>
              <h4 className="text-sm font-medium mb-3">Formato da Data</h4>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="date-format">Formato usado no ficheiro CSV *</Label>
                  <Select
                    value={dateFormat}
                    onValueChange={(v) => setDateFormat(v as DateFormatType)}
                  >
                    <SelectTrigger data-testid="select-date-format">
                      <SelectValue placeholder="Selecione o formato..." />
                    </SelectTrigger>
                    <SelectContent>
                      {DATE_FORMAT_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label} ({option.example})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-end pb-2">
                  <p className="text-sm text-muted-foreground">
                    As datas serão convertidas para o formato Dia/Mês/Ano (DD/MM/AAAA)
                  </p>
                </div>
              </div>
            </div>

            {/* Optional columns for deduplication */}
            <div>
              <h4 className="text-sm font-medium mb-2">Colunas de Identificação (opcional)</h4>
              <p className="text-sm text-muted-foreground mb-3">
                Se o extrato bancário incluir números de documento e operação, mapeie estas colunas para evitar importar a mesma linha mais de uma vez.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="doc-column">Nº Documento</Label>
                  <Select
                    value={columnMapping.documentNumber || "none"}
                    onValueChange={(v) => setColumnMapping({ ...columnMapping, documentNumber: v === "none" ? "" : v })}
                  >
                    <SelectTrigger data-testid="select-document-column">
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Não mapeado</SelectItem>
                      {preview.headers.filter(h => h && h.trim()).map((header) => (
                        <SelectItem key={header} value={header}>
                          {header}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="op-column">Nº Operação</Label>
                  <Select
                    value={columnMapping.operationNumber || "none"}
                    onValueChange={(v) => setColumnMapping({ ...columnMapping, operationNumber: v === "none" ? "" : v })}
                  >
                    <SelectTrigger data-testid="select-operation-column">
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Não mapeado</SelectItem>
                      {preview.headers.filter(h => h && h.trim()).map((header) => (
                        <SelectItem key={header} value={header}>
                          {header}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-medium mb-2">Pré-visualização (primeiras 10 linhas)</h4>
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {preview.headers.map((header, i) => (
                        <TableHead key={i} className="whitespace-nowrap">
                          {header}
                          {header === columnMapping.date && (
                            <Badge variant="secondary" className="ml-2">Data</Badge>
                          )}
                          {header === columnMapping.description && (
                            <Badge variant="secondary" className="ml-2">Descrição</Badge>
                          )}
                          {header === columnMapping.amount && (
                            <Badge variant="secondary" className="ml-2">Valor</Badge>
                          )}
                          {header === columnMapping.documentNumber && (
                            <Badge variant="outline" className="ml-2">Nº Doc</Badge>
                          )}
                          {header === columnMapping.operationNumber && (
                            <Badge variant="outline" className="ml-2">Nº Op</Badge>
                          )}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.rows.map((row, i) => (
                      <TableRow key={i}>
                        {row.map((cell, j) => (
                          <TableCell key={j} className="whitespace-nowrap">
                            {cell || "-"}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            <div className="flex justify-between">
              <Button variant="outline" onClick={handleReset} data-testid="button-back-upload">
                Voltar
              </Button>
              <Button
                onClick={handleMappingComplete}
                disabled={!columnMapping.date || !columnMapping.description || !columnMapping.amount}
                data-testid="button-continue-mapping"
              >
                Continuar
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === "account" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Selecionar Conta</CardTitle>
            <CardDescription>
              Indique a conta bancária a que se refere este extrato
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 bg-muted/50 rounded-lg">
                <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Importante</p>
                  <p className="text-sm text-muted-foreground">
                    A conta selecionada será associada a todos os movimentos importados. 
                    {(columnMapping.documentNumber || columnMapping.operationNumber) && (
                      <> Esta informação, em conjunto com os números de documento/operação, será usada para evitar importar movimentos duplicados.</>
                    )}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="account-select">Conta *</Label>
                <Select
                  value={selectedAccountId}
                  onValueChange={setSelectedAccountId}
                >
                  <SelectTrigger data-testid="select-import-account" className="w-full">
                    <SelectValue placeholder="Selecione a conta..." />
                  </SelectTrigger>
                  <SelectContent>
                    {accounts?.map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        <div className="flex items-center gap-2">
                          <Building className="h-4 w-4" />
                          <span>{account.name}</span>
                          <Badge variant="outline" className="ml-2">{account.currency}</Badge>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {(!accounts || accounts.length === 0) && (
                <div className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400">
                  <AlertCircle className="h-4 w-4" />
                  <span>Não existem contas. Crie uma conta primeiro em Contas.</span>
                </div>
              )}

              <div className="text-sm text-muted-foreground">
                <p><strong>{parsedData.length}</strong> movimentos serão importados</p>
                {columnMapping.documentNumber && (
                  <p>Coluna de Nº Documento: <strong>{columnMapping.documentNumber}</strong></p>
                )}
                {columnMapping.operationNumber && (
                  <p>Coluna de Nº Operação: <strong>{columnMapping.operationNumber}</strong></p>
                )}
              </div>
            </div>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep("mapping")} data-testid="button-back-mapping">
                Voltar
              </Button>
              <Button
                onClick={handleAccountSelected}
                disabled={!selectedAccountId || !accounts || accounts.length === 0}
                data-testid="button-continue-account"
              >
                Continuar
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === "preview" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Confirmar Importação</CardTitle>
            <CardDescription>
              Verifique os dados antes de importar ({parsedData.length} movimentos para {selectedAccount?.name})
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="overflow-x-auto rounded-md border max-h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="sticky top-0 bg-background">Data</TableHead>
                    <TableHead className="sticky top-0 bg-background">Descrição</TableHead>
                    {columnMapping.documentNumber && (
                      <TableHead className="sticky top-0 bg-background">Nº Doc</TableHead>
                    )}
                    {columnMapping.operationNumber && (
                      <TableHead className="sticky top-0 bg-background">Nº Op</TableHead>
                    )}
                    <TableHead className="sticky top-0 bg-background text-right">Valor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsedData.slice(0, 20).map((t, i) => (
                    <TableRow key={i}>
                      <TableCell className="whitespace-nowrap">{formatDate(t.date)}</TableCell>
                      <TableCell className="max-w-[300px] truncate">{t.description}</TableCell>
                      {columnMapping.documentNumber && (
                        <TableCell className="whitespace-nowrap">{t.documentNumber || "-"}</TableCell>
                      )}
                      {columnMapping.operationNumber && (
                        <TableCell className="whitespace-nowrap">{t.operationNumber || "-"}</TableCell>
                      )}
                      <TableCell
                        className={`text-right font-semibold tabular-nums whitespace-nowrap ${
                          t.amount > 0
                            ? "text-green-600 dark:text-green-400"
                            : "text-red-600 dark:text-red-400"
                        }`}
                      >
                        {formatCurrency(t.amount, selectedAccount?.currency || "AOA")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {parsedData.length > 20 && (
              <p className="text-sm text-muted-foreground text-center">
                A mostrar 20 de {parsedData.length} movimentos
              </p>
            )}

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep("account")} data-testid="button-back-account">
                Voltar
              </Button>
              <Button
                onClick={handleUpload}
                disabled={uploadMutation.isPending}
                data-testid="button-import"
              >
                {uploadMutation.isPending ? "A importar..." : `Importar ${parsedData.length} Movimentos`}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === "success" && (
        <Card>
          <CardContent className="py-12">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center mx-auto mb-4">
                <Check className="h-8 w-8 text-green-600 dark:text-green-400" />
              </div>
              <h2 className="text-2xl font-semibold mb-2" data-testid="text-success-title">Importação Concluída!</h2>
              
              {importResult && (
                <div className="mb-6 space-y-2">
                  <p className="text-muted-foreground">
                    <span className="font-semibold text-foreground">{importResult.imported}</span> movimentos importados
                    {importResult.recognized > 0 && (
                      <>, <span className="font-semibold text-foreground">{importResult.recognized}</span> reconhecidos automaticamente</>
                    )}
                  </p>
                  {importResult.duplicates > 0 && (
                    <p className="text-amber-600 dark:text-amber-400">
                      <span className="font-semibold">{importResult.duplicates}</span> movimentos duplicados foram ignorados
                    </p>
                  )}
                </div>
              )}
              
              <div className="flex justify-center gap-4">
                <Button variant="outline" onClick={handleReset} data-testid="button-import-more">
                  Importar Mais
                </Button>
                <Button onClick={() => setLocation("/movimentos")} data-testid="button-view-transactions">
                  Ver Movimentos
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
