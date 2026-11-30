export const NETWORK_ERROR = "We couldn't reach the server. Please check your internet connection and try again.";
export const SERVER_ERROR = "The server is not responding right now. Please try again in a moment.";

/** All dates and times on the site are shown in Dubai time (UTC+4, no daylight saving). */
export const TIME_ZONE = "Asia/Dubai";
export const TZ_LABEL = "Dubai time (UTC+4)";
const DUBAI_OFFSET_MS = 4 * 3600e3;
/** ISO -> value for <input type="datetime-local"> expressed in Dubai time. */
export const toDubaiInput = (iso: string) => new Date(new Date(iso).getTime() + DUBAI_OFFSET_MS).toISOString().slice(0, 16);
/** <input type="datetime-local"> value entered in Dubai time -> Date. */
export const fromDubaiInput = (v: string) => new Date(`${v}:00+04:00`);
/** Today's date (YYYY-MM-DD) in Dubai, for date-input minimums. */
export const dubaiToday = () => new Date(Date.now() + DUBAI_OFFSET_MS).toISOString().slice(0, 10);

export class ApiError extends Error {
  constructor(public status: number, message: string, public data?: Record<string, unknown>) {
    super(message);
  }
}

/** Browser-side API call (same-origin via Next rewrite, cookie included). */
export async function api<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...rest,
      credentials: "include",
      headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new ApiError(0, NETWORK_ERROR);
  }
  const data = res.headers.get("content-type")?.includes("application/json") ? await res.json().catch(() => null) : null;
  if (!res.ok) {
    let msg = data?.error ?? (res.status >= 500 ? SERVER_ERROR : `Request failed (${res.status})`);
    const fieldErrors = data?.details?.fieldErrors as Record<string, string[]> | undefined;
    if (fieldErrors) {
      const first = Object.entries(fieldErrors).find(([, v]) => v?.length);
      if (first) msg = `${first[0]}: ${first[1][0]}`;
    }
    throw new ApiError(res.status, msg, data ?? undefined);
  }
  return data as T;
}

/** Server-side fetch for public pages. */
export async function serverApi<T = unknown>(path: string, revalidate = 60): Promise<T | null> {
  const base = process.env.API_URL || "http://localhost:4000";
  try {
    const res = await fetch(`${base}/api${path}`, { next: { revalidate } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export const money = (v: number | string, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: Number(v) % 1 ? 2 : 0 }).format(Number(v));

export const fmtDate = (d?: string | Date | null, withTime = false) =>
  d ? new Date(d).toLocaleString("en-GB", { timeZone: TIME_ZONE, day: "2-digit", month: "short", year: "numeric", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}) }) : "—";
