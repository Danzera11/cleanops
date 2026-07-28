"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, MapPin } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { PageTitle } from "@/components/page-title";
import { EmptyState, ErrorState, LoadingState, formatCurrency, formatDateTime } from "@/components/data-list";

type AvailableOrder = { id: string; scheduledAt: string; workerPrice: string; serviceType: { name: string }; address: { district: string; city: string; state: string } };

export default function AvailableOrdersPage() {
  const [orders, setOrders] = useState<AvailableOrder[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  async function load() {
    setError("");
    setLoading(true);
    try {
      setOrders(await api<AvailableOrder[]>("/orders/available"));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => void load(), []);

  async function accept(id: string) {
    setMessage("");
    try {
      await api(`/orders/${id}/accept`, { method: "POST" });
      setMessage("Serviço aceito. Os detalhes completos foram liberados no portal da diarista.");
      await load();
    } catch (err) {
      setMessage(getErrorMessage(err));
    }
  }

  return (
    <>
      <PageTitle title="Serviços disponíveis" subtitle="Lista segura para diaristas: região e repasse aparecem antes do aceite; endereço completo só depois." />
      {message && <div className="mb-4 rounded-md bg-mint p-3 text-sm font-semibold text-moss">{message}</div>}
      {error && <ErrorState message={error} onRetry={load} />}
      {loading && <LoadingState label="Carregando serviços disponíveis..." />}
      {!loading && !error && orders.length === 0 ? <EmptyState label="Nenhum serviço disponível para aceite." /> : !loading && !error ? <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {orders.map((order) => (
          <div className="panel" key={order.id}>
            <div className="font-black text-ink">{order.serviceType.name}</div>
            <div className="mt-2 text-sm text-stone-600">{formatDateTime(order.scheduledAt)}</div>
            <div className="mt-1 flex items-center gap-1 text-sm text-stone-600"><MapPin size={15} />{order.address.district}/{order.address.city}</div>
            <div className="mt-4 text-2xl font-black text-moss">{formatCurrency(order.workerPrice)}</div>
            <button className="btn btn-primary mt-4 w-full" onClick={() => accept(order.id)}><CheckCircle2 size={16} />Aceitar serviço</button>
          </div>
        ))}
      </div> : null}
    </>
  );
}
