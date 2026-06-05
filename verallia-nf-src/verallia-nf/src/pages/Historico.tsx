import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Calendar, X, History as HistoryIcon } from "lucide-react";
import { getNotasFiscais, type NotaFiscal } from "@/lib/db";

function formatBRL(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR");
}

function getMesKey(iso: string) {
  return iso.slice(0, 7);
}

function getMesLabel(key: string) {
  const [year, month] = key.split("-");
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}

export default function Historico() {
  const [notas, setNotas] = useState<NotaFiscal[]>([]);
  const [search, setSearch] = useState("");
  const [mesFiltro, setMesFiltro] = useState("all");

  const refresh = useCallback(async () => {
    try {
      const data = await getNotasFiscais();
      setNotas(data);
    } catch (error) {
      console.error("Erro ao carregar histórico:", error);
      setNotas([]);
    }
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener("estoque:changed", refresh);
    return () => window.removeEventListener("estoque:changed", refresh);
  }, [refresh]);

  const meses = useMemo(() => {
    const keys = Array.from(new Set(notas.map((n) => getMesKey(n.data)))).sort().reverse();
    return keys.map((k) => ({ key: k, label: getMesLabel(k) }));
  }, [notas]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return notas.filter((n) => {
      if (mesFiltro !== "all" && getMesKey(n.data) !== mesFiltro) return false;
      if (q) {
        return (
          n.numero.toLowerCase().includes(q) ||
          formatDate(n.data).includes(q) ||
          String(n.valor).includes(q)
        );
      }
      return true;
    });
  }, [notas, search, mesFiltro]);

  const totalFiltrado = filtered.reduce((acc, n) => acc + n.valor, 0);

  const limparFiltros = () => {
    setSearch("");
    setMesFiltro("all");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Histórico</h1>
        <p className="text-muted-foreground mt-1">
          Base de pesquisa das notas fiscais registradas. Filtre por mês ou número da NF.
        </p>
      </div>

      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por número, data ou valor"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 h-11"
          />
        </div>

        <Select value={mesFiltro} onValueChange={setMesFiltro}>
          <SelectTrigger className="h-11 w-52">
            <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
            <SelectValue placeholder="Todos os meses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os meses</SelectItem>
            {meses.map((m) => (
              <SelectItem key={m.key} value={m.key}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button variant="outline" className="h-11" onClick={limparFiltros}>
          Limpar filtros
        </Button>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-card border rounded-xl p-5 shadow-[var(--shadow-soft)]">
          <p className="text-sm text-muted-foreground">Notas encontradas</p>
          <p className="text-3xl font-bold mt-1">{filtered.length}</p>
        </div>
        <div className="bg-card border rounded-xl p-5 shadow-[var(--shadow-soft)]">
          <p className="text-sm text-muted-foreground">Total filtrado</p>
          <p className="text-3xl font-bold mt-1">{formatBRL(totalFiltrado)}</p>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-card border rounded-xl p-12 text-center">
          <HistoryIcon className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
          <p className="font-medium">Nenhuma nota fiscal encontrada</p>
        </div>
      ) : (
        <div className="bg-card border rounded-xl overflow-hidden shadow-[var(--shadow-soft)]">
          <table className="w-full">
            <thead className="bg-muted/40 text-left text-sm">
              <tr>
                <th className="px-4 py-3 font-medium">Nº NF</th>
                <th className="px-4 py-3 font-medium">Data</th>
                <th className="px-4 py-3 font-medium text-right">Valor total</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((nf) => (
                <tr key={nf.id} className="border-t hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3 font-medium">{nf.numero}</td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDate(nf.data)}</td>
                  <td className="px-4 py-3 font-semibold tabular-nums text-right">
                    {formatBRL(nf.valor)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
