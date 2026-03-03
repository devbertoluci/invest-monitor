import { DataFreshness, DataSource, type PriceQuote } from "./types";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  storedAt: number;
}

export class CacheManager {
  private l1: Map<string, CacheEntry<any>> = new Map();
  private l2: Map<string, CacheEntry<any>> = new Map();
  private stale: Map<string, CacheEntry<any>> = new Map();

  private l1Ttl: number;
  private l2Ttl: number;
  private staleTtl: number;
  private maxL1Size = 10000;

  constructor(l1Ttl = 30, l2Ttl = 300, staleTtl = 86400) {
    this.l1Ttl = l1Ttl * 1000;
    this.l2Ttl = l2Ttl * 1000;
    this.staleTtl = staleTtl * 1000;

    setInterval(() => this.cleanup(), 60000);
  }

  l1Get<T>(key: string): T | null {
    const entry = this.l1.get(key);
    if (entry && Date.now() < entry.expiresAt) {
      return entry.value as T;
    }
    if (entry) this.l1.delete(key);
    return null;
  }

  l1Set<T>(key: string, value: T): void {
    this.l1.set(key, {
      value,
      expiresAt: Date.now() + this.l1Ttl,
      storedAt: Date.now(),
    });
    if (this.l1.size > this.maxL1Size) this.cleanupMap(this.l1);
  }

  l2Get<T>(key: string): T | null {
    const entry = this.l2.get(key);
    if (entry && Date.now() < entry.expiresAt) {
      return entry.value as T;
    }
    if (entry) this.l2.delete(key);
    return null;
  }

  l2Set<T>(key: string, value: T): void {
    this.l2.set(key, {
      value,
      expiresAt: Date.now() + this.l2Ttl,
      storedAt: Date.now(),
    });
  }

  staleGet<T>(key: string): T | null {
    const entry = this.stale.get(key);
    if (entry && Date.now() < entry.expiresAt) {
      return entry.value as T;
    }
    if (entry) this.stale.delete(key);
    return null;
  }

  staleSet<T>(key: string, value: T): void {
    this.stale.set(key, {
      value,
      expiresAt: Date.now() + this.staleTtl,
      storedAt: Date.now(),
    });
  }

  get<T>(key: string): { value: T | null; freshness: DataFreshness; source: DataSource } {
    const l1Val = this.l1Get<T>(key);
    if (l1Val !== null) {
      return { value: l1Val, freshness: DataFreshness.REALTIME, source: DataSource.CACHE_L1 };
    }

    const l2Val = this.l2Get<T>(key);
    if (l2Val !== null) {
      this.l1Set(key, l2Val);
      return { value: l2Val, freshness: DataFreshness.RECENT, source: DataSource.CACHE_L2 };
    }

    const staleVal = this.staleGet<T>(key);
    if (staleVal !== null) {
      return { value: staleVal, freshness: DataFreshness.STALE, source: DataSource.CACHE_STALE };
    }

    return { value: null, freshness: DataFreshness.UNKNOWN, source: DataSource.CACHE_L1 };
  }

  set<T>(key: string, value: T): void {
    this.l1Set(key, value);
    this.l2Set(key, value);
    this.staleSet(key, value);
  }

  private cleanup(): void {
    this.cleanupMap(this.l1);
    this.cleanupMap(this.l2);
    this.cleanupMap(this.stale);
  }

  private cleanupMap(map: Map<string, CacheEntry<any>>): void {
    const now = Date.now();
    for (const [key, entry] of map) {
      if (now >= entry.expiresAt) {
        map.delete(key);
      }
    }
  }

  getStats(): { l1Size: number; l2Size: number; staleSize: number } {
    return {
      l1Size: this.l1.size,
      l2Size: this.l2.size,
      staleSize: this.stale.size,
    };
  }
}
