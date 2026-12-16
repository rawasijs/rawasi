# Rawasi's look

رواسي are the mountains that hold the earth firm: the mark is three peaks on one foundation, the
packages a project stands on.

| File              | Use                                                       |
| ----------------- | --------------------------------------------------------- |
| `mark.svg`        | The mark alone: favicons, avatars, the docs' landing page |
| `logo.svg`        | Mark and name, on light backgrounds                       |
| `logo-dark.svg`   | Mark and name, on dark backgrounds                        |
| `social-card.svg` | GitHub's social preview and link cards (1280 × 640)       |
| `social-card.png` | The same, as GitHub's settings take it                    |

## Colours

| Name   | Hex       | Where                                      |
| ------ | --------- | ------------------------------------------ |
| Indigo | `#4F46E5` | The main colour: links, buttons, the peak  |
| Violet | `#7C3AED` | The peak's top, the middle of the gradient |
| Teal   | `#14B8A6` | The second peak, Arabic words, success     |
| Night  | `#0B1020` | Dark backgrounds                           |
| Ink    | `#1E1B4B` | The name on light backgrounds              |

The gradient runs indigo → violet → teal, left to right; the CLI's banner
(`packages/create-app/src/brand.ts`) and the docs' title use the same three stops.

## Type

The name in Inter (800), the Arabic in IBM Plex Sans Arabic (600); code in a monospace. The SVGs
name these fonts with fallbacks, so they render everywhere, best where the fonts are installed.

## Rules

- Keep the mark's proportions, and room around it of at least one peak's width.
- On a photo or a busy background, use the mark on a plain Night or white square.
- The mark is Rawasi's: a project built on Rawasi uses its own logo, not this one.
