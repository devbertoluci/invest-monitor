import { EventEmitter } from "events";
import type { AppEvent } from "./event-types";
import { EventScope } from "./event-types";
import { log } from "../index";

const DEDUP_TTL_MS = 60_000;
const MAX_STORE_PER_CHANNEL = 200;

const RATE_LIMITS: Record<string, number> = {
  "price.updated": 5_000,
  "portfolio.value_updated": 10_000,
  "market.fear_greed": 60_000,
  "market.index_move": 30_000,
};

class EventBus {
  private emitter = new EventEmitter();
  private dedupCache = new Map<string, number>();
  private rateCache = new Map<string, number>();
  private eventStore = new Map<string, AppEvent[]>();

  constructor() {
    this.emitter.setMaxListeners(100);
    setInterval(() => this.cleanupCaches(), 30_000);
  }

  publish(event: AppEvent): boolean {
    if (event.idempotencyKey) {
      const lastSeen = this.dedupCache.get(event.idempotencyKey);
      if (lastSeen && Date.now() - lastSeen < DEDUP_TTL_MS) {
        return false;
      }
      this.dedupCache.set(event.idempotencyKey, Date.now());
    }

    const rateLimit = RATE_LIMITS[event.eventType];
    if (rateLimit) {
      const context = (event.data as any)?.ticker || event.portfolioId || event.userId || "global";
      const rateKey = `${event.eventType}:${context}`;
      const lastEmitted = this.rateCache.get(rateKey);
      if (lastEmitted && Date.now() - lastEmitted < rateLimit) {
        return false;
      }
      this.rateCache.set(rateKey, Date.now());
    }

    const channels = this.resolveChannels(event);
    for (const channel of channels) {
      this.emitter.emit(channel, event);
      this.storeEvent(channel, event);
    }

    this.emitter.emit("*", event);

    return true;
  }

  subscribe(pattern: string, handler: (event: AppEvent) => void): () => void {
    this.emitter.on(pattern, handler);
    return () => this.emitter.off(pattern, handler);
  }

  getRecentEvents(channel: string, count: number = 50): AppEvent[] {
    const stored = this.eventStore.get(channel) || [];
    return stored.slice(0, count);
  }

  private resolveChannels(event: AppEvent): string[] {
    const channels: string[] = [];

    channels.push(`events:type:${event.eventType}`);

    if (event.scope === EventScope.USER && event.userId) {
      channels.push(`events:user:${event.userId}`);
    } else if (event.scope === EventScope.PORTFOLIO && event.portfolioId) {
      channels.push(`events:portfolio:${event.portfolioId}`);
      if (event.userId) {
        channels.push(`events:user:${event.userId}`);
      }
    } else if (event.scope === EventScope.BROADCAST) {
      channels.push("events:broadcast");
    }

    return channels;
  }

  private storeEvent(channel: string, event: AppEvent): void {
    if (!this.eventStore.has(channel)) {
      this.eventStore.set(channel, []);
    }
    const store = this.eventStore.get(channel)!;
    store.unshift(event);
    if (store.length > MAX_STORE_PER_CHANNEL) {
      store.length = MAX_STORE_PER_CHANNEL;
    }
  }

  private cleanupCaches(): void {
    const now = Date.now();
    for (const [key, ts] of this.dedupCache) {
      if (now - ts > DEDUP_TTL_MS * 2) this.dedupCache.delete(key);
    }
    for (const [key, ts] of this.rateCache) {
      if (now - ts > 120_000) this.rateCache.delete(key);
    }
  }

  getStats(): { storedChannels: number; totalStoredEvents: number } {
    let total = 0;
    for (const events of this.eventStore.values()) total += events.length;
    return { storedChannels: this.eventStore.size, totalStoredEvents: total };
  }
}

export const eventBus = new EventBus();
