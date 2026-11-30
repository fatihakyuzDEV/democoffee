"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, money, type SessionUser } from "@/lib/client";
import { display } from "@/lib/fonts";

const customerLinks = [
  ["/shops", "Dükkânlar"],
  ["/kesfet", "Keşfet"],
  ["/sor", "Rehber"],
  ["/orders", "Siparişler"],
  ["/profil", "Profil"],
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    api<SessionUser>("/api/me").then(setUser).catch(() => setUser(null));
  }, [path]);

  const staff = user && user.role !== "customer";
  const links = staff
    ? [
        ["/barista", "Pano"],
        ["/orders", "Siparişler"],
        [user.shop_id ? `/shops/${user.shop_id}` : "/panel", "Dükkân"],
        ["/cuzdan", "Cüzdan"],
        ["/giris", "Giriş"],
      ]
    : customerLinks;

  async function logout() {
    await api("/api/logout", { method: "POST" });
    setUser(null);
    router.push("/giris");
  }

  return (
    <>
      <header className="header">
        <div className="header-inner">
          <Link href={user ? "/shops" : "/"} className={`brand ${display.className}`}>DemoCoffee</Link>
          <nav className={staff ? "nav-links staff" : "nav-links customer"}>
            {user?.role === "platform" ? <Link href="/panel">Panel</Link> : null}
            {links.slice(0, 4).map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
            {user?.role === "customer" ? <Link href="/pasaport">Pasaport</Link> : null}
          </nav>
          <span style={{ marginLeft: "auto" }} />
          {user?.role === "customer" ? <span className="chip">{money(user.balance)}</span> : null}
          {user ? <button className="btn" onClick={logout}>Çıkış</button> : <Link className="btn" href="/giris">Giriş</Link>}
        </div>
        {path !== "/" && path !== "/giris" ? (
          <div className="sub">
            <button className="btn" onClick={() => router.back()}>‹ Geri</button>
          </div>
        ) : null}
      </header>
      <main className="wrap">{children}</main>
      {user ? (
        <nav className="dock" data-mobile-dock aria-label="Mobil menü">
          {links.map(([href, label]) => (
            <Link key={label} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>
          ))}
        </nav>
      ) : null}
    </>
  );
}
