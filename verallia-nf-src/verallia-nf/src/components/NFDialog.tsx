import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createNotaFiscal,
  deleteNotaFiscal,
  updateNotaFiscal,
  type NotaFiscal,
} from "@/lib/db";
import { toast } from "sonner";

type Props = {
  nf: NotaFiscal | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export default function NFDialog({ nf, open, onOpenChange }: Props) {
  const [numero, setNumero] = useState("");
  const [data, setData] = useState("");
  const [valor, setValor] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setNumero(nf?.numero ?? "");
      // converte ISO para yyyy-MM-dd para o input date
      setData(nf ? nf.data.slice(0, 10) : new Date().toISOString().slice(0, 10));
      setValor(nf ? String(nf.valor) : "");
    }
  }, [open, nf]);

  const submit = async () => {
    if (!numero.trim()) {
      toast.error("Informe o número da NF");
      return;
    }
    if (!data) {
      toast.error("Informe a data da NF");
      return;
    }
    const parsedValor = parseFloat(valor.replace(",", "."));
    if (isNaN(parsedValor) || parsedValor < 0) {
      toast.error("Informe um valor válido");
      return;
    }

    setSaving(true);
    try {
      if (nf) {
        await updateNotaFiscal({
          id: nf.id,
          numero: numero.trim(),
          data,
          valor: parsedValor,
        });
        toast.success("NF atualizada!");
      } else {
        await createNotaFiscal({
          numero: numero.trim(),
          data,
          valor: parsedValor,
        });
        toast.success("NF cadastrada!");
      }
      onOpenChange(false);
    } catch (error) {
      console.error("Erro ao salvar NF:", error);
      toast.error("Não foi possível salvar a NF");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!nf) return;
    if (!confirm(`Excluir a NF nº ${nf.numero}? Essa ação não pode ser desfeita.`)) return;
    setSaving(true);
    try {
      await deleteNotaFiscal(nf.id);
      toast.success("NF excluída");
      onOpenChange(false);
    } catch (error) {
      console.error("Erro ao excluir NF:", error);
      toast.error("Não foi possível excluir a NF");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{nf ? "Editar Nota Fiscal" : "Nova Nota Fiscal"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label htmlFor="numero">Nº NF</Label>
            <Input
              id="numero"
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
              placeholder="Ex: 1234"
            />
          </div>
          <div>
            <Label htmlFor="data">Data</Label>
            <Input
              id="data"
              type="date"
              value={data}
              onChange={(e) => setData(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="valor">Valor Total (R$)</Label>
            <Input
              id="valor"
              type="number"
              min={0}
              step="0.01"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              placeholder="0,00"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          {nf ? (
            <Button
              variant="outline"
              onClick={remove}
              className="text-danger hover:text-danger"
              disabled={saving}
            >
              Excluir
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={submit} disabled={saving}>
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
