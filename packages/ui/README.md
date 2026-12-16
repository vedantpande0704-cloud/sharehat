# @sharehat/ui

The shared design system for ShareHat and its sister products: design tokens, a Tailwind v4 theme and React components, taken from the live ShareHat code.

It has two layers:

- **The parent system** is everything a product in the family shares: token *names*, the type scale, spacing, radius, shadows, motion, the components and the UX rules below.
- **A brand theme** supplies the colour *values*. ShareHat is the first theme (light and dark). A sister product keeps every name and component and replaces only the values.

## Use it

Install it from this repo, for example in another repo's `package.json`:

```json
"@sharehat/ui": "github:<owner>/<repo>#main&path:packages/ui"
```

…or, inside this repo, point to the folder (`"@sharehat/ui": "file:packages/ui"`).

Add the styles once, in your main CSS file, after Tailwind:

```css
@import "tailwindcss";
@import "@fontsource-variable/inter";
@import "@sharehat/ui/css/tokens.css";   /* values: ShareHat light + dark */
@import "@sharehat/ui/css/theme.css";    /* Tailwind utilities: bg-primary, text-muted-foreground, rounded-2xl… */
@source "../node_modules/@sharehat/ui/dist";
```

Then use the components:

```tsx
import { Button, StatusPill, CodeTiles, Bubble, Notice } from "@sharehat/ui"

<StatusPill status="connected" />
<Button>Copy invite link</Button>
```

Dark mode: add `theme-dark` to `<html>`, or put `data-theme="dark"` on any container.

## Make a sister product's theme

1. Copy `css/themes/_template.css` to `css/themes/<brand>.css`.
2. Fill in every value. Each line shows the ShareHat value for reference. Keep the meanings: `primary` is the one main action, `mint` means connected or success, and so on.
3. Import it after `tokens.css`, and set `data-brand="<brand>"` on `<html>`.
4. Run the contrast check in the Design System page's README. Text needs 4.5:1 on its fill in both light and dark.

The role aliases (`success`, `warning`, `danger`, `info`, `progress`, `highlight`) follow your values automatically.

## What's inside

| Path | What |
| --- | --- |
| `tokens/tokens.json` | The single source: 62 colours (light + dark), 14 text styles, spacing, radius, shadows |
| `css/tokens.css` | Every token as a CSS variable (generated) |
| `css/theme.css` | Tailwind v4 mapping, base styles, `.bg-shell`, `.tabular` (generated) |
| `css/themes/_template.css` | The colour values a new brand fills in (generated) |
| `src/` | Components and `tokens.ts` for JavaScript (charts, canvas, emails) |

Change a value in `tokens/tokens.json`, then run `npm run tokens` to regenerate the CSS and `tokens.ts`. `npm run build` also compiles the components to `dist/`.

**Primitives:** Button, Badge, Card, Input, Label, Switch, Tabs, Progress, Separator, Dialog, AlertDialog, Sheet, Accordion, Toaster.

**Product components:** StatusPill, Shape, CodeTiles, Avatar, Bubble, Notice, MessageBox.

## Rules every product follows

- **One black button per view.** `primary` is the main action. Everything else is `secondary`, `outline` or `ghost`.
- **Status is a word plus a shape**, never colour alone (`StatusPill`).
- **Green means connected or done.** Lavender means in progress, sky means queued, peach means waiting, rose means failed or ending.
- **Tap targets:** buttons are at least 32px tall (default 40px) and always pill-shaped.
- **Text:** never smaller than 11px. Inputs use 16px on phones so iOS doesn't zoom.
- **Motion:** 150ms for presses and 300ms for state changes. Everything respects reduced motion.
- **Copy:** plain verbs ("Copy invite link", "End session"), no jargon, sentence case.

## Known contrast issues (from the live values)

- `input` borders are 1.3:1 (light) and 1.6:1 (dark), below the 3:1 for control borders. Suggested fix: `#8e9196` (light) and `#6b6b75` (dark).
- `peach-strong` is 2.9:1 on white, below the 3:1 for icons. Always pair it with a word. Suggested fix: `#b57a10`.
