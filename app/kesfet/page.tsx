"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";

type Recipe = { id: string; title: string; author_name: string; shop_id: string; shop_name: string; dose: number; water: number; seconds: number; like_count: number; liked: boolean };

export default function FeedPage() {
  const [scope, setScope] = useState("foryou");
  const [shop, setShop] = useState("");
  const [rows, setRows] = useState<Recipe[]>([]);
  const [error, setError] = useState("");

  function load(next = scope) {
    api<Recipe[]>(`/api/feed?scope=${next}`).then(setRows).catch((err: Error) => setError(err.message));
  }
  useEffect(() => { load("foryou"); }, []);

  const shops = [...new Map(rows.map((row) => [row.shop_id, row.shop_name])).entries()];
  const shown = shop ? rows.filter((row) => row.shop_id === shop) : rows;

  return (
    <div className="grid">
      <h1>Keşfet</h1>
      {error ? <p className="err">{error}</p> : null}
      <div className="row">
        <button className={scope === "foryou" ? "btn solid" : "btn"} onClick={() => { setScope("foryou"); load("foryou"); }}>Sana göre</button>
        <button className={scope === "following" ? "btn solid" : "btn"} onClick={() => { setScope("following"); load("following"); }}>Takip</button>
        <button className={shop === "" ? "btn dark" : "btn"} onClick={() => setShop("")}>Tüm dükkânlar</button>
        {shops.map(([id, name]) => <button key={id} className={shop === id ? "btn dark" : "btn"} onClick={() => setShop(id)}>{name}</button>)}
      </div>
      <div className="grid two">
        {shown.map((recipe) => (
          <article key={recipe.id} className="card">
            <Link href={`/tarif/${recipe.id}`}><h2>{recipe.title}</h2></Link>
            <p className="muted">{recipe.author_name} · {recipe.shop_name}</p>
            <p className="muted">{recipe.dose} g · {recipe.water}° · {recipe.seconds} sn</p>
            <button className="btn" onClick={() => api(`/api/recipes/${recipe.id}/like`, { method: "POST" }).then(load)}>{recipe.liked ? "Beğenildi" : "Beğen"} · {recipe.like_count}</button>
          </article>
        ))}
      </div>
    </div>
  );
}
