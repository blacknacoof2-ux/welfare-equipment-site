# ATOMCARE WELFARE V1.0 — Cloudflare local-only compatibility gate

Branch: feat/welfare-cloudflare-preview. Source baseline: 2fcc2ce6c8790ea6f14f3c21b4ce5a9fd1c38a85.
This is an unbuilt candidate, NOT a deployed Worker.

## Isolation requirements
- Use a new, clean clone; do not reuse a working folder containing production .env files, credentials, CLI tokens, or CRM data.
- Do not link the existing CRM Worker, D1, Supabase, SMTP, webhook, R2, or any production service.
- No routes, custom domains, workers.dev access or preview URLs. Do not deploy at this stage.
- Do not submit real customer information. /consult/cart and all API and administrator routes are denied by the candidate guard.
- The guard is designed to deny all non-GET/HEAD requests and attach noindex/no-store headers. This is not a substitute for authenticated access before any remote preview.

## Local build (PowerShell, Node 22)
Run only in a new clone checked out to feat/welfare-cloudflare-preview:
```powershell
git status --short
git branch --show-current
node --version
npm ci
npm view @opennextjs/cloudflare version peerDependencies
npm view wrangler version engines
```

Stop if the adapter's declared dependencies do not support the existing Next.js 16.4.0 / Node 22 combination. Resolve and pin compatible adapter/Wrangler versions explicitly; do not use --force or --legacy-peer-deps. Install the selected versions in the local clone only (replace VERSION with the verified version):
```powershell
npm install --save-exact @opennextjs/cloudflare@VERSION
npm install --save-dev --save-exact wrangler@VERSION
Copy-Item cloudflare-preview/open-next.config.ts.template open-next.config.ts
Copy-Item cloudflare-preview/wrangler.jsonc.template wrangler.jsonc
Copy-Item cloudflare-preview/worker.mjs.template cloudflare-preview-worker.mjs
node cloudflare-preview/preview-policy.test.mjs
$env:NEXT_PUBLIC_SITE_URL = 'http://localhost:8787'
$env:CONSULTATION_SMTP_ENABLED = 'false'
$env:ADMIN_SMTP_TEST_ENABLED = 'false'
npx opennextjs-cloudflare build
npx wrangler dev --local --port 8787
```

## Gate before any remote deployment
Confirm local Worker build, HTML and CSS rendering, images, search pagination, product comparison and calculation. Confirm response X-Robots-Tag/no-store on public pages, robots.txt Disallow /, no production canonical or site map submitted to search engines, and API/admin/consult-cart denial. Inspect browser requests for unexpected external data transfers. Check bundle size and Cloudflare plan constraints. Do not change production settings or enable public access. Record actual logs and use separate approval for any remote deployment or CRM integration.

References:
https://opennext.js.org/cloudflare/get-started
https://opennext.js.org/cloudflare/howtos/custom-worker
https://developers.cloudflare.com/workers/static-assets/binding/

## SEO-09D: first Cloudflare Workers Builds run (2026-12-04)

- Scope: existing isolated Worker `atomcare-welfare-site-preview` only.
- Branch: `feat/welfare-cloudflare-preview`.
- GitHub run #5 (47266816304) succeeded: 390 static pages, 29 route policy cases, 26 local HTTP checks, Wrangler dry-run.
- Build command: `node cloudflare-preview/build-only.mjs --cloudflare-build`.
- Deploy command: `node cloudflare-preview/build-only.mjs --upload-only`.
- Expected: register an inactive Worker version only after all build/runtime gates pass. Do not activate or change DNS, routes, or CRM bindings.
- No production credentials, data, SMTP, or consultation writes. Preview URLs and workers.dev remain disabled. Do not merge generated autoconfig PRs.
- This documentation-only commit triggers the first connected Cloudflare build. Cloudflare-side result and active deployment ID must be checked separately.

## SEO-10D: Cloudflare synthetic CRM bridge candidate (2026-12-04)

- GitHub build-only run 47278567478 passed: 390 static pages, 29 policy checks, 31 HTTP checks including 5 mock RPC checks.
- Exact service: CRM_BRIDGE -> atomcare-welfare-v2#WelfareIntakeBridge.
- Build and local test use an isolated mock, not the production CRM.
- The remote upload gate remains versions upload only. Do not activate automatically.
- Actual probe requires a separately configured random BRIDGE_PROBE_TOKEN runtime secret; without it the probe returns 404. Never commit or log the token. The probe sends only a fixed synthetic marker, no customer fields, storage, or mail.
- Keep the original operating domain, DNS, customer data, CRM report/email settings and public consultation intake unchanged.
- This documentation-only commit triggers the connected preview Worker build. Actual Cloudflare upload, binding and RPC result need separate confirmation.
