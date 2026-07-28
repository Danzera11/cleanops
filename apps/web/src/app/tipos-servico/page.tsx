"use client";

import { FormEvent, useEffect, useState } from "react";
import { api, getErrorMessage } from "@/lib/api";
import { PageTitle } from "@/components/page-title";
import { EmptyState, ErrorState, LoadingState } from "@/components/data-list";

type ServiceType = { id: string; name: string; basePrice: string; description?: string; active: boolean };

export default function ServiceTypesPage() {
  const [items, setItems] = useState<ServiceType[]>([]);
  const [form, setForm] = useState({ name: "", basePrice: "0", description: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function load() {
    setError("");
    setLoading(true);
    try {
      setItems(await api<ServiceType[]>("/service-types"));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => void load(), []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await api("/service-types", { method: "POST", body: JSON.stringify({ ...form, basePrice: Number(form.basePrice) }) });
      setForm({ name: "", basePrice: "0", description: "" });
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageTitle title="Tipos de serviço" subtitle="Configure limpezas disponíveis e valores base." />
      <form onSubmit={submit} className="panel mb-5 grid gap-3 md:grid-cols-3">
        <input className="field" placeholder="Nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input className="field" type="number" placeholder="Valor base" value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} />
        <input className="field" placeholder="Descrição" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <button className="btn btn-primary md:col-span-3" disabled={saving}>{saving ? "Salvando..." : "Salvar tipo"}</button>
      </form>
      {error && <div className="mb-5"><ErrorState message={error} onRetry={load} /></div>}
      {loading && <LoadingState label="Carregando tipos de serviço..." />}
      {!loading && !error && items.length === 0 && <EmptyState label="Nenhum tipo de serviço cadastrado." />}
      <div className="grid gap-3 md:grid-cols-3">
        {!loading && !error && items.map((item) => (
          <div className="panel" key={item.id}>
            <div className="font-bold">{item.name}</div>
            <div className="text-sm text-stone-600">R$ {item.basePrice}</div>
            <p className="mt-2 text-sm text-stone-500">{item.description}</p>
          </div>
        ))}
      </div>
    </>
  );
}
