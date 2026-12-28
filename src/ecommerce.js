/**
 * E-Commerce Microservice Simulator & Cluster State
 * Models Kubernetes pods running the Shop API (v1.0.0 / v2.0.0-canary / v2.0.0-buggy)
 * with Prometheus-style telemetry, canary traffic splitting, and fault injection.
 */

const PRODUCTS = [
  { id: 'SKU-101', name: 'OnePlus Nord CE4 5G (8GB, 128GB)', category: 'Mobiles', rating: 4.5, reviews: '12,480', price: 24999, mrp: 27999, stock: 42, desc: 'Snapdragon 7 Gen 3, 100W fast charging, 50MP OIS camera.' },
  { id: 'SKU-102', name: 'boAt Airdopes 141 Wireless Earbuds', category: 'Electronics', rating: 4.3, reviews: '48,910', price: 1399, mrp: 4490, stock: 85, desc: '42H playtime, Active Noise Cancellation, ASAP Charge.' },
  { id: 'SKU-103', name: 'ASUS Vivobook 15 Core i5 Laptop', category: 'Electronics', rating: 4.4, reviews: '3,210', price: 46990, mrp: 69990, stock: 16, desc: '16GB RAM, 512GB SSD, 15.6-inch FHD Anti-Glare display.' },
  { id: 'SKU-104', name: 'Noise ColorFit Pro 5 Smartwatch', category: 'Electronics', rating: 4.4, reviews: '9,840', price: 3999, mrp: 9999, stock: 31, desc: 'AMOLED display, Bluetooth calling, 100+ sports modes.' },
  { id: 'SKU-105', name: 'Prestige Iris 750W Mixer Grinder', category: 'Appliances', rating: 4.2, reviews: '21,540', price: 2999, mrp: 5295, stock: 24, desc: '4 stainless steel jars with juicer attachment, 2-year warranty.' },
  { id: 'SKU-106', name: 'Milton Thermosteel Water Bottle 1L', category: 'Home', rating: 4.6, reviews: '34,120', price: 899, mrp: 1199, stock: 60, desc: '24 hours hot & cold vacuum insulated stainless steel flask.' },
  { id: 'SKU-107', name: 'Allen Solly Men Cotton Casual Shirt', category: 'Fashion', rating: 4.1, reviews: '6,430', price: 1149, mrp: 2299, stock: 45, desc: '100% breathable cotton regular fit shirt for daily wear.' },
  { id: 'SKU-108', name: 'Xiaomi 20000mAh Fast Power Bank', category: 'Mobiles', rating: 4.5, reviews: '19,300', price: 1999, mrp: 2999, stock: 50, desc: 'Triple port output with 33W Type-C two-way fast charging.' }
];

class ClusterState {
  constructor() {
    this.reset();
  }

  reset() {
    this.appName = 'ecommerce-storefront';
    this.namespace = 'prod-ecommerce';
    this.activeVersion = 'v1.0.0';
    this.previousStableVersion = 'v1.0.0';
    this.canaryActive = false;
    this.canaryVersion = null;
    this.canaryTrafficPercent = 0;
    this.desiredReplicas = 2;
    this.minReplicas = 2;
    this.maxReplicas = 8;
    this.trafficLoadRps = 45;
    this.coolingDown = false;
    this.buggyV2Active = false;
    this.ordersProcessed = 128;
    this.failedRequests = 0;
    this.totalRequests = 1280;
    this.recentOrders = [];
    this.imageScan = {
      image: 'ghcr.io/demo/ecommerce-storefront:v1.0.0',
      scanner: 'Trivy v0.58',
      status: 'PASSED',
      critical: 0,
      high: 0,
      medium: 2,
      lastScanned: new Date().toISOString()
    };
    this.pods = [
      this._createPod(1, 'v1.0.0'),
      this._createPod(2, 'v1.0.0')
    ];
    this.nextPodSeq = 3;
  }

  _createPod(seq, version) {
    return {
      name: `${this.appName}-${version.replace(/[^a-zA-Z0-9]/g, '')}-${String(seq).padStart(3, '0')}`,
      version,
      status: 'Running',
      ready: true,
      cpuPercent: 22 + Math.floor(Math.random() * 10),
      memoryPercent: 34 + Math.floor(Math.random() * 8),
      latencyMs: 38 + Math.floor(Math.random() * 12),
      errorRate: 0.2,
      restarts: 0,
      startedAt: new Date().toISOString()
    };
  }

  getProducts() {
    return PRODUCTS;
  }

  getCanaryStatus() {
    return {
      active: this.canaryActive,
      stableVersion: this.previousStableVersion,
      canaryVersion: this.canaryVersion,
      canaryTrafficPercent: this.canaryTrafficPercent
    };
  }

