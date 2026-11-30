"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, money } from "@/lib/client";

type Product = { id: string; name: string; price: number; options: { id: string; name: string; price: number }[] };
type ShopMenu = { id: string; name: string; place: string; menu: Product[] };
type Drink = { name: string; option?: string; story: string; photo: string };

const drinks: Record<string, Drink> = {
  espresso: { name: "Espresso", photo: "/menu/espresso.jpg", story: "Küçük bir fincan, üstü fındık renkli krema. İki yudumda biter, ağızda kakao kalır." },
  cortado: { name: "Cortado", photo: "/menu/cortado.jpg", story: "Espresso ile aynı boy sıcak süt. Sertlik durur, kenarı yumuşar. Kısa ama tok bir fincan." },
  "flat-white": { name: "Flat White", photo: "/menu/flat-white.jpg", story: "İnce, kadifemsi süt. Fincanın üstünde küçük bir desen. Tatlı değil, yumuşak." },
  vanilla: { name: "Vanilla Latte", option: "Vanilya", photo: "/menu/vanilla-latte.jpg", story: "Sıcak süt, vanilya en sonda. Tatlı ama ağır değil. Akşam fincanı gibi." },
  filtre: { name: "Filtre Kahve", photo: "/menu/filtre-kahve.jpg", story: "V60’dan ince, çiçeksi bir fincan. Acele etmeden, yudum yudum içilir." },
  "cold-brew": { name: "Cold Brew", photo: "/menu/cold-brew.jpg", story: "Buzda uzun demlenmiş. Acısı düşük, gövdesi tok. Serin ve sade." },
  americano: { name: "Buzlu Americano", photo: "/menu/buzlu-americano.jpg", story: "Espresso buzun üstüne dökülür. Uzun, serin, süt yok. İlk yudum sert, sonrası ferah." },
  "iced-latte": { name: "Buzlu Latte", photo: "/menu/buzlu-latte.jpg", story: "Soğuk süt, üstte espresso çizgileri. Tatlı şurup yok. Buzlu ama yumuşak." },
};

const first = {
  prompt: "İlk yudum nasıl gelsin?",
  options: [
    { id: "short", label: "Kısa ve sert" },
    { id: "milk", label: "Sütlü ve yumuşak" },
    { id: "long", label: "Uzun ve sade" },
    { id: "cold", label: "Buzlu ve serin" },
  ],
};
const second: Record<string, { prompt: string; options: { id: string; label: string }[] }> = {
  short: { prompt: "Yanına süt katılsın mı?", options: [{ id: "espresso", label: "Hayır, yalnız kahve" }, { id: "cortado", label: "Az, sıcak bir yudum" }] },
  milk: { prompt: "Tatlı mı olsun?", options: [{ id: "vanilla", label: "Vanilya dokunsun" }, { id: "flat-white", label: "Sade, kadifemsi" }] },
  long: { prompt: "Sıcak mı kalsın, serin mi?", options: [{ id: "filtre", label: "Sıcak, kağıtta demlenmiş" }, { id: "cold-brew", label: "Soğuk, uzun demlenmiş" }] },
  cold: { prompt: "Buzlu fincanda süt olsun mu?", options: [{ id: "iced-latte", label: "Sütlü olsun" }, { id: "americano", label: "Sade, buzlu espresso" }, { id: "cold-brew", label: "Tok, acısı düşük" }] },
};

export default function GuidePage() {
  const router = useRouter();
  const [shops, setShops] = useState<ShopMenu[]>([]);
  const [step, setStep] = useState<string | null>(null);
  const [drinkId, setDrinkId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    api<{ id: string; name: string; place: string }[]>("/api/shops")
      .then((rows) => Promise.all(rows.map((shop) => api<{ shop: { id: string; name: string; place: string }; menu: Product[] }>(`/api/shops/${shop.id}`))))
      .then((rows) => setShops(rows.map((row) => ({ id: row.shop.id, name: row.shop.name, place: row.shop.place, menu: row.menu }))))
      .catch((err: Error) => setError(err.message));
  }, []);

  const drink = drinkId ? drinks[drinkId] : null;
  const sellers = drink
    ? shops.flatMap((shop) => {
        const product = shop.menu.find((item) => item.name === drink.name);
        if (!product) return [];
        const option = drink.option ? product.options.find((item) => item.name === drink.option) : undefined;
        return [{ shop, product, option }];
      })
    : [];

  async function order(shopId: string, productId: string, optionId: string | null) {
    setBusy(shopId);
    setError("");
    try {
      await api("/api/cart", { method: "POST", body: { shop_id: shopId, product_id: productId, option_id: optionId, qty: 1 } });
      router.push(`/shops/${shopId}/checkout`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sepete eklenemedi.");
      setBusy("");
    }
  }

  const question = step ? second[step] : first;

  return (
    <div className="grid" style={{ maxWidth: 520 }}>
      <div>
        <h1>AI Rehberim</h1>
        <p className="muted">Birkaç soru. Fincanı gözünde canlandır, sonra sipariş et.</p>
      </div>
      {error ? <p className="err">{error}</p> : null}
      {drink ? (
        <article className="card" style={{ padding: 0, overflow: "hidden" }}>
          <img src={drink.photo} alt={drink.name} style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", display: "block" }} />
          <div style={{ padding: "0.9rem 1rem 1rem" }}>
            <h2>{drink.name}</h2>
            <p>{drink.story}</p>
            <div className="grid" style={{ gap: "0.5rem" }}>
              {sellers.map(({ shop, product, option }) => (
                <button key={shop.id} className="btn solid" disabled={busy !== ""} onClick={() => order(shop.id, product.id, option?.id ?? null)}>
                  {shop.place} · {money(product.price + (option?.price ?? 0))} · Sipariş et
                </button>
              ))}
            </div>
            <button className="btn" style={{ marginTop: 8 }} onClick={() => { setStep(null); setDrinkId(null); }}>Başka bir fincan</button>
          </div>
        </article>
      ) : (
        <div className="card">
          {step ? <p className="muted">{first.options.find((option) => option.id === step)?.label}</p> : null}
          <h2>{question.prompt}</h2>
          <div className="grid" style={{ gap: "0.5rem", marginTop: 8 }}>
            {question.options.map((option) => (
              <button key={option.id} className="btn" onClick={() => { if (!step) setStep(option.id); else setDrinkId(option.id); }}>{option.label}</button>
            ))}
          </div>
          {step ? <button className="btn" style={{ marginTop: 8 }} onClick={() => setStep(null)}>Geri</button> : null}
        </div>
      )}
    </div>
  );
}
