"use client";

import { FormEvent, useEffect, useState } from "react";
import { api, getErrorMessage } from "@/lib/api";
import { PageTitle } from "@/components/page-title";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/data-list";

type Worker = { id: string; name: string; phone: string; city: string; status: string; rating: string };

export default function WorkersPage() {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [form, setForm] = useState({ name: "", phone: "", email: "", city: "Uberlandia" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function load() {
    setError("");
    setLoading(true);
    try {
      setWorkers(await api<Worker[]>("/workers"));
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
      await api("/workers", { method: "POST", body: JSON.stringify({ ...form, email: form.email || undefined }) });
      setForm({ name: "", phone: "", email: "", city: "Uberlandia" });
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageTitle title="Diaristas e terceiros" subtitle="Gerencie profissionais, cidades atendidas e status operacional." />
      <form onSubmit={submit} className="panel mb-5 grid gap-3 md:grid-cols-4">
        {(["name", "phone", "email", "city"] as const).map((key) => (
          <input key={key} className="field" placeholder={key} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
        ))}
        <button className="btn btn-primary md:col-span-4" disabled={saving}>{saving ? "Salvando..." : "Salvar diarista"}</button>
      </form>
      {error && <div className="mb-5"><ErrorState message={error} onRetry={load} /></div>}
      {loading && <LoadingState label="Carregando diaristas..." />}
      {!loading && !error && workers.length === 0 && <EmptyState label="Nenhuma diarista cadastrada." />}
      <div className="grid gap-3 md:grid-cols-2">
        {!loading && !error && workers.map((worker) => (
          <div className="panel" key={worker.id}>
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold">{worker.name}</div>
              <StatusBadge status={worker.status} />
            </div>
            <div className="text-sm text-stone-600">{worker.phone} - {worker.city}</div>
            <div className="mt-1 text-xs text-stone-500">Avaliacao {worker.rating}</div>
          </div>
        ))}
      </div>
    </>
  );
}
