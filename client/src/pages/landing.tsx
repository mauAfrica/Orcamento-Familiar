import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3, PieChart, FileSpreadsheet, Shield, Wallet, TrendingUp } from "lucide-react";

export default function Landing() {
  const handleLogin = () => {
    window.location.href = "/api/login";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/30">
      <div className="container mx-auto px-4 py-8">
        <header className="flex items-center justify-between mb-16">
          <div className="flex items-center gap-2">
            <Wallet className="h-8 w-8 text-primary" />
            <span className="text-2xl font-bold">Orçamento Familiar</span>
          </div>
          <Button onClick={handleLogin} data-testid="button-login">
            Entrar
          </Button>
        </header>

        <main>
          <section className="text-center mb-16">
            <h1 className="text-4xl md:text-5xl font-bold mb-6 tracking-tight">
              Gerencie o Orçamento da Sua Família
            </h1>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-8">
              Carregue extratos bancários, categorize transações automaticamente, 
              defina orçamentos mensais e acompanhe as suas despesas com facilidade.
            </p>
            <Button size="lg" onClick={handleLogin} data-testid="button-login-hero">
              Começar Agora
            </Button>
          </section>

          <section className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-16">
            <Card className="hover-elevate">
              <CardHeader>
                <FileSpreadsheet className="h-10 w-10 text-primary mb-2" />
                <CardTitle>Importação de CSV</CardTitle>
                <CardDescription>
                  Carregue extratos bancários em formato CSV e importe transações automaticamente.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="hover-elevate">
              <CardHeader>
                <TrendingUp className="h-10 w-10 text-primary mb-2" />
                <CardTitle>Reconhecimento Automático</CardTitle>
                <CardDescription>
                  Associe entidades a padrões e tenha transações categorizadas automaticamente.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="hover-elevate">
              <CardHeader>
                <Wallet className="h-10 w-10 text-primary mb-2" />
                <CardTitle>Orçamentos Mensais</CardTitle>
                <CardDescription>
                  Defina limites de gastos por categoria e receba alertas quando os ultrapassar.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="hover-elevate">
              <CardHeader>
                <BarChart3 className="h-10 w-10 text-primary mb-2" />
                <CardTitle>Dashboard Completo</CardTitle>
                <CardDescription>
                  Visualize receitas, despesas e saldo com gráficos interativos e resumos mensais.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="hover-elevate">
              <CardHeader>
                <PieChart className="h-10 w-10 text-primary mb-2" />
                <CardTitle>Relatórios Detalhados</CardTitle>
                <CardDescription>
                  Exporte relatórios em PDF e Excel para análise detalhada das suas finanças.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="hover-elevate">
              <CardHeader>
                <Shield className="h-10 w-10 text-primary mb-2" />
                <CardTitle>Seguro e Privado</CardTitle>
                <CardDescription>
                  Os seus dados são protegidos e acessíveis apenas por si após autenticação.
                </CardDescription>
              </CardHeader>
            </Card>
          </section>

          <section className="text-center py-12 rounded-lg bg-muted/50">
            <h2 className="text-2xl font-bold mb-4">Pronto para começar?</h2>
            <p className="text-muted-foreground mb-6">
              Entre agora e comece a gerir o orçamento da sua família.
            </p>
            <Button size="lg" onClick={handleLogin} data-testid="button-login-cta">
              Entrar na Aplicação
            </Button>
          </section>
        </main>

        <footer className="mt-16 text-center text-sm text-muted-foreground">
          <p>Gestão de Orçamento Familiar - Feito com simplicidade em mente</p>
        </footer>
      </div>
    </div>
  );
}
