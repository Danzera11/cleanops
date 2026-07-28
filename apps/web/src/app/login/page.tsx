"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getErrorMessage, login } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@cleanops.local");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const message = window.sessionStorage.getItem("cleanops_auth_message");
    if (message) {
      setError(message);
      window.sessionStorage.removeItem("cleanops_auth_message");
    }
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const user = await login(email, password);
      router.push(user.role === "WORKER" ? "/portal-diarista" : "/");
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-mint px-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-lg bg-white p-8 shadow-sm">
        <div className="mb-6">
          <h1 className="text-3xl font-black text-ink">CleanOps</h1>
          <p className="mt-2 text-sm text-stone-600">Entre para organizar serviços, agenda e aceite de diaristas.</p>
        </div>
        <div className="space-y-3">
          <input className="field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email" />
          <input className="field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="senha" />
          {error && <div className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          <button className="btn btn-primary w-full">Entrar</button>
        </div>
      </form>
    </main>
  );
}
