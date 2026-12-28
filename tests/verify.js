const assert = require('assert');
const http = require('http');
const { ClusterState } = require('../src/ecommerce');
const { AIDecisionEngine } = require('../src/aiEngine');
const { server, shopServer, stopServer } = require('../src/server');

function httpRequest(port, method, path) {
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname: '127.0.0.1', port, method, path }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

async function runTests() {
  console.log('1. Testing Statistical & Predictive AIOps Engine...');
  const cluster = new ClusterState();
  const ai = new AIDecisionEngine(cluster);

  for (let i = 0; i < 6; i++) ai.evaluate(false);

  // Flow 1: Flash Sale -> SCALE_UP with Z-score & forecast
  cluster.triggerFlashSale();
  ai.cooldownUntil = 0;
  const scaleRes = ai.evaluate(true);
  assert.strictEqual(scaleRes.analysis.decision, 'SCALE_UP');
  assert.ok(ai.alerts.length >= 1);
  assert.strictEqual(ai.alerts[0].channel, '#sre-alerts');
  assert.ok(typeof scaleRes.metrics.cpuZScore === 'number');
  assert.ok(typeof scaleRes.metrics.predictedCpu === 'number');
  assert.strictEqual(cluster.pods.length, 4);
  console.log('   PASS: Flash sale triggered SCALE_UP (Z-Score:', scaleRes.metrics.cpuZScore, ')');

  // Flow 1b: Cool-down -> SCALE_DOWN back to 2 replicas
  for (let i = 0; i < 10; i++) {
    ai.cooldownUntil = 0;
    ai.evaluate(true);
  }
  assert.strictEqual(cluster.pods.length, 2);
  console.log('   PASS: Traffic cool-down triggered SCALE_DOWN back to 2 replicas');

  // Flow 2: Pod Crash -> RESTART
  cluster.triggerPodCrash();
  ai.cooldownUntil = 0;
  const restartRes = ai.evaluate(true);
  assert.strictEqual(restartRes.analysis.decision, 'RESTART');
  assert.strictEqual(cluster.pods.every((p) => p.status === 'Running'), true);
  console.log('   PASS: Pod crash triggered RESTART');

  // Flow 3: Canary v2 Buggy -> ROLLBACK
  cluster.deployCanaryV2(true);
  assert.strictEqual(cluster.canaryActive, true);
  ai.cooldownUntil = 0;
  const rollbackRes = ai.evaluate(true);
  assert.strictEqual(rollbackRes.analysis.decision, 'ROLLBACK');
  assert.strictEqual(cluster.canaryActive, false);
  assert.strictEqual(cluster.activeVersion, 'v1.0.0');
  console.log('   PASS: Buggy Canary v2 triggered ROLLBACK to v1.0.0');

  console.log('2. Testing Dual-Port HTTP Servers (Ops :3000 & Storefront :4000)...');
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  await new Promise((resolve) => shopServer.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const shopPort = shopServer.address().port;

  const shopHome = await httpRequest(shopPort, 'GET', '/');
  assert.strictEqual(shopHome.status, 200);
  assert.ok(shopHome.body.includes('BharatKart'));

  const shopProds = await httpRequest(shopPort, 'GET', '/api/shop/products');
  assert.strictEqual(shopProds.status, 200);
  assert.strictEqual(JSON.parse(shopProds.body).products.length, 8);
  console.log('   PASS: Standalone Storefront server verified with 8 products');

  const home = await httpRequest(port, 'GET', '/');
  assert.strictEqual(home.status, 200);

  const metrics = await httpRequest(port, 'GET', '/metrics');
  assert.strictEqual(metrics.status, 200);
  assert.ok(metrics.body.includes('ecommerce_cpu_usage_percent'));

  const audit = await httpRequest(port, 'GET', '/api/security-audit');
  assert.strictEqual(audit.status, 200);
  const auditJson = JSON.parse(audit.body);
  assert.ok(auditJson.totalChecks >= 6);
  assert.strictEqual(auditJson.score, 100);
  console.log(`   PASS: Static DevSecOps Audit scored ${auditJson.score}% (${auditJson.passedCount}/${auditJson.totalChecks} checks)`);

  const load = await httpRequest(port, 'POST', '/api/demo/load-test');
  assert.strictEqual(load.status, 200);
  const loadJson = JSON.parse(load.body);
  assert.strictEqual(loadJson.loadStats.requestsSent, 40);
  console.log(`   PASS: Real 40-request HTTP load burst completed at ${loadJson.loadStats.measuredRps} RPS`);

  const pipes = await httpRequest(port, 'GET', '/api/pipelines');
  assert.strictEqual(pipes.status, 200);
  const pipesJson = JSON.parse(pipes.body);
  assert.ok(pipesJson.runs.length >= 1);

  const runPipe = await httpRequest(port, 'POST', '/api/pipelines/run');
  assert.strictEqual(runPipe.status, 200);
  console.log('   PASS: CI/CD pipeline history and trigger endpoints verified');

  stopServer();
  console.log('ALL TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  stopServer();
  process.exit(1);
});
