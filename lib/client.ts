export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  shop_id: string | null;
  balance: number;
};

export async function api<T>(path: string, options?: { method?: string; body?: unknown }): Promise<T> {
  const response = await fetch(path, {
    method: options?.method ?? "GET",
    credentials: "include",
    headers: options?.body ? { "content-type": "application/json" } : undefined,
    body: options?.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error((data as { detail?: string }).detail || "İşlem olmadı.");
  return data as T;
}

export function money(kurus: number) {
  return `${(kurus / 100).toFixed(2)} TL`;
}

export function when(value: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export const BUSY: Record<string, string> = {
  quiet: "Sakin · Yer var",
  steady: "Orta · Her zamanki tempo",
  full: "Dolu · Yer yok",
};
