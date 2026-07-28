"use client";

import { FormEvent, useEffect, useState } from "react";
import { api, getErrorMessage } from "@/lib/api";
import { PageTitle } from "@/components/page-title";
import { EmptyState, ErrorState, LoadingState } from "@/components/data-list";

type Client = { id: string; name: string; phone: string; email?: string; addresses: Array<{ city: string; district: string }> };

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [form, setForm] = useState({ name: "", phone: "", email: "", street: "", number: "", district: "", city: "Uberlandia", state: "MG" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    setLoading(true);
    try {
      setClients(await api<Client[]>("/clients"));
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
      await api("/clients", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          email: form.email || undefined,
          addresses: [{ street: form.street, number: form.number, district: form.district, city: form.city, state: form.state }]
        })
      });
      setForm({ name: "", phone: "", email: "", street: "", number: "", district: "", city: "Uberlandia", state: "MG" });
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageTitle title="Clientes" subtitle="Cadastre contratantes e endereços de execução dos serviços." />
      <form onSubmit={submit} className="panel mb-5 grid gap-3 md:grid-cols-4">
        {(["name", "phone", "email", "street", "number", "district", "city", "state"] as const).map((key) => (
          <input key={key} className="field" placeholder={key} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
        ))}
        <button className="btn btn-primary md:col-span-4" disabled={saving}>{saving ? "Salvando..." : "Salvar cliente"}</button>
      </form>
      {error && <div className="mb-5"><ErrorState message={error} onRetry={load} /></div>}
      {loading && <LoadingState label="Carregando clientes..." />}
      {!loading && !error && clients.length === 0 && <EmptyState label="Nenhum cliente cadastrado." />}
      <div className="grid gap-3">
        {!loading && !error && clients.map((client) => (
          <div className="panel" key={client.id}>
            <div className="font-bold">{client.name}</div>
            <div className="text-sm text-stone-600">{client.phone} {client.email ? `- ${client.email}` : ""}</div>
            <div className="mt-1 text-xs text-stone-500">{client.addresses.map((a) => `${a.district}/${a.city}`).join(", ")}</div>
          </div>
        ))}
      </div>
    </>
  );
}
