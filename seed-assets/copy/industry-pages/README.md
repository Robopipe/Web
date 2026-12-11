# Industry pages (issue #69, Filip 10. 12. 2026)

Copy of the four industry pages for `pnpm seed:industry-pages`. One file per page and language.

- `food`, `pharma`, `retail`: sections 1 to 3 of the draft in Google Doc
  1C6HLfgWRlxvXvJiPLM9lsKD23lkc0a3Qlw3LiOvVV1c. Section 4 (Logistika) is not used.
- `metal`: the sheet metal draft (card label "Strojírenství", Filip 11. 12. 2026).

Format: `# Field` lines (SEO title, Slug, Hero …, Content, FAQ, Contact form heading, CTA …)
with the value below. `## Heading` lines in Content are the sections of the page. The first
section goes into a `textMedia` block with the industry illustration (sheet metal: an app
screenshot of the Run screen with the part, per language). The FAQ section is
`## Heading`, then pairs of a `**question**` line and the answer line.

One change against the draft: the Crocodille sentence names one sandwich line, not three
(Filip 20. 11. and 10. 12. 2026: never "tři linky").

`industries.json`: the "Strojírenství" section of the Obory page and card of the home
page (both derived from the sheet metal draft), the label of the section links, the images
(SVG illustrations of the home card, a crop of the app screenshot with the part and its frames,
no UI text, for the Obory section and the menu card, the app screenshots per language for the
page hero and its first section),
and exact SEO replacements [old, new] that take Logistika out of the Obory and home page SEO texts.
