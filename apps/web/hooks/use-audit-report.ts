import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { type ApiError, EResult, type TResult } from "@/models";

/** The most rows the API sends at once. */
const FILAS_POR_PEDIDO = 1000;

interface Pagina {
  pagina: number;
  limite: number;
}

type PedirReporte<Query, Item> = (query: Query & Pagina, signal?: AbortSignal) => Promise<TResult<{ items: Item[]; total: number }>>;

/** One page of an audit report. Never served from the cache without asking again: it grows with every action. */
export const useAuditReport = <Query extends object, Item>(nombre: string, pedir: PedirReporte<Query, Item>, query: Query & Pagina) =>
  useQuery({
    queryKey: ["audit-report", nombre, query],
    queryFn: ({ signal }) => pedir(query, signal),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });

/** Every row of a report with its filters, for the file: one request per thousand. */
export const useAuditExport = <Query extends object, Item>(pedir: PedirReporte<Query, Item>) =>
  useMutation({
    mutationFn: async (query: Query): Promise<{ items: Item[] } | { error: ApiError }> => {
      const items: Item[] = [];

      for (let pagina = 1; ; pagina++) {
        const result = await pedir({ ...query, pagina, limite: FILAS_POR_PEDIDO });

        if (result.type === EResult.ERROR) {
          return { error: result.value };
        }

        items.push(...result.value.items);

        if (result.value.items.length < FILAS_POR_PEDIDO) {
          return { items };
        }
      }
    },
  });
