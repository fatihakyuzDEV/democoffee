"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type SessionUser } from "@/lib/client";

type Recipe = { id: string; title: string; author_name: string };
type Person = { id: string; name: string };

export default function ProfilePage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [mine, setMine] = useState<Recipe[]>([]);
  const [saved, setSaved] = useState<Recipe[]>([]);
  const [people, setPeople] = useState<Person[]>([]);

  function load() {
    api<SessionUser>("/api/me").then(setUser);
    api<Recipe[]>("/api/recipes/mine").then(setMine);
    api<Recipe[]>("/api/recipes/saved").then(setSaved);
    api<Person[]>("/api/following").then(setPeople);
  }
  useEffect(load, []);

  return (
    <div className="grid">
      <h1>{user?.name ?? "Profil"}</h1>
      <section>
        <h2>Tariflerim</h2>
        {mine.length === 0 ? <p className="muted">Henüz tarifin yok.</p> : null}
        {mine.map((recipe) => <Link key={recipe.id} href={`/tarif/${recipe.id}`} className="card" style={{ display: "block", marginTop: 8 }}>{recipe.title}</Link>)}
      </section>
      <section>
        <h2>Kaydettiklerim</h2>
        {saved.length === 0 ? <p className="muted">Kaydettiğin tarif burada durur.</p> : null}
        {saved.map((recipe) => <Link key={recipe.id} href={`/tarif/${recipe.id}`} className="card" style={{ display: "block", marginTop: 8 }}>{recipe.title} · {recipe.author_name}</Link>)}
      </section>
      <section>
        <h2>Takip</h2>
        {people.length === 0 ? <p className="muted">Henüz kimseyi takip etmiyorsun.</p> : null}
        {people.map((person) => (
          <p key={person.id} className="row" style={{ justifyContent: "space-between" }}>
            <span>{person.name}</span>
            <button className="btn" onClick={() => api(`/api/follow/${person.id}`, { method: "POST" }).then(load)}>Çık</button>
          </p>
        ))}
      </section>
    </div>
  );
}
