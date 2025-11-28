import { useState, useCallback } from "react";
import { useMutation } from "@tanstack/react-query";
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
import { Upload, FileSpreadsheet, Check, AlertCircle, ArrowRight } from "lucide-react";
import { formatCurrency, formatDate, parseAmount, parseDate } from "@/lib/format";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

interface CSVPreview {
  headers: string[];
  rows: string[][];
  rawContent: string;
}

interface ColumnMapping {
  date: string;
  description: string;
  amount: string;
}

interface ParsedTransaction {
  date: string;
  description: string;
  amount: number;
}

export default function UploadPage() {
  const [, setLocation] = useLocation();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<CSVPreview | null>(null);
  const [columnMapping, setColumnMapping] = useState<ColumnMapping>({
    date: "",
    description: "",
    amount: "",
  });
  const [parsedData, setParsedData] = useState<ParsedTransaction[]>([]);
  const [step, setStep] = useState<"upload" | "mapping" | "preview" | "success">("upload");
  const { toast } = useToast();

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

      setColumnMapping({
        date: dateIndex >= 0 ? csvPreview.headers[dateIndex] : "",
        description: descIndex >= 0 ? csvPreview.headers[descIndex] : "",
        amount: amountIndex >= 0 ? csvPreview.headers[amountIndex] : "",
      });
    };
    reader.readAsText(file, "utf-8");
  };

  const handleMappingComplete = () => {
    if (!preview || !columnMapping.date || !columnMapping.description || !columnMapping.amount) {
      toast({
        title: "Mapeamento incompleto",
        description: "Por favor selecione todas as colunas necessárias.",
        variant: "destructive",
      });
      return;
    }

    const dateIndex = preview.headers.indexOf(columnMapping.date);
    const descIndex = preview.headers.indexOf(columnMapping.description);
    const amountIndex = preview.headers.indexOf(columnMapping.amount);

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
        date: parseDate(row[dateIndex]),
        description: row[descIndex],
        amount: parseAmount(row[amountIndex]),
      }))
      .filter((t) => t.description && !isNaN(t.amount) && t.amount !== 0);

    setParsedData(parsed);
    setStep("preview");
  };

  const uploadMutation = useMutation({
    mutationFn: async (transactions: ParsedTransaction[]) => {
      return apiRequest("POST", "/api/transactions/bulk", { transactions });
    },
    onSuccess: (data: { imported: number; recognized: number }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      setStep("success");
      toast({
        title: "Importação concluída",
        description: `${data.imported} movimentos importados, ${data.recognized} reconhecidos automaticamente.`,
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
    setColumnMapping({ date: "", description: "", amount: "" });
    setParsedData([]);
    setStep("upload");
  };

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-semibold" data-testid="text-page-title">Carregar CSV</h1>
        <p className="text-muted-foreground mt-1">
          Importe movimentos bancários a partir de ficheiros CSV
        </p>
      </div>

      {/* Progress Steps */}
      <div className="flex items-center justify-center gap-2">
        <Badge variant={step === "upload" ? "default" : "secondary"} className="px-3 py-1">
          1. Selecionar
        </Badge>
        <ArrowRight className="h-4 w-4 text-muted-foreground" />
        <Badge variant={step === "mapping" ? "default" : "secondary"} className="px-3 py-1">
          2. Mapear
        </Badge>
        <ArrowRight className="h-4 w-4 text-muted-foreground" />
        <Badge variant={step === "preview" ? "default" : "secondary"} className="px-3 py-1">
          3. Confirmar
        </Badge>
        <ArrowRight className="h-4 w-4 text-muted-foreground" />
        <Badge variant={step === "success" ? "default" : "secondary"} className="px-3 py-1">
          4. Concluído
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
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="date-column">Coluna de Data</Label>
                <Select
                  value={columnMapping.date}
                  onValueChange={(v) => setColumnMapping({ ...columnMapping, date: v })}
                >
                  <SelectTrigger data-testid="select-date-column">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {preview.headers.map((header) => (
                      <SelectItem key={header} value={header}>
                        {header}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="desc-column">Coluna de Descrição</Label>
                <Select
                  value={columnMapping.description}
                  onValueChange={(v) => setColumnMapping({ ...columnMapping, description: v })}
                >
                  <SelectTrigger data-testid="select-description-column">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {preview.headers.map((header) => (
                      <SelectItem key={header} value={header}>
                        {header}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount-column">Coluna de Valor</Label>
                <Select
                  value={columnMapping.amount}
                  onValueChange={(v) => setColumnMapping({ ...columnMapping, amount: v })}
                >
                  <SelectTrigger data-testid="select-amount-column">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {preview.headers.map((header) => (
                      <SelectItem key={header} value={header}>
                        {header}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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

      {step === "preview" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Confirmar Importação</CardTitle>
            <CardDescription>
              Verifique os dados antes de importar ({parsedData.length} movimentos)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="overflow-x-auto rounded-md border max-h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="sticky top-0 bg-background">Data</TableHead>
                    <TableHead className="sticky top-0 bg-background">Descrição</TableHead>
                    <TableHead className="sticky top-0 bg-background text-right">Valor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsedData.slice(0, 20).map((t, i) => (
                    <TableRow key={i}>
                      <TableCell className="whitespace-nowrap">{formatDate(t.date)}</TableCell>
                      <TableCell className="max-w-[300px] truncate">{t.description}</TableCell>
                      <TableCell
                        className={`text-right font-semibold tabular-nums whitespace-nowrap ${
                          t.amount > 0
                            ? "text-green-600 dark:text-green-400"
                            : "text-red-600 dark:text-red-400"
                        }`}
                      >
                        {formatCurrency(t.amount)}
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
              <Button variant="outline" onClick={() => setStep("mapping")} data-testid="button-back-mapping">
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
              <p className="text-muted-foreground mb-6">
                Os movimentos foram importados com sucesso.
              </p>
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
