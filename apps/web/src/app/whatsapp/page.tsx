"use client";

import { useEffect, useState } from "react";
import { api, getErrorMessage } from "@/lib/api";
import { PageTitle } from "@/components/page-title";
import { EmptyState, ErrorState, LoadingState, StatusBadge, formatDateTime } from "@/components/data-list";

type Log = { id: string; phone: string; message: string; provider?: string; direction: string; status: string; createdAt: string; error?: string; payload?: unknown; response?: unknown; metadata?: { type?: string; serviceOrderId?: string; workerId?: string; mocked?: boolean } };

export default function WhatsappPage() {
  const [logs, setLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  async function load() {
    setError("");
    setLoading(true);
    try {
      setLogs(await api<Log[]>("/whatsapp/logs"));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => void load(), []);

  return (
    <>
      <PageTitle title="WhatsApp Logs" subtitle="Rastreabilidade de mensagens mockadas e assíncronas processadas pela fila BullMQ." />
      {error && <div className="mb-5"><ErrorState message={error} onRetry={load} /></div>}
      {loading && <LoadingState label="Carregando logs de WhatsApp..." />}
      <div className="panel overflow-hidden p-0">
        {!loading && !error && logs.length === 0 ? <div className="p-5"><EmptyState label="Nenhuma mensagem registrada." /></div> : !loading && !error ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse">
              <thead>
                <tr className="table-head">
                  <th className="px-4 py-3">Destinatário</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Data/Hora</th>
                  <th className="px-4 py-3">Payload resumido</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-stone-50">
                    <td className="table-cell">
                      <strong>{log.phone}</strong>
                      <div className="text-xs text-stone-500">{log.direction} | {log.provider ?? "mock"}</div>
                    </td>
                    <td className="table-cell">{log.metadata?.type ?? "MESSAGE"}</td>
                    <td className="table-cell"><StatusBadge status={log.status} /></td>
                    <td className="table-cell">{formatDateTime(log.createdAt)}</td>
                    <td className="table-cell">
                      <div className="line-clamp-2 max-w-xl text-stone-600">{log.message}</div>
                      <div className="mt-1 text-xs text-stone-400">OS {log.metadata?.serviceOrderId?.slice(-6) ?? "-"} | mock {String(log.metadata?.mocked ?? false)}</div>
                      {log.error && <div className="mt-1 text-xs font-bold text-red-600">{log.error}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </>
  );
}
