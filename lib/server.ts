import { db, nowIso } from "@/lib/db";

export type User = { id: string; email: string; name: string; role: string; shop_id: string | null; balance: number };

const COOKIE = "coffee";

export function publicUser(user: User) {
  return { id: user.id, email: user.email, name: user.name, role: user.role, shop_id: user.shop_id, balance: user.balance };
}

export function tokenFrom(request: Request) {
  const raw = request.headers.get("cookie") ?? "";
  const hit = raw.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`));
  return hit ? decodeURIComponent(hit.slice(COOKIE.length + 1)) : "";
}

export function currentUser(request: Request): User | null {
  const token = tokenFrom(request);
  if (!token) return null;
  const row = db().prepare(
    `SELECT u.id, u.email, u.name, u.role, u.shop_id, u.balance
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ? AND s.expires_at > ?`,
  ).get(token, nowIso()) as User | undefined;
  return row ?? null;
}

export function setSession(userId: string) {
  const token = crypto.randomUUID();
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db().prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(token, userId, expires);
  return `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`;
}

export function clearSession(request: Request) {
  const token = tokenFrom(request);
  if (token) db().prepare("DELETE FROM sessions WHERE token = ?").run(token);
  return `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

export function login(email: string, password: string) {
  const row = db().prepare("SELECT id, password FROM users WHERE email = ?").get(email.trim().toLowerCase()) as { id: string; password: string } | undefined;
  if (!row || row.password !== password) return null;
  return row.id;
}

function presentShop(shop: Record<string, unknown>) {
  return {
    id: shop.id,
    name: shop.name,
    place: shop.place,
    lat: shop.lat,
    lng: shop.lng,
    wifi: shop.wifi,
    outlets: Boolean(shop.outlets),
    work_ready: Boolean(shop.work_ready),
    busyness: shop.busyness,
  };
}

function openSeats(shopId: string) {
  const end = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
  return seats(shopId, nowIso(), end).filter((seat) => seat.free).length;
}

export function listShops() {
  const rows = db().prepare("SELECT * FROM shops ORDER BY id").all() as Record<string, unknown>[];
  return rows.map((shop) => ({ ...presentShop(shop), open_seats: openSeats(String(shop.id)), seat_window: "önümüzdeki 2 saat" }));
}

export function shopById(id: string) {
  const shop = db().prepare("SELECT * FROM shops WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  if (!shop) return null;
  return { ...presentShop(shop), open_seats: openSeats(id), seat_window: "önümüzdeki 2 saat" };
}

export function menu(shopId: string) {
  const products = db().prepare("SELECT * FROM products WHERE shop_id = ? ORDER BY position, name").all(shopId) as Record<string, unknown>[];
  return products.map((product) => ({
    id: product.id,
    name: product.name,
    price: product.price,
    kind: product.kind,
    temp: product.temp,
    origin: product.origin,
    brew: product.brew,
    options: db().prepare("SELECT id, name, price FROM options WHERE product_id = ? ORDER BY price, name").all(String(product.id)),
  }));
}

function taken(shopId: string, starts: string, ends: string) {
  const rows = db().prepare(
    `SELECT table_id FROM reservations
     WHERE shop_id = ? AND status = 'held' AND starts_at < ? AND ends_at > ?`,
  ).all(shopId, ends, starts) as { table_id: string }[];
  return new Set(rows.map((row) => row.table_id));
}

export function seats(shopId: string, starts: string, ends: string) {
  const busy = taken(shopId, starts, ends);
  const tables = db().prepare("SELECT id, label FROM tables WHERE shop_id = ? AND work_spot = 1 ORDER BY label").all(shopId) as { id: string; label: string }[];
  return tables.map((table) => ({ id: table.id, label: table.label, free: !busy.has(table.id) }));
}

export function cartOf(userId: string, shopId: string) {
  return db().prepare(
    `SELECT c.id, c.qty, p.id AS product_id, p.name, p.price, o.id AS option_id, o.name AS option_name, o.price AS option_price
     FROM cart_lines c
     JOIN products p ON p.id = c.product_id
     LEFT JOIN options o ON o.id = c.option_id
     WHERE c.user_id = ? AND c.shop_id = ?
     ORDER BY c.rowid`,
  ).all(userId, shopId);
}

export function addCart(userId: string, shopId: string, productId: string, optionId: string | null, qty: number) {
  const product = db().prepare("SELECT id FROM products WHERE id = ? AND shop_id = ?").get(productId, shopId);
  if (!product) throw new Error("Ürün bu dükkânda yok.");
  const existing = db().prepare(
    "SELECT id, qty FROM cart_lines WHERE user_id = ? AND shop_id = ? AND product_id = ? AND ifnull(option_id, '') = ifnull(?, '')",
  ).get(userId, shopId, productId, optionId) as { id: string; qty: number } | undefined;
  if (!existing) {
    if (qty > 0) db().prepare("INSERT INTO cart_lines (id, user_id, shop_id, product_id, option_id, qty) VALUES (?, ?, ?, ?, ?, ?)").run(crypto.randomUUID(), userId, shopId, productId, optionId, qty);
  } else {
    const next = existing.qty + qty;
    if (next <= 0) db().prepare("DELETE FROM cart_lines WHERE id = ?").run(existing.id);
    else db().prepare("UPDATE cart_lines SET qty = ? WHERE id = ?").run(next, existing.id);
  }
  return cartOf(userId, shopId);
}

function lineTotal(row: { price: number; option_price: number | null; qty: number }) {
  return (row.price + (row.option_price ?? 0)) * row.qty;
}

function insertOrder(user: User, shopId: string, payment: string, reservationId: string | null) {
  const lines = cartOf(user.id, shopId) as { name: string; option_name: string | null; qty: number; price: number; option_price: number | null; product_id: string }[];
  if (!lines.length) throw new Error("Sepet boş.");
  const total = lines.reduce((sum, line) => sum + lineTotal(line), 0);
  if (payment === "wallet" && user.balance < total) throw new Error("Cüzdan bakiyesi yetmiyor.");
  const orderId = crypto.randomUUID();
  const origins = new Map((db().prepare("SELECT id, origin FROM products WHERE shop_id = ?").all(shopId) as { id: string; origin: string | null }[]).map((row) => [row.id, row.origin]));
  db().prepare("INSERT INTO orders (id, user_id, shop_id, status, payment, total, created_at, reservation_id) VALUES (?, ?, ?, 'received', ?, ?, ?, ?)").run(orderId, user.id, shopId, payment, total, nowIso(), reservationId);
  const insertItem = db().prepare("INSERT INTO order_items (id, order_id, name, option_name, qty, price, origin) VALUES (?, ?, ?, ?, ?, ?, ?)");
  for (const line of lines) insertItem.run(crypto.randomUUID(), orderId, line.name, line.option_name, line.qty, line.price + (line.option_price ?? 0), origins.get(line.product_id) ?? null);
  db().prepare("DELETE FROM cart_lines WHERE user_id = ? AND shop_id = ?").run(user.id, shopId);
  if (payment === "wallet") {
    db().prepare("UPDATE users SET balance = balance - ? WHERE id = ?").run(total, user.id);
    db().prepare("INSERT INTO ledger (id, user_id, amount, direction, note, created_at) VALUES (?, ?, ?, 'debit', ?, ?)").run(crypto.randomUUID(), user.id, total, "Sipariş", nowIso());
  }
  return orderId;
}

export function placeOrder(user: User, shopId: string, payment: string) {
  const database = db();
  database.exec("BEGIN");
  try {
    const id = insertOrder(user, shopId, payment, null);
    database.exec("COMMIT");
    return id;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export function ordersOf(user: User) {
  const sql = user.role === "customer"
    ? "SELECT o.*, s.name AS shop_name FROM orders o JOIN shops s ON s.id = o.shop_id WHERE o.user_id = ? ORDER BY o.created_at DESC"
    : "SELECT o.*, s.name AS shop_name, u.name AS customer_name FROM orders o JOIN shops s ON s.id = o.shop_id JOIN users u ON u.id = o.user_id WHERE o.shop_id = ? ORDER BY o.created_at DESC";
  const key = user.role === "customer" ? user.id : user.shop_id;
  return (db().prepare(sql).all(key) as Record<string, unknown>[]).map((order) => ({
    ...order,
    items: db().prepare("SELECT * FROM order_items WHERE order_id = ?").all(String(order.id)),
  }));
}

export function orderById(user: User, id: string) {
  const order = (ordersOf(user) as unknown as { id: string }[]).find((row) => row.id === id);
  if (!order) throw new Error("Sipariş bulunamadı.");
  return order;
}

const nextStatus: Record<string, string[]> = {
  received: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["completed", "cancelled"],
};

export function transition(user: User, id: string, to: string) {
  if (user.role === "customer") throw new Error("iznin yok");
  const order = db().prepare("SELECT * FROM orders WHERE id = ?").get(id) as { id: string; shop_id: string; status: string; user_id: string; payment: string; total: number } | undefined;
  if (!order || (user.role !== "platform" && order.shop_id !== user.shop_id)) throw new Error("Sipariş bulunamadı.");
  if (!nextStatus[order.status]?.includes(to)) throw new Error("Bu adıma geçilemez.");
  if (to === "cancelled") return cancelOrder(order);
  db().prepare("UPDATE orders SET status = ? WHERE id = ?").run(to, id);
  return orderById(user, id);
}

function cancelOrder(order: { id: string; status: string; user_id: string; payment: string; total: number }) {
  if (order.status === "cancelled") return;
  db().prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(order.id);
  if (order.payment === "wallet") {
    db().prepare("UPDATE users SET balance = balance + ? WHERE id = ?").run(order.total, order.user_id);
    db().prepare("INSERT INTO ledger (id, user_id, amount, direction, note, created_at) VALUES (?, ?, ?, 'credit', ?, ?)").run(crypto.randomUUID(), order.user_id, order.total, "İade", nowIso());
  }
}

export function customerCancel(user: User, id: string) {
  const order = db().prepare("SELECT * FROM orders WHERE id = ? AND user_id = ?").get(id, user.id) as { id: string; status: string; user_id: string; payment: string; total: number } | undefined;
  if (!order) throw new Error("Sipariş bulunamadı.");
  if (order.status !== "received") throw new Error("Yalnızca yeni sipariş iptal edilir.");
  cancelOrder(order);
  return orderById(user, id);
}

export function reserve(user: User, shopId: string, tableId: string, starts: string, ends: string, productId: string | null, optionId: string | null, payment: string) {
  const shop = db().prepare("SELECT * FROM shops WHERE id = ?").get(shopId) as { work_ready: number; outlets: number; wifi: string; busyness: string } | undefined;
  if (!shop || !shop.work_ready || !shop.outlets || shop.wifi !== "strong") throw new Error("Bu dükkân çalışma masası ayırmıyor.");
  if (shop.busyness === "full") throw new Error("Dükkân dolu, masa ayrılamıyor.");
  const startMs = Date.parse(starts);
  const endMs = Date.parse(ends);
  const minutes = (endMs - startMs) / 60000;
  if (!Number.isFinite(minutes) || minutes < 30 || minutes > 240) throw new Error("Süre 30 ile 240 dakika arasında olmalı.");
  if (startMs < Date.now() - 60_000) throw new Error("Başlangıç geçmişte kalamaz.");
  if (startMs > Date.now() + 12 * 60 * 60 * 1000) throw new Error("En fazla 12 saat sonrası için ayırabilirsin.");
  const own = db().prepare("SELECT id FROM reservations WHERE user_id = ? AND shop_id = ? AND status = 'held' AND ends_at > ?").get(user.id, shopId, nowIso());
  if (own) throw new Error("Bu dükkânda açık bir masan var. Başka dükkânda ayırabilirsin.");
  const table = db().prepare("SELECT id FROM tables WHERE id = ? AND shop_id = ? AND work_spot = 1").get(tableId, shopId);
  if (!table) throw new Error("Masa bulunamadı.");
  if (taken(shopId, starts, ends).has(tableId)) throw new Error("Bu masa o saatte dolu.");
  const database = db();
  database.exec("BEGIN");
  try {
    const orderId = productId ? chargeProduct({ ...user, balance: freshBalance(user.id) }, shopId, productId, optionId, payment) : null;
    const id = crypto.randomUUID();
    database.prepare("INSERT INTO reservations (id, user_id, shop_id, table_id, starts_at, ends_at, status, order_id) VALUES (?, ?, ?, ?, ?, ?, 'held', ?)").run(id, user.id, shopId, tableId, starts, ends, orderId);
    if (orderId) database.prepare("UPDATE orders SET reservation_id = ? WHERE id = ?").run(id, orderId);
    database.exec("COMMIT");
    return id;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function chargeProduct(user: User, shopId: string, productId: string, optionId: string | null, payment: string) {
  const product = db().prepare("SELECT id, name, price, origin FROM products WHERE id = ? AND shop_id = ?").get(productId, shopId) as { id: string; name: string; price: number; origin: string | null } | undefined;
  if (!product) throw new Error("Ürün bu dükkânda yok.");
  let extra = 0;
  let optionName: string | null = null;
  if (optionId) {
    const option = db().prepare("SELECT name, price FROM options WHERE id = ? AND product_id = ?").get(optionId, productId) as { name: string; price: number } | undefined;
    if (!option) throw new Error("Seçenek bulunamadı.");
    extra = option.price;
    optionName = option.name;
  }
  const total = product.price + extra;
  if (payment === "wallet" && user.balance < total) throw new Error("Cüzdan bakiyesi yetmiyor.");
  const orderId = crypto.randomUUID();
  db().prepare("INSERT INTO orders (id, user_id, shop_id, status, payment, total, created_at, reservation_id) VALUES (?, ?, ?, 'received', ?, ?, ?, NULL)").run(orderId, user.id, shopId, payment, total, nowIso());
  db().prepare("INSERT INTO order_items (id, order_id, name, option_name, qty, price, origin) VALUES (?, ?, ?, ?, 1, ?, ?)").run(crypto.randomUUID(), orderId, product.name, optionName, total, product.origin);
  if (payment === "wallet") {
    db().prepare("UPDATE users SET balance = balance - ? WHERE id = ?").run(total, user.id);
    db().prepare("INSERT INTO ledger (id, user_id, amount, direction, note, created_at) VALUES (?, ?, ?, 'debit', ?, ?)").run(crypto.randomUUID(), user.id, total, "Sipariş", nowIso());
  }
  return orderId;
}

function freshBalance(id: string) {
  return (db().prepare("SELECT balance FROM users WHERE id = ?").get(id) as { balance: number }).balance;
}

export function myReservations(userId: string) {
  return db().prepare(
    `SELECT r.*, s.name AS shop_name, t.label AS table_label
     FROM reservations r JOIN shops s ON s.id = r.shop_id JOIN tables t ON t.id = r.table_id
     WHERE r.user_id = ? AND r.status = 'held' AND r.ends_at > ?
     ORDER BY r.starts_at`,
  ).all(userId, nowIso());
}

export function cancelReservation(user: User, id: string) {
  const row = db().prepare("SELECT * FROM reservations WHERE id = ? AND user_id = ? AND status = 'held'").get(id, user.id) as { id: string; order_id: string | null } | undefined;
  if (!row) throw new Error("Masa bulunamadı.");
  db().prepare("UPDATE reservations SET status = 'cancelled' WHERE id = ?").run(id);
  if (row.order_id) {
    const order = db().prepare("SELECT * FROM orders WHERE id = ?").get(row.order_id) as { id: string; status: string; user_id: string; payment: string; total: number } | undefined;
    if (order && order.status === "received") cancelOrder(order);
  }
}

export function board(user: User, shopId: string) {
  if (user.role !== "platform" && user.shop_id !== shopId) throw new Error("iznin yok");
  const shop = shopById(shopId);
  const orders = db().prepare(
    `SELECT o.*, u.name AS customer_name FROM orders o JOIN users u ON u.id = o.user_id
     WHERE o.shop_id = ? AND o.status NOT IN ('completed', 'cancelled') ORDER BY o.created_at`,
  ).all(shopId) as Record<string, unknown>[];
  const reservations = db().prepare(
    `SELECT r.*, u.name AS customer_name, t.label AS table_label, o.id AS drink_id
     FROM reservations r JOIN users u ON u.id = r.user_id JOIN tables t ON t.id = r.table_id
     LEFT JOIN orders o ON o.id = r.order_id
     WHERE r.shop_id = ? AND r.status = 'held' AND r.ends_at > ? ORDER BY r.starts_at`,
  ).all(shopId, nowIso());
  return {
    shop,
    orders: orders.map((order) => ({ ...order, items: db().prepare("SELECT * FROM order_items WHERE order_id = ?").all(String(order.id)) })),
    reservations,
  };
}

export function setBusyness(user: User, shopId: string, level: string) {
  if (!["quiet", "steady", "full"].includes(level)) throw new Error("Tempo yok.");
  if (user.role !== "platform" && user.shop_id !== shopId) throw new Error("iznin yok");
  db().prepare("UPDATE shops SET busyness = ? WHERE id = ?").run(level, shopId);
  return shopById(shopId);
}

function presentRecipe(recipe: Record<string, unknown>, viewerId: string) {
  const author = db().prepare("SELECT id, name FROM users WHERE id = ?").get(String(recipe.author_id)) as { id: string; name: string };
  const shop = db().prepare("SELECT id, name FROM shops WHERE id = ?").get(String(recipe.shop_id)) as { id: string; name: string };
  const product = db().prepare("SELECT id, name, kind FROM products WHERE id = ?").get(String(recipe.product_id)) as { id: string; name: string; kind: string };
  const likes = (db().prepare("SELECT COUNT(*) AS n FROM likes WHERE recipe_id = ?").get(String(recipe.id)) as { n: number }).n;
  const saves = (db().prepare("SELECT COUNT(*) AS n FROM saves WHERE recipe_id = ?").get(String(recipe.id)) as { n: number }).n;
  const liked = Boolean(db().prepare("SELECT 1 AS n FROM likes WHERE recipe_id = ? AND user_id = ?").get(String(recipe.id), viewerId));
  const saved = Boolean(db().prepare("SELECT 1 AS n FROM saves WHERE recipe_id = ? AND user_id = ?").get(String(recipe.id), viewerId));
  const following = Boolean(db().prepare("SELECT 1 AS n FROM follows WHERE follower_id = ? AND followed_id = ?").get(viewerId, author.id));
  const best = db().prepare(
    `SELECT MAX(c) AS n FROM (SELECT COUNT(*) AS c FROM likes WHERE recipe_id IN (SELECT id FROM recipes WHERE author_id = ?) GROUP BY recipe_id)`,
  ).get(author.id) as { n: number | null };
  const authorRecipes = (db().prepare("SELECT COUNT(*) AS n FROM recipes WHERE author_id = ?").get(author.id) as { n: number }).n;
  const authorSaves = (db().prepare("SELECT COUNT(*) AS n FROM saves WHERE recipe_id IN (SELECT id FROM recipes WHERE author_id = ?)").get(author.id) as { n: number }).n;
  const badges = [];
  if ((best.n ?? 0) >= 2) badges.push("Usta Demleyici");
  if (authorRecipes >= 2 && authorSaves >= 2) badges.push("Topluluk Küratörü");
  return { ...recipe, author_name: author.name, shop_name: shop.name, product_name: product.name, is_bean: product.kind === "bean", like_count: likes, save_count: saves, liked, saved, following, badges };
}

export function feed(userId: string, scope: string) {
  const rows = scope === "following"
    ? db().prepare("SELECT r.* FROM recipes r JOIN follows f ON f.followed_id = r.author_id WHERE f.follower_id = ? ORDER BY r.title").all(userId)
    : db().prepare("SELECT * FROM recipes ORDER BY title").all();
  return (rows as Record<string, unknown>[]).map((recipe) => presentRecipe(recipe, userId));
}

export function recipeById(id: string, viewerId: string) {
  const recipe = db().prepare("SELECT * FROM recipes WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  if (!recipe) throw new Error("Tarif bulunamadı.");
  return presentRecipe(recipe, viewerId);
}

export function toggle(table: "likes" | "saves", userId: string, recipeId: string) {
  const existing = db().prepare(`SELECT 1 FROM ${table} WHERE user_id = ? AND recipe_id = ?`).get(userId, recipeId);
  if (existing) db().prepare(`DELETE FROM ${table} WHERE user_id = ? AND recipe_id = ?`).run(userId, recipeId);
  else db().prepare(`INSERT INTO ${table} (user_id, recipe_id) VALUES (?, ?)`).run(userId, recipeId);
}

export function toggleFollow(userId: string, authorId: string) {
  if (userId === authorId) throw new Error("Kendini takip edemezsin.");
  const existing = db().prepare("SELECT 1 FROM follows WHERE follower_id = ? AND followed_id = ?").get(userId, authorId);
  if (existing) db().prepare("DELETE FROM follows WHERE follower_id = ? AND followed_id = ?").run(userId, authorId);
  else db().prepare("INSERT INTO follows (follower_id, followed_id) VALUES (?, ?)").run(userId, authorId);
}

export function mine(userId: string) {
  return (db().prepare("SELECT * FROM recipes WHERE author_id = ?").all(userId) as Record<string, unknown>[]).map((recipe) => presentRecipe(recipe, userId));
}

export function saved(userId: string) {
  return (db().prepare("SELECT r.* FROM recipes r JOIN saves s ON s.recipe_id = r.id WHERE s.user_id = ?").all(userId) as Record<string, unknown>[]).map((recipe) => presentRecipe(recipe, userId));
}

export function following(userId: string) {
  return db().prepare("SELECT u.id, u.name FROM follows f JOIN users u ON u.id = f.followed_id WHERE f.follower_id = ?").all(userId);
}

export function passport(userId: string) {
  const items = db().prepare(
    `SELECT i.origin, i.qty FROM order_items i JOIN orders o ON o.id = i.order_id
     WHERE o.user_id = ? AND o.status != 'cancelled' AND i.origin IS NOT NULL`,
  ).all(userId) as { origin: string; qty: number }[];
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item.origin, (counts.get(item.origin) ?? 0) + item.qty);
  return [...counts.entries()].map(([label, times]) => ({ label, times }));
}

export function wallet(userId: string) {
  const user = db().prepare("SELECT balance FROM users WHERE id = ?").get(userId) as { balance: number };
  const transactions = db().prepare("SELECT * FROM ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 12").all(userId);
  return { balance: user.balance, transactions };
}
