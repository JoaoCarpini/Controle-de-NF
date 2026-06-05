import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Search, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getNotasFiscais, type NotaFiscal } from "@/lib/db";
import NFDialog from "@/components/NFDialog";

function formatBRL(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR");
}

export default function Index() {
  const [notas, setNotas] = useState<NotaFiscal[]>([]);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editNF, setEditNF] = useState<NotaFiscal | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await getNotasFiscais();
      setNotas(data);
    } catch (error) {
      console.error("Erro ao carregar notas fiscais:", error);
      setNotas([]);
    }
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener("estoque:changed", refresh);
    return () => window.removeEventListener("estoque:changed", refresh);
  }, [refresh]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return notas;
    return notas.filter(
      (n) =>
        n.numero.toLowerCase().includes(q) ||
        formatDate(n.data).includes(q)
    );
  }, [notas, search]);

  const total = filtered.reduce((acc, n) => acc + n.valor, 0);

  const openNew = () => {
    setEditNF(null);
    setDialogOpen(true);
  };

  const openEdit = (nf: NotaFiscal) => {
    setEditNF(nf);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold">Notas fiscais</h1>
          <p className="text-muted-foreground mt-1">
            {notas.length} {notas.length === 1 ? "nota cadastrada" : "notas cadastradas"}
          </p>
        </div>
        <Button size="lg" onClick={openNew}>
          <Plus className="h-5 w-5 mr-1" /> Nova NF
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por número ou data..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 h-12"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-card border rounded-xl p-12 text-center">
          <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
          <p className="font-medium">
            {notas.length === 0 ? "Nenhuma nota fiscal cadastrada ainda" : "Nada encontrado"}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            {notas.length === 0
              ? 'Clique em "Nova NF" para começar.'
              : "Tente outro termo de busca."}
          </p>
        </div>
      ) : (
        <div className="bg-card border rounded-xl overflow-hidden shadow-[var(--shadow-soft)]">
          <table className="w-full">
            <thead className="bg-muted/40 text-left text-sm">
              <tr>
                <th className="px-4 py-3 font-medium">Nº NF</th>
                <th className="px-4 py-3 font-medium">Data</th>
                <th className="px-4 py-3 font-medium text-right">Valor Total (R$)</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((nf) => (
                <tr
                  key={nf.id}
                  className="border-t hover:bg-muted/20 transition-colors cursor-pointer"
                  onClick={() => openEdit(nf)}
                >
                  <td className="px-4 py-3 font-medium">{nf.numero}</td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDate(nf.data)}</td>
                  <td className="px-4 py-3 font-semibold tabular-nums text-right">
                    {formatBRL(nf.valor)}
                  </td>
                </tr>
              ))}
              <tr className="border-t bg-muted/20">
                <td className="px-4 py-3 font-bold">TOTAL</td>
                <td />
                <td className="px-4 py-3 font-bold tabular-nums text-right">
                  {formatBRL(total)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <NFDialog
        nf={editNF}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      />
    </div>
  );
}
