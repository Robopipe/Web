# #84 Scrap rate calculator block: implementation

## What it does

An editor inserts the block "Scrap rate calculator" into the rich text of any post (cs and en).
The site shows an interactive calculator at that place in the post.

- Inputs: pieces produced, scrap pieces. Optional part (a `<details>` element): cost per scrap
  piece (CZK on cs, EUR on en) and pieces produced per year.
- Results: scrap rate in %, PPM, yield in % (100 − scrap rate), annual cost of scrap.
- Formulas from the post "Zmetkovitost: výpočet, vzorec, PPM". The browser does the calculation.
  The block sends nothing.

## Code

| File | Purpose |
|---|---|
| `src/lib/scrapRate.ts` | Parse input per language, calculate, format (`Intl.NumberFormat`) |
| `src/blocks/ScrapRateCalculator/config.ts` | Payload block `scrapRateCalculator`, no fields |
| `src/blocks/ScrapRateCalculator/Component.tsx` | Client component, texts from `scrapCalculator` messages |
| `src/collections/Posts.ts` | `BlocksFeature` in the `content` editor, next to `EXPERIMENTAL_TableFeature` |
| `src/components/RichText.tsx` | `blockConverters` render the block on the site |
| `src/app/(payload)/admin/importMap.js`, `src/payload-types.ts` | Generated |

The repo had no blocks inside rich text before. It extends the post editor with Lexical features
and renders nodes with JSX converters in `RichText.tsx` (tables, video uploads). The block uses
the same two places.

## Database

No schema change. Lexical stores the block node in the JSON of `content`.
`payload migrate:create` reports "No schema changes detected". No content migration: editors
insert the block in the admin.

## Input rules

- Empty field: no error, no result.
- Spaces between digit groups are allowed. cs: decimal comma (a point also works).
  en: decimal point, comma between digit groups.
- Pieces must be whole numbers. Negative numbers and text give an error next to the field.
- 0 pieces produced and more scrap than pieces produced give an error.
- The annual cost needs both optional fields.

## Accessibility

Each input has a `<label>`, a hint and the error through `aria-describedby`, and `aria-invalid`.
The results are in an `aria-live="polite"` region. The optional part is a native
`<details>`/`<summary>`, so it opens with Enter or Space. Works from 360 px.

## Tests

- `tests/int/scrapRateCalculator.int.spec.ts`: parsing, calculation (examples of the post),
  formatting cs and en, rendering of the block inside rich text, markdown version.
- `tests/e2e/scrapRateCalculator.e2e.spec.ts`: cs and en, desktop and 390 × 844. Empty state,
  keyboard entry, no request, errors, no horizontal overflow. Needs a post with the block
  (default: posts 21, paths can be set with `E2E_CALCULATOR_CS` and `E2E_CALCULATOR_EN`).

## After the deploy

In the admin, replace the line `[[kalkulacka-zmetkovitosti]]` (cs) and `[[scrap-rate-calculator]]`
(en) in posts 21 with the block. Then publish the post.
