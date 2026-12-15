# Constraints

## Floor (always enforced)
- No `eval()`, `new Function()`, or `dangerouslySetInnerHTML` with untrusted data.
- No `window.open(..., '_blank')` without `noopener,noreferrer`.
- No interactive `<div onClick>` for buttons/cards — use semantic `<button type="button">`.
- All modals and drawers must declare `role="dialog"`, `aria-modal="true"`, and support `Escape` key dismissal.
- Respect `@media (prefers-reduced-motion: reduce)` and provide `:focus-visible` indicators.
- Pure business logic (formatting, validation, URL builders) must have passing unit tests (`npm test`).

## Enforced Checks
| Dimension | Rule | Command |
|---|---|---|
| Unit Tests | Validation & formatters pass | `npm test` |
| Type Check | Zero TypeScript errors | `npx tsc --noEmit` |
| Build | Static export succeeds | `npm run build` |
