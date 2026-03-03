import { DataSource, ProviderHealth, type ProviderStatus } from "./types";
import { BaseProvider } from "./providers/base-provider";
import { ProviderCircuitBreaker } from "./circuit-breaker";

export class HealthMonitor {
  private latencies: Map<string, number[]> = new Map();
  private successCounts: Map<string, number> = new Map();
  private failureCounts: Map<string, number> = new Map();
  private lastSuccess: Map<string, string> = new Map();
  private lastFailure: Map<string, string> = new Map();
  private lastError: Map<string, string> = new Map();

  constructor(
    private providers: Map<DataSource, BaseProvider>,
    private circuitBreaker: ProviderCircuitBreaker,
  ) {}

  recordSuccess(providerName: string, latencyMs: number): void {
    const count = (this.successCounts.get(providerName) || 0) + 1;
    this.successCounts.set(providerName, count);
    this.lastSuccess.set(providerName, new Date().toISOString());

    const latencies = this.latencies.get(providerName) || [];
    latencies.push(latencyMs);
    if (latencies.length > 100) latencies.shift();
    this.latencies.set(providerName, latencies);
  }

  recordFailure(providerName: string, error: string): void {
    const count = (this.failureCounts.get(providerName) || 0) + 1;
    this.failureCounts.set(providerName, count);
    this.lastFailure.set(providerName, new Date().toISOString());
    this.lastError.set(providerName, error);
  }

  async checkAll(): Promise<Record<string, ProviderStatus>> {
    const statuses: Record<string, ProviderStatus> = {};

    for (const [source, provider] of this.providers) {
      try {
        const start = Date.now();
        const isHealthy = await Promise.race([
          provider.healthCheck(),
          new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 5000)),
        ]);
        const latency = Date.now() - start;

        const cbState = this.circuitBreaker.getState(source);
        let health = ProviderHealth.HEALTHY;
        if (cbState === "open") {
          health = ProviderHealth.CIRCUIT_OPEN;
        } else if (!isHealthy) {
          health = ProviderHealth.UNHEALTHY;
        } else if (latency > 3000) {
          health = ProviderHealth.DEGRADED;
        }

        statuses[source] = {
          provider: source,
          health,
          latencyMs: Math.round(latency),
          successRate1h: this.calcSuccessRate(source),
          lastSuccess: this.lastSuccess.get(source),
          lastFailure: this.lastFailure.get(source),
          lastError: this.lastError.get(source),
          circuitState: cbState,
          requests1h: (this.successCounts.get(source) || 0) + (this.failureCounts.get(source) || 0),
        };
      } catch (e: any) {
        statuses[source] = {
          provider: source,
          health: ProviderHealth.UNHEALTHY,
          latencyMs: 0,
          successRate1h: 0,
          lastSuccess: this.lastSuccess.get(source),
          lastFailure: new Date().toISOString(),
          lastError: e.message,
          circuitState: "open",
          requests1h: 0,
        };
      }
    }

    return statuses;
  }

  getAverageLatency(providerName: string): number {
    const latencies = this.latencies.get(providerName) || [];
    if (!latencies.length) return 0;
    return latencies.reduce((a, b) => a + b, 0) / latencies.length;
  }

  private calcSuccessRate(providerName: string): number {
    const success = this.successCounts.get(providerName) || 0;
    const failure = this.failureCounts.get(providerName) || 0;
    const total = success + failure;
    return total > 0 ? Math.round((success / total) * 1000) / 10 : 100;
  }
}
