// Request guards shared by the lookup and email endpoints: same-origin check, per-client rate limit and a
// daily spend counter. Limits live in memory, so they are best-effort per serverless instance.
export type Env = Record<string, string | undefined>;

export const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });

export function clientKey(req: Request): string {
  const trusted = req.headers.get('x-vercel-forwarded-for') || req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip');
  if (trusted) return trusted.split(',')[0].trim();
  const fwd = req.headers.get('x-forwarded-for') || 'unknown';
  const parts = fwd.split(',').map(s => s.trim()).filter(Boolean);
  return parts[parts.length - 1] || 'unknown';
}

export function originAllowed(req: Request, env: Env): boolean {
  const origin = req.headers.get('origin'); if (!origin) return false;
  let host = ''; try { host = new URL(origin).host; } catch { return false; }
  const own = req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
  if (host === own) return true;
  const extra = (env.TECHNICIAN_ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (extra.includes(origin)) return true;
  return env.VERCEL_ENV !== 'production' && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
}

export function createLimiter() {
  const hits = new Map<string, number[]>();
  return (key: string, now: number, perMin: number): boolean => {
    const arr = (hits.get(key) || []).filter(t => now - t < 60000);
    if (arr.length >= perMin) { hits.set(key, arr); return true; }
    arr.push(now); hits.set(key, arr);
    if (hits.size > 5000) for (const [k, v] of hits) if (!v.some(t => now - t < 60000)) hits.delete(k);
    return false;
  };
}

/** Parses a daily spend cap from the environment. Unset, empty or invalid values fall back to the default, so a typo can never disable the cap (NaN comparisons are always false). */
export function capUsd(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const n = Number(raw); return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export type SpendLease = { settle(usd: number): void; release(): void };

export function createSpend() {
  const s = { day: '', usd: 0, reserved: 0 };
  const reset = (now: number) => { const day = new Date(now).toISOString().slice(0, 10); if (s.day !== day) { s.day = day; s.usd = 0; s.reserved = 0; } };
  const canReserve = (cap: number, est: number) => {
    const used = s.usd + s.reserved;
    if (used >= cap) return false;
    return used === 0 || used + est <= cap;
  };
  return {
    over(now: number, cap: number) { reset(now); return s.usd + s.reserved >= cap; },
    reserve(now: number, cap: number, estimate: number) {
      reset(now);
      const est = Number.isFinite(estimate) && estimate > 0 ? estimate : 0;
      if (!canReserve(cap, est)) return false;
      s.reserved += est;
      return true;
    },
    acquire(now: number, cap: number, estimate: number): SpendLease | null {
      reset(now);
      const est = Number.isFinite(estimate) && estimate > 0 ? estimate : 0;
      if (!canReserve(cap, est)) return null;
      const day = s.day;
      s.reserved += est;
      let settled = false;
      const settle = (usd: number) => {
        if (settled) return;
        settled = true;
        if (s.day !== day) return;
        s.reserved = Math.max(0, s.reserved - est);
        s.usd += Number.isFinite(usd) && usd > 0 ? usd : 0;
      };
      return { settle, release: () => settle(0) };
    },
    settle(estimate: number, usd: number) { s.reserved = Math.max(0, s.reserved - estimate); s.usd += usd; },
    add(usd: number) { s.usd += usd; },
  };
}

/** Constant-time string comparison for shared secrets. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0;
}
