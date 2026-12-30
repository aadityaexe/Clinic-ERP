# Design System

## Color Tokens (`src/index.css`)

| Token | Value | Usage |
| --- | --- | --- |
| `--color-bg-primary` | `#f6f7f6` | App canvas background |
| `--color-bg-surface` | `#ffffff` | Cards, sidebar, modals |
| `--color-ink-950` | `#0b0f0d` | Primary typography, dark hero cards, active controls |
| `--color-mint-300` | `#7ce3b4` | Primary brand accent on dark surfaces |
| `--color-mint-100` | `#d5f9e7` | Active navigation wash, mint metric cards |
| `--color-mint-700` | `#0f734d` | High-contrast accessible mint text |

## Typography

- **Display / Headings:** `Plus Jakarta Sans` (tight `-0.025em` tracking)
- **Body / UI / Tables:** `DM Sans`

## Motion

All animations use Framer Motion wrapped inside `<MotionConfig reducedMotion="user">` in `src/main.tsx`. Transitions stay lightweight (150–250ms) so clinical workflows remain fast and calm.
