import type { ProjectFiles } from '../types/builder';

export interface StarterTemplateCard {
  id: string;
  label: string;
  summary: string;
  prompt: string;
}

export const STARTER_TEMPLATES: StarterTemplateCard[] = [
  {
    id: 'saas',
    label: 'SaaS Landing Page',
    summary: 'Hero latency simulator, bento features, pricing toggle',
    prompt:
      'Build a modern dark-mode SaaS landing page for "PulseGrid", an edge observability platform. Include a sticky header with navigation to about.html, a hero with an interactive latency simulator, a 3-column feature bento, monthly/annual pricing toggle, customer quotes, and a clean footer. Also generate about.html.',
  },
  {
    id: 'ai-startup',
    label: 'AI Startup',
    summary: 'Model benchmarks, interactive playground, waitlist',
    prompt:
      'Build a high-craft dark-mode website for "Verge AI", an inference infrastructure startup. Include a hero with interactive token throughput slider, architectural pipeline diagram using clean SVG, benchmark comparison table, and an interactive API waitlist form.',
  },
  {
    id: 'portfolio',
    label: 'Portfolio',
    summary: 'Editorial work index, case study filters, contact drawer',
    prompt:
      'Build a crisp editorial developer and design portfolio for "Elena Vance". Include an asymmetric intro, filterable selected works grid (Systems, Interfaces, Tooling), an interactive experience timeline, and a working contact slide-over drawer.',
  },
  {
    id: 'ecommerce',
    label: 'E-commerce Store',
    summary: 'Category filters, product swatches, live cart drawer',
    prompt:
      'Build a minimalist architectural audio hardware store called "Klang Studio". Include a hero product spotlight, category filter tabs, product grid with finish swatches, and a functional slide-over shopping cart with live subtotal calculation.',
  },
  {
    id: 'link-in-bio',
    label: 'Link-in-Bio',
    summary: 'Creator profile, featured drops, newsletter signup',
    prompt:
      'Build a sleek dark-mode Link-in-Bio microsite for an independent product designer and founder. Include an SVG monogram avatar, verified social links, featured project cards, current availability status, and an inline newsletter signup with validation.',
  },
];

