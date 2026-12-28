const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const TMP_DIR = path.join(ROOT, '.docx_tmp');
const OUT_DOCX = path.join(ROOT, 'Project40_Autonomous_DevOps_Report.docx');

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function p(text, opts = {}) {
  const align = opts.align ? `<w:jc w:val="${opts.align}"/>` : '';
  const spaceBefore = opts.before !== undefined ? `w:before="${opts.before}"` : 'w:before="60"';
  const spaceAfter = opts.after !== undefined ? `w:after="${opts.after}"` : 'w:after="100"';
  const line = opts.line ? `w:line="${opts.line}" w:lineRule="auto"` : 'w:line="276" w:lineRule="auto"';
  const bold = opts.bold ? '<w:b/>' : '';
  const italic = opts.italic ? '<w:i/>' : '';
  const size = opts.size ? `<w:sz w:val="${opts.size * 2}"/><w:szCs w:val="${opts.size * 2}"/>` : '<w:sz w:val="22"/><w:szCs w:val="22"/>';
  const color = opts.color ? `<w:color w:val="${opts.color}"/>` : '';
  const font = opts.mono ? '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/>' : '<w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/>';
  const shading = opts.bg ? `<w:shd w:val="clear" w:color="auto" w:fill="${opts.bg}"/>` : '';

  return `<w:p>
    <w:pPr>${align}<w:spacing ${spaceBefore} ${spaceAfter} ${line}/>${shading}</w:pPr>
    <w:r>
      <w:rPr>${font}${bold}${italic}${size}${color}</w:rPr>
      <w:t xml:space="preserve">${esc(text)}</w:t>
    </w:r>
  </w:p>`;
}

function h1(text) {
  return `<w:p>
    <w:pPr><w:spacing w:before="240" w:after="120"/><w:keepNext/></w:pPr>
    <w:r><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/><w:b/><w:sz w:val="28"/><w:szCs w:val="28"/><w:color w:val="0F172A"/></w:rPr>
      <w:t xml:space="preserve">${esc(text)}</w:t>
    </w:r>
  </w:p>`;
}

function h2(text) {
  return `<w:p>
    <w:pPr><w:spacing w:before="180" w:after="80"/><w:keepNext/></w:pPr>
    <w:r><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/><w:b/><w:sz w:val="24"/><w:szCs w:val="24"/><w:color w:val="1E293B"/></w:rPr>
      <w:t xml:space="preserve">${esc(text)}</w:t>
    </w:r>
  </w:p>`;
}

function h3(text) {
  return `<w:p>
    <w:pPr><w:spacing w:before="140" w:after="60"/><w:keepNext/></w:pPr>
    <w:r><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/><w:b/><w:sz w:val="22"/><w:szCs w:val="22"/><w:color w:val="1E293B"/></w:rPr>
      <w:t xml:space="preserve">${esc(text)}</w:t>
    </w:r>
  </w:p>`;
}

function bullet(lead, text) {
  return `<w:p>
    <w:pPr><w:ind w:left="420" w:hanging="220"/><w:spacing w:before="40" w:after="80" w:line="264" w:lineRule="auto"/></w:pPr>
    <w:r><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/><w:b/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr><w:t xml:space="preserve">• ${esc(lead)} </w:t></w:r>
    <w:r><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r>
  </w:p>`;
}

function codeBlock(title, lines) {
  const titleXml = title ? p(title, { bold: true, size: 10.5, before: 120, after: 60, color: '0F172A' }) : '';
  const body = lines.map((l) => p(l, { mono: true, size: 9.5, before: 15, after: 15, line: 230, bg: 'F1F5F9', color: '0F172A' })).join('\n');
  return `${titleXml}${body}<w:p><w:pPr><w:spacing w:before="0" w:after="80"/></w:pPr></w:p>`;
}

