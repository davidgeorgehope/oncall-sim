// ============================================
// oncall.sh — Scenario Definitions
// ============================================

const SCENARIOS = [
  // ──────────────────────────────────────────
  // SCENARIO 1: It's Always DNS
  // ──────────────────────────────────────────
  {
    id: 'dns',
    title: "It's Always DNS",
    description: "payment-service errors spiking. Customers can't check out. Revenue is literally on fire.",
    icon: "🌐",
    alert: {
      severity: "CRITICAL",
      title: "payment-service — Error Rate > 5%",
      detail: `Service: payment-service (prod-us-east-1)
Threshold: error_rate > 5% for 3 minutes
Current: 23.7% error rate
Impact: Customer checkout failures
Triggered: 03:14:22 UTC
Runbook: https://wiki.internal/runbooks/payment-service (last updated 11 months ago)`,
      time: "03:14 AM"
    },
    actions: {
      check_metrics: {
        label: "📊 Check Metrics Dashboard",
        cost: 5,
        category: "observe",
        output: {
          header: "━━━ GRAFANA: payment-service dashboard ━━━",
          body: `<span class="metric-label">Request Rate:</span>  <span class="metric-warn">████████░░ 847 req/s (normal: ~900)</span>
<span class="metric-label">Error Rate:</span>    <span class="metric-bad">█████████░ 23.7%  ↑↑↑ (normal: 0.1%)</span>
<span class="metric-label">P50 Latency:</span>  <span class="metric-warn">████████░░ 2.3s   (normal: 180ms)</span>
<span class="metric-label">P99 Latency:</span>  <span class="metric-bad">██████████ 31.2s  ↑↑↑ (normal: 500ms)</span>
<span class="metric-label">CPU Usage:</span>     <span class="metric-good">███░░░░░░░ 34%    (normal)</span>
<span class="metric-label">Memory:</span>        <span class="metric-good">████░░░░░░ 42%    (normal)</span>
<span class="metric-label">DB Pool Active:</span><span class="metric-warn">███████░░░ 67/100 (elevated)</span>
<span class="metric-label">DB Pool Wait:</span>  <span class="metric-warn">██████░░░░ 58ms   (elevated)</span>

<span class="dim">Observation: Latency is through the roof but CPU/memory look fine.
The DB connection pool is slightly elevated but not exhausted.
Something is making requests very slow, not failing them outright.</span>`
        },
        isClue: false,
        clueLevel: 1,
        metricsUpdate: "Error rate: 23.7% | P99: 31.2s | CPU/Mem: Normal"
      },
      check_logs: {
        label: "📋 Check Application Logs",
        cost: 3,
        category: "observe",
        output: {
          header: "━━━ KIBANA: payment-service logs (last 15 min) ━━━",
          body: `<div class="log-line"><span class="log-timestamp">03:14:47</span> <span class="log-level-error">ERROR</span> PaymentProcessor - Connection timeout to payment-db.internal:5432 after 30000ms</div>
<div class="log-line"><span class="log-timestamp">03:14:48</span> <span class="log-level-error">ERROR</span> PaymentProcessor - Connection timeout to payment-db.internal:5432 after 30000ms</div>
<div class="log-line"><span class="log-timestamp">03:14:48</span> <span class="log-level-warn">WARN </span> HikariPool - Connection pool exhaustion approaching (67/100 active)</div>
<div class="log-line"><span class="log-timestamp">03:14:49</span> <span class="log-level-error">ERROR</span> PaymentProcessor - Failed to process payment: java.net.SocketTimeoutException</div>
<div class="log-line"><span class="log-timestamp">03:14:51</span> <span class="log-level-info">INFO </span> HealthCheck - Database health check: TIMEOUT (30.004s)</div>
<div class="log-line"><span class="log-timestamp">03:14:52</span> <span class="log-level-error">ERROR</span> PaymentProcessor - Connection timeout to payment-db.internal:5432 after 30000ms</div>
<div class="log-line"><span class="log-timestamp">03:14:53</span> <span class="log-level-warn">WARN </span> RetryInterceptor - Retrying request to payment-db.internal (attempt 2/3)</div>
<div class="log-line"><span class="log-timestamp">03:14:54</span> <span class="log-level-info">INFO </span> MetricsExporter - Exported 847 data points to collector</div>

<span class="dim">Pattern: Timeouts connecting to payment-db.internal:5432.
Looks like a database problem... or is it? 🤔
Note: The hostname "payment-db.internal" — it's resolving to... something.</span>`
        },
        isClue: false,
        clueLevel: 1,
        metricsUpdate: "Logs show DB connection timeouts (30s). Pool filling up."
      },
      check_traces: {
        label: "🔍 Check Distributed Traces",
        cost: 5,
        category: "observe",
        output: {
          header: "━━━ JAEGER: payment-service trace (sample) ━━━",
          body: `<div class="trace-span trace-normal">▸ POST /api/v1/payments/process ─────────────── 30.247s TIMEOUT</div>
<div class="trace-span trace-normal">  ▸ PaymentValidator.validate ──────────────── 12ms</div>
<div class="trace-span trace-normal">  ▸ FraudCheck.evaluate ───────────────────── 45ms</div>
<div class="trace-span trace-slow">  ▸ <span class="clue">DatabaseClient.connect [DNS_RESOLVE] ─── 30.003s ⚠️ SLOW</span></div>
<div class="trace-span trace-normal">    ▸ DNS lookup: payment-db.internal ─────── <span class="clue">30.001s ← THIS IS THE PROBLEM</span></div>
<div class="trace-span trace-normal">    ▸ TCP connect: (timed out) ─────────────── N/A</div>

<span class="clue">⚡ KEY FINDING: DNS resolution for "payment-db.internal" is taking 30 seconds
before timing out. The actual database connection never even gets attempted.
The trace clearly shows the bottleneck is at the DNS resolution layer.</span>

<span class="dim">Whoever said "it's never DNS" was either lying or hasn't been on call enough.</span>`
        },
        isClue: true,
        clueLevel: 3,
        metricsUpdate: "TRACE: DNS lookup for payment-db.internal taking 30s! 🎯"
      },
      check_infra: {
        label: "🖥️ Check Infrastructure Metrics",
        cost: 4,
        category: "observe",
        output: {
          header: "━━━ INFRASTRUCTURE: prod-us-east-1 ━━━",
          body: `<span class="metric-label">payment-service pods:</span> <span class="metric-good">8/8 Running</span>
<span class="metric-label">payment-db (RDS):</span>    <span class="metric-good">Available | CPU: 12% | Connections: 23/500</span>
<span class="metric-label">Network I/O:</span>          <span class="metric-good">Normal</span>
<span class="metric-label">CoreDNS pods:</span>         <span class="metric-good">3/3 Running</span>
<span class="metric-label">CoreDNS CPU:</span>          <span class="metric-warn">████████░░ 78% (elevated!)</span>
<span class="metric-label">CoreDNS cache hit:</span>    <span class="metric-bad">█░░░░░░░░░ 8% (normally 95%+)</span>

<span class="clue">⚠ INTERESTING: CoreDNS cache hit ratio has plummeted.
CPU is elevated. The DB itself is perfectly healthy (12% CPU, 23 connections).
If the DB only has 23 connections but payment-service shows 67 in its pool...
those connections aren't reaching the DB.</span>`
        },
        isClue: true,
        clueLevel: 2,
        metricsUpdate: "DB healthy (23 conns). CoreDNS cache miss rate 92%!"
      },
      restart_service: {
        label: "🔄 Restart payment-service",
        cost: 8,
        category: "action",
        output: {
          header: "━━━ KUBERNETES: Rolling restart ━━━",
          body: `<span class="log-timestamp">03:22:14</span> Initiating rolling restart of payment-service...
<span class="log-timestamp">03:22:15</span> Pod payment-service-7d4f8b6c9-x2k4n terminating...
<span class="log-timestamp">03:22:18</span> Pod payment-service-7d4f8b6c9-m9p3v starting...
<span class="log-timestamp">03:22:25</span> Readiness probe passed.
<span class="log-timestamp">03:23:14</span> Rolling restart complete. 8/8 pods ready.

<span class="log-level-warn">Result: Service restarted successfully, but errors persist.</span>
<span class="dim">The DNS cache in the new pods is empty, so if anything
this made things slightly worse for a moment. Classic.</span>

<span class="dim">As the ancient SRE proverb goes: "Have you tried turning it off and on again?"
Yes. It didn't help. It rarely does when the problem isn't in your service.</span>`
        },
        isClue: false,
        clueLevel: 0,
        metricsUpdate: "Service restarted — errors still present. Not the fix."
      },
      rollback_deploy: {
        label: "⏪ Rollback Last Deploy",
        cost: 12,
        category: "action",
        output: {
          header: "━━━ DEPLOY: Rollback check ━━━",
          body: `<span class="log-timestamp">Checking recent deployments...</span>

Last deploy to payment-service: <span class="metric-good">3 days ago</span> (v2.14.7 → v2.14.8)
  Changes: Updated logging format, added new metric labels
  Author: @sarah.chen
  Status: All tests passed, gradual rollout completed

<span class="dim">The last deploy was 3 days ago and contained only logging changes.
This incident started 15 minutes ago. Timeline doesn't match.
You've just burned 12 minutes rolling back a change that isn't the problem.
Somewhere, a postmortem is already writing itself.</span>`
        },
        isClue: false,
        clueLevel: 0,
        metricsUpdate: "Rollback to v2.14.7 — no improvement. Wrong tree."
      },
      check_dns: {
        label: "🌐 Check DNS Resolution",
        cost: 3,
        category: "observe",
        output: {
          header: "━━━ DNS: Diagnostic ━━━",
          body: `<span class="log-timestamp">$ dig payment-db.internal</span>

<span class="metric-bad">;; connection timed out; no servers could be reached</span>

<span class="log-timestamp">$ dig payment-db.internal @10.0.0.2 (CoreDNS)</span>

<span class="metric-bad">;; Query time: 30004 msec  ← 30 second timeout!</span>
;; SERVER: 10.0.0.2#53(10.0.0.2)
;; WHEN: Mon Feb 02 03:18:22 UTC 2026

<span class="log-timestamp">$ cat /etc/resolv.conf (from payment-service pod)</span>
nameserver 10.0.0.2
search default.svc.cluster.local svc.cluster.local cluster.local <span class="clue">corp.internal</span>
options ndots:5

<span class="clue">⚡ FOUND IT: The search domain "corp.internal" was recently added.
With ndots:5, Kubernetes tries FIVE search domains before the actual query.
Each one times out against the corp DNS server (which was decommissioned
last Tuesday — thanks, Infrastructure Team weekly sync).</span>

<span class="clue">The query path: payment-db.internal.default.svc.cluster.local (fail 5s)
→ payment-db.internal.svc.cluster.local (fail 5s) → payment-db.internal.cluster.local (fail 5s)
→ payment-db.internal.corp.internal (fail 5s) → payment-db.internal (fail 5s)
Total: 25-30s of DNS resolution attempts before timeout.</span>

<span class="dim">It's always DNS. Always. Every single time. Without exception.
The universe will experience heat death and the last photon will be
delayed by a DNS misconfiguration.</span>`
        },
        isClue: true,
        clueLevel: 3,
        metricsUpdate: "DNS: corp.internal search domain + ndots:5 = 30s lookups! 🎯🎯"
      },
      check_deploys: {
        label: "📦 Check Recent Changes/Deploys",
        cost: 2,
        category: "observe",
        output: {
          header: "━━━ CHANGE LOG: Last 7 days ━━━",
          body: `<span class="log-timestamp">Feb 02, 01:30</span> <span class="log-level-info">INFRA</span> CoreDNS ConfigMap updated — added corp.internal search domain
<span class="log-timestamp">Feb 01, 16:00</span> <span class="log-level-info">INFRA</span> Decommissioned corp-dns-01.internal (old corporate DNS)
<span class="log-timestamp">Jan 30, 14:22</span> <span class="log-level-info">APP </span> payment-service v2.14.8 deployed (logging changes)
<span class="log-timestamp">Jan 29, 09:15</span> <span class="log-level-info">INFRA</span> Node pool scaling: 12 → 15 nodes
<span class="log-timestamp">Jan 28, 11:00</span> <span class="log-level-info">APP </span> fraud-service v3.2.1 deployed

<span class="clue">⚠ TIMELINE MATCH: Corp DNS server decommissioned Feb 01.
CoreDNS config updated Feb 02 01:30 — ADDING corp.internal as search domain.
Incident started ~02:45 when DNS caches expired with new config.

Someone added the search domain AFTER decommissioning the server it points to.
This is the infrastructure equivalent of removing the stairs but adding a sign
pointing to where the stairs used to be.</span>`
        },
        isClue: true,
        clueLevel: 2,
        metricsUpdate: "CHANGE: corp.internal DNS added 01:30, DNS server decommissioned yesterday!"
      },
      escalate: {
        label: "📞 Escalate to Team",
        cost: 5,
        category: "action",
        output: {
          header: "━━━ ESCALATION ━━━",
          body: `<span class="log-timestamp">03:19:00</span> Paging secondary on-call: @mike.rodriguez
<span class="log-timestamp">03:19:15</span> Mike: "mmrphhh... wha... yeah I'm here. what's on fire?"
<span class="log-timestamp">03:19:45</span> Mike: "payment service? did someone deploy something?"
<span class="log-timestamp">03:20:12</span> Mike: "wait the db looks fine on my end... connections are low"
<span class="log-timestamp">03:20:45</span> Mike: "have you checked DNS? Last week someone mentioned changing the DNS config"
<span class="log-timestamp">03:21:00</span> Mike: "I'm going to check the CoreDNS configmap, hang on"

<span class="dim">Mike is a treasure. He's half asleep but his "check DNS" instinct
is finely honed from years of service. Promote this person.</span>`
        },
        isClue: false,
        clueLevel: 1,
        metricsUpdate: "Escalated to Mike. He suggests checking DNS config."
      },
      check_status_page: {
        label: "📄 Check Status Page",
        cost: 1,
        category: "observe",
        output: {
          header: "━━━ STATUS PAGE: status.company.com ━━━",
          body: `<span class="metric-good">All Systems Operational</span> ← Last updated: 2 hours ago

<span class="dim">Ah yes, the status page. Always the last to know.
Schrödinger's infrastructure: simultaneously operational and on fire.
The status page will be updated approximately 45 minutes after
customers have already told Twitter.</span>`
        },
        isClue: false,
        clueLevel: 0,
        metricsUpdate: "Status page says 'All Systems Operational' (lies)."
      },
      check_database: {
        label: "🗄️ Check Database Directly",
        cost: 4,
        category: "observe",
        output: {
          header: "━━━ PostgreSQL: payment-db (via direct IP) ━━━",
          body: `<span class="log-timestamp">$ psql -h 10.1.2.100 -U payment_svc -d payments</span>

<span class="metric-good">Connection successful (23ms via direct IP)</span>

payments=> SELECT count(*) FROM pg_stat_activity;
 count
-------
    23     <span class="dim">(normal range: 15-40)</span>

payments=> SELECT state, count(*) FROM pg_stat_activity GROUP BY state;
 state  | count
--------+-------
 active |     5
 idle   |    18

payments=> SELECT * FROM pg_stat_database WHERE datname = 'payments';
 numbackends | xact_commit | tup_returned | blk_hit_ratio
-------------+-------------+--------------+---------------
          23 |   1,284,571 |   45,892,103 |         99.7%

<span class="clue">The database is completely healthy when accessed by IP address.
23 connections, 99.7% cache hit ratio, queries running fine.
The problem is getting TO the database, not the database itself.</span>

<span class="dim">The DB is just sitting there, perfectly content, wondering
why nobody calls anymore.</span>`
        },
        isClue: true,
        clueLevel: 2,
        metricsUpdate: "DB healthy via direct IP (23ms). Problem is reaching it, not the DB itself."
      },
      check_network: {
        label: "🌐 Check Network/Connectivity",
        cost: 3,
        category: "observe",
        output: {
          header: "━━━ NETWORK DIAGNOSTICS ━━━",
          body: `<span class="log-timestamp">$ ping 10.1.2.100 (payment-db IP)</span>
<span class="metric-good">64 bytes: icmp_seq=1 ttl=64 time=0.8ms ← Fast!</span>

<span class="log-timestamp">$ ping payment-db.internal (hostname)</span>
<span class="metric-bad">... waiting for DNS resolution ...
... still waiting ...
Request timed out (30s)</span>

<span class="log-timestamp">$ nslookup payment-db.internal</span>
<span class="metric-bad">Server: 10.0.0.2
** server can't find payment-db.internal.corp.internal: SERVFAIL</span>

<span class="clue">Network is fine. IP connectivity is fine. DNS resolution is broken.
The hostname can't be resolved but the IP works perfectly.
Classic DNS — the network is fine, the names are not.</span>`
        },
        isClue: true,
        clueLevel: 2,
        metricsUpdate: "Direct IP: 0.8ms. Hostname: 30s timeout. DNS is the bottleneck."
      }
    },
    rootCauses: [
      { id: "database_overload", text: "Database is overloaded — need to scale up RDS instance", correct: false },
      { id: "dns_propagation", text: "DNS misconfiguration — corp.internal search domain added pointing to decommissioned DNS server, causing 30s lookup timeouts via ndots:5", correct: true },
      { id: "network_partition", text: "Network partition between application pods and database subnet", correct: false },
      { id: "connection_pool", text: "HikariCP connection pool misconfigured — max connections too low", correct: false },
      { id: "bad_deploy", text: "Recent payment-service deploy introduced a regression", correct: false }
    ],
    correctCauseId: "dns_propagation",
    totalClues: 5,
    resolution: `<span class="metric-good">✅ CORRECT!</span> The root cause was a DNS misconfiguration.

<span class="clue">Timeline:</span>
• Feb 01, 16:00 — Infrastructure team decommissions corp-dns-01.internal
• Feb 02, 01:30 — Someone adds "corp.internal" to CoreDNS search domains
• Feb 02, ~02:45 — DNS cache entries expire, new lookups hit dead server
• Feb 02, 03:14 — Timeouts cascade, payment-service errors spike

<span class="clue">Fix:</span> Remove "corp.internal" from CoreDNS ConfigMap search domains.
$ kubectl edit configmap coredns -n kube-system

<span class="dim">The fix took 30 seconds. The investigation took much longer.
As is tradition.</span>

<span class="dim">"It's always DNS" isn't a joke — it's a fundamental law of distributed systems,
right up there with the speed of light and the CAP theorem.</span>`,
    commTips: [
      "Tip: Good status updates include: impact, what you know, what you're doing, ETA",
      "Tip: Stakeholders want to know: 'Are customers affected?' and 'When will it be fixed?'",
      "Tip: Don't forget to update the status page (just kidding, nobody ever does)"
    ]
  },

  // ──────────────────────────────────────────
  // SCENARIO 2: The Memory Leak
  // ──────────────────────────────────────────
  {
    id: 'memory',
    title: "The Memory Leak",
    description: "order-service is slowly consuming all available memory. OOM kills incoming.",
    icon: "🧠",
    alert: {
      severity: "WARNING",
      title: "order-service — Memory Usage > 85%",
      detail: `Service: order-service (prod-eu-west-1)
Threshold: container_memory_usage > 85% for 10 minutes
Current: 87.3% and climbing
Trend: Increasing steadily since 01:00 UTC
Triggered: 03:22:07 UTC
Runbook: https://wiki.internal/runbooks/order-service (404 Not Found — of course)`,
      time: "03:22 AM"
    },
    actions: {
      check_metrics: {
        label: "📊 Check Metrics Dashboard",
        cost: 5,
        category: "observe",
        output: {
          header: "━━━ GRAFANA: order-service dashboard ━━━",
          body: `<span class="metric-label">Request Rate:</span>  <span class="metric-good">████████░░ 1,247 req/s (normal)</span>
<span class="metric-label">Error Rate:</span>    <span class="metric-good">█░░░░░░░░░ 0.3%  (normal)</span>
<span class="metric-label">P50 Latency:</span>  <span class="metric-warn">██████░░░░ 340ms (normal: 120ms, degrading)</span>
<span class="metric-label">P99 Latency:</span>  <span class="metric-warn">████████░░ 2.1s  (normal: 400ms, degrading)</span>
<span class="metric-label">CPU Usage:</span>     <span class="metric-warn">██████░░░░ 62%   (elevated)</span>
<span class="metric-label">Memory:</span>        <span class="metric-bad">████████░░ 87.3% ↑↑↑ CLIMBING</span>

<span class="metric-label">Memory trend (last 4 hours):</span>
03:22 ████████████████████████████████████████░░░  87.3%
02:00 █████████████████████████████████░░░░░░░░░░  72.1%
01:00 ████████████████████████████░░░░░░░░░░░░░░░  61.4%
00:00 ████████████████████░░░░░░░░░░░░░░░░░░░░░░░  45.2%

<span class="clue">⚠ Memory is climbing linearly. Classic leak pattern.
CPU is elevated too — likely GC thrashing as the heap fills up.
Latency degradation correlates with GC pause times.</span>`
        },
        isClue: true,
        clueLevel: 2,
        metricsUpdate: "Memory: 87.3% and climbing linearly. GC thrashing. Classic leak."
      },
      check_logs: {
        label: "📋 Check Application Logs",
        cost: 3,
        category: "observe",
        output: {
          header: "━━━ KIBANA: order-service logs (last 30 min) ━━━",
          body: `<div class="log-line"><span class="log-timestamp">03:21:47</span> <span class="log-level-warn">WARN </span> GCMonitor - G1 Young Gen collection: 847ms (threshold: 200ms)</div>
<div class="log-line"><span class="log-timestamp">03:21:33</span> <span class="log-level-warn">WARN </span> GCMonitor - G1 Mixed collection: 1,243ms (threshold: 500ms)</div>
<div class="log-line"><span class="log-timestamp">03:21:15</span> <span class="log-level-error">ERROR</span> <span class="red-herring">NullPointerException in recommendation-service client</span></div>
<div class="log-line"><span class="log-timestamp">03:21:15</span> <span class="red-herring">  at com.company.reco.RecoClient.fetchRecommendations(RecoClient.java:142)</span></div>
<div class="log-line"><span class="log-timestamp">03:21:15</span> <span class="red-herring">  at com.company.order.OrderController.getOrder(OrderController.java:87)</span></div>
<div class="log-line"><span class="log-timestamp">03:20:58</span> <span class="log-level-warn">WARN </span> GCMonitor - G1 Young Gen collection: 923ms</div>
<div class="log-line"><span class="log-timestamp">03:20:41</span> <span class="log-level-info">INFO </span> OrderProcessor - Processing order #8847291</div>
<div class="log-line"><span class="log-timestamp">03:20:22</span> <span class="log-level-warn">WARN </span> GCMonitor - Heap usage: 87.1% (5.58GB / 6.4GB)</div>
<div class="log-line"><span class="log-timestamp">03:19:44</span> <span class="log-level-error">ERROR</span> <span class="red-herring">NullPointerException in recommendation-service client</span></div>

<span class="dim">Two things stand out:
1. GC pauses are getting worse — Young Gen collections taking 800ms+
2. NullPointerException in recommendation-service client

The NPE looks alarming but note it's in the recommendation-service CLIENT.
That's a separate service having its own issues. Don't chase it.</span>

<span class="red-herring">🎣 RED HERRING: The NPE in recommendation-service is unrelated.
Reco-service has been throwing sporadic NPEs for weeks (JIRA-4521).
Don't let it distract you from the memory issue.</span>`
        },
        isClue: true,
        clueLevel: 1,
        metricsUpdate: "GC pauses: 800ms-1.2s. NPE in reco-service (red herring)."
      },
      check_traces: {
        label: "🔍 Check Distributed Traces",
        cost: 5,
        category: "observe",
        output: {
          header: "━━━ JAEGER: order-service trace (sample) ━━━",
          body: `<div class="trace-span trace-normal">▸ GET /api/v1/orders/8847291 ────────────────── 1,847ms</div>
<div class="trace-span trace-normal">  ▸ OrderRepository.findById ──────────────── 23ms</div>
<div class="trace-span trace-normal">  ▸ OrderEnricher.enrich ──────────────────── 45ms</div>
<div class="trace-span trace-slow">  ▸ <span class="clue">CacheManager.serialize [GC PAUSE] ──── 1,243ms ⚠️</span></div>
<div class="trace-span trace-normal">  ▸ ResponseBuilder.build ─────────────────── 12ms</div>

Trace from 1 hour ago (same endpoint):
<div class="trace-span trace-normal">▸ GET /api/v1/orders/8801445 ────────────────── 134ms</div>
<div class="trace-span trace-normal">  ▸ OrderRepository.findById ──────────────── 19ms</div>
<div class="trace-span trace-normal">  ▸ OrderEnricher.enrich ──────────────────── 38ms</div>
<div class="trace-span trace-normal">  ▸ CacheManager.serialize ────────────────── 8ms</div>
<div class="trace-span trace-normal">  ▸ ResponseBuilder.build ─────────────────── 11ms</div>

<span class="clue">The GC pauses are showing up in traces now. CacheManager.serialize
is where the GC stop-the-world events are landing. The actual operation
takes 8ms normally but GC pauses inflate it to 1.2 seconds.</span>

<span class="dim">Traces: the only place where "it was fine an hour ago" is actually verifiable
instead of just something people say in Slack.</span>`
        },
        isClue: true,
        clueLevel: 2,
        metricsUpdate: "Traces show GC pauses inflating request times. 8ms → 1,243ms."
      },
      check_infra: {
        label: "🖥️ Check Infrastructure Metrics",
        cost: 4,
        category: "observe",
        output: {
          header: "━━━ INFRASTRUCTURE: prod-eu-west-1 ━━━",
          body: `<span class="metric-label">order-service pods:</span>   <span class="metric-good">6/6 Running</span>  <span class="metric-warn">(1 restart in last hour: OOMKilled)</span>
<span class="metric-label">Node memory:</span>          <span class="metric-good">Various (45-68%)</span>
<span class="metric-label">Container limits:</span>     <span class="metric-label">memory: 6.4GB, cpu: 4 cores</span>

<span class="metric-label">JVM Heap (order-service-pod-1):</span>
<span class="metric-label">  Used:</span>     <span class="metric-bad">5.58GB / 6.0GB (93%)</span>
<span class="metric-label">  Old Gen:</span>  <span class="metric-bad">4.8GB / 5.0GB (96%) ← NOT BEING COLLECTED</span>
<span class="metric-label">  Young Gen:</span><span class="metric-warn">780MB / 1.0GB</span>
<span class="metric-label">  GC Count:</span> <span class="metric-bad">847 collections in last hour (normally ~120)</span>
<span class="metric-label">  GC Time:</span>  <span class="metric-bad">142 seconds total (normally ~8s)</span>

<span class="clue">⚠ Old Gen is 96% full and NOT being collected. Classic memory leak:
objects are being retained in Old Gen that should have been collected.
GC is running 7x more frequently and spending 18x more time.
OOM kill imminent within 15-30 minutes at current rate.</span>`
        },
        isClue: true,
        clueLevel: 3,
        metricsUpdate: "JVM Old Gen: 96%. GC running 7x more. OOM in ~15-30 min."
      },
      restart_service: {
        label: "🔄 Restart order-service",
        cost: 8,
        category: "action",
        output: {
          header: "━━━ KUBERNETES: Rolling restart ━━━",
          body: `<span class="log-timestamp">03:30:14</span> Initiating rolling restart of order-service...
<span class="log-timestamp">03:30:15</span> Pod order-service-5c8f9d4e7-k8m2n terminating...
<span class="log-timestamp">03:30:22</span> Pod order-service-5c8f9d4e7-p4v7x starting...
<span class="log-timestamp">03:30:35</span> Readiness probe passed.
<span class="log-timestamp">03:32:14</span> Rolling restart complete. 6/6 pods ready.

<span class="metric-good">Memory dropped to 42% after restart.</span>

<span class="log-level-warn">This is a temporary fix — the leak will return.
Memory is already climbing again (42% → 43% → 44%...)
You've bought yourself maybe 2-3 hours before it's critical again.</span>

<span class="dim">Restarting to fix a memory leak is like mopping the floor
while the tap is still running. Therapeutic, but not a solution.</span>`
        },
        isClue: false,
        clueLevel: 0,
        metricsUpdate: "Restarted — memory temporarily down to 42%, but climbing again."
      },
      rollback_deploy: {
        label: "⏪ Rollback Last Deploy",
        cost: 12,
        category: "action",
        output: {
          header: "━━━ DEPLOY: Rollback to v4.7.2 ━━━",
          body: `<span class="log-timestamp">Checking recent deployments...</span>

Last deploy: <span class="clue">6 hours ago — v4.7.2 → v4.7.3</span>
  Changes: Added order caching layer (CacheManager), new Elasticsearch query builder
  Author: @james.wilson
  PR: #2847 "Improve order lookup performance with local caching"

<span class="log-timestamp">03:34:00</span> Rolling back to v4.7.2...
<span class="log-timestamp">03:35:12</span> Rollback complete. 6/6 pods running v4.7.2.
<span class="log-timestamp">03:35:30</span> Memory: 41% and STABLE.
<span class="log-timestamp">03:36:30</span> Memory: 41.2% — holding steady.
<span class="log-timestamp">03:37:30</span> Memory: 41.1% — STABLE! ✅

<span class="clue">✅ ROLLBACK FIXED IT. Memory is stable on v4.7.2.
The leak was introduced in v4.7.3 — the new CacheManager
is retaining references to serialized orders in a HashMap
that never evicts. Classic unbounded cache.</span>

<span class="dim">James's PR title was "Improve order lookup performance with local caching."
The performance certainly improved — right up until the OOM kill.
∞ cache = ∞ performance (temporarily).</span>`
        },
        isClue: true,
        clueLevel: 3,
        metricsUpdate: "Rollback to v4.7.2: Memory STABLE at 41%. Leak was in v4.7.3! 🎯"
      },
      check_dns: {
        label: "🌐 Check DNS Resolution",
        cost: 3,
        category: "observe",
        output: {
          header: "━━━ DNS: Diagnostic ━━━",
          body: `<span class="log-timestamp">$ dig order-db.internal</span>
<span class="metric-good">order-db.internal. 300 IN A 10.2.3.100</span>
<span class="metric-good">Query time: 2 msec</span>

<span class="dim">DNS is fine. Not everything is DNS.
(But it usually is. Just not this time. Enjoy the novelty.)</span>`
        },
        isClue: false,
        clueLevel: 0,
        metricsUpdate: "DNS: Normal (2ms). Not a DNS issue this time."
      },
      check_deploys: {
        label: "📦 Check Recent Changes/Deploys",
        cost: 2,
        category: "observe",
        output: {
          header: "━━━ CHANGE LOG: Last 48 hours ━━━",
          body: `<span class="log-timestamp">Feb 01, 21:00</span> <span class="log-level-info">APP </span> <span class="clue">order-service v4.7.3 deployed</span>
  Changes: Added order caching layer (CacheManager)
  Author: @james.wilson
  PR #2847: "Improve order lookup performance with local caching"
  <span class="clue">+847 lines added, including new HashMap-based cache</span>
<span class="log-timestamp">Feb 01, 14:30</span> <span class="log-level-info">APP </span> recommendation-service v2.1.4 deployed
<span class="log-timestamp">Feb 01, 09:00</span> <span class="log-level-info">INFRA</span> Node pool maintenance complete

<span class="clue">⚠ TIMELINE MATCH: order-service v4.7.3 deployed at 21:00.
Memory started climbing around 01:00 (4 hours later, as cache fills).
The new CacheManager adds a HashMap-based cache for order lookups.
HashMap with no eviction policy + no max size = memory leak.</span>

<span class="dim">The PR had 847 new lines and 2 approving reviews.
Neither reviewer asked "what's the eviction policy?"
The postmortem action item writes itself.</span>`
        },
        isClue: true,
        clueLevel: 3,
        metricsUpdate: "v4.7.3 deployed 6h ago: new CacheManager with unbounded HashMap! 🎯"
      },
      escalate: {
        label: "📞 Escalate to Team",
        cost: 5,
        category: "action",
        output: {
          header: "━━━ ESCALATION ━━━",
          body: `<span class="log-timestamp">03:27:00</span> Paging secondary: @james.wilson (author of last deploy)
<span class="log-timestamp">03:27:30</span> James: "hey... what's up?"
<span class="log-timestamp">03:27:45</span> James: "order-service memory? hmm, I deployed a caching layer earlier"
<span class="log-timestamp">03:28:00</span> James: "wait... did I add an eviction policy to the cache?"
<span class="log-timestamp">03:28:15</span> James: "..."
<span class="log-timestamp">03:28:20</span> James: "oh no"
<span class="log-timestamp">03:28:22</span> James: "OH NO"
<span class="log-timestamp">03:28:30</span> James: "it's a HashMap. I used a plain HashMap. With no max size."
<span class="log-timestamp">03:28:45</span> James: "rollback it, I'll fix it in the morning. I'm so sorry."

<span class="dim">The five stages of on-call grief, speedrun edition:
Denial → Confusion → Realisation → Horror → Apology
James did it in 90 seconds. Personal best.</span>`
        },
        isClue: true,
        clueLevel: 2,
        metricsUpdate: "James (deploy author) confirms: unbounded HashMap cache. Oops."
      },
      check_status_page: {
        label: "📄 Check Status Page",
        cost: 1,
        category: "observe",
        output: {
          header: "━━━ STATUS PAGE ━━━",
          body: `<span class="metric-good">All Systems Operational</span>

<span class="dim">The status page remains a work of fiction.
"Based on a true infrastructure, names changed to protect the guilty."</span>`
        },
        isClue: false,
        clueLevel: 0,
        metricsUpdate: "Status page: 'All Operational' (narrator: it was not)."
      },
      check_database: {
        label: "🗄️ Check Database",
        cost: 4,
        category: "observe",
        output: {
          header: "━━━ MySQL: order-db ━━━",
          body: `<span class="metric-good">Connection: OK (12ms)</span>

mysql> SHOW PROCESSLIST;
+----+-------+--------+
| Id | State | Time   |
+----+-------+--------+
| 42 | Sleep |     3  |
| 43 | Query |     0  |
| 44 | Sleep |    12  |
+----+-------+--------+
3 rows (normal range: 2-8)

mysql> SHOW STATUS LIKE 'Threads%';
Threads_connected: 3
Threads_running: 1

<span class="dim">Database is quiet and content. 3 connections, 1 active query.
The problem isn't here. This is the one service having a good night.</span>`
        },
        isClue: false,
        clueLevel: 0,
        metricsUpdate: "Database: Healthy. 3 connections, normal operation."
      },
      check_network: {
        label: "🌐 Check Network/Connectivity",
        cost: 3,
        category: "observe",
        output: {
          header: "━━━ NETWORK DIAGNOSTICS ━━━",
          body: `<span class="metric-good">All endpoints reachable. Latency normal.</span>
<span class="metric-good">No packet loss. No TCP retransmissions.</span>

<span class="dim">The network is fine. The network is almost always fine.
Unless it's DNS, which is technically the network's fault
but feels different somehow.</span>`
        },
        isClue: false,
        clueLevel: 0,
        metricsUpdate: "Network: All clear."
      }
    },
    rootCauses: [
      { id: "memory_leak", text: "Memory leak in v4.7.3 — new CacheManager uses unbounded HashMap with no eviction policy, causing Old Gen to fill until OOM", correct: true },
      { id: "gc_config", text: "JVM garbage collection misconfigured — need to tune G1GC parameters", correct: false },
      { id: "traffic_spike", text: "Unexpected traffic spike causing higher memory usage", correct: false },
      { id: "reco_npe", text: "NullPointerException in recommendation-service causing memory corruption", correct: false },
      { id: "container_limits", text: "Container memory limits set too low — need to increase to 8GB", correct: false }
    ],
    correctCauseId: "memory_leak",
    totalClues: 5,
    resolution: `<span class="metric-good">✅ CORRECT!</span> The root cause was a memory leak in the new caching layer.

<span class="clue">Root Cause:</span>
order-service v4.7.3 (deployed 6h ago) introduced a CacheManager
that uses a plain java.util.HashMap to cache serialized orders.
No eviction policy, no max size, no TTL. Every order lookup adds
to the cache but nothing is ever removed.

<span class="clue">Fix:</span>
• Immediate: Rollback to v4.7.2
• Permanent: Replace HashMap with Caffeine/Guava cache with:
  - Maximum size (e.g., 10,000 entries)
  - TTL (e.g., 5 minutes)
  - Size-based eviction

<span class="clue">Postmortem Action Items:</span>
• Add memory regression tests to CI pipeline
• PR review checklist: "Does this cache have an eviction policy?"
• Add JVM heap alerting at 70% (not 85%)

<span class="dim">Every developer writes an unbounded cache exactly once.
It's a rite of passage, like your first production outage
or your first time being paged at 3am. Welcome, James.</span>`,
    commTips: [
      "Tip: For a slow-burn issue, communicate the trend: 'Memory climbing, ETA to OOM: ~30min'",
      "Tip: Mention if you've identified a workaround (restart) vs permanent fix (rollback)",
      "Tip: Include what you've ruled out — it builds confidence you're methodical"
    ]
  },

  // ──────────────────────────────────────────
  // SCENARIO 3: Cascade Failure
  // ──────────────────────────────────────────
  {
    id: 'cascade',
    title: "Cascade Failure",
    description: "Multiple services down. Everything is on fire. The dashboard is more red than a London bus.",
    icon: "💥",
    alert: {
      severity: "CRITICAL",
      title: "Multiple Services — 5xx Error Rate > 10%",
      detail: `Services: catalog-service, cart-service, checkout-service, inventory-service
Threshold: error_rate > 10% for 2 minutes
Current: catalog: 34%, cart: 28%, checkout: 45%, inventory: 67%
Impact: Complete checkout flow degraded
Triggered: 03:07:44 UTC
Runbook: https://wiki.internal/runbooks/cascade-failure (Page intentionally left blank)`,
      time: "03:07 AM"
    },
    actions: {
      check_metrics: {
        label: "📊 Check Metrics Dashboard",
        cost: 5,
        category: "observe",
        output: {
          header: "━━━ GRAFANA: Service Overview Dashboard ━━━",
          body: `<span class="metric-label">                  Err%    P99      RPS     Retries/s</span>
<span class="metric-label">catalog-service:</span>  <span class="metric-bad">34.2%</span>   <span class="metric-bad">8.4s</span>    <span class="metric-bad">3,421</span>   <span class="metric-bad">2,847 ↑↑↑</span>
<span class="metric-label">cart-service:</span>     <span class="metric-bad">28.1%</span>   <span class="metric-bad">6.2s</span>    <span class="metric-bad">2,891</span>   <span class="metric-bad">1,923 ↑↑↑</span>
<span class="metric-label">checkout-service:</span> <span class="metric-bad">45.7%</span>   <span class="metric-bad">12.1s</span>   <span class="metric-bad">4,102</span>   <span class="metric-bad">3,541 ↑↑↑</span>
<span class="metric-label">inventory-service:</span><span class="metric-bad">67.3%</span>   <span class="metric-bad">30.0s</span>   <span class="metric-bad">8,847</span>   <span class="metric-bad">7,123 ↑↑↑</span>
<span class="metric-label">user-service:</span>     <span class="metric-good">0.1%</span>    <span class="metric-good">45ms</span>    <span class="metric-good">912</span>    <span class="metric-good">3</span>
<span class="metric-label">search-service:</span>   <span class="metric-good">0.2%</span>    <span class="metric-good">89ms</span>    <span class="metric-good">1,445</span>  <span class="metric-good">8</span>

<span class="clue">⚠ Key observation: inventory-service has the HIGHEST error rate (67%)
AND the highest retry count (7,123/s). Its normal RPS is ~1,200.
It's receiving 8,847 req/s — 7x normal load.</span>

<span class="dim">That retry count is a hockey stick graph. The kind that makes
SREs involuntarily clutch their laptops.</span>`
        },
        isClue: true,
        clueLevel: 2,
        metricsUpdate: "All services red. Inventory: 67% errors, 7x normal traffic. Retries exploding."
      },
      check_logs: {
        label: "📋 Check Application Logs",
        cost: 3,
        category: "observe",
        output: {
          header: "━━━ KIBANA: Multi-service logs (last 10 min) ━━━",
          body: `<span class="dim">--- inventory-service ---</span>
<div class="log-line"><span class="log-timestamp">03:07:44</span> <span class="log-level-error">ERROR</span> RateLimiter - <span class="clue">Rate limit exceeded: 1200/1200 req/s. Rejecting request.</span></div>
<div class="log-line"><span class="log-timestamp">03:07:44</span> <span class="log-level-error">ERROR</span> RateLimiter - Rate limit exceeded (x847 in last 10s)</div>
<div class="log-line"><span class="log-timestamp">03:07:45</span> <span class="log-level-warn">WARN </span> ThreadPool - All worker threads busy (200/200)</div>
<div class="log-line"><span class="log-timestamp">03:07:45</span> <span class="log-level-error">ERROR</span> HTTP - 429 Too Many Requests (x1,247 in last 10s)</div>

<span class="dim">--- catalog-service ---</span>
<div class="log-line"><span class="log-timestamp">03:07:44</span> <span class="log-level-error">ERROR</span> InventoryClient - <span class="clue">Request to inventory-service failed: 429 Too Many Requests</span></div>
<div class="log-line"><span class="log-timestamp">03:07:44</span> <span class="log-level-warn">WARN </span> InventoryClient - <span class="clue">Retrying request (attempt 2/5, backoff: 100ms)</span></div>
<div class="log-line"><span class="log-timestamp">03:07:45</span> <span class="log-level-warn">WARN </span> InventoryClient - Retrying request (attempt 3/5, backoff: 200ms)</div>
<div class="log-line"><span class="log-timestamp">03:07:45</span> <span class="log-level-warn">WARN </span> InventoryClient - Retrying request (attempt 4/5, backoff: 400ms)</div>

<span class="dim">--- checkout-service ---</span>
<div class="log-line"><span class="log-timestamp">03:07:46</span> <span class="log-level-error">ERROR</span> CartClient - Request to cart-service timed out after 5000ms</div>
<div class="log-line"><span class="log-timestamp">03:07:46</span> <span class="log-level-warn">WARN </span> CartClient - Retrying request (attempt 2/3)</div>
<div class="log-line"><span class="log-timestamp">03:07:47</span> <span class="log-level-error">ERROR</span> InventoryClient - Request to inventory-service: 429</div>

<span class="clue">📍 Pattern: inventory-service hit its rate limit (1200 req/s).
Callers get 429s and RETRY. Each retry adds more load. More 429s.
More retries. The system is eating itself.</span>`
        },
        isClue: true,
        clueLevel: 3,
        metricsUpdate: "inventory-service: rate limited → 429s → retries → more 429s → cascade!"
      },
      check_traces: {
        label: "🔍 Check Distributed Traces",
        cost: 5,
        category: "observe",
        output: {
          header: "━━━ JAEGER: Cross-service trace ━━━",
          body: `<div class="trace-span trace-slow">▸ POST /api/v1/checkout ──────────────────────── 12,847ms TIMEOUT</div>
<div class="trace-span trace-normal">  ▸ AuthMiddleware.validate ──────────────────── 12ms</div>
<div class="trace-span trace-slow">  ▸ CartClient.getCart ───────────────────────── 6,234ms</div>
<div class="trace-span trace-normal">    ▸ cart-service: GET /cart/u-8847 ──────────── 5,891ms</div>
<div class="trace-span trace-slow">      ▸ <span class="clue">InventoryClient.checkStock (attempt 1) ── 1,204ms → 429</span></div>
<div class="trace-span trace-slow">      ▸ <span class="clue">InventoryClient.checkStock (attempt 2) ── 1,508ms → 429</span></div>
<div class="trace-span trace-slow">      ▸ <span class="clue">InventoryClient.checkStock (attempt 3) ── 2,847ms → 429</span></div>
<div class="trace-span trace-slow">      ▸ InventoryClient.checkStock (attempt 4) ── TIMEOUT</div>
<div class="trace-span trace-slow">  ▸ InventoryClient.reserve (attempt 1) ──────── 3,102ms → 429</div>
<div class="trace-span trace-slow">  ▸ InventoryClient.reserve (attempt 2) ──────── TIMEOUT</div>

<span class="clue">⚡ SMOKING GUN: The trace shows the cascade perfectly.
checkout calls cart, cart calls inventory (retries 4x on 429),
checkout also calls inventory directly (retries 2x).
One checkout request generates up to 6 inventory requests.
Multiply by all users: 1200 real req/s → 8,847 actual req/s.</span>

<span class="dim">This is the distributed systems equivalent of everyone in a traffic jam
simultaneously honking their horns. It's not making anything faster,
but everyone's doing it anyway.</span>`
        },
        isClue: true,
        clueLevel: 3,
        metricsUpdate: "TRACE: 1 checkout = 6 inventory calls (retries). Amplification factor: 7x!"
      },
      check_infra: {
        label: "🖥️ Check Infrastructure Metrics",
        cost: 4,
        category: "observe",
        output: {
          header: "━━━ INFRASTRUCTURE: All services ━━━",
          body: `<span class="metric-label">inventory-service:</span>
  Pods: <span class="metric-good">8/8 Running</span>   CPU: <span class="metric-bad">94%</span>   Memory: <span class="metric-warn">71%</span>
  <span class="metric-label">Thread pool:</span>  <span class="metric-bad">200/200 active (saturated)</span>
  <span class="metric-label">TCP conns:</span>   <span class="metric-bad">12,847 (normal: ~2,000)</span>
  <span class="metric-label">Rate limit:</span>  <span class="metric-bad">1,200/s (rejecting 7,647/s)</span>

<span class="metric-label">catalog-service:</span>
  Pods: <span class="metric-good">6/6 Running</span>   CPU: <span class="metric-warn">78%</span>   Memory: <span class="metric-good">54%</span>
  <span class="metric-label">Retry queue:</span> <span class="metric-bad">2,847 pending</span>

<span class="metric-label">cart-service:</span>
  Pods: <span class="metric-good">4/4 Running</span>   CPU: <span class="metric-warn">65%</span>   Memory: <span class="metric-good">48%</span>
  <span class="metric-label">Retry queue:</span> <span class="metric-bad">1,923 pending</span>

<span class="metric-label">checkout-service:</span>
  Pods: <span class="metric-good">6/6 Running</span>   CPU: <span class="metric-bad">82%</span>   Memory: <span class="metric-good">52%</span>
  <span class="metric-label">Retry queue:</span> <span class="metric-bad">3,541 pending</span>

<span class="dim">Everything that talks to inventory-service has bloated retry queues.
inventory-service itself is CPU-saturated just rejecting requests.
The pods are healthy — there's no crash, no OOM. The rate limiter
is working exactly as designed. The problem is the callers.</span>`
        },
        isClue: true,
        clueLevel: 2,
        metricsUpdate: "inventory-service: CPU 94%, saturated. 12K TCP connections. Rate limiter rejecting 7.6K/s."
      },
      restart_service: {
        label: "🔄 Restart inventory-service",
        cost: 8,
        category: "action",
        output: {
          header: "━━━ KUBERNETES: Rolling restart ━━━",
          body: `<span class="log-timestamp">03:15:14</span> Initiating rolling restart of inventory-service...
<span class="log-timestamp">03:15:22</span> Pod inventory-service-8a4c3d2f1-q7w9n starting...
<span class="log-timestamp">03:15:30</span> Readiness probe passed.
<span class="log-timestamp">03:17:14</span> Rolling restart complete. 8/8 pods ready.

<span class="log-level-warn">Result: Brief improvement as retry queues drain...
...and it's back. Error rate climbing again.</span>
<span class="log-timestamp">03:17:30</span> inventory-service error rate: 12%
<span class="log-timestamp">03:18:00</span> inventory-service error rate: 34%
<span class="log-timestamp">03:18:30</span> inventory-service error rate: 58%
<span class="log-timestamp">03:19:00</span> inventory-service error rate: 65%

<span class="dim">You can't restart your way out of a retry storm.
The callers noticed the service was briefly healthy and immediately
flooded it with all their queued retries. Like opening the doors
at a Boxing Day sale.</span>`
        },
        isClue: false,
        clueLevel: 0,
        metricsUpdate: "Restarted inventory-service. Brief relief, then right back to failing."
      },
      rollback_deploy: {
        label: "⏪ Rollback Last Deploy",
        cost: 12,
        category: "action",
        output: {
          header: "━━━ DEPLOY: Rollback check ━━━",
          body: `<span class="log-timestamp">Checking recent deployments...</span>

Last inventory-service deploy: <span class="metric-good">5 days ago</span> (v3.1.0 → v3.1.1)
  Changes: Bumped dependency versions, fixed typo in log message
Last catalog-service deploy: <span class="metric-good">2 days ago</span>
  Changes: Added new product category filter

<span class="dim">No recent deploys correlate with this incident.
This isn't a code change issue — it's an architecture issue.
The retry storm would happen to any version of this code
under these conditions. The system lacks circuit breakers.</span>

<span class="dim">12 minutes well spent discovering this. Time you'll never get back.
Like watching a two-hour film that turns out to be a dream sequence.</span>`
        },
        isClue: false,
        clueLevel: 0,
        metricsUpdate: "No recent deploys. This is an architectural issue, not a code change."
      },
      check_dns: {
        label: "🌐 Check DNS Resolution",
        cost: 3,
        category: "observe",
        output: {
          header: "━━━ DNS: Diagnostic ━━━",
          body: `<span class="metric-good">All service DNS resolution: < 5ms</span>
<span class="metric-good">CoreDNS: healthy, cache hit ratio 97%</span>

<span class="dim">DNS is fine. I know, I'm disappointed too.
It's like going to the doctor expecting something dramatic
and being told to drink more water.</span>`
        },
        isClue: false,
        clueLevel: 0,
        metricsUpdate: "DNS: Fine. Move along."
      },
      check_deploys: {
        label: "📦 Check Recent Changes/Deploys",
        cost: 2,
        category: "observe",
        output: {
          header: "━━━ CHANGE LOG: Last 48 hours ━━━",
          body: `<span class="log-timestamp">Feb 02, 02:45</span> <span class="log-level-info">TRAFFIC</span> <span class="clue">Flash sale notification sent to 2.3M users</span>
<span class="log-timestamp">Feb 01, 16:00</span> <span class="log-level-info">APP   </span> catalog-service v5.4.2 deployed
<span class="log-timestamp">Feb 01, 09:00</span> <span class="log-level-info">INFRA </span> Scaled inventory-service to 8 pods (from 6)
<span class="log-timestamp">Jan 31, 14:00</span> <span class="log-level-info">CONFIG</span> Updated rate limits: inventory-service 1200 req/s

<span class="clue">⚠ TRIGGER: Flash sale notification sent at 02:45 to 2.3M users.
Traffic spike hit at ~03:00. inventory-service rate limit (1200/s)
was exceeded. Without circuit breakers, the retries amplified the load.</span>

<span class="dim">Marketing sent a flash sale notification at 2:45 AM.
To 2.3 million people. On a Tuesday.
Who approved this? The same person who set the rate limit
to 1200 with no circuit breaker, presumably.</span>`
        },
        isClue: true,
        clueLevel: 2,
        metricsUpdate: "Flash sale notification at 02:45 to 2.3M users → traffic spike → rate limit hit."
      },
      escalate: {
        label: "📞 Escalate to Team",
        cost: 5,
        category: "action",
        output: {
          header: "━━━ ESCALATION ━━━",
          body: `<span class="log-timestamp">03:12:00</span> Paging platform team on-call: @lisa.park
<span class="log-timestamp">03:12:30</span> Lisa: "oh god, how many services?"
<span class="log-timestamp">03:12:45</span> Lisa: "four? lovely. let me check the dependency graph"
<span class="log-timestamp">03:13:15</span> Lisa: "right, inventory-service is the root. everything else chains off it"
<span class="log-timestamp">03:13:30</span> Lisa: "are we seeing retries? what's the amplification factor?"
<span class="log-timestamp">03:14:00</span> Lisa: "yeah this is a retry storm. we need to shed load, not add capacity"
<span class="log-timestamp">03:14:15</span> Lisa: "can we enable the circuit breaker? oh wait, we never implemented that"
<span class="log-timestamp">03:14:30</span> Lisa: "that Jira ticket has been open for 11 months. cool. cool cool cool."

<span class="dim">Lisa's "cool cool cool" is the verbal equivalent of the
"This is Fine" dog meme. She's handled this before.
Or rather, she's read about it in the Google SRE book
and hoped it wouldn't happen to her.</span>`
        },
        isClue: false,
        clueLevel: 1,
        metricsUpdate: "Lisa confirms: retry storm. Suggests circuit breaker (not implemented 🙃)."
      },
      check_status_page: {
        label: "📄 Check Status Page",
        cost: 1,
        category: "observe",
        output: {
          header: "━━━ STATUS PAGE ━━━",
          body: `<span class="metric-warn">Degraded Performance</span> — Updated 2 minutes ago

"We are currently experiencing elevated error rates across
multiple services. Our engineering team is investigating."

<span class="dim">Someone actually updated the status page! A miracle.
Though "investigating" is doing a lot of heavy lifting here.
"Investigating" = "panicking methodically."</span>`
        },
        isClue: false,
        clueLevel: 0,
        metricsUpdate: "Status page actually updated for once. 'Investigating.'"
      },
      check_database: {
        label: "🗄️ Check Databases",
        cost: 4,
        category: "observe",
        output: {
          header: "━━━ DATABASES: All services ━━━",
          body: `<span class="metric-label">inventory-db:</span> <span class="metric-good">Healthy | CPU: 23% | Connections: 45/200</span>
<span class="metric-label">catalog-db:</span>   <span class="metric-good">Healthy | CPU: 18% | Connections: 32/200</span>
<span class="metric-label">cart-redis:</span>    <span class="metric-good">Healthy | Memory: 34% | Ops/s: 2,847</span>

<span class="dim">All databases are healthy and bored.
The problem is in the application layer — specifically, in the space
between the services where retry logic lives.
Databases: "Don't look at us, we're fine down here."</span>`
        },
        isClue: false,
        clueLevel: 0,
        metricsUpdate: "All databases healthy. Problem is application-layer retries."
      },
      check_network: {
        label: "🌐 Check Network/Connectivity",
        cost: 3,
        category: "observe",
        output: {
          header: "━━━ NETWORK DIAGNOSTICS ━━━",
          body: `<span class="metric-label">Inter-service latency:</span>  <span class="metric-good">< 2ms (normal)</span>
<span class="metric-label">Packet loss:</span>            <span class="metric-good">0%</span>
<span class="metric-label">TCP connections:</span>        <span class="metric-bad">47,892 total (normal: ~8,000)</span>
<span class="metric-label">TCP retransmissions:</span>    <span class="metric-bad">12.3% (normal: < 0.1%)</span>

<span class="clue">Network itself is fine, but TCP connection count is 6x normal.
High retransmission rate because connections are timing out
and being re-established for retries. It's not a network problem —
it's a "too many connections" problem caused by the retry storm.</span>

<span class="dim">The network is the messenger, and we all know what happens
to the messenger in these situations.</span>`
        },
        isClue: false,
        clueLevel: 1,
        metricsUpdate: "Network OK but 47K TCP connections (6x normal). Symptom of retry storm."
      }
    },
    rootCauses: [
      { id: "cascade_retries", text: "Retry storm / cascade failure — inventory-service hit rate limit from flash sale traffic, callers retry aggressively without circuit breakers, amplifying load 7x. Fix: implement circuit breakers, not more capacity.", correct: true },
      { id: "rate_limit_low", text: "Rate limit on inventory-service set too low — need to increase from 1200 to 5000 req/s", correct: false },
      { id: "need_scaling", text: "All services need horizontal scaling — add more pods to handle the load", correct: false },
      { id: "network_congestion", text: "Network congestion between services — need to upgrade network bandwidth", correct: false },
      { id: "database_bottleneck", text: "Database connection pooling bottleneck across services", correct: false }
    ],
    correctCauseId: "cascade_retries",
    totalClues: 5,
    resolution: `<span class="metric-good">✅ CORRECT!</span> This is a classic cascade failure caused by a retry storm.

<span class="clue">Chain of events:</span>
1. Flash sale notification sent at 02:45 → traffic spike
2. inventory-service hits 1200 req/s rate limit → returns 429
3. catalog, cart, checkout services retry on 429 (up to 5x each)
4. 1 real request → up to 7 inventory requests (amplification)
5. Retries create more load → more 429s → more retries → death spiral

<span class="clue">Why NOT more capacity?</span>
Adding pods won't help — the retry amplification means load grows
faster than you can scale. You'd need to scale infinitely to keep up
with exponentially growing retries.

<span class="clue">The actual fix:</span>
• Immediate: Drop traffic (shed load at the edge, not at inventory)
• Short-term: Add circuit breakers (Hystrix/Resilience4j) — when
  inventory returns 429, STOP retrying for N seconds
• Long-term: Implement adaptive rate limiting, retry budgets,
  and request hedging

<span class="dim">The circuit breaker pattern was described by Michael Nygard in 2007.
It's been 19 years. We're still learning this lesson.
Some of us are learning it at 3am. You know who you are.</span>`,
    commTips: [
      "Tip: When multiple services are down, identify the root service first",
      "Tip: Mention the scope: 'All checkout-dependent services affected'",
      "Tip: If you know the trigger (flash sale), mention it — helps non-eng stakeholders"
    ]
  }
];
