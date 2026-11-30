"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, type SessionUser } from "@/lib/client";

const accounts = [
  ["Müşteri", "customer@demo.local", "customer"],
  ["Ege", "friend@demo.local", "friend"],
  ["Ayşe", "community-ayse@demo.local", "ayse"],
  ["Kerem", "community-kerem@demo.local", "kerem"],
  ["Deniz", "community-deniz@demo.local", "deniz"],
  ["A barista", "a.barista@demo.local", "barista-a"],
  ["B barista", "b.barista@demo.local", "barista-b"],
  ["C barista", "c.barista@demo.local", "barista-c"],
  ["D barista", "d.barista@demo.local", "barista-d"],
  ["A yönetici", "a.admin@demo.local", "admin-a"],
  ["Genel yönetici", "platform@demo.local", "platform"],
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const user = await api<SessionUser>("/api/login", { method: "POST", body: { email, password } });
      if (user.role === "barista" || user.role === "admin") router.push("/barista");
      else if (user.role === "platform") router.push("/panel");
      else router.push("/shops");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Giriş olmadı.");
    }
  }

  return (
    <div className="grid two">
      <form className="card" onSubmit={submit}>
        <h1>Giriş</h1>
        <label className="muted">E-posta
          <input className="btn" style={{ width: "100%", borderRadius: 12, marginTop: 4 }} value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="muted">Parola
          <input className="btn" type="password" style={{ width: "100%", borderRadius: 12, marginTop: 4 }} value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        {error ? <p className="err">{error}</p> : null}
        <button className="btn solid" type="submit">Giriş</button>
      </form>
      <div className="card">
        <h2>Demo hesapları</h2>
        <div className="row" style={{ marginTop: 8 }}>
          {accounts.map(([label, mail, pass]) => (
            <button key={mail} className="btn" type="button" onClick={() => { setEmail(mail); setPassword(pass); }}>
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
