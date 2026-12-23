import axios from "axios";

const cache = new Map<string, { expires: number; value: Promise<any> }>();

/** GET with a short in-memory cache. Concurrent callers share one request; failures are not cached. */
export function cachedGet<T = any>(url: string, ttlMs: number): Promise<T> {
    const hit = cache.get(url);
    if (hit && hit.expires > Date.now()) return hit.value;

    const value = axios.get(url, { timeout: 10_000 }).then(response => response.data);
    cache.set(url, { expires: Date.now() + ttlMs, value });
    value.catch(() => {
        if (cache.get(url)?.value === value) cache.delete(url);
    });
    return value;
}

export function clearCache(): void {
    cache.clear();
}

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
