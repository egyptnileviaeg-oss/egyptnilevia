# Brand assets

## Source
`source/egypt-nilevia-logo-original.jpg` is the logo exactly as the owner supplied it on 2026-12-01: a 1280 × 1008 JPEG (WhatsApp export) on an off-white background.

## Generated variants (`public/brand/`)
`build_logo_variants.py` (run with `npm run brand:logos`) derives every variant from the source pixels. Nothing is redrawn or re-typeset:

| File | Use |
|---|---|
| `logo-full-color.png` | Full lockup on white / ivory |
| `logo-reversed.png` | Full lockup on navy or photography (navy parts become ivory, gold kept) |
| `logo-mono-navy.png`, `logo-mono-ivory.png` | Single-colour lockups (print, watermarks, invoices) |
| `mark-color.png`, `mark-reversed.png` | Boat-and-circle mark only (favicon, app icons, avatars) |
| `wordmark-color.png`, `wordmark-reversed.png` | EGYPT / NILEVIA lettering only (site header, where the full lockup would be too small to read) |

Method: the off-white background is removed with a colour-to-alpha pass (keeps anti-aliased edges), the image is cropped to the artwork, and the mark and wordmark are cropped at the empty row between them. Proportions are never changed.

Icons: `src/app/icon.png`, `src/app/apple-icon.png`, `src/app/favicon.ico` and `public/icons/pwa-*.png` (including a maskable icon on navy) are generated from the mark.

## Limitation — vector original needed
A 1280 px JPEG is enough for screen use up to about 600 px wide, but it has compression artefacts and cannot be scaled up cleanly for print, large banners or crisp invoices. **Please supply the original vector file (SVG, AI, EPS or PDF) from the designer.** When it arrives, the variants are regenerated from it and these PNGs are replaced.

## Brand colours sampled from the artwork
- Navy `#011F42` (median of navy pixels)
- Gold `#BF8B34` (median of gold pixels; highlights up to `#DBA950`)
