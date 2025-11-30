import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, Wallet, ArrowRightLeft, CheckCircle, AlertCircle } from "lucide-react";
import { formatCurrency, formatMonth } from "@/lib/format";
import type { DashboardStats, MonthlyCategoryExpenses, EntitySummary, CurrencyBalance } from "@shared/schema";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

const CHART_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

function StatsCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  isLoading,
}: {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  trend?: "up" | "down" | "neutral";
  isLoading?: boolean;
}) {
  return (
    <Card className="hover-elevate">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <Icon className={`h-4 w-4 ${
          trend === "up" ? "text-green-600 dark:text-green-400" : 
          trend === "down" ? "text-red-600 dark:text-red-400" : 
          "text-muted-foreground"
        }`} />
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-8 w-32" />
        ) : (
          <>
            <div className={`text-2xl font-semibold tabular-nums ${
              trend === "up" ? "text-green-600 dark:text-green-400" : 
              trend === "down" ? "text-red-600 dark:text-red-400" : 
              ""
            }`}>
              {value}
            </div>
            {subtitle && (
              <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function MonthlyChart({ data, isLoading }: { data?: MonthlyCategoryExpenses[]; isLoading: boolean }) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-medium">Despesas Mensais</CardTitle>
        </CardHeader>
        <CardContent className="h-[300px] flex items-center justify-center">
          <Skeleton className="h-full w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-medium">Despesas Mensais</CardTitle>
        </CardHeader>
        <CardContent className="h-[300px] flex items-center justify-center">
          <div className="text-center text-muted-foreground">
            <ArrowRightLeft className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Ainda não há dados para visualizar</p>
            <p className="text-sm">Carregue um ficheiro CSV para começar</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const allCategories = new Map<string, { name: string; color: string }>();
  data.forEach(month => {
    if (month.categories && Array.isArray(month.categories)) {
      month.categories.forEach(cat => {
        if (!allCategories.has(cat.categoryId)) {
          allCategories.set(cat.categoryId, { name: cat.categoryName, color: cat.categoryColor });
        }
      });
    }
  });

  const chartData = data.map((item) => {
    const row: Record<string, any> = {
      month: item.month,
      monthLabel: formatMonth(item.month),
      income: item.income,
    };
    if (item.categories && Array.isArray(item.categories)) {
      item.categories.forEach(cat => {
        row[cat.categoryId] = cat.expenses;
      });
    }
    return row;
  });

  const categoryEntries = Array.from(allCategories.entries());

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-medium">Despesas e Receitas Mensais</CardTitle>
      </CardHeader>
      <CardContent className="h-[350px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 60 }}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis 
              dataKey="monthLabel" 
              tick={{ fontSize: 12 }}
              className="text-muted-foreground"
            />
            <YAxis
              tickFormatter={(value) => `${value}`}
              tick={{ fontSize: 12 }}
              className="text-muted-foreground"
            />
            <Tooltip
              formatter={(value: number, name: string) => {
                const categoryInfo = allCategories.get(name);
                return [formatCurrency(value), categoryInfo?.name || name];
              }}
              labelFormatter={(label) => label}
              contentStyle={{
                backgroundColor: "hsl(var(--popover))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "var(--radius)",
              }}
            />
            <Legend 
              wrapperStyle={{ paddingTop: 10 }}
              formatter={(value: string) => {
                if (value === "income") return "Receitas";
                const categoryInfo = allCategories.get(value);
                return categoryInfo?.name || value;
              }}
            />
            <Bar dataKey="income" name="income" fill="hsl(142.1 76.2% 36.3%)" radius={[4, 4, 0, 0]} stackId="income" />
            {categoryEntries.map(([categoryId, { color }]) => (
              <Bar 
                key={categoryId} 
                dataKey={categoryId} 
                name={categoryId}
                fill={color} 
                stackId="expenses"
                radius={[2, 2, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

function EntityChart({ data, isLoading }: { data?: EntitySummary[]; isLoading: boolean }) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-medium">Despesas por Entidade</CardTitle>
        </CardHeader>
        <CardContent className="h-[300px] flex items-center justify-center">
          <Skeleton className="h-full w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-medium">Despesas por Entidade</CardTitle>
        </CardHeader>
        <CardContent className="h-[300px] flex items-center justify-center">
          <div className="text-center text-muted-foreground">
            <TrendingDown className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Ainda não há entidades associadas</p>
            <p className="text-sm">Associe movimentos a entidades para ver a distribuição</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const pieData = data
    .filter((item) => item.total < 0)
    .slice(0, 5)
    .map((item) => ({
      name: item.entityName,
      value: Math.abs(item.total),
    }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-medium">Top 5 Despesas por Entidade</CardTitle>
      </CardHeader>
      <CardContent className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={pieData}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={90}
              paddingAngle={2}
              dataKey="value"
            >
              {pieData.map((_, index) => (
                <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value: number) => formatCurrency(value)}
              contentStyle={{
                backgroundColor: "hsl(var(--popover))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "var(--radius)",
              }}
            />
            <Legend
              formatter={(value) => <span className="text-sm">{value}</span>}
            />
          </PieChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/stats"],
  });

  const { data: monthlySummary, isLoading: monthlyLoading } = useQuery<MonthlyCategoryExpenses[]>({
    queryKey: ["/api/stats/monthly-category"],
  });

  const { data: entitySummary, isLoading: entityLoading } = useQuery<EntitySummary[]>({
    queryKey: ["/api/stats/entities"],
  });

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-semibold" data-testid="text-page-title">Dashboard</h1>
        <p className="text-muted-foreground mt-1">
          Visão geral das suas finanças familiares
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <StatsCard
          title="Movimentos"
          value={String(stats?.transactionCount || 0)}
          subtitle={`${stats?.recognizedCount || 0} reconhecidos`}
          icon={ArrowRightLeft}
          trend="neutral"
          isLoading={statsLoading}
        />
        <StatsCard
          title="Movimentos Reconhecidos"
          value={String(stats?.recognizedCount || 0)}
          subtitle="Associados a entidades"
          icon={CheckCircle}
          trend="neutral"
          isLoading={statsLoading}
        />
        <StatsCard
          title="Movimentos Não Reconhecidos"
          value={String(stats?.unrecognizedCount || 0)}
          subtitle="Pendentes de associação"
          icon={AlertCircle}
          trend="neutral"
          isLoading={statsLoading}
        />
      </div>

      {/* Balances by Currency */}
      {stats?.balancesByCurrency && stats.balancesByCurrency.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Saldos por Moeda</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {stats.balancesByCurrency.map((currBalance: CurrencyBalance) => (
              <Card key={currBalance.currency} className="hover-elevate">
                <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {currBalance.currency}
                  </CardTitle>
                  <Wallet className={`h-4 w-4 ${currBalance.balance >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`} />
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className={`text-2xl font-semibold tabular-nums ${currBalance.balance >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`} data-testid={`text-balance-${currBalance.currency}`}>
                    {formatCurrency(currBalance.balance, currBalance.currency)}
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Receitas:</span>
                    <span className="text-green-600 dark:text-green-400 tabular-nums">
                      {formatCurrency(currBalance.income, currBalance.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Despesas:</span>
                    <span className="text-red-600 dark:text-red-400 tabular-nums">
                      {formatCurrency(Math.abs(currBalance.expenses), currBalance.currency)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <MonthlyChart data={monthlySummary} isLoading={monthlyLoading} />
        <EntityChart data={entitySummary} isLoading={entityLoading} />
      </div>
    </div>
  );
}
