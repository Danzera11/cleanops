"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Eye, Megaphone, Plus, XCircle } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { PageTitle } from "@/components/page-title";
import { EmptyState, ErrorState, LoadingState, StatusBadge, formatCurrency, formatDateTime } from "@/components/data-list";

type Order = {
  id: string;
  status: string;
  scheduledAt: string;
  customerPrice: string;
  workerPrice: string;
  paymentStatus?: string;
  payoutStatus?: string;
  repassePago?: boolean;
  repassePagoEm?: string;
  client: { name: string };
  serviceType: { name: string };
  address: { district: string; city: string };
  worker?: { name: string };
};

const tabs = [
  { key: "leads", label: "Leads", statuses: ["LEAD", "ORCAMENTO_EM_ANALISE"] },
  { key: "orcamentos", label: "Orçamentos", statuses: ["ORCAMENTO_ENVIADO", "AGUARDANDO_APROVACAO_CLIENTE", "RECUSADO"] },
  { key: "aprovados", label: "Aprovados / Agenda", statuses: ["APROVADO", "AGUARDANDO_AGENDAMENTO", "AGENDADO"] },
  { key: "diaristas", label: "Diaristas", statuses: ["AGUARDANDO_DIARISTA", "PUBLICADO_PARA_DIARISTAS", "DIARISTA_CONFIRMADA"] },
  { key: "execucao", label: "Execução", statuses: ["EM_ANDAMENTO"] },
  { key: "finalizados", label: "Finalizados", statuses: ["FINALIZADO"] },
  { key: "cancelados", label: "Cancelados", statuses: ["CANCELADO"] }
];

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [tabKey, setTabKey] = useState("leads");
  const [statusFilter, setStatusFilter] = useState("");
  const [clientFilter, setClientFilter] = useState("");
  const [workerFilter, setWorkerFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [payoutFilter, setPayoutFilter] = useState("");
  async function load() {
    setError("");
    setLoading(true);
    try {
      setOrders(await api<Order[]>("/orders"));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => void load(), []);

  async function publish(id: string) {
    setBusyId(id);
    setError("");
    try {
      await api(`/orders/${id}/publish`, { method: "PATCH", body: JSON.stringify({ mode: "TODAS" }) });
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId("");
    }
  }

  const activeTab = tabs.find((tab) => tab.key === tabKey) ?? tabs[0];
  const visibleOrders = useMemo(() => {
    return orders.filter((order) => {
      if (!activeTab.statuses.includes(order.status)) return false;
      if (statusFilter && order.status !== statusFilter) return false;
      if (clientFilter && !order.client.name.toLowerCase().includes(clientFilter.toLowerCase())) return false;
      if (workerFilter && !(order.worker?.name ?? "").toLowerCase().includes(workerFilter.toLowerCase())) return false;
      if (paymentFilter && order.paymentStatus !== paymentFilter) return false;
      if (payoutFilter === "PAGO" && !order.repassePago && order.payoutStatus !== "PAGO") return false;
      if (payoutFilter === "PENDENTE" && (order.repassePago || order.payoutStatus === "PAGO")) return false;
      return true;
    });
  }, [activeTab, clientFilter, orders, paymentFilter, payoutFilter, statusFilter, workerFilter]);

  async function cancel(id: string) {
    setBusyId(id);
    setError("");
    try {
      await api(`/orders/${id}/cancel`, { method: "PATCH" });
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId("");
    }
  }

  return (
    <>
      <PageTitle
        title="Ordens de serviço"
        subtitle="O centro da operação: status, agenda, diarista, valores, publicação e histórico."
        action={<Link className="btn btn-primary" href="/ordens/nova"><Plus size={16} />Nova OS</Link>}
      />
      {error && <div className="mb-5"><ErrorState message={error} onRetry={load} /></div>}
      {loading && <LoadingState label="Carregando ordens de serviço..." />}
      {!loading && !error && (
        <div className="mb-5 space-y-4">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                className={`whitespace-nowrap rounded-md px-3 py-2 text-sm font-black ring-1 transition ${tab.key === tabKey ? "bg-ink text-white ring-ink" : "bg-white text-stone-600 ring-stone-200 hover:bg-stone-50"}`}
                onClick={() => {
                  setTabKey(tab.key);
                  setStatusFilter("");
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="grid gap-3 rounded-md border border-stone-200 bg-white p-4 md:grid-cols-5">
            <select className="input" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="">Todos os status</option>
              {activeTab.statuses.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
            <input className="input" placeholder="Cliente" value={clientFilter} onChange={(event) => setClientFilter(event.target.value)} />
            <input className="input" placeholder="Diarista" value={workerFilter} onChange={(event) => setWorkerFilter(event.target.value)} />
            <select className="input" value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value)}>
              <option value="">Pagamento cliente</option>
              <option value="PENDENTE">Pendente</option>
              <option value="PARCIAL">Parcial</option>
              <option value="PAGO">Pago</option>
            </select>
            <select className="input" value={payoutFilter} onChange={(event) => setPayoutFilter(event.target.value)}>
              <option value="">Repasse</option>
              <option value="PENDENTE">Pendente</option>
              <option value="PAGO">Pago</option>
            </select>
          </div>
        </div>
      )}
      <div className="panel overflow-hidden p-0">
        {!loading && !error && visibleOrders.length === 0 ? (
          <div className="p-5"><EmptyState label="Nenhuma OS cadastrada ainda." /></div>
        ) : !loading && !error ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse">
              <thead>
                <tr className="table-head">
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Serviço</th>
                  <th className="px-4 py-3">Data/Hora</th>
                  <th className="px-4 py-3">Diarista</th>
                  <th className="px-4 py-3">Valores</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {visibleOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-stone-50">
                    <td className="table-cell"><StatusBadge status={order.status} /></td>
                    <td className="table-cell">
                      <strong>{order.client.name}</strong>
                      <div className="text-xs text-stone-500">{order.address.district}/{order.address.city}</div>
                    </td>
                    <td className="table-cell">{order.serviceType.name}</td>
                    <td className="table-cell font-bold">{formatDateTime(order.scheduledAt)}</td>
                    <td className="table-cell">{order.worker?.name ?? "Sem diarista"}</td>
                    <td className="table-cell">
                      <div>Cliente: <strong>{formatCurrency(order.customerPrice)}</strong></div>
                      <div className="text-xs text-stone-500">Repasse: {formatCurrency(order.workerPrice)}</div>
                      {order.status === "FINALIZADO" && <div className="mt-1 text-xs text-stone-500">Cliente {order.paymentStatus ?? "PENDENTE"} / Repasse {order.repassePago ? "PAGO" : order.payoutStatus ?? "PENDENTE"}</div>}
                    </td>
                    <td className="table-cell">
                      <div className="flex justify-end gap-2">
                        <Link className="btn btn-secondary px-3" href={`/ordens/${order.id}`}><Eye size={15} />Detalhes</Link>
                        {["AGUARDANDO_DIARISTA", "AGENDADO"].includes(order.status) && <button className="btn btn-secondary px-3" disabled={busyId === order.id} onClick={() => publish(order.id)}><Megaphone size={15} />Publicar</button>}
                        {!["FINALIZADO", "CANCELADO"].includes(order.status) && <button className="btn btn-danger px-3" disabled={busyId === order.id} onClick={() => cancel(order.id)}><XCircle size={15} />Cancelar</button>}
                      </div>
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