function pageBreak() {
  return `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
}

function table(headers, rows, colWidths, opts = {}) {
  const cellPad = opts.compact ? 36 : 80;
  const fontSize = opts.fontSize || 10;
  const lineH = opts.compact ? 210 : 240;
  const borderXml = `
    <w:tblBorders>
      <w:top w:val="single" w:sz="6" w:space="0" w:color="94A3B8"/>
      <w:bottom w:val="single" w:sz="6" w:space="0" w:color="94A3B8"/>
      <w:left w:val="single" w:sz="6" w:space="0" w:color="94A3B8"/>
      <w:right w:val="single" w:sz="6" w:space="0" w:color="94A3B8"/>
      <w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
      <w:insideV w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
    </w:tblBorders>`;

  const makeCell = (text, width, isHeader) => `<w:tc>
    <w:tcPr>
      <w:tcW w:w="${width}" w:type="dxa"/>
      ${isHeader ? '<w:shd w:val="clear" w:color="auto" w:fill="E2E8F0"/>' : ''}
      <w:tcMar><w:top w:w="${cellPad}" w:type="dxa"/><w:bottom w:w="${cellPad}" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tcMar>
    </w:tcPr>
    ${p(text, { bold: isHeader, size: fontSize, before: 10, after: 10, line: lineH })}
  </w:tc>`;

  const headerRow = `<w:tr>${headers.map((h, i) => makeCell(h, colWidths[i], true)).join('')}</w:tr>`;
  const bodyRows = rows.map((r) => `<w:tr>${r.map((c, i) => makeCell(c, colWidths[i], false)).join('')}</w:tr>`).join('');

  return `<w:tbl>
    <w:tblPr><w:tblW w:w="9360" w:type="dxa"/>${borderXml}</w:tblPr>
    ${headerRow}${bodyRows}
  </w:tbl><w:p><w:pPr><w:spacing w:before="0" w:after="${opts.compact ? 40 : 100}"/></w:pPr></w:p>`;
}

function figurePlaceholder(figNum, title, description) {
  const spacer = p('', { size: 11, before: 80, after: 80, line: 240 });
  return `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="9000" w:type="dxa"/>
      <w:jc w:val="center"/>
      <w:tblBorders>
        <w:top w:val="dashed" w:sz="8" w:space="0" w:color="94A3B8"/>
        <w:bottom w:val="dashed" w:sz="8" w:space="0" w:color="94A3B8"/>
        <w:left w:val="dashed" w:sz="8" w:space="0" w:color="94A3B8"/>
        <w:right w:val="dashed" w:sz="8" w:space="0" w:color="94A3B8"/>
      </w:tblBorders>
    </w:tblPr>
    <w:tr>
      <w:tc>
        <w:tcPr>
          <w:tcW w:w="9000" w:type="dxa"/>
          <w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/>
          <w:tcMar><w:top w:w="180" w:type="dxa"/><w:bottom w:w="180" w:type="dxa"/><w:left w:w="220" w:type="dxa"/><w:right w:w="220" w:type="dxa"/></w:tcMar>
        </w:tcPr>
        ${spacer}
        ${spacer}
        ${p(`[ Insert ${figNum} Image Here ]`, { align: 'center', bold: true, size: 11, before: 40, after: 40, color: '475569' })}
        ${p(`Picture Description: ${description}`, { align: 'center', italic: true, size: 9.5, before: 20, after: 60, color: '64748B' })}
        ${spacer}
        ${spacer}
      </w:tc>
    </w:tr>
  </w:tbl>
  ${p(`${figNum}: ${title}`, { align: 'center', italic: true, size: 10.5, before: 80, after: 160, color: '0F172A' })}`;
}

const PAGE_BORDERS_XML = `
  <w:pgBorders w:offsetFrom="page">
    <w:top w:val="single" w:sz="6" w:space="24" w:color="1E293B"/>
    <w:left w:val="single" w:sz="6" w:space="24" w:color="1E293B"/>
    <w:bottom w:val="single" w:sz="6" w:space="24" w:color="1E293B"/>
    <w:right w:val="single" w:sz="6" w:space="24" w:color="1E293B"/>
  </w:pgBorders>`;

function buildDocumentXml(tocPages) {
  const parts = [];

  // ================= PAGE 1: COVER PAGE (UNCHANGED) =================
  parts.push(p('RV College of Engineering®', { align: 'center', bold: true, size: 18, before: 400, after: 60 }));
  parts.push(p('Mysore Road, RV Vidyaniketan Post, Bengaluru - 560059, Karnataka, India', { align: 'center', size: 10.5, before: 0, after: 360 }));
  parts.push(p('DEVOPS AUTOMATION', { align: 'center', bold: true, size: 13, before: 200, after: 80 }));
  parts.push(p('MCA262IA', { align: 'center', bold: true, size: 12, before: 0, after: 80 }));
  parts.push(p('SEE PROJECT BASED LABORATORY', { align: 'center', bold: true, size: 12, before: 0, after: 320 }));

  parts.push(p('Project 40: Intelligent Autonomous DevOps', { align: 'center', bold: true, size: 16, before: 120, after: 40 }));
  parts.push(p('Deployment Platform (ShopPulse Ops & BharatKart)', { align: 'center', bold: true, size: 16, before: 0, after: 360 }));

  parts.push(p('submitted by', { align: 'center', italic: true, size: 11, before: 120, after: 160 }));
  parts.push(p('Akash Gurusiddappa Bhagoji          1RV25MC006', { align: 'center', bold: true, size: 11.5, before: 40, after: 60 }));
  parts.push(p('Anmol Jain P                        1RV25MC015', { align: 'center', bold: true, size: 11.5, before: 40, after: 60 }));
  parts.push(p('Aneesh Yalvatti Ramanatha           1RV25MC010', { align: 'center', bold: true, size: 11.5, before: 40, after: 320 }));

  parts.push(p('under the guidance of', { align: 'center', italic: true, size: 11, before: 120, after: 140 }));
  parts.push(p('Dr. Deepika K', { align: 'center', bold: true, size: 11.5, before: 40, after: 40 }));
  parts.push(p('Associate Professor', { align: 'center', bold: true, size: 11, before: 0, after: 40 }));
  parts.push(p('Department of Master of Computer Applications', { align: 'center', bold: true, size: 11, before: 0, after: 40 }));
  parts.push(p('RV College of Engineering®', { align: 'center', bold: true, size: 11, before: 0, after: 360 }));

  parts.push(p('Department of Master of Computer Applications', { align: 'center', bold: true, size: 11.5, before: 200, after: 40 }));
  parts.push(p('2026–2027', { align: 'center', bold: true, size: 11.5, before: 0, after: 0 }));
  parts.push(pageBreak());

  // ================= PAGE 2: CERTIFICATE (UNCHANGED) =================
  parts.push(p('RV College of Engineering®', { align: 'center', bold: true, size: 18, before: 200, after: 60 }));
  parts.push(p('Mysore Road, RV Vidyaniketan Post, Bengaluru - 560059, Karnataka, India', { align: 'center', size: 10.5, before: 0, after: 280 }));
  parts.push(p('CERTIFICATE', { align: 'center', bold: true, size: 14, before: 100, after: 220 }));

  parts.push(p(
    "Certified that the project entitled 'Intelligent Autonomous DevOps Deployment Platform (ShopPulse Ops & BharatKart)' on DevOps Automation – MCA262IA has been carried out by Akash Gurusiddappa Bhagoji (1RV25MC006), Anmol Jain P (1RV25MC015), and Aneesh Yalvatti Ramanatha (1RV25MC010) and has successfully completed the project for the final SEE Lab Examination, incorporating all concepts of the course conducted by the Department of MCA, RV College of Engineering, Bengaluru.",
    { align: 'both', size: 11, before: 60, after: 360 }
  ));

  parts.push(p('Internal Guide                                           Head of the Department', { bold: true, size: 11, before: 120, after: 40 }));
  parts.push(p('Dr. Deepika K                                            Dr. Jasmine K S', { bold: true, size: 11, before: 40, after: 40 }));
  parts.push(p('Associate Professor                                      Associate Professor & Director', { size: 10.5, before: 0, after: 40 }));
  parts.push(p('Department of MCA                                        Department of MCA,', { size: 10.5, before: 0, after: 40 }));
  parts.push(p('RV College of Engineering®                               RV College of Engineering®', { size: 10.5, before: 0, after: 360 }));

  parts.push(p('External Viva Examination', { align: 'center', bold: true, size: 11.5, before: 160, after: 180 }));
  parts.push(p('Name of Examiners                                        Signature with Date', { bold: true, size: 10.5, before: 40, after: 180 }));
  parts.push(p('1. ____________________________________                  ____________________________________', { size: 10.5, before: 80, after: 140 }));
  parts.push(p('2. ____________________________________                  ____________________________________', { size: 10.5, before: 80, after: 0 }));

  // Section break after Page 2 so Pages 1 & 2 have NO page numbers, while Page 3+ have Page X
  parts.push(`<w:p>
    <w:pPr>
      <w:sectPr>
        <w:pgSz w:w="11906" w:h="16838"/>
        <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>
        ${PAGE_BORDERS_XML}
      </w:sectPr>
    </w:pPr>
  </w:p>`);

  // ================= PAGE 3: TABLE OF CONTENTS (FITS ON PAGE 3) =================
  parts.push(p('Table of Contents', { align: 'center', bold: true, size: 15, before: 40, after: 120 }));
  parts.push(table(
    ['Section / Subsection', 'Page'],
    [
      ['1. Introduction', String(tocPages.s1)],
      ['   1.1 Background and Motivation', String(tocPages.s1_1)],
      ['   1.2 Overview of DevOps Culture and Practices', String(tocPages.s1_2)],
      ['   1.3 Problem Statement', String(tocPages.s1_3)],
      ['   1.4 Objectives of the Project', String(tocPages.s1_4)],
      ['   1.5 Scope of the Project', String(tocPages.s1_5)],
      ['2. Literature Survey / Related Work', String(tocPages.s2)],
      ['   2.1 Evolution of DevOps Tools and Practices', String(tocPages.s2_1)],
      ['   2.2 Containerization with Docker – Prior Studies', String(tocPages.s2_2)],
      ['   2.3 Container Orchestration using Kubernetes', String(tocPages.s2_3)],
      ['   2.4 Infrastructure Automation using Ansible', String(tocPages.s2_4)],
      ['   2.5 Gaps Identified in Existing Systems', String(tocPages.s2_5)],
      ['3. System Architecture Overview', String(tocPages.s3)],
      ['   3.1 High-Level System Architecture Diagram', String(tocPages.s3_1)],
      ['   3.2 DevOps Toolchain Architecture', String(tocPages.s3_2)],
      ['   3.3 CI Pipeline Overview', String(tocPages.s3_3)],
      ['   3.4 Interaction Between Docker, Kubernetes, and Ansible', String(tocPages.s3_4)],
      ['   3.5 Deployment Environment Description', String(tocPages.s3_5)],
      ['4. Technology Stack', String(tocPages.s4)],
      ['   4.1 Rationale for Technology Choices', String(tocPages.s4_1)],
      ['5. Implementation Details', String(tocPages.s5)],
      ['   5.1 Application Setup', String(tocPages.s5_1)],
      ['   5.2 Docker Implementation', String(tocPages.s5_2)],
      ['   5.3 Kubernetes Implementation', String(tocPages.s5_3)],
      ['   5.4 Ansible Automation', String(tocPages.s5_4)],
      ['7. CI/CD Pipeline Design', String(tocPages.s7)],
      ['   7.1 Continuous Integration Workflow and Automated Testing', String(tocPages.s7_1)],
      ['   7.2 Manual Deployment Strategy and End-to-End Flow', String(tocPages.s7_2)],
      ['8. Results and Screenshots', String(tocPages.s8)],
      ['   8.1 Docker Image Build Output and Inspection', String(tocPages.s8_1)],
      ['   8.2 Kubernetes Status, Probes, and HPA', String(tocPages.s8_2)],
      ['   8.3 Service Access and Live Dashboard / Storefront', String(tocPages.s8_3)],
      ['   8.4 Ansible Playbook Execution and CI Pipeline Results', String(tocPages.s8_4)],
      ['9. Advantages and Limitations', String(tocPages.s9)],
      ['   9.1 Benefits of Docker, Kubernetes, Ansible, and AIOps Integration', String(tocPages.s9_1)],
      ['   9.2 Limitations and Challenges Faced', String(tocPages.s9_2)],
      ['10. Conclusion', String(tocPages.s10)],
      ['   10.1 Summary of Work', String(tocPages.s10_1)],
      ['   10.2 Key Outcomes and Learning Experience', String(tocPages.s10_2)],
      ['   10.3 Future Scope', String(tocPages.s10_3)],
      ['References', String(tocPages.ref)]
    ],
    [7800, 1560],
    { compact: true, fontSize: 9.5 }
  ));
  parts.push(pageBreak());

  // ================= SECTION 1: INTRODUCTION =================
  parts.push(h1('1. Introduction'));
  parts.push(h2('1.1 Background and Motivation'));
  parts.push(p(
    'Modern e-commerce applications such as Amazon and Flipkart experience highly variable workloads—ranging from steady baseline browsing during off-peak hours to sudden flash-sale traffic surges exceeding normal request rates by an order of magnitude—while simultaneously requiring rapid feature releases without service downtime. In conventional cloud operations, scaling container replicas, restarting crashed pods, and rolling back faulty canary deployments depend heavily on manual intervention by Site Reliability Engineers (SREs). Reactive human intervention introduces detection lag, increases Mean Time to Recovery (MTTR), and directly degrades customer checkout conversion.',
    { align: 'both' }
  ));
  parts.push(p(
    'Project 40: Intelligent Autonomous DevOps Deployment Platform addresses this operational gap by unifying Git CI/CD, Docker multi-stage containerization, Trivy vulnerability analysis, Ansible remediation playbooks, Kubernetes orchestration, Prometheus telemetry, and a statistical AIOps Decision Engine into a closed-loop self-healing platform. Rather than relying solely on static CPU thresholds, the AIOps engine continuously computes rolling Z-Scores and Ordinary Least Squares (OLS) linear-regression CPU forecasts every 2.5 seconds to anticipate saturation before checkout latency spikes.',
    { align: 'both' }
  ));
  parts.push(p(
    'To provide a realistic demonstration without external cloud dependencies, the platform runs a dual-port Node.js architecture: an Indian e-commerce storefront (BharatKart on port 4000) serving an 8-item INR-priced catalog with live cart and checkout flows, paired with the ShopPulse Ops Console (port 3000) for real-time observability, chaos injection, static DevSecOps auditing, and autonomous remediation tracking.',
    { align: 'both' }
  ));

  parts.push(h2('1.2 Overview of DevOps Culture and Practices'));
  parts.push(p(
    'DevOps integrates software development and IT operations through shared ownership, Infrastructure as Code (IaC), automated testing, container immutability, continuous integration, and observable recovery. Instead of treating incident response as an ad-hoc manual runbook executed during outages, this project encodes operational policies—including non-root Docker builds, Kubernetes liveness and readiness probes, HorizontalPodAutoscaler (HPA) bounds, Ansible remediation playbooks, and statistical anomaly thresholds—directly inside version-controlled source files.',
    { align: 'both' }
  ));
  parts.push(p(
    'Every commit or pull request to main or master triggers an automated GitHub Actions pipeline (.github/workflows/ci-cd.yml) that validates unit, AIOps, security audit, and concurrent HTTP load tests via npm test, builds an immutable Docker image tagged with the commit SHA, scans the image for Critical and High CVEs using Trivy, and invokes Ansible to apply declarative Kubernetes manifests.',
    { align: 'both' }
  ));

  parts.push(h2('1.3 Problem Statement'));
  parts.push(p(
    'Operating containerized e-commerce microservices reliably under bursty workloads presents four recurring engineering challenges: (1) Reactive-only scaling waits until CPU utilization hits 100% before provisioning new pods, causing elevated tail latency and dropped checkouts during flash sales; (2) Crashed or deadlocked pods entering CrashLoopBackOff reduce available cluster capacity until an operator manually inspects and deletes them; (3) Faulty canary releases (for example, a v2.0.0-buggy deployment returning HTTP 500 payment errors) impact live shoppers if not rolled back immediately; and (4) Static Dockerfiles, Kubernetes manifests, and Ansible playbooks frequently drift from DevSecOps best practices (such as non-root execution, resource limits, and pinned image tags) when no automated static policy auditor enforces compliance.',
    { align: 'both' }
  ));

  parts.push(h2('1.4 Objectives of the Project'));
  parts.push(bullet('Dual-Port E-Commerce Architecture:', 'Run a standalone Indian e-commerce storefront (BharatKart on port 4000) with product search, category filtering, and UPI/COD/Card checkout, monitored in real time by an interactive SRE Operations Console (ShopPulse Ops on port 3000).'));
  parts.push(bullet('Statistical & Predictive AIOps Engine:', 'Compute 15-sample rolling means, standard deviations, CPU/latency Z-Scores, weighted anomaly scores (0–100), and 3-step linear-regression CPU forecasts to trigger proactive SCALE_UP, traffic cool-down SCALE_DOWN, CrashLoopBackOff RESTART, and canary ROLLBACK actions.'));
  parts.push(bullet('Automated Containerization & DevSecOps Auditing:', 'Package the platform into a two-stage non-root node:24-alpine Dockerfile with an embedded HEALTHCHECK, Trivy CVE scanning in CI, and a live 8-rule static DevSecOps policy auditor (src/securityScanner.js).'));
  parts.push(bullet('Kubernetes & Ansible Orchestration:', 'Define declarative Kubernetes Namespace, Deployment, Service, and HPA manifests (k8s/deployment.yaml, k8s/service-hpa.yaml) paired with Ansible deployment and conditional remediation playbooks (ansible/playbooks/deploy.yml, remediate.yml).'));
  parts.push(bullet('End-to-End CI/CD & Live Observability:', 'Expose Prometheus-compatible /metrics for 5-second scraping, track 5-stage CI/CD pipeline runs, stream live storefront orders, and dispatch structured #sre-alerts notifications.'));

  parts.push(h2('1.5 Scope of the Project'));
  parts.push(p(
    'The implementation encompasses a zero-dependency Node.js v24 backend serving dual HTTP servers (Ops Console on port 3000 and BharatKart Storefront on port 4000), a statistical AIOps decision engine (src/aiEngine.js), an e-commerce cluster simulator with canary traffic splitting (src/ecommerce.js), a static DevSecOps scanner (src/securityScanner.js), a 5-stage CI/CD pipeline tracker (src/pipeline.js), a multi-stage Dockerfile, Docker Compose with Prometheus (prom/prometheus:v2.54.1), Kubernetes manifests (prod-ecommerce namespace, 2–8 replicas), Ansible playbooks, a GitHub Actions workflow, and an automated verification suite (tests/verify.js).',
    { align: 'both' }
  ));
  parts.push(p(
    'To remain self-contained and reproducible on an academic workstation even when Docker Desktop or Minikube is unavailable, the local Node.js runtime simulates Kubernetes pod states and Ansible/kubectl remediation commands while still executing real concurrent HTTP load bursts (40 parallel requests) and real static file audits against the repository manifests.',
    { align: 'both' }
  ));

  // ================= SECTION 2: LITERATURE SURVEY =================
  parts.push(h1('2. Literature Survey / Related Work'));
  parts.push(h2('2.1 Evolution of DevOps Tools and Practices'));
  parts.push(p(
    'Application deployment engineering has evolved across four major paradigms. Early operations relied on manual server provisioning and imperative shell scripts, which produced configuration drift and non-reproducible environments. Declarative configuration management tools such as Ansible subsequently introduced idempotent, agentless playbooks for repeatable host and cluster operations. Containerization via Docker (OCI images) standardized application packaging with immutable filesystem layers, and Kubernetes unified container scheduling, service discovery, health probing, and HorizontalPodAutoscaling under declarative control loops.',
    { align: 'both' }
  ));
  parts.push(p(
    'More recently, Artificial Intelligence for IT Operations (AIOps) extends traditional observability stacks such as Prometheus by applying statistical anomaly detection (Z-Score deviation from rolling baselines) and time-series trend forecasting to automate incident triage and remediation without human delay.',
    { align: 'both' }
  ));

  parts.push(h2('2.2 Containerization with Docker – Prior Studies'));
  parts.push(p(
    'Container security literature—including the CIS Docker Benchmark—emphasizes minimizing image attack surface through multi-stage builds on minimal base images (such as node:24-alpine), pinning explicit version tags rather than mutable :latest tags, dropping root privileges via a dedicated non-root USER (appuser), and embedding HEALTHCHECK instructions so container runtimes can detect unresponsive processes. Pairing these build-time practices with Trivy vulnerability scanning prevents Critical and High CVEs from reaching production.',
    { align: 'both' }
  ));

  parts.push(h2('2.3 Container Orchestration using Kubernetes'));
  parts.push(p(
    'Kubernetes manages stateless microservice lifecycles through Deployments, ReplicaSets, ClusterIP/LoadBalancer Services, liveness/readiness probes, and HorizontalPodAutoscaler (HPA) resources. However, native CPU-based HPA reacts only after resource utilization crosses a static threshold (e.g., 70%) over a stabilization window, and Kubernetes does not automatically roll back a Deployment simply because an application-level canary endpoint returns HTTP 500 errors while the container process remains alive. Combining HPA bounds with application-level error-rate monitoring and automated kubectl rollout undo closes this reliability gap.',
    { align: 'both' }
  ));

  parts.push(h2('2.4 Infrastructure Automation using Ansible'));
  parts.push(p(
    'Ansible provides agentless, YAML-based automation capable of orchestrating both initial Kubernetes deployments and targeted post-incident remediation. By parameterizing a remediation playbook with an action variable (scale, restart, or rollback), Ansible can conditionally invoke kubectl scale, kubectl delete pod, or kubectl rollout undo, wait for kubectl rollout status to stabilize, and poll the HTTP /api/shop/health endpoint until HTTP 200 OK is confirmed.',
    { align: 'both' }
  ));

  parts.push(h2('2.5 Gaps Identified in Existing Systems'));
  parts.push(p('Table 2.1 maps common operational gaps in conventional deployment workflows to the autonomous resolutions implemented in Project 40.', { align: 'both' }));
  parts.push(table(
    ['Gap in Conventional Workflows', 'Project 40 Autonomous Resolution'],
    [
      ['Reactive-only scaling after CPU hits 100%', 'Rolling 15-sample Z-Score + 3-step linear-regression CPU forecast triggers proactive SCALE_UP'],
      ['Sustained over-provisioning after traffic drops', 'Automatic traffic cool-down detection triggers SCALE_DOWN back to minReplicas (2)'],
      ['Faulty canary deployments require manual rollback', 'Canary error rate >= 15% triggers automatic ROLLBACK to previous stable v1.0.0'],
      ['Crashed pods wait for manual SRE intervention', 'CrashLoopBackOff detection triggers automated RESTART & rollout health verification'],
      ['Unverified Dockerfile/K8s security posture', 'Real-time static DevSecOps scanner audits Dockerfile, K8s, and Ansible (8/8 checks)']
    ],
    [4200, 5160]
  ));

  // ================= SECTION 3: SYSTEM ARCHITECTURE =================
  parts.push(h1('3. System Architecture Overview'));
  parts.push(h2('3.1 High-Level System Architecture Diagram'));
  parts.push(p(
    'The platform is structured into five cooperating architectural layers that form a continuous closed-loop observe-analyze-remediate cycle: (1) BharatKart Storefront (:4000) serving customers, managing the 8-product catalog, and routing 75%/25% canary checkout traffic; (2) Prometheus-compatible /metrics telemetry exporter exposing CPU, latency, error rate, request count, and replica gauges; (3) Predictive AIOps Engine evaluating rolling Z-Scores, linear-regression CPU forecasts, and weighted anomaly scores every 2.5 seconds; (4) Remediation layer executing Kubernetes & Ansible scale, restart, and rollback actions; and (5) ShopPulse Ops Console (:3000) visualizing live KPIs, SVG telemetry charts, pod tables, CI/CD pipelines, DevSecOps audit results, and #sre-alerts.',
    { align: 'both' }
  ));
  parts.push(figurePlaceholder(
    'Figure 3.1',
    'High-Level Autonomous DevOps & AIOps System Architecture',
    '5-layer architecture diagram showing BharatKart (:4000), Prometheus /metrics, Predictive AIOps Engine, Kubernetes/Ansible Remediation, and ShopPulse Ops Console (:3000).'
  ));

  parts.push(h2('3.2 DevOps Toolchain Architecture'));
  parts.push(p(
    'Each tool in the DevOps toolchain has a clearly bounded responsibility: Git and GitHub manage versioned source code and trigger CI workflows; GitHub Actions executes automated tests and security gates; Docker packages the multi-stage non-root container image; Trivy scans the built image for Critical and High vulnerabilities; Ansible automates manifest application and post-incident remediation; Kubernetes schedules pods with resource limits, probes, and HPA bounds; and Prometheus scrapes /metrics every 5 seconds for time-series observability.',
    { align: 'both' }
  ));

  parts.push(h2('3.3 CI Pipeline Overview'));
  parts.push(p(
    'On every push or pull request to main or master, .github/workflows/ci-cd.yml runs on an ubuntu-latest runner: it checks out the repository using actions/checkout@v4, provisions Node.js 24 via actions/setup-node@v4, executes npm test (running all AIOps, DevSecOps, dual-port HTTP, and 40-request concurrent load tests), builds the Docker image tagged with github.sha, runs aquasecurity/trivy-action@0.28.0 for CRITICAL/HIGH CVE analysis, and on main/master pushes invokes ansible-playbook ansible/playbooks/deploy.yml.',
    { align: 'both' }
  ));

  parts.push(h2('3.4 Interaction Between Docker, Kubernetes, and Ansible'));
  parts.push(p(
    'Docker produces an immutable image (ghcr.io/demo/ecommerce-storefront:v1.0.0) exposing ports 3000 and 4000 under non-root appuser. Kubernetes deploys this image into the prod-ecommerce namespace with liveness and readiness probes targeting /api/shop/health on port 3000 and HPA scaling bounds between 2 and 8 replicas at 70% CPU utilization. When the AIOps engine detects an anomaly, it selects the corresponding remediation command—invoking Ansible remediate.yml with remediate_action set to scale, restart, or rollback—followed by kubectl rollout status verification and a 5-retry HTTP 200 health check.',
    { align: 'both' }
  ));
  parts.push(figurePlaceholder(
    'Figure 3.2',
    'Statistical AIOps Evaluation Loop and Kubernetes/Ansible Remediation Flow',
    'Flowchart illustrating the 2.5s metric collection, 15-sample Z-Score & OLS forecast calculation, decision hierarchy (ROLLBACK -> RESTART -> SCALE_UP -> SCALE_DOWN), and Ansible remediation.'
  ));

  parts.push(h2('3.5 Deployment Environment Description'));
  parts.push(p(
    'The platform supports seamless execution in both Local Runtime Mode (node src/server.js with zero external dependencies) and Docker Compose / Kubernetes Mode. Table 3.1 summarizes the endpoints, ports, namespaces, and scaling parameters across both modes, and Figure 3.3 illustrates the service routing and Prometheus scraping topology.',
    { align: 'both' }
  ));
  parts.push(figurePlaceholder(
    'Figure 3.3',
    'Dual-Port Service Routing, Health Probes, and Prometheus Scraping Topology',
    'Network topology diagram showing ports 3000 (Ops Console & /metrics), 4000 (BharatKart Storefront), 9090 (Prometheus 5s scraper), and Kubernetes LoadBalancer/HPA.'
  ));
  parts.push(table(
    ['Parameter', 'Local Runtime Mode', 'Docker Compose / Kubernetes Mode'],
    [
      ['Ops Console URL', 'http://localhost:3000', 'http://localhost:3000 (Service port 80 -> 3000)'],
      ['BharatKart Storefront URL', 'http://localhost:4000', 'http://localhost:4000 (Service port 4000 -> 4000)'],
      ['Prometheus Endpoint', 'http://localhost:3000/metrics', 'http://localhost:9090 (scrapes /metrics every 5s)'],
      ['Namespace & Replicas', 'prod-ecommerce (2 to 8 pods)', 'prod-ecommerce (HPA min: 2, max: 8, target CPU 70%)'],
      ['Active Stable Tag', 'v1.0.0', 'ghcr.io/demo/ecommerce-storefront:v1.0.0']
    ],
    [2800, 3200, 3360]
  ));

  // ================= SECTION 4: TECHNOLOGY STACK =================
  parts.push(h1('4. Technology Stack'));
  parts.push(p(
    'The technology stack was chosen to maximize portability, zero-dependency reliability, and faithful alignment with industry DevOps standards. Table 4.1 lists every component, verified version, and architectural role.',
    { align: 'both' }
  ));
  parts.push(table(
    ['Category', 'Technology & Version', 'Role in Project'],
    [
      ['Runtime & Backend', 'Node.js v24.16.0 (Built-in HTTP)', 'Dual-port server (:3000 Ops, :4000 Storefront), AIOps engine'],
      ['Frontend UI', 'HTML5, CSS3, Vanilla JS, SVG', 'ShopPulse Ops Console & BharatKart Indian Storefront'],
      ['Version Control', 'Git 2.55.0 & GitHub', 'Repository history, branching, and CI triggers'],
      ['Containerization', 'Docker (node:24-alpine multi-stage)', 'Non-root appuser image with HEALTHCHECK'],
      ['Image Analysis', 'Trivy v0.58 + Static Scanner', 'CVE scanning in CI and live Dockerfile/K8s/Ansible audit'],
      ['Orchestration', 'Kubernetes (Deployment, Service, HPA)', 'Pod scheduling, probes, resource limits, autoscaling'],
      ['Automation', 'Ansible Playbooks (deploy & remediate)', 'Automated deployment, scale/restart/rollback, health verification'],
      ['Monitoring', 'Prometheus (/metrics)', '5-second metric scraping for CPU, latency, errors, replicas'],
      ['CI/CD Pipeline', 'GitHub Actions (.github/workflows/ci-cd.yml)', 'Automated test, Docker build, Trivy scan, Ansible deploy']
    ],
    [2200, 3160, 4000]
  ));

  parts.push(h2('4.1 Rationale for Technology Choices'));
  parts.push(bullet('Zero-Dependency Node.js Core:', 'Using native Node.js http, fs, and path modules eliminates third-party npm supply-chain bloat, enables sub-second test execution in tests/verify.js, and keeps the multi-stage Alpine container image minimal.'));
  parts.push(bullet('Dual-Port Separation (:3000 and :4000):', 'Serving BharatKart on port 4000 independently from the ShopPulse Ops Console on port 3000 mirrors real-world separation between customer-facing microservices and internal SRE control planes.'));
  parts.push(bullet('Combined Statistical + Threshold AIOps:', 'Pairing 15-sample rolling Z-Scores and 3-step linear-regression CPU forecasting with error-rate checks detects both gradual flash-sale load ramps and sudden faulty canary HTTP 500 spikes.'));
  parts.push(bullet('Declarative Kubernetes + Idempotent Ansible:', 'Kubernetes handles continuous pod scheduling and HPA bounds, while Ansible provides deterministic, auditable remediation workflows with post-action HTTP health verification.'));

  // ================= SECTION 5: IMPLEMENTATION DETAILS =================
  parts.push(h1('5. Implementation Details'));
  parts.push(h2('5.1 Application Setup'));
  parts.push(p(
    'The Node.js backend is cleanly modularized under src/ into five focused modules, paired with two static single-page interfaces under public/ (public/index.html for ShopPulse Ops Console and public/storefront.html for BharatKart):',
    { align: 'both' }
  ));
  parts.push(bullet('E-Commerce Cluster & Telemetry (src/ecommerce.js):', 'Defines an 8-item Indian product catalog (SKU-101 to SKU-108, priced in INR from Rs. 899 to Rs. 46,990 across Mobiles, Electronics, Appliances, Home, and Fashion). ClusterState models pod replicas in namespace prod-ecommerce (min 2, max 8), supports canary 75%/25% traffic splitting (v1.0.0 vs v2.0.0-canary or v2.0.0-buggy), records recent checkout orders, exposes Prometheus exposition text via toPrometheusText(), and provides fault-injection hooks (triggerFlashSale, triggerPodCrash, deployCanaryV2).'));
  parts.push(bullet('Statistical & Predictive AIOps Engine (src/aiEngine.js):', 'Runs every 2.5 seconds via evaluate(autoExecute) while maintaining a 40-snapshot history buffer. Over the trailing 15-sample window, _computeStatistics() calculates rolling mean and standard deviation (floored at 0.5 to avoid division-by-zero), computes cpuZScore and latZScore, and runs Ordinary Least Squares (OLS) linear regression (_linearForecast) 3 steps ahead.'));
  parts.push(p(
    'In _analyzeMetrics(), the engine computes a weighted anomalyScore (0–100) combining CPU contribution (up to 35 points), error-rate contribution (up to 45 points), and positive Z-Score bonus (up to 20 points). It evaluates four prioritized remediation rules with a 2000 ms cooldown: (1) ROLLBACK (CRITICAL, confidence 0.97) if maxErrorRate >= 15% during a canary or non-baseline release; (2) RESTART (HIGH, confidence 0.94) if any pod enters CrashLoopBackOff; (3) SCALE_UP (MEDIUM, confidence 0.92) if avgCpu >= 70%, predictedCpu >= 78%, or (cpuZScore >= 2.0 and avgCpu >= 55%); and (4) SCALE_DOWN (LOW, confidence 0.88) when avgCpu < 22%, predictedCpu < 25%, and trafficLoadRps < 60 while replicas > 2.',
    { align: 'both' }
  ));
  parts.push(bullet('Static DevSecOps Policy Auditor (src/securityScanner.js):', 'Reads Dockerfile, k8s/deployment.yaml, and ansible/playbooks/remediate.yml directly from disk and evaluates 8 compliance rules (CIS-DOCKER-4.1 non-root USER, CIS-DOCKER-4.6 HEALTHCHECK, multi-stage FROM count >= 2, pinned base tag, K8S-SEC-01 CPU/memory limits, K8S-REL-02 liveness/readiness probes, K8S-SEC-03 immutable image tag, and ANS-01 scale/restart/rollback coverage), returning a percentage score and per-rule pass/fail status.'));
  parts.push(bullet('CI/CD Pipeline Tracker (src/pipeline.js):', 'Maintains an in-memory history of up to 15 pipeline runs modeling the 5 stages: Git Checkout, Unit & AIOps Tests, Docker Build, Trivy Image Scan, and Ansible Deploy, including simulated vulnerable-image warnings.'));
  parts.push(bullet('Dual-Port HTTP Server & Load Generator (src/server.js):', 'Instantiates two Node.js HTTP servers—Ops Console on port 3000 and standalone BharatKart Storefront on port 4000—exposing /metrics, /api/shop/health (200 OK or 503), /api/shop/products, /api/shop/checkout, /api/status, /api/security-audit, /api/pipelines, /api/pipelines/run, /api/demo/load-test (which fires 40 concurrent POST /api/shop/checkout requests and measures real RPS), and chaos triggers (/api/simulate/spike, /api/simulate/crash, /api/simulate/canary).'));

  parts.push(h2('5.2 Docker Implementation'));
  parts.push(p(
    'The Dockerfile implements a two-stage build based on node:24-alpine to minimize final image size and attack surface. Stage 1 (builder) copies package.json, installs production dependencies via npm ci --omit=dev --ignore-scripts, and stages src/ and public/. Stage 2 starts from a clean node:24-alpine image, creates an unprivileged system group (appgroup) and user (appuser), copies the staged /app directory, switches execution context via USER appuser, exposes ports 3000 and 4000, configures a HEALTHCHECK polling http://localhost:3000/api/shop/health every 15 seconds (timeout 3s, 3 retries), and launches node src/server.js.',
    { align: 'both' }
  ));
  parts.push(p(
    'The companion docker-compose.yml orchestrates two services: ecommerce-platform (mapping ports 3000 and 4000 with restart: unless-stopped) and prometheus (prom/prometheus:v2.54.1 on port 9090), mounting monitoring/prometheus.yml read-only to scrape ecommerce-platform:3000/metrics every 5 seconds.',
    { align: 'both' }
  ));

  parts.push(h2('5.3 Kubernetes Implementation'));
  parts.push(p(
    'Kubernetes deployment resources are split across two declarative manifest files under k8s/. First, k8s/deployment.yaml provisions the prod-ecommerce Namespace and the ecommerce-storefront Deployment with 2 initial replicas, revisionHistoryLimit: 5 for safe rollbacks, and Pod template annotations (prometheus.io/scrape: "true", prometheus.io/port: "3000", prometheus.io/path: "/metrics") for automatic Prometheus service discovery.',
    { align: 'both' }
  ));
  parts.push(p(
    'Each container runs the pinned ghcr.io/demo/ecommerce-storefront:v1.0.0 image with explicit resource requests (100m CPU, 128Mi memory) and limits (500m CPU, 256Mi memory), an HTTP livenessProbe on /api/shop/health:3000 (initialDelaySeconds: 10, periodSeconds: 10), and a readinessProbe (initialDelaySeconds: 5, periodSeconds: 5). Second, k8s/service-hpa.yaml defines a LoadBalancer Service (ecommerce-storefront-svc) forwarding port 80 to 3000 and 4000 to 4000, alongside an autoscaling/v2 HorizontalPodAutoscaler scaling between 2 and 8 replicas at 70% average CPU utilization.',
    { align: 'both' }
  ));

  parts.push(h2('5.4 Ansible Automation'));
  parts.push(p(
    'Ansible automation under ansible/ separates initial deployment from autonomous remediation. ansible/inventory.ini defines the local k8s_control_plane host, and ansible/playbooks/deploy.yml applies k8s/deployment.yaml and k8s/service-hpa.yaml before updating the Deployment container image to the requested tag.',
    { align: 'both' }
  ));
  parts.push(p(
    'For self-healing, ansible/playbooks/remediate.yml accepts remediate_action (scale, restart, or rollback) and target_replicas. It logs the remediation trigger, conditionally executes kubectl scale, kubectl delete pod --field-selector=status.phase!=Running, or kubectl rollout undo, waits up to 60 seconds for kubectl rollout status, and verifies application recovery by polling http://localhost:3000/api/shop/health up to 5 times with a 3-second delay until HTTP 200 is returned.',
    { align: 'both' }
  ));

  // ================= SECTION 7: CI/CD PIPELINE DESIGN =================
  parts.push(h1('7. CI/CD Pipeline Design'));
  parts.push(h2('7.1 Continuous Integration Workflow and Automated Testing'));
  parts.push(p(
    'Every push or pull request targeting main or master triggers .github/workflows/ci-cd.yml on GitHub-hosted ubuntu-latest runners. The pipeline enforces a strict quality gate before any deployment occurs: (1) checkout with actions/checkout@v4; (2) Node.js 24 setup with actions/setup-node@v4; (3) execution of npm test (node tests/verify.js); (4) Docker image build tagged with the Git commit SHA; (5) Trivy vulnerability scanning for CRITICAL and HIGH CVEs; and (6) conditional Ansible deployment on main/master.',
    { align: 'both' }
  ));
  parts.push(p(
    'The automated verification suite (tests/verify.js) deterministically validates all autonomous closed-loop behaviors without external mocks: it primes the AIOps engine with 6 baseline evaluations, triggers a flash sale and asserts SCALE_UP to 4 pods with #sre-alerts generation, simulates traffic cool-down to assert SCALE_DOWN back to 2 pods, injects a pod crash to assert RESTART recovery, deploys a buggy v2 canary to assert immediate ROLLBACK to v1.0.0, verifies both HTTP servers (:3000 and :4000) including all 8 BharatKart products, confirms a 100% (8/8) static DevSecOps audit score, executes a real 40-request concurrent HTTP load burst, and verifies CI/CD pipeline API endpoints.',
    { align: 'both' }
  ));

  parts.push(h2('7.2 Manual Deployment Strategy and End-to-End Flow'));
  parts.push(p(
    'Operators can launch the platform in three modes: locally via npm start for rapid demonstration, via docker compose up --build to pair the containerized app with live Prometheus scraping on port 9090, or onto a Kubernetes cluster via kubectl apply -f k8s/ and ansible-playbook. During live demonstrations, the floating Incident & Chaos control widget on the ShopPulse Ops Console enables one-click injection of Traffic Spike, Pod Crash, Faulty Canary v2, or a 40-request HTTP Load Burst while observing BharatKart (:4000) and the Ops Console (:3000) recover autonomously.',
    { align: 'both' }
  ));
  parts.push(figurePlaceholder(
    'Figure 7.1',
    'GitHub Actions CI/CD Pipeline and Autonomous Remediation Workflow',
    'End-to-end pipeline diagram showing Git push -> npm test -> Docker Build -> Trivy CVE Scan -> Ansible Deploy -> Live AIOps Self-Healing.'
  ));

  // ================= SECTION 8: RESULTS AND SCREENSHOTS =================
  parts.push(h1('8. Results and Screenshots'));
  parts.push(h2('8.1 Docker Image Build Output and Inspection'));
  parts.push(p(
    'The two-stage node:24-alpine Dockerfile and docker-compose.yml pass all four CIS Docker static checks evaluated by src/securityScanner.js: non-root user execution (appuser), embedded HEALTHCHECK probing /api/shop/health every 15s, multi-stage build separation, and pinned base image tags. Listing 8.1 shows the verified build and compose verification commands.',
    { align: 'both' }
  ));
  parts.push(codeBlock('Listing 8.1: Docker Multi-Stage Build & Compose Stack Commands', [
    '$ docker build -t ghcr.io/demo/ecommerce-storefront:v1.0.0 .',
    '$ docker compose up --build -d',
    '  ✔ Container ecommerce-aiops-platform  Started (ports 3000, 4000)',
    '  ✔ Container prometheus-monitor        Started (port 9090 -> scrapes /metrics every 5s)'
  ]));

  parts.push(h2('8.2 Kubernetes Status, Probes, and HPA'));
  parts.push(p(
    'The Kubernetes Deployment and HPA manifests pass all K8s DevSecOps checks—explicit CPU/memory requests (100m/128Mi) and limits (500m/256Mi), HTTP liveness and readiness probes on /api/shop/health, and immutable semver image tags. Listing 8.2 summarizes the verified 8/8 (100%) static DevSecOps policy audit output returned by GET /api/security-audit.',
    { align: 'both' }
  ));
  parts.push(codeBlock('Listing 8.2: Verified Static DevSecOps Audit Output (GET /api/security-audit)', [
    'Score: 100% (8/8 checks passed)',
    '  [PASS] Dockerfile        | CIS-DOCKER-4.1: Non-root USER configured (HIGH)',
    '  [PASS] Dockerfile        | CIS-DOCKER-4.6: HEALTHCHECK instruction present (MEDIUM)',
    '  [PASS] Dockerfile        | Multi-stage build used to minimize attack surface (LOW)',
    '  [PASS] Dockerfile        | Base image uses pinned tag (no :latest) (MEDIUM)',
    '  [PASS] k8s/deployment.yaml | K8S-SEC-01: Container CPU & Memory limits defined (HIGH)',
    '  [PASS] k8s/deployment.yaml | K8S-REL-02: Liveness & Readiness probes configured (MEDIUM)',
    '  [PASS] k8s/deployment.yaml | K8S-SEC-03: Image pinned to immutable/semver tag (MEDIUM)',
    '  [PASS] remediate.yml     | ANS-01: Remediation actions cover scale, restart, rollback (HIGH)'
  ]));

  parts.push(h2('8.3 Service Access and Live Dashboard / Storefront'));
  parts.push(p(
    'Users interact with the BharatKart e-commerce storefront on http://localhost:4000 (featuring 8 INR-priced products, live search, category filters, and UPI/COD/Card checkout), while SREs monitor the ShopPulse Ops Console on http://localhost:3000 (displaying real-time KPIs, SVG CPU/Forecast/Error-rate charts, Canary 75%/25% split bar, Pods table, Live Orders stream, CI/CD Pipelines, and DevSecOps Audit). Figures 8.1 through 8.4 provide dedicated placeholders for the live application screenshots.',
    { align: 'both' }
  ));
  parts.push(figurePlaceholder(
    'Figure 8.1',
    'ShopPulse Ops Console Live Dashboard (http://localhost:3000)',
    'Screenshot of http://localhost:3000 showing cluster KPIs, SVG CPU/Forecast/Error chart, Pods table (2 healthy v1.0.0 pods), and #sre-alerts feed.'
  ));
  parts.push(figurePlaceholder(
    'Figure 8.2',
    'BharatKart E-Commerce Storefront (http://localhost:4000)',
    'Screenshot of http://localhost:4000 showing the 8-item Indian product catalog in INR, category filter bar, and live cart/checkout modal.'
  ));
  parts.push(figurePlaceholder(
    'Figure 8.3',
    'Autonomous Flash-Sale Scale-Up and #sre-alerts Remediation',
    'Screenshot of the Ops Console after triggering Simulate Flash Sale, showing Z-Score spike, predicted CPU forecast, scaling from 2 -> 4 pods, and #sre-alerts log.'
  ));
  parts.push(figurePlaceholder(
    'Figure 8.4',
    'Faulty Canary v2 Rollback and Static DevSecOps 8/8 Audit Panel',
    'Screenshot showing Canary v2 HTTP 500 error spike triggering automatic ROLLBACK to v1.0.0 alongside the 100% (8/8) DevSecOps compliance panel.'
  ));

  parts.push(h2('8.4 Ansible Playbook Execution and CI Pipeline Results'));
  parts.push(p(
    'Listing 8.3 captures the verbatim output from running npm test (node tests/verify.js) on the completed system, confirming all AIOps statistical decisions, dual-port HTTP endpoints, static DevSecOps checks, 40-request concurrent HTTP load burst (656 RPS), and CI/CD pipeline API routes. Table 8.1 summarizes every verified operational scenario.',
    { align: 'both' }
  ));
  parts.push(codeBlock('Listing 8.3: Verified Automated Test Suite Output (npm test)', [
    '> autonomous-devops-platform@1.0.0 test',
    '> node tests/verify.js',
    '',
    '1. Testing Statistical & Predictive AIOps Engine...',
    '   PASS: Flash sale triggered SCALE_UP (Z-Score: 57.77 )',
    '   PASS: Traffic cool-down triggered SCALE_DOWN back to 2 replicas',
    '   PASS: Pod crash triggered RESTART',
    '   PASS: Buggy Canary v2 triggered ROLLBACK to v1.0.0',
    '2. Testing Dual-Port HTTP Servers (Ops :3000 & Storefront :4000)...',
    '   PASS: Standalone Storefront server verified with 8 products',
    '   PASS: Static DevSecOps Audit scored 100% (8/8 checks)',
    '   PASS: Real 40-request HTTP load burst completed at 656 RPS',
    '   PASS: CI/CD pipeline history and trigger endpoints verified',
    'ALL TESTS PASSED!'
  ]));

  parts.push(table(
    ['Test Scenario', 'Command / Trigger Executed', 'Verified Outcome'],
    [
      ['Flash-Sale Predictive Scale-Up', 'cluster.triggerFlashSale() / Ops UI', 'Z-Score 57.77 triggered SCALE_UP (2 -> 4 pods) & #sre-alerts'],
      ['Traffic Cool-Down Scale-Down', '10 baseline evaluation ticks', 'Automatic SCALE_DOWN restored 2 minReplicas'],
      ['CrashLoopBackOff Self-Healing', 'cluster.triggerPodCrash() / Ops UI', 'AIOps detected unhealthy pod and triggered RESTART'],
      ['Faulty Canary v2 Rollback', 'cluster.deployCanaryV2(true)', 'Error rate >= 15% triggered ROLLBACK to stable v1.0.0'],
      ['Dual-Port Storefront & Ops', 'GET :4000/api/shop/products & :3000', 'HTTP 200 OK; 8 INR products & live Ops Console verified'],
      ['Static DevSecOps Audit', 'GET /api/security-audit', '100% score (8/8 checks across Docker, K8s, Ansible)'],
      ['Concurrent HTTP Load Burst', 'POST /api/demo/load-test (40 reqs)', '40/40 requests completed at 656 RPS'],
      ['CI/CD Pipeline API', 'GET /api/pipelines & POST /run', '5-stage pipeline history & manual dispatch verified']
    ],
    [2800, 3100, 3460]
  ));

  // ================= SECTION 9: ADVANTAGES AND LIMITATIONS =================
  parts.push(h1('9. Advantages and Limitations'));
  parts.push(h2('9.1 Benefits of Docker, Kubernetes, Ansible, and AIOps Integration'));
  parts.push(bullet('Rapid Mean Time to Recovery (MTTR):', 'Automated 2.5-second telemetry evaluation resolves pod crashes, flash-sale spikes, and faulty canary releases within seconds without waiting for human pager acknowledgment.'));
  parts.push(bullet('Proactive Resource Efficiency:', 'OLS linear-regression CPU forecasting scales replicas early before checkout latency degrades, while automatic cool-down consolidates pods back to minReplicas (2) to save compute cost.'));
  parts.push(bullet('Built-in DevSecOps Guardrails:', 'Static policy auditing in src/securityScanner.js and Trivy CVE scanning in GitHub Actions catch misconfigurations in Docker, Kubernetes, and Ansible files before deployment.'));
  parts.push(bullet('Zero-Dependency Portability:', 'Running on native Node.js v24 built-in modules allows instant local execution and sub-second CI verification with zero external package vulnerabilities.'));

  parts.push(h2('9.2 Limitations and Challenges Faced'));
  parts.push(bullet('Local Workstation Constraints:', 'When Docker Desktop or Minikube is unavailable on an academic host machine, the local Node.js runtime models Kubernetes pod states and Ansible/kubectl remediation commands in-process rather than mutating a live cluster daemon.'));
  parts.push(bullet('Simulated Canary Telemetry:', 'In-memory pod metrics simulate CPU and latency curves alongside real 40-request HTTP load bursts; production deployments would ingest live cAdvisor and kube-state-metrics time series from Prometheus.'));
  parts.push(bullet('Short-Horizon Linear Forecasting:', 'Ordinary Least Squares over a 15-sample window captures immediate traffic ramps effectively but does not model multi-day seasonal e-commerce patterns.'));

  // ================= SECTION 10: CONCLUSION =================
  parts.push(h1('10. Conclusion'));
  parts.push(h2('10.1 Summary of Work'));
  parts.push(p(
    'Project 40: Intelligent Autonomous DevOps Deployment Platform successfully integrates Git CI/CD, multi-stage Docker packaging, Trivy vulnerability scanning, declarative Kubernetes manifests, idempotent Ansible remediation playbooks, Prometheus telemetry, and a statistical AIOps Decision Engine into a unified, self-healing deployment platform demonstrated through BharatKart (:4000) and ShopPulse Ops (:3000).',
    { align: 'both' }
  ));

  parts.push(h2('10.2 Key Outcomes and Learning Experience'));
  parts.push(p(
    'Through this project, the team gained practical experience engineering non-root multi-stage Dockerfiles, Kubernetes Deployments with liveness/readiness probes and HorizontalPodAutoscalers, conditional Ansible remediation playbooks with post-action health checks, statistical Z-Score and linear-regression anomaly detection, and dual-port microservice observability.',
    { align: 'both' }
  ));

  parts.push(h2('10.3 Future Scope'));
  parts.push(bullet('Live Cluster Webhook Integration:', 'Connect the AIOps engine directly to Kubernetes API / Prometheus Alertmanager webhooks on a managed cloud EKS or GKE cluster.'));
  parts.push(bullet('ML Time-Series Forecasting:', 'Augment linear regression with seasonal Prophet or LSTM forecasting models trained on multi-day e-commerce traffic logs.'));
  parts.push(bullet('External Incident Notifications:', 'Route #sre-alerts to live Slack webhooks, Microsoft Teams, and PagerDuty escalation policies.'));

  // ================= REFERENCES =================
  parts.push(h1('References'));
  parts.push(p('[1] Docker Inc., "Multi-Stage Builds and Container Security Best Practices," Docker Documentation. Available: https://docs.docker.com/', { size: 10.5 }));
  parts.push(p('[2] The Kubernetes Authors, "Deployments, Probes, Services, and HorizontalPodAutoscaler," Kubernetes Documentation. Available: https://kubernetes.io/docs/', { size: 10.5 }));
  parts.push(p('[3] Red Hat / Ansible Community, "Ansible Playbooks, Conditionals, and Kubernetes Automation," Ansible Documentation. Available: https://docs.ansible.com/', { size: 10.5 }));
  parts.push(p('[4] Prometheus Authors, "Exposition Formats and Scraping Configuration," Prometheus Documentation. Available: https://prometheus.io/docs/', { size: 10.5 }));
  parts.push(p('[5] Aqua Security, "Trivy — Container Image Vulnerability Scanner," Trivy Documentation. Available: https://trivy.dev/', { size: 10.5 }));
  parts.push(p('[6] GitHub Inc., "GitHub Actions Documentation — CI/CD Workflows," GitHub Docs. Available: https://docs.github.com/actions', { size: 10.5 }));
  parts.push(p('[7] OpenJS Foundation, "Node.js v24 Documentation — HTTP Server & Built-in Modules," Node.js Docs. Available: https://nodejs.org/docs/', { size: 10.5 }));

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${parts.join('\n')}
    <w:sectPr>
      <w:footerReference w:type="default" r:id="rIdFooter1"/>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>
      <w:pgNumType w:start="3"/>
      ${PAGE_BORDERS_XML}
    </w:sectPr>
  </w:body>
</w:document>`;
}

function buildFooterXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p>
    <w:pPr><w:jc w:val="right"/><w:spacing w:before="0" w:after="0"/></w:pPr>
    <w:r>
      <w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:color w:val="334155"/></w:rPr>
      <w:t xml:space="preserve">Page </w:t>
    </w:r>
    <w:r><w:fldChar w:fldCharType="begin"/></w:r>
    <w:r><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:color w:val="334155"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>
    <w:r><w:fldChar w:fldCharType="separate"/></w:r>
    <w:r><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:color w:val="334155"/></w:rPr><w:t>3</w:t></w:r>
    <w:r><w:fldChar w:fldCharType="end"/></w:r>
  </w:p>
</w:ftr>`;
}

function writeDocx(tocPages) {
  if (fs.existsSync(TMP_DIR)) fs.rmSync(TMP_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(TMP_DIR, '_rels'), { recursive: true });
  fs.mkdirSync(path.join(TMP_DIR, 'word', '_rels'), { recursive: true });

  fs.writeFileSync(
    path.join(TMP_DIR, '[Content_Types].xml'),
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`
  );

  fs.writeFileSync(
    path.join(TMP_DIR, '_rels', '.rels'),
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );

  fs.writeFileSync(
    path.join(TMP_DIR, 'word', '_rels', 'document.xml.rels'),
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdFooter1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
</Relationships>`
  );

  fs.writeFileSync(path.join(TMP_DIR, 'word', 'footer1.xml'), buildFooterXml(), 'utf8');
  fs.writeFileSync(path.join(TMP_DIR, 'word', 'document.xml'), buildDocumentXml(tocPages), 'utf8');

  let targetDocx = OUT_DOCX;
  try {
    if (fs.existsSync(targetDocx)) fs.unlinkSync(targetDocx);
  } catch (err) {
    // Fallback if Project40_Autonomous_DevOps_Report.docx is open in Word
    targetDocx = path.join(ROOT, 'Project40_Autonomous_DevOps_Report_Formatted.docx');
    if (fs.existsSync(targetDocx)) fs.unlinkSync(targetDocx);
  }

  execSync(
    `powershell -NoProfile -Command "Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::CreateFromDirectory('${TMP_DIR}', '${targetDocx}')"`,
    { stdio: 'inherit' }
  );
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  console.log('Generated DOCX:', targetDocx);
}

const DEFAULT_TOC = {
  s1: 4, s1_1: 4, s1_2: 4, s1_3: 5, s1_4: 5, s1_5: 5,
  s2: 6, s2_1: 6, s2_2: 6, s2_3: 6, s2_4: 7, s2_5: 7,
  s3: 7, s3_1: 7, s3_2: 8, s3_3: 8, s3_4: 8, s3_5: 9,
  s4: 10, s4_1: 11,
  s5: 11, s5_1: 11, s5_2: 12, s5_3: 13, s5_4: 13,
  s7: 14, s7_1: 14, s7_2: 14,
  s8: 15, s8_1: 15, s8_2: 15, s8_3: 16, s8_4: 19,
  s9: 20, s9_1: 20, s9_2: 20,
  s10: 21, s10_1: 21, s10_2: 21, s10_3: 21,
  ref: 21
};

writeDocx(DEFAULT_TOC);
