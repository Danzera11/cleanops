"use client";

import { FormEvent, useEffect, useState } from "react";
import { CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { ErrorState, LoadingState } from "@/components/data-list";

type ServiceType = { id: string; name: string; description?: string };

type QuoteForm = {
  name: string;
  phone: string;
  email: string;
  serviceTypeId: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
  requestedDate: string;
  requestedTime: string;
  metragem: string;
  notes: string;
};

const initialForm: QuoteForm = {
  name: "",
  phone: "",
  email: "",
  serviceTypeId: "",
  street: "",
  number: "",
  complement: "",
  district: "",
  city: "Uberlandia",
  state: "MG",
  requestedDate: "",
  requestedTime: "",
  metragem: "",
  notes: ""
};

export default function SolicitarOrcamentoPage() {
  const [serviceTypes, setServiceTypes] = useState<ServiceType[]>([]);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function load() {
    setError("");
    setLoading(true);
    try {
      const data = await api<ServiceType[]>("/public/service-types");
      setServiceTypes(data);
      setForm((current) => ({ ...current, serviceTypeId: current.serviceTypeId || data[0]?.id || "" }));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => void load(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSending(true);
    try {
      await api("/public/quote-requests", {
        method: "POST",
        body: JSON.stringify({ ...form, metragem: form.metragem || undefined })
      });
      setSuccess(true);
      setForm(initialForm);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="min-h-screen bg-stone-50 text-ink">
      <section className="mx-auto grid min-h-screen max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
        <div>
          <div className="mb-5 inline-flex items-center gap-2 rounded-md bg-mint px-3 py-2 text-sm font-black text-moss">
            <Sparkles size={16} />
            CleanOps
          </div>
          <h1 className="max-w-xl text-4xl font-black leading-tight text-ink md:text-5xl">Solicite seu orçamento de limpeza</h1>
          <p className="mt-4 max-w-lg text-base font-medium text-stone-600">
            Envie os dados do local e nossa equipe retorna pelo WhatsApp com a análise e próximos passos.
          </p>
          {success && (
            <div className="mt-6 rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-800">
              <CheckCircle2 className="mb-2" size={20} />
              Recebemos sua solicitação. Ela entrou como lead no painel operacional.
            </div>
          )}
        </div>

        <form className="panel space-y-4" onSubmit={submit}>
          <div>
            <h2 className="text-xl font-black">Dados do orçamento</h2>
            <p className="mt-1 text-sm text-stone-500">Campos essenciais para análise comercial.</p>
          </div>
          {loading ? <LoadingState label="Carregando serviços..." /> : null}
          {error ? <ErrorState message={error} onRetry={load} /> : null}
          {!loading && !error ? (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="field-label">Nome
                  <input className="input mt-1" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </label>
                <label className="field-label">WhatsApp
                  <input className="input mt-1" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="5534999999999" />
                </label>
                <label className="field-label">E-mail
                  <input className="input mt-1" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </label>
                <label className="field-label">Tipo de limpeza
                  <select className="input mt-1" required value={form.serviceTypeId} onChange={(e) => setForm({ ...form, serviceTypeId: e.target.value })}>
                    {serviceTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
                  </select>
                </label>
                <label className="field-label md:col-span-2">Rua
                  <input className="input mt-1" required value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} />
                </label>
                <label className="field-label">Número
                  <input className="input mt-1" required value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} />
                </label>
                <label className="field-label">Complemento
                  <input className="input mt-1" value={form.complement} onChange={(e) => setForm({ ...form, complement: e.target.value })} />
                </label>
                <label className="field-label">Bairro
                  <input className="input mt-1" required value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} />
                </label>
                <label className="field-label">Cidade
                  <input className="input mt-1" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                </label>
                <label className="field-label">Data desejada
                  <input className="input mt-1" type="date" value={form.requestedDate} onChange={(e) => setForm({ ...form, requestedDate: e.target.value })} />
                </label>
                <label className="field-label">Melhor horário
                  <input className="input mt-1" value={form.requestedTime} onChange={(e) => setForm({ ...form, requestedTime: e.target.value })} placeholder="Manhã, tarde ou 09:00" />
                </label>
                <label className="field-label">Metragem aproximada
                  <input className="input mt-1" type="number" min="0" value={form.metragem} onChange={(e) => setForm({ ...form, metragem: e.target.value })} />
                </label>
              </div>
              <label className="field-label block">Observações
                <textarea className="input mt-1 min-h-28" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </label>
              <button className="btn btn-primary w-full" disabled={sending || serviceTypes.length === 0}>
                {sending && <Loader2 className="animate-spin" size={16} />}
                Enviar solicitação
              </button>
            </>
          ) : null}
        </form>
      </section>
    </main>
  );
}
