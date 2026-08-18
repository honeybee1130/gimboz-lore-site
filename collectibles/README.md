# The Gimboz Reliquary — collectibles drop prototype

Working prototype of the collectibles-marketing system for ApeChain/Otherside:
one ERC-1155 contract that runs supply-capped, categorized drops with APE
sinks, plus the offchain metadata/MML layer that makes every collectible a
**living 3D object** in the Otherside — forms can change (weekend costumes,
evolutions) with zero onchain writes.

```
contracts/GimbozReliquary.sol   the drop contract (ERC-1155 + ERC-4906 events)
test/GimbozReliquary.test.js    15 tests, all passing
server/serve.mjs                metadata + MML server (zero deps)
server/data/drops.json          drop definitions incl. alternate "forms"
server/data/state.json          which form each drop currently wears
scripts/weekend-swap.mjs        flips forms (the surprise-costume mechanic)
scripts/deploy.js               deploy + seed demo drops (Curtis testnet)
```

## What the contract does

- **Drops** — each token id is a drop with a category (`Avatar`, `Wearable`,
  `Accessory`, `EventCostume`), a label, an APE price, and a **fixed max
  supply**. There is deliberately no function to raise a cap. 50 means 50.
- **Minting** — `mint(id, qty)` is `payable` in **native APE** (APE is
  ApeChain's gas token, so `msg.value` *is* APE — no ERC-20 approvals, no
  token addresses).
- **Prizes** — `awardPrize(id, to, qty)`: owner mints tournament prizes for
  free, but they count against the same cap. Prizes are never printed on the
  side of scarcity.
- **APE sinks** — every fee is split by `burnBps` between the **Trapdoor**
  (`0x…dEaD`, provably burned, tracked in `totalApeSunk`) and the **Community
  Vault**. Default split 50/50, adjustable, capped at 100%. The contract
  holds nothing in normal operation; if the vault ever rejects a push, that
  share accrues in `vaultAccrued` (mints keep working) until anyone calls
  `flushVault()`.
- **Forge & fusion** — `Recipe`s: burn N of one drop + APE fee → mint 1 of
  another drop (e.g. 2× Vestment + 5 APE → 1× Sealed Vestment). Sinks NFT
  supply *and* APE, respects the output drop's cap.
- **Living metadata** — `uri(id)` points at the metadata API below.
  `pokeMetadata(id)` / `setBaseURI` emit ERC-4906 events so marketplaces
  re-read after an offchain form swap.

## The offchain half (how relics live in Otherside)

The metadata JSON carries the nonstandard `mml` field the Otherside/MSquared
pipeline scans wallet NFTs for (same shape as the documented Boxie example):

```json
{ "id": 1, "name": "Vestment of the Split #1", "image": ".../vestment.png",
  "mml": ".../mml/1.mml", "attributes": [ ... ] }
```

The MML document wraps the current form's GLB — `<m-character src="…">` for
avatars, `<m-model socket="hand_r" src="…">` for socketed accessories.
Avatars must be rigged to the UE5 Epic skeleton (run any GLB through the
official [gLTF Avatar Exporter](https://mml-io.github.io/avatar-tools/main/tools/gltf-avatar-exporter/));
GLB ≤ 20 MB (aim < 10), max 4 bone influences/vertex, 1–2 m tall. To render
in Otherside the contract must be whitelisted via the
[avatar intake form](https://www.otherside.xyz/avatars/intake-request).

**The trick that makes drops "alive":** the chain stores only `uri(id)`. The
server decides what that URL says. `weekend-swap.mjs` edits `state.json`, the
server serves the new form's image + GLB, every holder's relic transforms at
once — no transaction, no gas. Then one `pokeMetadata(id)` call rings the
bell for marketplaces.

## Run it

```bash
npm install
npx hardhat test                          # 15 passing

node server/serve.mjs 8787                # metadata + MML API
curl localhost:8787/api/relics/1          # metadata (form: default)
node scripts/weekend-swap.mjs --id 1 --form rapture
curl localhost:8787/mml/1.mml             # now points at the rapture GLB
node scripts/weekend-swap.mjs --auto      # cron this: Fri–Sun = rapture form

# testnet deploy (Curtis — verify RPC/chain id against docs.apechain.com)
DEPLOYER_KEY=0x... npx hardhat run scripts/deploy.js --network curtis
```

Note: the sandbox this was built in can't reach `binaries.soliditylang.org`,
so `hardhat.config.js` pins the solc **0.8.28 wasm build from npm** via a
subtask override. Harmless elsewhere; delete it if you prefer native solc.

## What this is NOT yet

- No cross-chain checkout (Relay/Crossmint-style "pay from any chain") — that
  bolts onto `mint()` later; nothing in the contract blocks it.
- No trojan-voucher claim contracts on foreign chains.
- Placeholder GLB/image URLs — wire `drops.json` to the real
  `storage.googleapis.com/gimboz-public` bucket when assets exist.
- Not audited. Prototype. Do not point mainnet money at it as-is.
