"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, BUSY, money } from "@/lib/client";

type Product = { id: string; name: string; price: number; kind: string; temp: string | null; options: { id: string; name: string; price: number }[] };
type Line = { id: string; qty: number; product_id: string; name: string; price: number; option_id: string | null; option_name: string | null; option_price: number | null };

const photos: Record<string, string> = {
  Espresso: "/menu/espresso.jpg",
  Cortado: "/menu/cortado.jpg",
  "Flat White": "/menu/flat-white.jpg",
  "Vanilla Latte": "/menu/vanilla-latte.jpg",
  "Filtre Kahve": "/menu/filtre-kahve.jpg",
  "Buzlu Americano": "/menu/buzlu-americano.jpg",
  "Buzlu Latte": "/menu/buzlu-latte.jpg",
  "Cold Brew": "/menu/cold-brew.jpg",
  "Etiyopya Yirgacheffe": "/menu/etiyopya.jpg",
  "Kenya Nyeri": "/menu/kenya.jpg",
  "Kolombiya Huila": "/menu/kolombiya.jpg",
};
const groups = [["hot", "Sıcak kahveler"], ["cold", "Soğuk kahveler"], ["bean", "Çekirdekler"]] as const;

export default function MenuPage() {
  const params = useParams<{ id: string }>();
  const shopId = params.id;
  const [shop, setShop] = useState<{ name: string; place: string; busyness: string; work_ready: boolean; open_seats: number; seat_window: string } | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<Line[]>([]);
  const [open, setOpen] = useState(false);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  function loadCart() {
    return api<Line[]>(`/api/cart?shop=${shopId}`).then(setCart);
  }
  useEffect(() => {
    api<{ shop: typeof shop; menu: Product[] }>(`/api/shops/${shopId}`).then((data) => {
      setShop(data.shop);
      setProducts(data.menu);
    }).catch((err: Error) => setError(err.message));
    loadCart().catch((err: Error) => setError(err.message));
  }, [shopId]);

  async function change(productId: string, optionId: string | null, qty: number) {
    try {
      const next = await api<Line[]>("/api/cart", { method: "POST", body: { shop_id: shopId, product_id: productId, option_id: optionId, qty } });
      setCart(next);
      if (qty > 0) setOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sepete eklenemedi.");
    }
  }

  const total = cart.reduce((sum, line) => sum + (line.price + (line.option_price ?? 0)) * line.qty, 0);

  return (
    <div style={{ paddingBottom: cart.length ? (open ? "22rem" : "6rem") : 0 }}>
      <h1>{shop?.name ?? "Menü"}</h1>
      {shop ? <p className="muted">{shop.place}</p> : null}
      {shop ? <p style={{ color: "#7a3e24" }}>Doluluk: {BUSY[shop.busyness]}</p> : null}
      {shop?.work_ready ? (
        <>
          <p className="muted">{shop.seat_window}: {shop.open_seats === 0 ? "çalışma masası dolu" : `${shop.open_seats} masa boş`}</p>
          <p><Link href={`/shops/${shopId}/calisma`} style={{ color: "#7a3e24" }}>Çalışma masası ayır</Link></p>
        </>
      ) : null}
      {error ? <p className="err">{error}</p> : null}
      {groups.map(([key, title]) => {
        const items = products.filter((product) => (product.kind === "bean" ? "bean" : product.temp) === key);
        if (!items.length) return null;
        return (
          <section key={key} className="menu-block">
            <h2>{title}</h2>
            <div className="menu-grid">
              {items.map((product) => (
                <article key={product.id} className="menu-card">
                  <img src={photos[product.name]} alt={product.name} />
                  <div className="menu-body">
                    <h2>{product.name}</h2>
                    <span>{money(product.price)}</span>
                    {product.options.length ? (
                      <div className="row">
                        {product.options.filter((option) => option.name !== "Yok").map((option) => (
                          <button key={option.id} className={picks[product.id] === option.id ? "btn solid" : "btn"} onClick={() => setPicks({ ...picks, [product.id]: option.id })}>
                            {option.name} +{(option.price / 100).toFixed(2)}
                          </button>
                        ))}
                      </div>
                    ) : null}
                    <button className="btn solid" onClick={() => change(product.id, picks[product.id] || null, 1)}>Ekle</button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}
      {cart.length && !open ? (
        <div className="sheet"><button className="btn" style={{ background: "#fff" }} onClick={() => setOpen(true)}>Sepet · {money(total)}</button></div>
      ) : null}
      {cart.length && open ? (
        <div className="sheet">
          <div className="card">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h2>Sepet</h2>
              <button className="btn" aria-label="Sepeti kapat" onClick={() => setOpen(false)}>×</button>
            </div>
            {cart.map((line) => (
              <div key={line.id} className="row" style={{ justifyContent: "space-between", marginTop: 8 }}>
                <span>{line.name} {line.option_name ? `· ${line.option_name}` : ""} × {line.qty}</span>
                <span className="row">
                  <button className="btn" onClick={() => change(line.product_id, line.option_id, -1)}>−</button>
                  <button className="btn" onClick={() => change(line.product_id, line.option_id, 1)}>+</button>
                </span>
              </div>
            ))}
            <p style={{ display: "flex", justifyContent: "space-between" }}><span>Toplam</span><span>{money(total)}</span></p>
            <Link href={`/shops/${shopId}/checkout`} className="btn solid" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>Ödeme</Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
