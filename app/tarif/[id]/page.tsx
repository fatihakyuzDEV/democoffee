"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";

type Recipe = {
  id: string; title: string; steps: string; author_id: string; author_name: string; shop_id: string; shop_name: string;
  product_id: string; product_name: string; option_name: string | null; is_bean: boolean;
  dose: number; water: number; seconds: number; like_count: number; liked: boolean; saved: boolean; following: boolean; badges: string[];
};

export default function RecipePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [error, setError] = useState("");

  function load() {
    api<Recipe>(`/api/recipes/${params.id}`).then(setRecipe).catch((err: Error) => setError(err.message));
  }
  useEffect(load, [params.id]);

  async function order() {
    if (!recipe) return;
    const menu = await api<{ menu: { id: string; options: { id: string; name: string }[] }[] }>(`/api/shops/${recipe.shop_id}`);
    const product = menu.menu.find((item) => item.id === recipe.product_id);
    const option = product?.options.find((item) => item.name === recipe.option_name);
    await api("/api/cart", { method: "POST", body: { shop_id: recipe.shop_id, product_id: recipe.product_id, option_id: option?.id ?? null, qty: 1 } });
    router.push(`/shops/${recipe.shop_id}`);
  }

  return (
    <div className="card" style={{ maxWidth: 560 }}>
      <h1>{recipe?.title ?? "Tarif"}</h1>
      {error ? <p className="err">{error}</p> : null}
      {recipe ? (
        <>
          <p className="muted">{recipe.author_name} · {recipe.shop_name} · {recipe.badges.join(" · ")}</p>
          <p>{recipe.steps}</p>
          <p className="muted">{recipe.dose} g · {recipe.water}° · {recipe.seconds} sn · {recipe.is_bean ? "Çekirdek" : "İçecek"}: {recipe.product_name}</p>
          <div className="row">
            <button className="btn" onClick={() => api(`/api/recipes/${recipe.id}/like`, { method: "POST" }).then(load)}>{recipe.liked ? "Beğenildi" : "Beğen"} · {recipe.like_count}</button>
            <button className="btn" onClick={() => api(`/api/recipes/${recipe.id}/save`, { method: "POST" }).then(load)}>{recipe.saved ? "Kayıtlı" : "Kaydet"}</button>
            <button className="btn" onClick={() => api(`/api/follow/${recipe.author_id}`, { method: "POST" }).then(load)}>{recipe.following ? "Takipte" : "Takip et"}</button>
            <button className="btn solid" onClick={() => order().catch((err: Error) => setError(err.message))}>Bunu sipariş et</button>
          </div>
        </>
      ) : null}
    </div>
  );
}
