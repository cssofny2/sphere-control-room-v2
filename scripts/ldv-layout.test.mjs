import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../src/features/ldv.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/MetrologyLabV3.tsx', import.meta.url), 'utf8');
const fail = m => { console.error('ldv-layout:', m); process.exit(1); };
// Scanner must not flex-collapse when Phase 2 tools render below it.
if (/\.workspace-instrument > \.lx-root \{[^}]*flex: 1 1 0%/.test(css)) fail('lx-root flex-collapses');
if (/workspace-instrument:has\(\.lx-root\) \{[^}]*overflow: hidden/.test(css)) fail('workspace overflow hidden traps Phase 2 tools');
if (!/\.workspace-instrument > \.lx-root \{[^}]*min-height: 640px/.test(css)) fail('lx-root has no min-height');
if (!app.includes('active === "ldv"') || !app.includes('<Ldv ') || !app.includes('Phase2SectionTools section="ldv"')) fail('LDV route must render scanner plus Phase 2 tools');
for (const s of ['chamber','runs','protocol','overdrive']) if (!app.includes(`Phase2SectionTools section="${s === 'chamber' ? 'calculator' : s}"`)) fail(`missing Phase2 tools for ${s}`);
console.log('ldv-layout ok');
