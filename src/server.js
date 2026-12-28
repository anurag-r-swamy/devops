const http = require('http');
const fs = require('fs');
const path = require('path');
const { ClusterState } = require('./ecommerce');
const { AIDecisionEngine } = require('./aiEngine');
const { runStaticSecurityAudit } = require('./securityScanner');
const { PipelineTracker } = require('./pipeline');

const PORT = Number(process.env.PORT) || 3000;
const SHOP_PORT = Number(process.env.SHOP_PORT) || 4000;
const ROOT_DIR = path.join(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const cluster = new ClusterState();
const aiEngine = new AIDecisionEngine(cluster);
const pipelines = new PipelineTracker();

for (let i = 0; i < 8; i++) {
  aiEngine.evaluate(false);
}

const monitorInterval = setInterval(() => {
  aiEngine.evaluate(true);
}, 2500);

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function serveStatic(res, filePath, contentType) {
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  });
}

async function runRealLoadBurst(port, count = 40) {
  const start = Date.now();
  let success = 0;
  let failures = 0;
  const requests = Array.from({ length: count }, (_, idx) =>
    new Promise((resolve) => {
      const payload = JSON.stringify({ itemId: `SKU-10${(idx % 4) + 1}`, qty: 1 });
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port,
          path: '/api/shop/checkout',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload)
          }
        },
        (res) => {
          res.resume();
          res.on('end', () => {
            if (res.statusCode >= 200 && res.statusCode < 300) success++;
            else failures++;
            resolve();
          });
        }
      );
      req.on('error', () => {
        failures++;
        resolve();
      });
      req.write(payload);
      req.end();
    })
  );
  await Promise.all(requests);
  const elapsedMs = Math.max(1, Date.now() - start);
  return {
    requestsSent: count,
    success,
    failures,
    elapsedMs,
    measuredRps: Math.round((count / elapsedMs) * 1000)
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname;

  if (req.method === 'GET' && pathname === '/metrics') {
    res.writeHead(200, { 'Content-Type': 'text/plain; version=0.0.4' });
    res.end(cluster.toPrometheusText());
    return;
  }

  if (req.method === 'GET' && pathname === '/api/shop/health') {
    const m = cluster.getAggregatedMetrics();
    sendJson(res, m.unhealthyPods > 0 ? 503 : 200, {
      status: m.unhealthyPods > 0 ? 'DEGRADED' : 'UP',
      version: m.activeVersion,
      replicas: m.replicas
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/shop/products') {
    sendJson(res, 200, { version: cluster.activeVersion, products: cluster.getProducts() });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/shop/checkout') {
    const body = await readBody(req);
    const result = cluster.processCheckout(body.itemId, body.qty || 1);
    sendJson(res, result.status, result);
    return;
  }

  if (req.method === 'GET' && pathname === '/api/status') {
    sendJson(res, 200, aiEngine.getSnapshot());
    return;
  }

  if (req.method === 'GET' && pathname === '/api/security-audit') {
    sendJson(res, 200, runStaticSecurityAudit(ROOT_DIR));
    return;
  }

  if (req.method === 'GET' && pathname === '/api/pipelines') {
    sendJson(res, 200, { runs: pipelines.getRuns() });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/pipelines/run') {
    const body = await readBody(req);
    const faulty = Boolean(body.faulty);
    const tag = body.tag || (faulty ? 'v2.0.0-canary-buggy' : 'v1.1.0');
    const run = pipelines.triggerRun(tag, faulty);
    if (faulty) {
      cluster.deployCanaryV2(true);
    } else {
      cluster.activeVersion = tag;
      cluster.previousStableVersion = tag;
      cluster.canaryActive = false;
      cluster.buggyV2Active = false;
      cluster.pods.forEach((p) => { p.version = tag; });
    }
    sendJson(res, 200, { run, runs: pipelines.getRuns() });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/demo/flash-sale') {
    const event = cluster.triggerFlashSale();
    const evalResult = aiEngine.evaluate(false);
    sendJson(res, 200, { event, snapshot: aiEngine.getSnapshot(), pendingAnalysis: evalResult.analysis });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/demo/crash-pod') {
    const event = cluster.triggerPodCrash();
    const evalResult = aiEngine.evaluate(false);
    sendJson(res, 200, { event, snapshot: aiEngine.getSnapshot(), pendingAnalysis: evalResult.analysis });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/demo/buggy-v2') {
    const event = cluster.deployCanaryV2(true);
    const evalResult = aiEngine.evaluate(false);
    sendJson(res, 200, { event, snapshot: aiEngine.getSnapshot(), pendingAnalysis: evalResult.analysis });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/demo/load-test') {
    const activePort = server.address() ? server.address().port : PORT;
    const loadStats = await runRealLoadBurst(activePort, 40);
    cluster.trafficLoadRps = Math.max(cluster.trafficLoadRps, 340);
    cluster.coolingDown = false;
    sendJson(res, 200, { loadStats, snapshot: aiEngine.getSnapshot() });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/demo/toggle-autoheal') {
    aiEngine.autoHealEnabled = !aiEngine.autoHealEnabled;
    sendJson(res, 200, { autoHealEnabled: aiEngine.autoHealEnabled });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/demo/reset') {
    cluster.reset();
    aiEngine.decisionLog = [];
    aiEngine.history = [];
    aiEngine.cooldownUntil = 0;
    for (let i = 0; i < 6; i++) {
      aiEngine.evaluate(false);
    }
    sendJson(res, 200, { reset: true, snapshot: aiEngine.getSnapshot() });
    return;
  }

  if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
    serveStatic(res, path.join(PUBLIC_DIR, 'index.html'), 'text/html; charset=utf-8');
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Route not found' }));
});

// Standalone E-Commerce Storefront Server (Port 4000)
const shopServer = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${SHOP_PORT}`);
  const pathname = url.pathname;

  if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
    serveStatic(res, path.join(PUBLIC_DIR, 'storefront.html'), 'text/html; charset=utf-8');
    return;
  }

  if (req.method === 'GET' && pathname === '/api/shop/health') {
    const m = cluster.getAggregatedMetrics();
    sendJson(res, m.unhealthyPods > 0 ? 503 : 200, {
      status: m.unhealthyPods > 0 ? 'DEGRADED' : 'UP',
      version: m.activeVersion,
      replicas: m.replicas
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/shop/products') {
    sendJson(res, 200, { version: cluster.activeVersion, products: cluster.getProducts() });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/shop/checkout') {
    const body = await readBody(req);
    const result = cluster.processCheckout(body.itemId, body.qty || 1);
    sendJson(res, result.status, result);
    return;
  }

  if (req.method === 'GET' && pathname === '/metrics') {
    res.writeHead(200, { 'Content-Type': 'text/plain; version=0.0.4' });
    res.end(cluster.toPrometheusText());
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Route not found' }));
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`ShopPulse Ops Console running at http://localhost:${PORT}`);
  });
  shopServer.listen(SHOP_PORT, () => {
    console.log(`ShopPulse Storefront App running at http://localhost:${SHOP_PORT}`);
  });
}

function stopServer() {
  clearInterval(monitorInterval);
  server.close();
  shopServer.close();
}

module.exports = { server, shopServer, cluster, aiEngine, stopServer };