  processCheckout(itemId, qty = 1) {
    this.totalRequests += 1;
    const routedToCanary = this.canaryActive && Math.random() * 100 < this.canaryTrafficPercent;
    const failNow = this.buggyV2Active && (!this.canaryActive || routedToCanary);
    const product = PRODUCTS.find((p) => p.id === itemId) || PRODUCTS[0];
    const servedVersion = routedToCanary ? this.canaryVersion : this.activeVersion;

    if (failNow) {
      this.failedRequests += 1;
      const failedOrder = {
        orderId: `ERR-${Date.now().toString().slice(-6)}`,
        item: product.name,
        qty,
        total: Number((product.price * qty).toFixed(2)),
        version: servedVersion,
        orderStatus: 'FAILED (500)',
        timestamp: new Date().toISOString()
      };
      this.recentOrders.unshift(failedOrder);
      if (this.recentOrders.length > 8) this.recentOrders.pop();
      return {
        ok: false,
        status: 500,
        error: 'NullPointerException in PaymentGatewayV2.charge() — checkout failed',
        version: servedVersion
      };
    }

    this.ordersProcessed += 1;
    const order = {
      orderId: `ORD-${Date.now().toString().slice(-6)}`,
      item: product.name,
      qty,
      total: Number((product.price * qty).toFixed(2)),
      version: servedVersion,
      orderStatus: 'CONFIRMED',
      timestamp: new Date().toISOString()
    };
    this.recentOrders.unshift(order);
    if (this.recentOrders.length > 8) this.recentOrders.pop();
    return {
      ...order,
      ok: true,
      status: 200
    };
  }

  // --- Fault Injection / Demo Triggers ---

  triggerFlashSale() {
    this.trafficLoadRps = 420;
    this.coolingDown = false;
    return { event: 'FLASH_SALE_STARTED', trafficLoadRps: this.trafficLoadRps };
  }

  triggerPodCrash() {
    const target = this.pods.find((p) => p.status === 'Running') || this.pods[0];
    if (target) {
      target.status = 'CrashLoopBackOff';
      target.ready = false;
      target.cpuPercent = 98;
      target.memoryPercent = 96;
      target.latencyMs = 2400;
      target.errorRate = 45.0;
    }
    return { event: 'POD_CRASH_INJECTED', pod: target ? target.name : null };
  }

  deployCanaryV2(buggy = true) {
    this.previousStableVersion = 'v1.0.0';
    this.canaryActive = true;
    this.canaryVersion = buggy ? 'v2.0.0-canary-buggy' : 'v2.0.0-canary';
    this.canaryTrafficPercent = 25;
    this.buggyV2Active = buggy;
    this.imageScan = {
      image: `ghcr.io/demo/ecommerce-storefront:${this.canaryVersion}`,
      scanner: 'Trivy v0.58',
      status: buggy ? 'WARNING' : 'PASSED',
      critical: buggy ? 1 : 0,
      high: buggy ? 3 : 0,
      medium: buggy ? 5 : 1,
      lastScanned: new Date().toISOString()
    };

    // Add a canary pod alongside stable pods
    const canaryPod = this._createPod(this.nextPodSeq++, this.canaryVersion);
    if (buggy) {
      canaryPod.status = 'Degraded';
      canaryPod.errorRate = 36.4;
      canaryPod.latencyMs = 640;
    }
    this.pods.push(canaryPod);
    this.desiredReplicas = this.pods.length;

    return {
      event: 'CANARY_V2_DEPLOYED',
      canaryVersion: this.canaryVersion,
      trafficSplit: `75% ${this.previousStableVersion} / 25% ${this.canaryVersion}`
    };
  }

  deployBuggyV2() {
    return this.deployCanaryV2(true);
  }

  // --- Autonomous Remediation Actions ---

  scaleReplicas(targetCount) {
    const clamped = Math.max(this.minReplicas, Math.min(this.maxReplicas, targetCount));
    const current = this.pods.length;
    if (clamped > current) {
      for (let i = current; i < clamped; i++) {
        this.pods.push(this._createPod(this.nextPodSeq++, this.activeVersion));
      }
    } else if (clamped < current) {
      this.pods = this.pods.slice(0, clamped);
    }
    this.desiredReplicas = clamped;
    if (clamped >= 4 && this.trafficLoadRps > 200) {
      this.trafficLoadRps = 110;
      this.coolingDown = true;
    }
    return { action: 'SCALE', previousReplicas: current, currentReplicas: this.pods.length };
  }

  restartUnhealthyPods() {
    const restarted = [];
    this.pods.forEach((p) => {
      if (p.status === 'CrashLoopBackOff' || !p.ready) {
        p.status = 'Running';
        p.ready = true;
        p.cpuPercent = 24;
        p.memoryPercent = 35;
        p.latencyMs = 42;
        p.errorRate = 0.2;
        p.restarts += 1;
        p.startedAt = new Date().toISOString();
        restarted.push(p.name);
      }
    });
    return { action: 'RESTART', restartedPods: restarted };
  }

