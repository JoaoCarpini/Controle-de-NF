import { useEffect, useState } from "react";
import { getNotasFiscais, type NotaFiscal } from "@/lib/db";

export function useNotasFiscais(): NotaFiscal[] {
  const [items, setItems] = useState<NotaFiscal[]>([]);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      try {
        const notas = await getNotasFiscais();
        if (mounted) setItems(notas);
      } catch (error) {
        console.error("Erro ao carregar notas fiscais:", error);
        if (mounted) setItems([]);
      }
    };

    load();
    window.addEventListener("estoque:changed", load);

    return () => {
      mounted = false;
      window.removeEventListener("estoque:changed", load);
    };
  }, []);

  return items;
}
