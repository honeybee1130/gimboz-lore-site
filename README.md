# GIMBOZ — The Order of the Swamp

Lore / mythology site for the Gimboz collection (Ape Church). Live at https://gimboz-lore-site.vercel.app

## Stack

Single static page — no build step, no framework. Everything lives in `index.html` (markup, CSS, and a small vanilla JS block for scroll-reveals, ember particles, and the hero video play-kick). Fonts are Google Fonts (Cinzel Decorative / Cinzel / IM Fell English).

## Structure

- `index.html` — the whole site. Sections in order: hero, The Record (origin story), Congregation (painted saint gallery), Council of Twelve (the real 1/1s), Purgatory, The Two Missions (Service→GP / Descent→raw APE), The First Entry (#1 + randoms strip), On Service (creed), The Worlds, footer.
- `assets/` — web-optimized images (JPEG), transparent sticker PNGs, the Ape Church logo, and `church_loadin.mp4` (6s hero video; plays once and rests on its final frame, `hero_poster.jpg` is that same frame).
- `.vercelignore` — excludes full-res source PNGs from deploys (same set git ignores).

## Colors / type

CSS variables at the top of `index.html`: ink/coal/moss blacks, `--green #9be31e` (Ape Church lime), gold `#a18a52`, parchment `#e5dbca`. Display type Cinzel Decorative, scripture body IM Fell English.

## Asset provenance

- Council/collection images come from the Gimboz metadata bucket (tokenURI on ApeChain contract `0x81C9ce55E8214Fd0f5181FD3D38f52fD8c33Ec38` → `storage.googleapis.com/gimboz-public/.../3d/pfp/<id>.png`).
- Painted saints, scene plates, stickers, and the hero video are AI-generated (Seedream 5 Pro / Seedance 2.5 via Higgsfield).

## Deploy

```
vercel deploy --prod --yes
```

Any static host works — there is nothing to build.

## Lore master

The full written canon (longer than what's on the page) lives in `LORE.md`.
