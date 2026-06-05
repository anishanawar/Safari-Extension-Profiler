export class SafariExtensionProfiler {
  constructor(options = {}) {
    this.extensionName = options.extensionName || "Safari Extension";
    this.sampleMemory = options.sampleMemory !== false;
    this.apiCalls = [];
    this.mutationCount = 0;
    this.startedAt = 0;
    this.startMemory = 0;
    this.observer = null;
  }

  start() {
    this.startedAt = performance.now();
    this.startMemory = this.readMemory();
    this.apiCalls = [];
    this.mutationCount = 0;

    this.observer = new MutationObserver((mutations) => {
      this.mutationCount += mutations.reduce((total, mutation) => {
        return total + mutation.addedNodes.length + mutation.removedNodes.length;
      }, 0);
    });

    this.observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });

    return this;
  }

  async trackApiCall(name, callback) {
    const started = performance.now();
    try {
      return await callback();
    } finally {
      this.apiCalls.push({
        name,
        durationMs: performance.now() - started,
        atMs: performance.now() - this.startedAt,
      });
    }
  }

  stop() {
    const endedAt = performance.now();
    if (this.observer) this.observer.disconnect();

    const durationSec = Math.max((endedAt - this.startedAt) / 1000, 0.001);
    const memoryDeltaMb = Math.max((this.readMemory() - this.startMemory) / 1024 / 1024, 0);

    return {
      extensionName: this.extensionName,
      url: location.href,
      injectionMs: Number((endedAt - this.startedAt).toFixed(2)),
      memoryMb: Number(memoryDeltaMb.toFixed(2)),
      mutationCount: this.mutationCount,
      apiCalls: this.apiCalls.length,
      apiCallDetails: this.apiCalls,
      durationSec: Number(durationSec.toFixed(2)),
      capturedAt: new Date().toISOString(),
    };
  }

  readMemory() {
    if (!this.sampleMemory || !performance.memory) return 0;
    return performance.memory.usedJSHeapSize || 0;
  }
}
