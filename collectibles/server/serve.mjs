// Minimal metadata + MML server for the Reliquary. Zero dependencies.
//
// The contract's uri(id) points at /api/relics/{id}. The JSON it serves
// carries the nonstandard `mml` field the Otherside/MSquared pipeline scans
// for; that MML document wraps the GLB for the relic's CURRENT form. Swapping
// a form (scripts/weekend-swap.mjs) changes what renders in-world with no
// onchain write — then call pokeMetadata(id) on the contract so marketplaces
// re-read too.
//
// Run: node server/serve.mjs [port]

import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || 8787);

// Re-read per request so form swaps apply live without a restart.
const load = (f) => JSON.parse(readFileSync(path.join(here, "data", f), "utf8"));

function relic(id) {
  const drops = load("drops.json");
  const state = load("state.json");
  const drop = drops[id];
  if (!drop) return null;
  const formName = state[id] ?? "default";
  const form = drop.forms[formName] ?? drop.forms.default;
  return { id, drop, formName, form };
}

function metadataJson(base, r) {
  return {
    id: Number(r.id),
    name: `${r.drop.label} #${r.id}`,
    description: r.drop.description,
    image: r.form.image,
    // The pointer the avatar pipeline follows. Same shape as the documented
    // Otherside collection-registration example.
    mml: `${base}/mml/${r.id}.mml`,
    attributes: [
      { trait_type: "Category", value: r.drop.category },
      { trait_type: "Form", value: r.formName },
      { trait_type: "Order", value: "Church of the Swamp" },
    ],
  };
}

function mmlDoc(r) {
  if (r.drop.category === "Avatar") {
    // One top-level m-character per document — the validity rule the
    // reference parsers enforce.
    return `<m-character src="${r.form.glb}"></m-character>\n`;
  }
  // Wearables/accessories: a single m-model socketed to a UE5 skeleton bone.
  const socket = r.drop.socket ?? "spine_05";
  return `<m-model src="${r.form.glb}" socket="${socket}"></m-model>\n`;
}

const server = createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const base = `http://${req.headers.host}`;

  let m;
  if ((m = url.pathname.match(/^\/api\/relics\/(\d+)$/))) {
    const r = relic(m[1]);
    if (!r) return notFound(res);
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify(metadataJson(base, r), null, 2));
  }
  if ((m = url.pathname.match(/^\/mml\/(\d+)\.mml$/))) {
    const r = relic(m[1]);
    if (!r) return notFound(res);
    res.writeHead(200, { "content-type": "text/html" });
    return res.end(mmlDoc(r));
  }
  notFound(res);
});

function notFound(res) {
  res.writeHead(404, { "content-type": "application/json" });
  res.end(JSON.stringify({ error: "unrecorded" }));
}

server.listen(PORT, () => console.log(`Reliquary metadata on :${PORT}`));
