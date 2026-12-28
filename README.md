# ShopPulse Ops — Intelligent Autonomous DevOps Deployment Platform

An end-to-end **E-Commerce DevOps & AIOps platform** combining **Git CI/CD**, **Docker**, **Trivy image/security auditing**, **Ansible playbooks**, **Kubernetes**, **Prometheus**, and a **Predictive AI Decision Engine** (rolling Z-Score anomaly detection + linear regression CPU forecasting).

---

## 1. How It Runs

### Option A: Local Live Demo (No Docker/K8s required)
```bash
npm start
```
Open **http://localhost:3000** in your browser.
- Place real orders in the **Live Storefront Preview**.
- Trigger **Simulate Flash Sale**, **Simulate Pod Crash**, or **Deploy Faulty v2 Canary** and watch the platform autonomously scale, restart, or roll back.

### Option B: Docker + Prometheus Stack
When running on a machine with Docker Desktop / Docker Engine:
```bash
docker compose up --build
```
- Storefront & Ops Console: `http://localhost:3000`
- Prometheus Metrics Scraper: `http://localhost:9090` (scrapes `/metrics` every 5s)

### Option C: Kubernetes + Ansible Deployment
When running with Minikube, Kind, or a Kubernetes cluster:
```bash
# Deploy namespace, pods, service, and HPA
kubectl apply -f k8s/deployment.yaml
kubectl apply -f k8s/service-hpa.yaml

# Or deploy and remediate via Ansible
ansible-playbook -i ansible/inventory.ini ansible/playbooks/deploy.yml -e tag=v1.0.0
ansible-playbook -i ansible/inventory.ini ansible/playbooks/remediate.yml -e remediate_action=rollback
```

---

## 2. Verification & Tests
Run the automated test suite to verify Z-score scaling, pod restart, canary rollback, static DevSecOps auditing, and live HTTP load testing:
```bash
npm test
```

---

## 3. Project Structure
| Path | Purpose |
| :--- | :--- |
| `src/ecommerce.js` | E-Commerce API (`/api/shop/*`), pod state, canary routing, `/metrics` |
| `src/aiEngine.js` | Statistical Z-Score & linear-regression predictive AIOps engine |
| `src/securityScanner.js` | Static DevSecOps policy auditor for Dockerfile, K8s, and Ansible |
| `src/server.js` | HTTP server, monitoring loop, and real concurrent load generator |
| `public/index.html` | ShopPulse Ops web console with live storefront & SVG charts |
| `Dockerfile`, `docker-compose.yml` | Multi-stage container build and Prometheus compose stack |
| `k8s/` | Kubernetes Namespace, Deployment (with probes/limits), Service, HPA |
| `ansible/` | Inventory, deployment playbook, and autonomous remediation playbook |
| `.github/workflows/ci-cd.yml` | GitHub Actions pipeline with tests, Docker build, Trivy scan, Ansible deploy |
