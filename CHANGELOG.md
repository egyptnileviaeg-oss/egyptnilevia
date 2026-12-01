# Changelog

All notable changes to this project are documented here. Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/) once the application is released.

## [Unreleased]

### Added — Phase 1: Brand Foundation and Design System (2026-12-01)
- Next.js 16.4 app (strict TypeScript 5.9, Tailwind CSS 4.3, React 19.3), Prettier, import-boundary lint rule, CI workflow.
- Locale routing for en, ar, ru, it, de, zh, es via `proxy.ts` (cookie → Accept-Language → English), `lang`/`dir` per locale, `zh-Hans` tag, hreflang alternates on the homepage.
- Typed UI string catalogs for 7 locales (non-English drafts need native review, D-025).
- Logo variants, favicons and PWA icons generated from the supplied logo (`brand/`).
- Design tokens, fonts (Cormorant Garamond, Inter, Cinzel, Cairo) and a 30-component accessible UI library on React Aria Components.
- Site header (sticky/overlay, desktop nav, mobile drawer, language and currency preferences), footer, localized branded 404, homepage brand hero, customer-portal and dashboard shells, permission-filtered dashboard navigation registry.
- Design-system preview at `/{locale}/design-system` (non-production only).
- Tests: 22 unit tests, 31 Playwright tests incl. axe WCAG 2.2 AA checks in English, Arabic, Chinese and Russian on desktop and mobile.

### Added — Phase 0: Discovery and Architecture (2026-12-01)
- Repository audit: repository was empty; logo asset not present.
- Structure-only review of the reference site (robots.txt respected, no content copied).
- Project documents: `PROJECT_STATE.md`, `ROADMAP.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `DATABASE_SCHEMA.md`, `FEATURES.md`, `DESIGN_SYSTEM.md`, `SECURITY.md`, `DEPLOYMENT.md`, `SETUP.md`, `CHANGELOG.md`.
- Repository hygiene: `README.md`, `.gitignore`, `.editorconfig`, `.env.example`.
- Proposed phase reorder (database and auth before public website), approved by owner on 2026-12-01 (D-014).
