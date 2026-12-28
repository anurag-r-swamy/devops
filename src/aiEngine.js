/**
 * Statistical & Predictive AIOps Decision Engine
 * Uses Rolling Z-Score anomaly detection, Weighted Anomaly Indexing,
 * and Linear Regression trend forecasting for proactive scaling,
 * pod self-healing, and canary rollback.
 */

class AIDecisionEngine {
  constructor(cluster) {
    this.cluster = cluster;
    this.autoHealEnabled = true;
    this.history = []; // last 40 snapshots
    this.decisionLog = [];
    this.alerts = [];
    this.cooldownUntil = 0;
  }

  evaluate(autoExecute = true) {
    this.cluster.tick();
    const metrics = this.cluster.getAggregatedMetrics();

    const stats = this._computeStatistics(metrics);
    const enriched = { ...metrics, ...stats };

    this.history.push(enriched);
    if (this.history.length > 40) {
      this.history.shift();
    }

    const analysis = this._analyzeMetrics(enriched);

    if (autoExecute && this.autoHealEnabled && analysis.decision !== 'HEALTHY') {
      const now = Date.now();
      if (now >= this.cooldownUntil) {
        const execResult = this._executeAction(analysis);
        this.cooldownUntil = now + 2000;
        return { metrics: enriched, analysis, executed: execResult };
      }
    }

    return { metrics: enriched, analysis, executed: null };
  }

  _mean(arr) {
    if (!arr.length) return 0;
    return arr.reduce((a, b) => a + b, 0) / arr.length;
  }

  _stdDev(arr, mean) {
    if (arr.length < 2) return 1;
    const variance = arr.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / arr.length;
    return Math.max(0.5, Math.sqrt(variance));
  }

