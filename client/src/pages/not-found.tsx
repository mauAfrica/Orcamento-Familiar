import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex items-center justify-center min-h-[calc(100vh-4rem)] p-6">
      <Card className="max-w-md w-full">
        <CardContent className="py-12">
          <div className="text-center">
            <AlertCircle className="h-16 w-16 mx-auto text-muted-foreground mb-4 opacity-50" />
            <h1 className="text-2xl font-semibold mb-2" data-testid="text-404-title">
              Página Não Encontrada
            </h1>
            <p className="text-muted-foreground mb-6">
              A página que procura não existe ou foi movida.
            </p>
            <Button asChild data-testid="link-home">
              <Link href="/">
                <Home className="h-4 w-4 mr-2" />
                Voltar ao Início
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
