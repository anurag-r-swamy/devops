const fs = require('fs');
const path = require('path');

/**
 * Real Static DevSecOps Analyzer
 * Reads the repository's Dockerfile, Kubernetes manifests, and Ansible playbooks
 * and evaluates security & reliability policies.
 */
function runStaticSecurityAudit(rootDir) {
  const checks = [];

  const readSafe = (relPath) => {
    try {
      return fs.readFileSync(path.join(rootDir, relPath), 'utf8');
    } catch {
      return null;
    }
  };

  const dockerfile = readSafe('Dockerfile');
  if (dockerfile) {
    checks.push({
      target: 'Dockerfile',
      rule: 'CIS-DOCKER-4.1: Non-root USER configured',
      passed: /^\s*USER\s+(?!root)\S+/m.test(dockerfile),
      severity: 'HIGH'
    });
    checks.push({
      target: 'Dockerfile',
      rule: 'CIS-DOCKER-4.6: HEALTHCHECK instruction present',
      passed: /^\s*HEALTHCHECK\s+/m.test(dockerfile),
      severity: 'MEDIUM'
    });
    checks.push({
      target: 'Dockerfile',
      rule: 'Multi-stage build used to minimize attack surface',
      passed: (dockerfile.match(/^\s*FROM\s+/gm) || []).length >= 2,
      severity: 'LOW'
    });
    checks.push({
      target: 'Dockerfile',
      rule: 'Base image uses pinned tag (no :latest)',
      passed: !/FROM\s+\S+:latest/i.test(dockerfile),
      severity: 'MEDIUM'
    });
  }

  const k8sDeploy = readSafe('k8s/deployment.yaml');
  if (k8sDeploy) {
    checks.push({
      target: 'k8s/deployment.yaml',
      rule: 'K8S-SEC-01: Container CPU & Memory limits defined',
      passed: k8sDeploy.includes('limits:') && k8sDeploy.includes('cpu:') && k8sDeploy.includes('memory:'),
      severity: 'HIGH'
    });
    checks.push({
      target: 'k8s/deployment.yaml',
      rule: 'K8S-REL-02: Liveness & Readiness probes configured',
      passed: k8sDeploy.includes('livenessProbe:') && k8sDeploy.includes('readinessProbe:'),
      severity: 'MEDIUM'
    });
    checks.push({
      target: 'k8s/deployment.yaml',
      rule: 'K8S-SEC-03: Image pinned to immutable/semver tag',
      passed: !/:latest\b/.test(k8sDeploy),
      severity: 'MEDIUM'
    });
  }

  const ansibleRem = readSafe('ansible/playbooks/remediate.yml');
  if (ansibleRem) {
    checks.push({
      target: 'ansible/playbooks/remediate.yml',
      rule: 'ANS-01: Remediation actions cover scale, restart, and rollback',
      passed: ansibleRem.includes('scale') && ansibleRem.includes('restart') && ansibleRem.includes('rollback'),
      severity: 'HIGH'
    });
  }

  const passedCount = checks.filter((c) => c.passed).length;
  const score = checks.length ? Math.round((passedCount / checks.length) * 100) : 0;

  return {
    scannedAt: new Date().toISOString(),
    totalChecks: checks.length,
    passedCount,
    score,
    checks
  };
}

module.exports = { runStaticSecurityAudit };