export const DEFAULT_STARTER_FILES: ProjectFiles = {
  'index.html': `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Kinetix Cloud — Edge Compute Platform</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://unpkg.com/lucide@latest"></script>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body class="bg-zinc-950 text-zinc-100 antialiased">
    <header class="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
      <div class="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <a href="index.html" class="flex items-center gap-2.5 font-semibold tracking-tight text-white">
          <span class="accent-bg flex h-7 w-7 items-center justify-center rounded-md text-zinc-950">
            <i data-lucide="cpu" class="h-4 w-4"></i>
          </span>
          <span>Kinetix Cloud</span>
        </a>
        <nav class="hidden items-center gap-7 text-sm text-zinc-400 md:flex">
          <a href="#features" class="transition-colors hover:text-white">Platform</a>
          <a href="#pricing" class="transition-colors hover:text-white">Pricing</a>
          <a href="about.html" class="transition-colors hover:text-white">Architecture</a>
        </nav>
        <div class="flex items-center gap-3">
          <button
            id="deploy-demo-btn"
            class="accent-bg rounded-lg px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:opacity-90"
          >
            Launch Sandbox
          </button>
        </div>
      </div>
    </header>

    <main id="top">
      <section class="hero mx-auto max-w-6xl px-6 pb-16 pt-16 md:pt-24">
        <div class="grid items-center gap-12 lg:grid-cols-12">
          <div class="lg:col-span-7">
            <p class="accent-text mb-4 text-xs font-medium tracking-wider uppercase">
              Global Edge Runtime
            </p>
            <h1 class="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Deploy full-stack compute within milliseconds of every user.
            </h1>
            <p class="mt-5 max-w-xl text-base leading-relaxed text-zinc-400">
              Zero cold starts across 38 edge regions. Route APIs, stream AI inference, and inspect
              real-time telemetry from a single unified control plane.
            </p>
            <div class="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#pricing"
                class="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
              >
                Start Free Tier
              </a>
              <button
                id="ping-test-btn"
                class="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-5 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800"
              >
                <i data-lucide="activity" class="accent-text h-4 w-4"></i>
                <span>Run Region Benchmark</span>
              </button>
            </div>
          </div>

          <div class="lg:col-span-5">
            <div class="surface-card rounded-xl border border-zinc-800 bg-zinc-900/70 p-6">
              <div class="flex items-center justify-between border-b border-zinc-800 pb-4">
                <div>
                  <h2 class="text-sm font-semibold text-white">Live Edge Latency</h2>
                  <p class="text-xs text-zinc-400">Click benchmark to simulate regional routing</p>
                </div>
                <span id="avg-latency" class="accent-text font-mono text-lg font-semibold">15 ms</span>
              </div>
              <div id="region-list" class="mt-4 space-y-3"></div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" class="border-t border-zinc-900 bg-zinc-950 py-16">
        <div class="mx-auto max-w-6xl px-6">
          <div class="mb-10 max-w-2xl">
            <h2 class="text-2xl font-semibold tracking-tight text-white">
              Engineered for predictable latency
            </h2>
            <p class="mt-2 text-sm text-zinc-400">
              Built on isolated micro-VMs with instant snapshots and zero-config TLS.
            </p>
          </div>
          <div class="grid gap-6 md:grid-cols-3">
            <article class="surface-card rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
              <i data-lucide="zap" class="accent-text h-5 w-5"></i>
              <h3 class="mt-4 text-base font-semibold text-white">Sub-5ms Cold Starts</h3>
              <p class="mt-2 text-sm leading-relaxed text-zinc-400">
                Pre-warmed isolate snapshots boot directly at the nearest PoP without container lag.
              </p>
            </article>
            <article class="surface-card rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
              <i data-lucide="shield-check" class="accent-text h-5 w-5"></i>
              <h3 class="mt-4 text-base font-semibold text-white">Automated Edge DDoS</h3>
              <p class="mt-2 text-sm leading-relaxed text-zinc-400">
                Layer-7 request scrubbing and per-route rate limiting built directly into ingress.
              </p>
            </article>
            <article class="surface-card rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
              <i data-lucide="git-branch" class="accent-text h-5 w-5"></i>
              <h3 class="mt-4 text-base font-semibold text-white">Instant Git Previews</h3>
              <p class="mt-2 text-sm leading-relaxed text-zinc-400">
                Every pull request receives an immutable preview URL with full environment parity.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section id="pricing" class="border-t border-zinc-900 py-16">
        <div class="mx-auto max-w-6xl px-6">
          <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 class="text-2xl font-semibold tracking-tight text-white">Transparent Pricing</h2>
              <p class="mt-1 text-sm text-zinc-400">Start free and scale with predictable usage.</p>
            </div>
            <div class="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-1">
              <button
                data-billing="monthly"
                class="billing-tab rounded-md bg-zinc-800 px-3 py-1.5 text-xs font-medium text-white"
              >
                Monthly
              </button>
              <button
                data-billing="annual"
                class="billing-tab rounded-md px-3 py-1.5 text-xs font-medium text-zinc-400 hover:text-white"
              >
                Annual (Save 20%)
              </button>
            </div>
          </div>

          <div class="mt-8 grid gap-6 md:grid-cols-2">
            <div class="surface-card rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
              <h3 class="text-base font-semibold text-white">Developer</h3>
              <p class="mt-1 text-xs text-zinc-400">For side projects and prototypes</p>
              <div class="mt-5 flex items-baseline gap-1">
                <span class="text-3xl font-semibold text-white">$0</span>
                <span class="text-xs text-zinc-400">/ month</span>
              </div>
              <ul class="mt-6 space-y-2.5 text-sm text-zinc-300">
                <li>100,000 edge requests / day</li>
                <li>Global TLS & custom domains</li>
                <li>Community Discord support</li>
              </ul>
            </div>

            <div class="surface-card rounded-xl border border-emerald-500/40 bg-zinc-900/70 p-6">
              <h3 class="text-base font-semibold text-white">Production</h3>
              <p class="mt-1 text-xs text-zinc-400">For growing teams and live workloads</p>
              <div class="mt-5 flex items-baseline gap-1">
                <span id="pro-price" class="text-3xl font-semibold text-white">$24</span>
                <span class="text-xs text-zinc-400">/ month</span>
              </div>
              <ul class="mt-6 space-y-2.5 text-sm text-zinc-300">
                <li>25M edge requests included</li>
                <li>Dedicated regional failover</li>
                <li>99.99% uptime SLA</li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </main>

    <div
      id="sandbox-toast"
      class="pointer-events-none fixed bottom-5 right-5 translate-y-4 rounded-lg border border-emerald-500/40 bg-zinc-900 px-4 py-3 text-xs font-medium text-emerald-300 opacity-0 shadow-lg transition-all duration-200"
    >
      Sandbox environment provisioned in us-west-2.
    </div>

    <script src="script.js"></script>
  </body>
</html>
`,
  'about.html': `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Architecture — Kinetix Cloud</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://unpkg.com/lucide@latest"></script>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body class="bg-zinc-950 text-zinc-100 antialiased">
    <header class="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
      <div class="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <a href="index.html" class="flex items-center gap-2.5 font-semibold tracking-tight text-white">
          <span class="accent-bg flex h-7 w-7 items-center justify-center rounded-md text-zinc-950">
            <i data-lucide="cpu" class="h-4 w-4"></i>
          </span>
          <span>Kinetix Cloud</span>
        </a>
        <nav class="flex items-center gap-6 text-sm text-zinc-400">
          <a href="index.html" class="transition-colors hover:text-white">Home</a>
          <a href="about.html" class="font-medium text-white">Architecture</a>
        </nav>
      </div>
    </header>

    <main class="mx-auto max-w-4xl px-6 py-16">
      <p class="accent-text text-xs font-medium tracking-wider uppercase">Runtime Architecture</p>
      <h1 class="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
        Isolated micro-VMs built for deterministic speed
      </h1>
      <p class="mt-4 text-base leading-relaxed text-zinc-400">
        Every deployment compiles into a compact isolate snapshot replicated across 38 edge regions.
        Requests terminate TLS at the nearest point of presence and execute with hardware-enforced isolation.
      </p>

      <div class="mt-10 grid gap-6 sm:grid-cols-2">
        <div class="surface-card rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
          <h2 class="text-base font-semibold text-white">Anycast Ingress</h2>
          <p class="mt-2 text-sm text-zinc-400">
            BGP anycast automatically steers every client session to the healthiest nearby region with sub-millisecond failover.
          </p>
        </div>
        <div class="surface-card rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
          <h2 class="text-base font-semibold text-white">Immutable Rollbacks</h2>
          <p class="mt-2 text-sm text-zinc-400">
            Snapshots are content-addressed so rolling back production to any prior commit completes instantaneously.
          </p>
        </div>
      </div>

      <div class="mt-10">
        <a
          href="index.html"
          class="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-zinc-800"
        >
          <i data-lucide="arrow-left" class="h-4 w-4"></i>
          <span>Back to Overview</span>
        </a>
      </div>
    </main>
    <script src="script.js"></script>
  </body>
</html>
`,
  'styles.css': `:root {
  --accent-color: #10b981;
  --site-radius: 10px;
}

html {
  scroll-behavior: smooth;
}

.accent-bg {
  background-color: var(--accent-color);
}

.accent-text {
  color: var(--accent-color);
}

.surface-card {
  border-radius: var(--site-radius);
}

.latency-bar {
  background-color: var(--accent-color);
  transition: width 350ms cubic-bezier(0.16, 1, 0.3, 1);
}
`,
  'script.js': `const regions = [
  { name: 'iad · Ashburn, US', ms: 11 },
  { name: 'fra · Frankfurt, DE', ms: 16 },
  { name: 'sin · Singapore, SG', ms: 19 },
  { name: 'hnd · Tokyo, JP', ms: 14 },
];

function renderRegions() {
  const container = document.getElementById('region-list');
  const avgEl = document.getElementById('avg-latency');
  if (!container || !avgEl) return;

  const avg = Math.round(regions.reduce((sum, r) => sum + r.ms, 0) / regions.length);
  avgEl.textContent = avg + ' ms';

  container.innerHTML = regions
    .map((r) => {
      const width = Math.min(100, Math.max(18, r.ms * 3));
      return \`
        <div>
          <div class="mb-1 flex items-center justify-between text-xs">
            <span class="text-zinc-300">\${r.name}</span>
            <span class="font-mono text-zinc-400">\${r.ms} ms</span>
          </div>
          <div class="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div class="latency-bar h-full rounded-full" style="width: \${width}%"></div>
          </div>
        </div>
      \`;
    })
    .join('');
}

document.addEventListener('DOMContentLoaded', () => {
  renderRegions();

  const pingBtn = document.getElementById('ping-test-btn');
  pingBtn?.addEventListener('click', () => {
    regions.forEach((r) => {
      r.ms = Math.floor(8 + Math.random() * 18);
    });
    renderRegions();
  });

  const deployBtn = document.getElementById('deploy-demo-btn');
  const toast = document.getElementById('sandbox-toast');
  deployBtn?.addEventListener('click', () => {
    if (!toast) return;
    toast.classList.remove('opacity-0', 'translate-y-4');
    setTimeout(() => {
      toast.classList.add('opacity-0', 'translate-y-4');
    }, 2500);
  });

  const billingTabs = document.querySelectorAll('.billing-tab');
  const proPrice = document.getElementById('pro-price');
  billingTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      billingTabs.forEach((t) => {
        t.classList.remove('bg-zinc-800', 'text-white');
        t.classList.add('text-zinc-400');
      });
      tab.classList.add('bg-zinc-800', 'text-white');
      tab.classList.remove('text-zinc-400');
      if (proPrice) {
        proPrice.textContent = tab.dataset.billing === 'annual' ? '$19' : '$24';
      }
    });
  });

  if (window.lucide) {
    window.lucide.createIcons();
  }
});
`,
};
