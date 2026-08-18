// Flip a relic's active form — the "every weekend it turns into a surprise"
// mechanic. This edits server/data/state.json; the metadata server picks it up
// on the next request, so every holder's relic transforms at once with zero
// onchain writes. Follow up with pokeMetadata(id) on the contract to make
// marketplaces re-read.
//
//   node scripts/weekend-swap.mjs --id 1 --form rapture   # set explicitly
//   node scripts/weekend-swap.mjs --auto                   # Fri–Sun -> rapture
//
// Run --auto on a daily cron and the whole collection breathes on its own.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(here, "..", "server", "data");
const drops = JSON.parse(readFileSync(path.join(dataDir, "drops.json"), "utf8"));
const statePath = path.join(dataDir, "state.json");
const state = JSON.parse(readFileSync(statePath, "utf8"));

const args = process.argv.slice(2);
const get = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};

const changes = [];

if (args.includes("--auto")) {
  const day = new Date().getUTCDay(); // 0 Sun ... 6 Sat
  const weekend = day === 5 || day === 6 || day === 0;
  for (const [id, drop] of Object.entries(drops)) {
    const target = weekend && drop.forms.rapture ? "rapture" : "default";
    if (state[id] !== target) {
      changes.push([id, state[id], target]);
      state[id] = target;
    }
  }
} else {
  const id = get("--id");
  const form = get("--form");
  if (!id || !form) {
    console.error("usage: weekend-swap.mjs --id <dropId> --form <name> | --auto");
    process.exit(1);
  }
  if (!drops[id]) {
    console.error(`unknown drop ${id}`);
    process.exit(1);
  }
  if (!drops[id].forms[form]) {
    console.error(`drop ${id} has no form "${form}" (has: ${Object.keys(drops[id].forms).join(", ")})`);
    process.exit(1);
  }
  if (state[id] !== form) {
    changes.push([id, state[id], form]);
    state[id] = form;
  }
}

if (changes.length === 0) {
  console.log("no changes — every relic already in its proper form");
} else {
  writeFileSync(statePath, JSON.stringify(state, null, 2) + "\n");
  for (const [id, from, to] of changes) {
    console.log(`relic ${id} (${drops[id].label}): ${from} -> ${to}`);
  }
  console.log(
    `\nnow signal marketplaces: reliquary.pokeMetadata(${changes.map(([id]) => id).join("), pokeMetadata(")})`
  );
}
