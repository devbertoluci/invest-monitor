export class ProviderCircuitBreaker {
  private states: Map<string, string> = new Map();
  private failureCounts: Map<string, number> = new Map();
  private lastFailure: Map<string, number> = new Map();
  private halfOpenCalls: Map<string, number> = new Map();

  constructor(
    private failureThreshold = 5,
    private recoveryTimeoutMs = 60000,
    private halfOpenMaxCalls = 2,
  ) {}

  canExecute(providerName: string): boolean {
    const state = this.states.get(providerName) || "closed";

    if (state === "closed") return true;

    if (state === "open") {
      const last = this.lastFailure.get(providerName) || 0;
      if (Date.now() - last >= this.recoveryTimeoutMs) {
        this.states.set(providerName, "half_open");
        this.halfOpenCalls.set(providerName, 0);
        return true;
      }
      return false;
    }

    if (state === "half_open") {
      const calls = this.halfOpenCalls.get(providerName) || 0;
      if (calls < this.halfOpenMaxCalls) {
        this.halfOpenCalls.set(providerName, calls + 1);
        return true;
      }
      return false;
    }

    return false;
  }

  recordSuccess(providerName: string): void {
    const state = this.states.get(providerName) || "closed";
    this.failureCounts.set(providerName, 0);

    if (state === "half_open") {
      this.states.set(providerName, "closed");
      console.log(`[market-data] Circuit breaker CLOSED for ${providerName}`);
    }
  }

  recordFailure(providerName: string): void {
    const count = (this.failureCounts.get(providerName) || 0) + 1;
    this.failureCounts.set(providerName, count);
    this.lastFailure.set(providerName, Date.now());

    const state = this.states.get(providerName) || "closed";

    if (state === "half_open") {
      this.states.set(providerName, "open");
      this.halfOpenCalls.set(providerName, 0);
      console.log(`[market-data] Circuit breaker OPEN again for ${providerName}`);
    } else if (count >= this.failureThreshold) {
      this.states.set(providerName, "open");
      console.log(`[market-data] Circuit breaker OPEN for ${providerName} (${count} consecutive failures)`);
    }
  }

  getState(providerName: string): string {
    return this.states.get(providerName) || "closed";
  }

  getAllStates(): Record<string, string> {
    const result: Record<string, string> = {};
    for (const [key, val] of this.states) {
      result[key] = val;
    }
    return result;
  }

  getFailureCount(providerName: string): number {
    return this.failureCounts.get(providerName) || 0;
  }
}
