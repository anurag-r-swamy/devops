/**
 * CI/CD Pipeline Runner & Build History
 * Models Git -> Test -> Docker Build -> Trivy Image Scan -> Ansible/K8s Deploy.
 */

class PipelineTracker {
  constructor() {
    this.runs = [
      {
        id: 'RUN-1041',
        commit: 'a8f3c21',
        branch: 'main',
        tag: 'v1.0.0',
        status: 'SUCCESS',
        triggeredBy: 'git push',
        durationSec: 42,
        timestamp: new Date(Date.now() - 3600 * 1000).toISOString(),
        stages: [
          { name: 'Git Checkout', status: 'PASSED', detail: 'main@a8f3c21' },
          { name: 'Unit & AIOps Tests', status: 'PASSED', detail: '8/8 passed' },
          { name: 'Docker Build', status: 'PASSED', detail: 'ghcr.io/demo/ecommerce-storefront:v1.0.0' },
          { name: 'Trivy Image Scan', status: 'PASSED', detail: '0 Critical, 0 High' },
          { name: 'Ansible Deploy', status: 'PASSED', detail: 'prod-ecommerce (2 replicas)' }
        ]
      }
    ];
    this.seq = 1042;
  }

  triggerRun(tag = 'v1.1.0', simulateVulnerable = false) {
    const commit = Math.random().toString(16).slice(2, 9);
    const run = {
      id: `RUN-${this.seq++}`,
      commit,
      branch: 'main',
      tag,
      status: simulateVulnerable ? 'WARNING' : 'SUCCESS',
      triggeredBy: 'manual-dispatch',
      durationSec: simulateVulnerable ? 38 : 45,
      timestamp: new Date().toISOString(),
      stages: [
        { name: 'Git Checkout', status: 'PASSED', detail: `main@${commit}` },
        { name: 'Unit & AIOps Tests', status: 'PASSED', detail: 'All checks passed' },
        { name: 'Docker Build', status: 'PASSED', detail: `ghcr.io/demo/ecommerce-storefront:${tag}` },
        {
          name: 'Trivy Image Scan',
          status: simulateVulnerable ? 'WARNING' : 'PASSED',
          detail: simulateVulnerable ? '1 Critical, 3 High CVEs' : '0 Critical, 0 High'
        },
        {
          name: 'Ansible Deploy',
          status: 'PASSED',
          detail: simulateVulnerable ? 'Canary 25% traffic' : 'prod-ecommerce updated'
        }
      ]
    };

    this.runs.unshift(run);
    if (this.runs.length > 15) this.runs.pop();
    return run;
  }

  getRuns() {
    return this.runs;
  }
}

module.exports = { PipelineTracker };
