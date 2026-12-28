# Run Instructions: Docker, Kubernetes & Routes Reference

This guide explains how to run **ShopPulse Ops (Project 40)** in **Docker** and **Kubernetes**, and lists every available **web and API route**.

---

## 1. Run via Docker

### Option A: Docker Compose (Recommended — App + Prometheus)
Starts the application container on port `3000` and Prometheus on port `9090` (scraping `/metrics` every 5 seconds).

```bash
# Build and start containers
docker compose up --build

# Or run in detached (background) mode
docker compose up -d --build

# View container logs
docker compose logs -f

# Stop and remove containers
docker compose down
```

* **Ops Console:** `http://localhost:3000`
* **BharatKart Storefront:** `http://localhost:4000`
* **Prometheus UI:** `http://localhost:9090`

### Option B: Standalone Docker Container
```bash
# 1. Build the image
docker build -t ecommerce-storefront:v1.0.0 .

# 2. Run the container
docker run -d --name shoppulse-ops -p 3000:3000 -p 4000:4000 ecommerce-storefront:v1.0.0

# 3. Check container health & logs
docker ps
docker logs -f shoppulse-ops

# 4. Stop & remove
docker stop shoppulse-ops && docker rm shoppulse-ops
```

---

## 2. Run via Kubernetes

Make sure you have a local or cloud cluster running (e.g., **Docker Desktop Kubernetes**, **Minikube**, or **Kind**) and `kubectl` configured.

### Step 1: Load the Image (Minikube / Kind only)
If using **Minikube**, build or load the image into Minikube's Docker daemon so pods can pull `ghcr.io/demo/ecommerce-storefront:v1.0.0` (or update `imagePullPolicy: IfNotPresent` in `k8s/deployment.yaml`):
```bash
# For Minikube
minikube image load ecommerce-storefront:v1.0.0

# For Kind
kind load docker-image ecommerce-storefront:v1.0.0
```

### Step 2: Apply Kubernetes Manifests
```bash
# Create namespace (prod-ecommerce) and Deployment (2 replicas + probes + limits)
kubectl apply -f k8s/deployment.yaml

# Create LoadBalancer Service and HorizontalPodAutoscaler (2 to 8 pods)
kubectl apply -f k8s/service-hpa.yaml
```

### Step 3: Check Pods, Services & Autoscaler
```bash
# Watch pods in the prod-ecommerce namespace
kubectl get pods -n prod-ecommerce -w

# Check service and HPA status
kubectl get svc,hpa -n prod-ecommerce

# View logs from a pod
kubectl logs -n prod-ecommerce -l app=ecommerce-storefront
```

### Step 4: Access the App from Your Browser
If `LoadBalancer` stays `<pending>` (common on Minikube/Kind), forward the service port to `localhost:3000`:
```bash
kubectl port-forward -n prod-ecommerce svc/ecommerce-storefront-svc 3000:80
```
Then open **`http://localhost:3000`**.

### Step 5: Run via Ansible (Linux / WSL)
```bash
# Deploy manifests and set image tag
ansible-playbook -i ansible/inventory.ini ansible/playbooks/deploy.yml -e tag=v1.0.0

# Trigger remediation actions (scale | restart | rollback)
ansible-playbook -i ansible/inventory.ini ansible/playbooks/remediate.yml -e remediate_action=scale -e replicas=4
ansible-playbook -i ansible/inventory.ini ansible/playbooks/remediate.yml -e remediate_action=restart
ansible-playbook -i ansible/inventory.ini ansible/playbooks/remediate.yml -e remediate_action=rollback
```

### Clean Up Kubernetes Resources
```bash
kubectl delete -f k8s/service-hpa.yaml
kubectl delete -f k8s/deployment.yaml
```

---

## 3. Where to See the Routes

All HTTP routes are defined in **`src/server.js`** (and UI tabs are in **`public/index.html`**).

### Web UI & Monitoring Routes
| Method | Route | Description |
| :--- | :--- | :--- |
| `GET` | `/` or `/index.html` | **ShopPulse Ops Console** (Overview, CI/CD Pipelines, Incidents & Chaos, Security & Config, Live Storefront) |
| `GET` | `/metrics` | **Prometheus Metrics** (`ecommerce_cpu_usage_percent`, `ecommerce_http_error_rate_percent`, `ecommerce_request_latency_ms`, `ecommerce_active_replicas`, `ecommerce_unhealthy_pods`) |

### E-Commerce Storefront API
| Method | Route | Description |
| :--- | :--- | :--- |
| `GET` | `/api/shop/health` | Kubernetes liveness/readiness probe (`200 UP` or `503 DEGRADED`) |
| `GET` | `/api/shop/products` | Returns active version and product catalog |
| `POST` | `/api/shop/checkout` | Processes an order (`{ "itemId": "SKU-101", "qty": 1 }`) |

### AIOps, CI/CD & Security API
| Method | Route | Description |
| :--- | :--- | :--- |
| `GET` | `/api/status` | Full cluster snapshot (KPIs, Z-score, forecast, pods, canary split, AI decision log) |
| `GET` | `/api/security-audit` | Live DevSecOps audit of `Dockerfile`, `k8s/deployment.yaml`, and `ansible/playbooks/remediate.yml` |
| `GET` | `/api/pipelines` | Lists CI/CD pipeline runs and stage statuses |
| `POST` | `/api/pipelines/run` | Triggers a CI/CD run (`{ "faulty": false, "tag": "v1.1.0" }`) |

### Chaos & Demo Control Routes
| Method | Route | Description |
| :--- | :--- | :--- |
| `POST` | `/api/demo/flash-sale` | Simulates a traffic spike (`420 req/s`) → triggers `SCALE_UP`, then cools down to `SCALE_DOWN` |
| `POST` | `/api/demo/crash-pod` | Simulates a pod `CrashLoopBackOff` → triggers `RESTART` |
| `POST` | `/api/demo/buggy-v2` | Deploys `v2.0.0-canary-buggy` (25% traffic) → triggers `ROLLBACK` |
| `POST` | `/api/demo/load-test` | Fires 40 real concurrent `POST /api/shop/checkout` requests |
| `POST` | `/api/demo/toggle-autoheal` | Pauses or resumes automated AI remediation |
| `POST` | `/api/demo/reset` | Resets cluster to healthy `v1.0.0` (2 replicas) |