  _linearForecast(arr, stepsAhead = 3) {
    const n = arr.length;
    if (n < 4) return arr[n - 1] || 0;
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    for (let i = 0; i < n; i++) {
      sumX += i;
      sumY += arr[i];
      sumXY += i * arr[i];
      sumXX += i * i;
    }
    const denom = n * sumXX - sumX * sumX;
    if (denom === 0) return arr[n - 1];
    const slope = (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;
    return Number(Math.max(0, Math.min(100, intercept + slope * (n - 1 + stepsAhead))).toFixed(1));
  }

  _computeStatistics(current) {
    const window = this.history.slice(-15);
    const cpuSeries = window.map((h) => h.avgCpu);
    const latSeries = window.map((h) => h.avgLatencyMs);

    const cpuMean = this._mean(cpuSeries.length ? cpuSeries : [current.avgCpu]);
    const cpuStd = this._stdDev(cpuSeries, cpuMean);
    const cpuZScore = Number(((current.avgCpu - cpuMean) / cpuStd).toFixed(2));

    const latMean = this._mean(latSeries.length ? latSeries : [current.avgLatencyMs]);
    const latStd = this._stdDev(latSeries, latMean);
    const latZScore = Number(((current.avgLatencyMs - latMean) / latStd).toFixed(2));

    const predictedCpu = this._linearForecast([...cpuSeries, current.avgCpu], 3);

    return {
      cpuZScore,
      latZScore,
      predictedCpu
    };
  }

  _analyzeMetrics(m) {
    const cpuScore = Math.min(35, (m.avgCpu / 100) * 35);
    const errScore = Math.min(45, (m.maxErrorRate / 50) * 45);
    const zBonus = Math.min(20, Math.max(0, m.cpuZScore) * 5 + Math.max(0, m.latZScore) * 3);
    const anomalyScore = Number(Math.min(100, cpuScore + errScore + zBonus).toFixed(1));

    // 1. Canary or Full Deployment Error Spike -> Immediate Rollback
    if (m.maxErrorRate >= 15 && (m.canaryActive || m.activeVersion !== this.cluster.previousStableVersion)) {
      return {
        decision: 'ROLLBACK',
        severity: 'CRITICAL',
        confidence: 0.97,
        anomalyScore,
        reason: `Canary/Release error rate hit ${m.maxErrorRate}% (Z-Score lat=${m.latZScore}). Aborting rollout & reverting to ${this.cluster.previousStableVersion}.`,
        command: `kubectl rollout undo deployment/${this.cluster.appName} -n ${this.cluster.namespace} && ansible-playbook ansible/playbooks/remediate.yml -e remediate_action=rollback`
      };
    }

    // 2. Pod CrashLoopBackOff -> Self-Healing Restart
    if (m.unhealthyPods > 0) {
      return {
        decision: 'RESTART',
        severity: 'HIGH',
        confidence: 0.94,
        anomalyScore,
        reason: `Detected ${m.unhealthyPods} pod(s) in CrashLoopBackOff. Triggering Ansible + Kubernetes pod self-healing.`,
        command: `ansible-playbook ansible/playbooks/remediate.yml -e remediate_action=restart`
      };
    }

    // 3. Reactive OR Predictive Scale-Up (Z-Score >= 1.8 or forecasted CPU >= 75%)
    if ((m.avgCpu >= 70 || m.predictedCpu >= 78 || (m.cpuZScore >= 2.0 && m.avgCpu >= 55)) && m.replicas < this.cluster.maxReplicas) {
      const target = Math.min(this.cluster.maxReplicas, m.replicas + 2);
      const triggerType = m.avgCpu < 70 ? 'Predictive Trend' : 'Reactive Load';
      return {
        decision: 'SCALE_UP',
        severity: 'MEDIUM',
        confidence: 0.92,
        anomalyScore,
        reason: `[${triggerType}] CPU ${m.avgCpu}% (forecast ${m.predictedCpu}%, Z=${m.cpuZScore}), RPS=${m.trafficLoadRps}. Scaling ${m.replicas} -> ${target}.`,
        command: `ansible-playbook ansible/playbooks/remediate.yml -e "remediate_action=scale replicas=${target}"`
      };
    }

    // 4. Scale Down when idle
    if (m.avgCpu < 22 && m.predictedCpu < 25 && m.trafficLoadRps < 60 && m.replicas > this.cluster.minReplicas) {
      const target = Math.max(this.cluster.minReplicas, m.replicas - 1);
      return {
        decision: 'SCALE_DOWN',
        severity: 'LOW',
        confidence: 0.88,
        anomalyScore,
        reason: `Sustained low load (CPU ${m.avgCpu}%, forecast ${m.predictedCpu}%). Consolidating ${m.replicas} -> ${target} replicas.`,
        command: `kubectl scale deployment/${this.cluster.appName} --replicas=${target} -n ${this.cluster.namespace}`
      };
    }

    return {
      decision: 'HEALTHY',
      severity: 'INFO',
      confidence: 0.99,
      anomalyScore,
      reason: `Cluster nominal: ${m.replicas} pod(s), CPU ${m.avgCpu}% (Z=${m.cpuZScore}), forecast ${m.predictedCpu}%.`,
      command: null
    };
  }

  _executeAction(analysis) {
    let result = null;
    if (analysis.decision === 'ROLLBACK') {
      result = this.cluster.rollbackToStable();
    } else if (analysis.decision === 'RESTART') {
      result = this.cluster.restartUnhealthyPods();
    } else if (analysis.decision === 'SCALE_UP') {
      result = this.cluster.scaleReplicas(this.cluster.pods.length + 2);
    } else if (analysis.decision === 'SCALE_DOWN') {
      result = this.cluster.scaleReplicas(this.cluster.pods.length - 1);
    }

    const entry = {
      id: `AI-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
      decision: analysis.decision,
      severity: analysis.severity,
      confidence: analysis.confidence,
      anomalyScore: analysis.anomalyScore,
      reason: analysis.reason,
      command: analysis.command,
      result
    };

    this.decisionLog.unshift(entry);
    if (this.decisionLog.length > 30) {
      this.decisionLog.pop();
    }

    this.alerts.unshift({
      id: `ALT-${Date.now().toString().slice(-5)}`,
      channel: '#sre-alerts',
      severity: analysis.severity,
      message: `[${analysis.decision}] ${analysis.reason}`,
      timestamp: entry.timestamp
    });
    if (this.alerts.length > 10) {
      this.alerts.pop();
    }
    return entry;
  }

  getSnapshot() {
    return {
      autoHealEnabled: this.autoHealEnabled,
      metrics: this.history[this.history.length - 1] || this.cluster.getAggregatedMetrics(),
      pods: this.cluster.pods,
      canary: this.cluster.getCanaryStatus(),
      imageScan: this.cluster.imageScan,
      history: this.history,
      decisionLog: this.decisionLog,
      alerts: this.alerts,
      recentOrders: this.cluster.recentOrders
    };
  }
}

module.exports = { AIDecisionEngine };
