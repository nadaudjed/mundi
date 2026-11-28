#!/usr/bin/env node
/**
 * Image de partage d'une immersion (ticket #142) : rendu statique 1200 × 630, produit une seule fois
 * à la publication (aucune génération par requête). Composition MUNDI : graphite, ivoire, filet rouge.
 *   node scripts/immersion-share-image.mjs <id>   → public/og/immersion-<id>.png
 */
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const id = process.argv[2];
const { studies } = JSON.parse(readFileSync("content/immersions.json", "utf8"));
const s = studies.find((x) => x.id === id);
if (!s) { console.error(`Immersion inconnue : ${id}`); process.exit(1); }
const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const html = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;width:1200px;height:630px;background:#101d30;color:#f3f0e8;font-family:Georgia,"Times New Roman",serif;position:relative;overflow:hidden}
.k{position:absolute;left:80px;top:72px;font:600 22px/1 Helvetica,Arial,sans-serif;letter-spacing:.18em;color:#e07a5f;text-transform:uppercase}
h1{position:absolute;left:80px;right:300px;top:118px;margin:0;font-size:66px;line-height:1.05;font-weight:400}
p{position:absolute;left:80px;right:320px;bottom:96px;margin:0;font:400 25px/1.35 Helvetica,Arial,sans-serif;color:rgba(243,240,232,.82)}
.r{position:absolute;left:80px;bottom:60px;width:180px;height:5px;background:#e07a5f}
.m{position:absolute;right:80px;bottom:56px;font:700 30px/1 Helvetica,Arial,sans-serif;letter-spacing:.12em}
.c{position:absolute;right:-120px;top:-120px;width:460px;height:460px;border-radius:50%;border:44px solid rgba(243,240,232,.08)}
.c2{position:absolute;right:20px;top:20px;width:180px;height:180px;border-radius:50%;border:16px solid rgba(224,122,95,.35)}
</style><div class="c"></div><div class="c2"></div><div class="k">Immersion · ${s.chapters.length} chapitres</div><h1>${esc(s.title)}</h1><p>${esc(s.question)}</p><div class="r"></div><div class="m">MUNDI</div>`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.screenshot({ path: `public/og/immersion-${id}.png` });
await browser.close();
console.log(`public/og/immersion-${id}.png`);
