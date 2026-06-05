import { useCallback, useEffect, useMemo, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getNotasFiscais, type NotaFiscal } from "@/lib/db";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

function formatBRL(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

type MesResumo = {
  key: string;   // "2026-06"
  label: string; // "junho de 2026"
  total: number;
  count: number;
};

function getMesKey(iso: string) {
  return iso.slice(0, 7); // "2026-06"
}

function getMesLabel(key: string) {
  const [year, month] = key.split("-");
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}

export default function ResumoMensal() {
  const [notas, setNotas] = useState<NotaFiscal[]>([]);

  const refresh = useCallback(async () => {
    try {
      const data = await getNotasFiscais();
      setNotas(data);
    } catch (error) {
      console.error("Erro ao carregar notas:", error);
      setNotas([]);
    }
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener("estoque:changed", refresh);
    return () => window.removeEventListener("estoque:changed", refresh);
  }, [refresh]);

  const meses = useMemo<MesResumo[]>(() => {
    const map = new Map<string, MesResumo>();
    for (const nf of notas) {
      const key = getMesKey(nf.data);
      const existing = map.get(key);
      if (existing) {
        existing.total += nf.valor;
        existing.count += 1;
      } else {
        map.set(key, {
          key,
          label: getMesLabel(key),
          total: nf.valor,
          count: 1,
        });
      }
    }
    // ordenar por data asc
    return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [notas]);

  const totalGeral = meses.reduce((acc, m) => acc + m.total, 0);

  const chartData = meses.map((m) => ({
    name: m.label,
    valor: m.total,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Resumo mensal</h1>
        <p className="text-muted-foreground mt-1">
          Veja o total de cada mês e um gráfico com a evolução dos valores.
        </p>
      </div>

      <Tabs defaultValue="totais">
        <TabsList>
          <TabsTrigger value="totais">Totais mensais</TabsTrigger>
          <TabsTrigger value="grafico">Gráfico</TabsTrigger>
        </TabsList>

        <TabsContent value="totais" className="mt-4">
          <div className="bg-card border rounded-xl p-6 shadow-[var(--shadow-soft)] mb-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total geral</p>
                <p className="text-3xl font-bold mt-1">{formatBRL(totalGeral)}</p>
              </div>
              <p className="text-sm text-muted-foreground">
                {meses.length} {meses.length === 1 ? "mês" : "mês(es)"} com notas fiscais
              </p>
            </div>
          </div>

          {meses.length === 0 ? (
            <div className="bg-card border rounded-xl p-12 text-center">
              <p className="font-medium text-muted-foreground">Nenhuma nota fiscal cadastrada ainda</p>
            </div>
          ) : (
            <div className="bg-card border rounded-xl overflow-hidden shadow-[var(--shadow-soft)]">
              <table className="w-full">
                <thead className="bg-muted/40 text-left text-sm">
                  <tr>
                    <th className="px-4 py-3 font-medium">Mês</th>
                    <th className="px-4 py-3 font-medium text-right">Valor total</th>
                    <th className="px-4 py-3 font-medium text-right">Notas</th>
                  </tr>
                </thead>
                <tbody>
                  {[...meses].reverse().map((m) => (
                    <tr key={m.key} className="border-t hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3">{m.label}</td>
                      <td className="px-4 py-3 font-semibold tabular-nums text-right">
                        {formatBRL(m.total)}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-right text-muted-foreground">
                        {m.count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="grafico" className="mt-4">
          {meses.length === 0 ? (
            <div className="bg-card border rounded-xl p-12 text-center">
              <p className="font-medium text-muted-foreground">Nenhum dado para exibir</p>
            </div>
          ) : (
            <div className="bg-card border rounded-xl p-6 shadow-[var(--shadow-soft)]">
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={chartData} margin={{ top: 8, right: 16, left: 16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                  />
                  <YAxis
                    tickFormatter={(v) =>
                      `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
                    }
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    width={90}
                  />
                  <Tooltip
                    formatter={(value: number) => [formatBRL(value), "Valor"]}
                    labelStyle={{ fontWeight: 600 }}
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "0.5rem",
                    }}
                  />
                  <Bar dataKey="valor" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
