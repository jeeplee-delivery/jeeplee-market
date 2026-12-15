# Design System: Jeep Lee Market (جيب لي ماركت)

## 1. Visual Theme & Atmosphere
- **Mood:** High-contrast dark luxury delivery & local commerce ("Nocturnal Crimson"). Confident, tactile, and ultra-legible for fast ordering on mobile devices in Seiyun, Al-Ghurfah, and Al-Hawta.
- **Density:** Daily App Balanced (5/10) — compact hero so search, categories, and stores appear immediately above the fold without clutter.
- **Language & Direction:** Arabic (`dir="rtl"`, `lang="ar"`), using crisp SVG icons instead of generic emojis.

## 2. Color Palette & Roles
- **Obsidian Canvas** (`#09090B`) — Primary background surface (Zinc-950, never pure `#000000`).
- **Elevated Surface** (`#141418` / `#18181B`) — Cards, bottom sheets, and modals.
- **Jeep Lee Crimson** (`#D90429`) — Single primary brand accent for CTAs, active tabs, and focus rings.
- **Pure Ink** (`#FFFFFF` / `#F4F4F5`) — Primary headings and high-emphasis values.
- **Muted Slate** (`#B4B4BE`) — Secondary labels, metadata, and helper text (WCAG AA compliant contrast).
- **Hairline Border** (`rgba(255, 255, 255, 0.08)`) — Structural 1px dividers and card outlines.

## 3. Typography Rules
- **Primary Family:** `IBM Plex Sans Arabic` (weights 400, 500, 600, 700) via `next/font/google`.
- **Numbers & Prices:** `en-US` Western numerals (`formatNumber`) for instant price scanning.
- **Hierarchy:** Clear weight and size contrast; never skip heading levels.

## 4. Component Stylings
- **Buttons:** Semantic `<button type="button">` with tactile active press feedback, minimum `44px` touch target on primary/nav actions, and visible `:focus-visible` ring.
- **Cards:** Clean dark surfaces with subtle 1px borders; store cards separate main click action from favorite heart button (`<button>` siblings, never nested interactive elements).
- **Modals & Bottom Sheets:** `role="dialog"`, `aria-modal="true"`, Escape key dismissal, and backdrop tap-to-close.
- **Loaders & Error States:** Skeleton shimmer matching card dimensions and explicit Retry cards (`jl-retry-card`) for network failures.

## 5. Layout & Motion
- **Mobile-First:** `100dvh` safe viewport sizing, `viewport-fit: cover`, bottom navigation bar for thumb reach.
- **Performance:** Minimal `backdrop-filter`, `decoding="async"` on images, and `@media (prefers-reduced-motion: reduce)` respected globally.

## 6. Anti-Patterns (Banned)
- No emojis in navigation, headers, or primary UI controls (use `src/components/Icons.tsx`).
- No pure `#000000` backgrounds or neon outer-glow pulse animations.
- No nested `<button>` inside `<button>` or clickable `<div onClick>` for primary controls.
- No unvalidated `window.open` without `noopener,noreferrer`.
