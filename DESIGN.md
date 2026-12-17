# DESIGN.md — Secret Santa 2026

## Visual Direction
Editorial printed gift-exchange slip and broadsheet aesthetic: warm uncoated paper, crisp ink rules, restrained botanical pine and crimson accents, and tactile tabular typography. Built as a single-purpose event portal for a real group gathering rather than a SaaS landing page.

## Color Palette
| Token | Hex | Role |
| :--- | :--- | :--- |
| `--bg` | `#F4EFE6` | Warm uncoated paper canvas |
| `--surface` | `#FAF7F2` | Elevated cotton paper surface (match portal, modal) |
| `--surface-alt` | `#ECE5D8` | Kraft tint (secondary wells, reveal slip header, skeleton) |
| `--ink` | `#18201B` | Primary ink (body copy, headings, strong borders) |
| `--ink-muted` | `#525C54` | Secondary ink (hints, labels, metadata — WCAG AA on `#F4EFE6` and `#FAF7F2`) |
| `--rule` | `#D3C9B8` | Standard `1px` hairline divider |
| `--rule-strong` | `#18201B` | Structural `2px` masthead and dossier rules |
| `--pine` | `#1B4332` | Primary brand color (portal top bar, primary actions, focus rings) |
| `--pine-hover` | `#123023` | Hover/active state for `--pine` |
| `--crimson` | `#9B2226` | Accent color (match reveal name, draw/destructive actions) |
| `--crimson-hover` | `#7A191C` | Hover/active state for `--crimson` |
| `--tint-pine` | `#E5EFE9` | Success status & active participant marker |
| `--tint-crimson` | `#F7E6E6` | Error / warning status background |
| `--tint-ochre` | `#F3E9D2` | Informational notice background |

## Typography
- **Display & Headings:** `Newsreader` (variable optical-size editorial serif, Vietnamese subset, weights `400–700` + italic). Used for `h1`, `h2`, `h3`, interlude note, and the matched recipient's name.
- **Body & UI Controls:** `Be Vietnam Pro` (`400`, `500`, `600`, `700`). Used for form labels, buttons, wishlists, rules, and prose.
- **Metadata & Codes:** `IBM Plex Mono` (`400`, `500`, `600`). Used for kickers, indices (`01`, `02`), passcodes, tabular event specs, and status tags.
- **Measure:** Keep readable prose and editorial notes between `50ch` and `70ch` (interlude capped at `54ch`).

## Strict Visual Constraints
- **Spacing Scale:** Multiples of `8px` (`4px` micro only where needed, `8px`, `16px`, `24px`, `32px`, `48px`, `64px`).
- **Border Radius:** `4px` (`--radius`) for interactive controls, slips, and modals; `0px` for editorial rules, definition lists, and tables.
- **Depth & Surfaces:** Flat hairline borders (`1px` and `2px`) and surface value shifts only. No drop shadows, no blurs, no glassmorphism.

## Layout & Copy Rhythm
1. **Asymmetric Masthead (`1.6fr : 0.8fr`):** Monospaced edition kicker + `Newsreader` `H1` + direct one-line instruction on the left; tabular date, time, and budget ledger on the right.
2. **Asymmetric Workspace (`1.25fr : 0.75fr`):** Tactile cotton-paper portal slip on the left (`Phiếu bốc thăm` + numbered rules `01`–`03`); borderless ink-ruled `Thông tin buổi tiệc` dossier directly on the canvas on the right.
3. **Quiet Editorial Interlude:** Full-width band with generous negative space (`48px` vertical padding) displaying `event.note` in italic `Newsreader`.
4. **Indexed Roster:** Multi-column hairline-ruled directory with zero-padded indices (`01`, `02`, ...) that lets logged-out users pick their name in one click.
5. **Minimal Colophon Footer:** Single top hairline with event title and venue/date summary.

## Copy Voice
- Write direct, specific Vietnamese grounded in the real event (`Viva To Go Coffee`, `30/12/2026`, `200.000 VNĐ`).
- Avoid filler openers, hollow superlatives, tricolon lists, and decorative punctuation.

## Do Not Use
- **No** purple, indigo, teal, or neon gradients, and no radial background blobs.
- **No** Inter-only or single-font typography.
- **No** floating `<canvas>` snow, scroll-triggered fade-ins, or decorative SVG illustrations.
- **No** emojis in headings, buttons, status tags, form labels, or participant chips.
- **No** bloated rounded cards (`18px–24px`), `999px` pill badges, drop shadows, or `backdrop-filter` glassmorphism.
- **No** generic AI copy patterns or three-column icon grids.