  rollbackToStable() {
    const targetVersion = this.previousStableVersion || 'v1.0.0';
    this.activeVersion = targetVersion;
    this.canaryActive = false;
    this.canaryVersion = null;
    this.canaryTrafficPercent = 0;
    this.buggyV2Active = false;
    this.imageScan = {
      image: `ghcr.io/demo/ecommerce-storefront:${targetVersion}`,
      scanner: 'Trivy v0.58',
      status: 'PASSED',
      critical: 0,
      high: 0,
      medium: 2,
      lastScanned: new Date().toISOString()
    };
    const stableCount = Math.max(this.minReplicas, this.pods.length - (this.pods.length > 2 ? 1 : 0));
    this.pods = Array.from({ length: stableCount }, (_, idx) =>
      this._createPod(this.nextPodSeq + idx, targetVersion)
    );
    this.nextPodSeq += stableCount;
    this.desiredReplicas = stableCount;
    return { action: 'ROLLBACK', restoredVersion: targetVersion, replicas: this.pods.length };
  }

  tick() {
    if (this.coolingDown && this.trafficLoadRps > 45) {
      this.trafficLoadRps = Math.max(45, this.trafficLoadRps - 18);
      if (this.trafficLoadRps === 45) {
        this.coolingDown = false;
      }
    }
    const healthyCount = Math.max(1, this.pods.filter((p) => p.ready).length);
    const loadPerPod = this.trafficLoadRps / healthyCount;

    this.pods.forEach((p) => {
      if (p.status === 'CrashLoopBackOff') return;
      const isBuggyPod = this.buggyV2Active && p.version.includes('buggy');
      if (isBuggyPod) {
        p.cpuPercent = Math.min(95, Math.round(45 + loadPerPod * 0.25 + Math.random() * 8));
        p.memoryPercent = Math.min(92, Math.round(52 + Math.random() * 10));
        p.latencyMs = Math.round(520 + Math.random() * 240);
        p.errorRate = Number((32 + Math.random() * 14).toFixed(1));
        p.status = 'Degraded';
      } else {
        p.cpuPercent = Math.min(99, Math.round(14 + loadPerPod * 0.36 + (Math.random() * 6 - 3)));
        p.memoryPercent = Math.min(95, Math.round(30 + loadPerPod * 0.14 + (Math.random() * 4 - 2)));
        p.latencyMs = Math.round(28 + loadPerPod * 0.45 + Math.random() * 12);
        p.errorRate = Number((0.1 + Math.random() * 0.3).toFixed(1));
        p.status = 'Running';
      }
    });
  }

  getAggregatedMetrics() {
    const count = this.pods.length || 1;
    const avgCpu = Number((this.pods.reduce((s, p) => s + p.cpuPercent, 0) / count).toFixed(1));
    const avgMem = Number((this.pods.reduce((s, p) => s + p.memoryPercent, 0) / count).toFixed(1));
    const avgLatencyMs = Math.round(this.pods.reduce((s, p) => s + p.latencyMs, 0) / count);
    const maxErrorRate = Number(Math.max(...this.pods.map((p) => p.errorRate)).toFixed(1));
    const unhealthyPods = this.pods.filter((p) => p.status === 'CrashLoopBackOff' || !p.ready).length;

    return {
      timestamp: new Date().toISOString(),
      activeVersion: this.activeVersion,
      canaryActive: this.canaryActive,
      replicas: this.pods.length,
      desiredReplicas: this.desiredReplicas,
      trafficLoadRps: this.trafficLoadRps,
      avgCpu,
      avgMem,
      avgLatencyMs,
      maxErrorRate,
      unhealthyPods,
      ordersProcessed: this.ordersProcessed
    };
  }

  toPrometheusText() {
    const m = this.getAggregatedMetrics();
    return [
      '# HELP ecommerce_cpu_usage_percent Average CPU usage across storefront pods',
      '# TYPE ecommerce_cpu_usage_percent gauge',
      `ecommerce_cpu_usage_percent{version="${m.activeVersion}"} ${m.avgCpu}`,
      '# HELP ecommerce_http_error_rate_percent Peak HTTP 5xx error rate',
      '# TYPE ecommerce_http_error_rate_percent gauge',
      `ecommerce_http_error_rate_percent{version="${m.activeVersion}"} ${m.maxErrorRate}`,
      '# HELP ecommerce_request_latency_ms Average request latency in ms',
      '# TYPE ecommerce_request_latency_ms gauge',
      `ecommerce_request_latency_ms{version="${m.activeVersion}"} ${m.avgLatencyMs}`,
      '# HELP ecommerce_active_replicas Current running pod replicas',
      '# TYPE ecommerce_active_replicas gauge',
      `ecommerce_active_replicas ${m.replicas}`,
      '# HELP ecommerce_unhealthy_pods Number of CrashLoopBackOff or unready pods',
      '# TYPE ecommerce_unhealthy_pods gauge',
      `ecommerce_unhealthy_pods ${m.unhealthyPods}`
    ].join('\n');
  }
}

module.exports = { ClusterState };
