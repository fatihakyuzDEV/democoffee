import { db } from "@/lib/db";
import {
  addCart,
  board,
  cancelReservation,
  cartOf,
  clearSession,
  currentUser,
  customerCancel,
  feed,
  following,
  listShops,
  login,
  menu,
  mine,
  myReservations,
  orderById,
  ordersOf,
  passport,
  placeOrder,
  publicUser,
  recipeById,
  reserve,
  saved,
  seats,
  setBusyness,
  setSession,
  shopById,
  toggle,
  toggleFollow,
  transition,
  wallet,
} from "@/lib/server";

function json(body: unknown, status = 200, cookie?: string) {
  const headers = new Headers();
  if (cookie) headers.set("set-cookie", cookie);
  return Response.json(body, { status, headers });
}

function fail(error: unknown) {
  const message = error instanceof Error ? error.message : "İşlem olmadı.";
  const status = message.includes("iznin yok") ? 403 : message.includes("bulunamadı") ? 404 : 400;
  return json({ detail: message }, status);
}

async function readBody(request: Request) {
  if (request.method === "GET" || request.method === "DELETE") return {};
  return (await request.json().catch(() => ({}))) as Record<string, unknown>;
}

function fresh(id: string) {
  return db().prepare("SELECT id, email, name, role, shop_id, balance FROM users WHERE id = ?").get(id) as {
    id: string;
    email: string;
    name: string;
    role: string;
    shop_id: string | null;
    balance: number;
  };
}

async function handle(request: Request, parts: string[]) {
  const user = currentUser(request);
  const [a, b, c] = parts;
  const data = await readBody(request);
  try {
    if (request.method === "POST" && a === "login") {
      const id = login(String(data.email ?? ""), String(data.password ?? ""));
      if (!id) return json({ detail: "E-posta veya parola yanlış." }, 401);
      return json(publicUser(fresh(id)), 200, setSession(id));
    }
    if (request.method === "POST" && a === "logout") return json({ ok: true }, 200, clearSession(request));
    if (!user) return json({ detail: "Giriş gerekli." }, 401);
    if (request.method === "GET" && a === "me") return json(publicUser(fresh(user.id)));
    if (request.method === "GET" && a === "shops" && !b) return json(listShops());
    if (request.method === "GET" && a === "shops" && b && !c) return json({ shop: shopById(b), menu: menu(b) });
    if (request.method === "GET" && a === "shops" && c === "seats") {
      const url = new URL(request.url);
      const starts = url.searchParams.get("starts") || new Date().toISOString();
      const ends = url.searchParams.get("ends") || new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
      return json(seats(b, starts, ends));
    }
    if (request.method === "POST" && a === "shops" && c === "reservations") {
      const id = reserve(fresh(user.id), b, String(data.table_id ?? ""), String(data.starts_at ?? ""), String(data.ends_at ?? ""), data.product_id ? String(data.product_id) : null, data.option_id ? String(data.option_id) : null, String(data.payment ?? "card"));
      return json({ id });
    }
    if (request.method === "GET" && a === "shops" && c === "board") return json(board(user, b));
    if (request.method === "PUT" && a === "shops" && c === "busyness") return json(setBusyness(user, b, String(data.level ?? "")));
    if (request.method === "GET" && a === "cart") return json(cartOf(user.id, new URL(request.url).searchParams.get("shop") ?? ""));
    if (request.method === "POST" && a === "cart") return json(addCart(user.id, String(data.shop_id), String(data.product_id), data.option_id ? String(data.option_id) : null, Number(data.qty ?? 1)));
    if (request.method === "POST" && a === "orders" && !b) return json({ id: placeOrder(fresh(user.id), String(data.shop_id), String(data.payment ?? "card")) });
    if (request.method === "GET" && a === "orders" && !b) return json(ordersOf(user));
    if (request.method === "GET" && a === "orders" && b && !c) return json(orderById(user, b));
    if (request.method === "POST" && a === "orders" && c === "cancel") return json(customerCancel(fresh(user.id), b));
    if (request.method === "POST" && a === "orders" && c === "transition") return json(transition(user, b, String(data.to ?? "")));
    if (request.method === "GET" && a === "reservations") return json(myReservations(user.id));
    if (request.method === "DELETE" && a === "reservations" && b) {
      cancelReservation(fresh(user.id), b);
      return json({ ok: true });
    }
    if (request.method === "GET" && a === "feed") return json(feed(user.id, new URL(request.url).searchParams.get("scope") ?? "foryou"));
    if (request.method === "GET" && a === "recipes" && b === "mine") return json(mine(user.id));
    if (request.method === "GET" && a === "recipes" && b === "saved") return json(saved(user.id));
    if (request.method === "GET" && a === "recipes" && b) return json(recipeById(b, user.id));
    if (request.method === "POST" && a === "recipes" && c === "like") {
      toggle("likes", user.id, b);
      return json(recipeById(b, user.id));
    }
    if (request.method === "POST" && a === "recipes" && c === "save") {
      toggle("saves", user.id, b);
      return json(recipeById(b, user.id));
    }
    if (request.method === "POST" && a === "follow" && b) {
      toggleFollow(user.id, b);
      return json({ ok: true });
    }
    if (request.method === "GET" && a === "following") return json(following(user.id));
    if (request.method === "GET" && a === "passport") return json(passport(user.id));
    if (request.method === "GET" && a === "wallet") return json(wallet(user.id));
    return json({ detail: "Yol yok." }, 404);
  } catch (error) {
    return fail(error);
  }
}

export async function GET(request: Request, context: { params: Promise<{ path: string[] }> }) {
  return handle(request, (await context.params).path);
}
export async function POST(request: Request, context: { params: Promise<{ path: string[] }> }) {
  return handle(request, (await context.params).path);
}
export async function PUT(request: Request, context: { params: Promise<{ path: string[] }> }) {
  return handle(request, (await context.params).path);
}
export async function DELETE(request: Request, context: { params: Promise<{ path: string[] }> }) {
  return handle(request, (await context.params).path);
}
