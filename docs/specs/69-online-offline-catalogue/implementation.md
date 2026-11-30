# #69 Dvě varianty kontroly a katalog: implementace

Stav k 30. 11. 2026. Kroky 1 až 11 plánu jsou hotové. Krok 12 (seed a PDF do produkce) zůstává na schválení Filipa a Lukáše.

## Co je hotové

| Krok | Výsledek | Hlavní soubory |
|---|---|---|
| 1 | Společné funkce, chování poptávky beze změny | `src/lib/rateLimit.ts`, `leadAttribution.ts`, `leadNotification.ts`, `newsletterStore.ts` |
| 2 | Schéma a jedna migrace (jen přidání, uvolnění `NOT NULL`) | `Leads.ts`, `SiteSettings.ts`, bloky, `src/migrations/20261130_104219_two_variants_catalogue.ts` |
| 3 | `catalogue` nejde do exportu Google Ads | `src/lib/googleAds.ts` |
| 4 | Serverová akce a e-mail návštěvníkovi | `src/actions/requestCatalogue.ts`, `src/lib/catalogueEmail.ts` |
| 5 | Formulář na Ceníku (blok) a v patičce, věta o zásadách v poptávce, karty a cena za fotku | `CatalogueForm.tsx`, `FooterCatalogue.tsx`, `src/blocks/CatalogueForm/` |
| 6 | `/api/catalogue/{locale}` (302, 404, `no-store`) a oddíl variant v `/llms.txt` | `src/app/api/catalogue/[locale]/route.ts`, `src/lib/llmsTxt.ts`, `src/lib/variantComparison.ts` |
| 7, 8 | `seed:two-variants` s `--dry-run`, `--production`, `--remote`, zapojený do `pnpm seed` | `src/seed/twoVariants.ts`, `seed-assets/copy/two-variants/{cs,en}.json` |
| 9 | Katalog PDF, kontrola 6 stran, přetečení a cen | `catalogue/` (`build.ts`, `upload.ts`, `template.ts`, `prices.ts`, `print.css`, `content/`) |
| 10 | E2E pro #69 (12 testů) | `tests/e2e/catalogue.e2e.spec.ts` |
| 11 | Lint, testy, `next build`, `docker build` | výsledky níže |

## Odchylky od architektury

| Místo | Architektura | Implementace | Důvod |
|---|---|---|---|
| Patička | Formulář v patičce | Patička ukáže formulář jen na stránce bez formuláře poptávky (`section#contact`). Vykreslí ho klient. | Jedna stránka má jeden formulář. Stávající e2e testy hledají `form button[type="submit"]` a musí projít beze změny. |
| Čtení nastavení katalogu | `findGlobal` s jazykem | `getCatalogueSettings` bez záložního jazyka (`fallbackLocale: false`) | Jinak by anglický návštěvník dostal český PDF a formulář by se ukázal bez anglického PDF. |
| Popisek pole `kind` | „Typ“ | „Type“ | Administrace je anglicky. |
| „Stačí ukázat několik kusů“ | `replacements` na úvodní stránce | Odpověď je v Častých otázkách („Můžeme nové produkty přidávat sami?“), proto `faqUpdates`. Stejné tvrzení v kartě „Nastavíte si sami“ mění `replacements`. | Odpověď na úvodní stránce v produkci není. |
| Časté otázky Kusové výroby | Jen dvě otázky o internetu | Upraveny i dvě otázky s „online model“ a CAD. Tři nové otázky (kam jdou snímky, cena vyhodnocení, přechod) seed vytvoří a přidá na Ceník a Kusovou výrobu. | Kritéria 3, 4, 10 |
| Kusová výroba | Cena | Věta s cenou je v textu stránky | Zadání chce cenu na stránce. Při změně ceny je to druhé místo k úpravě. |
| Ceny v angličtině | – | Cena za fotku je v Kč (CZK 0.15), tarify na webu v €. Příklady v en katalogu jsou v Kč, `pricesAtWriting.locale = cs`. | Fakta mají jen Kč. Cenu v € nevymýšlím. |
| Katalog, strana 6 | Kontakt | Bez jména osoby, jen e-mail a telefon z nastavení webu | V produkci je kontakt Jan Jelínek. E-mail Lukáše Řezníka neznám. |
| Katalog, logo | `public/logo.svg` | `public/logo-white.svg` na tmavé obálce | Čitelnost |
| `catalogue:upload` | Jen `--remote` | Také místní databáze (Local API) a `--dry-run` | Ověření na místní verzi |
| `catalogue:build` | – | Volba `--preview` uloží PNG každé strany | Na stroji není `pdftoppm` |
| `pnpm seed` | Zapojit seed | `allowMissing`: čistá databáze nemá Kusovou výrobu ani Pronájem, seed zapíše, co jde | Samostatný `seed:two-variants` při chybějící položce nezapíše nic (kód 2). |

## Jak to ověřit

| Co | Příkaz nebo adresa |
|---|---|
| Databáze | Kontejner `robopipe-web-69-db` (postgres:17-alpine), port 5469, databáze `robopipe_web_69`, uživatel `payload` |
| `.env` | `DATABASE_URL=postgres://payload:payload@localhost:5469/robopipe_web_69`, `NEXT_PUBLIC_SERVER_URL=http://localhost:3069`, bez `RESEND_API_KEY` |
| Start | `docker start robopipe-web-69-db`, potom `pnpm dev --port 3069` nebo `pnpm build && pnpm start --port 3069` |
| Obsah | `pnpm seed:two-variants --dry-run`, potom `pnpm seed:two-variants`. Druhý běh hlásí `changed (0)`. |
| PDF | `pnpm catalogue:build --base=http://localhost:3069 --locale=all --preview`, potom `pnpm catalogue:upload` |
| Stránky | `/cs/cenik`, `/en/pricing`, `/cs`, `/en`, `/cs/kamerova-kontrola-kusova-vyroba`, `/llms.txt`, `/api/catalogue/cs` |
| Testy | `pnpm lint`, `pnpm test:int`, `E2E_BASE_URL=http://localhost:3069 pnpm test:e2e tests/e2e/catalogue.e2e.spec.ts --project=chromium --workers=1` |

Místní databáze obsahuje kopii 7 produkčních stránek (Ceník, úvod, Kusová výroba, Pronájem, Kamerová kontrola, Detekce vad, Ochrana osobních údajů) a jejich častých otázek. Kopie vznikla jednorázovým skriptem přes veřejné API (jen čtení). Skript není v repu. Seed tak běžel proti skutečným produkčním textům: `missing (0)`.

## Výsledky

| Kontrola | Výsledek |
|---|---|
| `pnpm lint` | 0 chyb, 2 varování ve starých souborech (`postcss.config.mjs`, `admin.e2e.spec.ts`) |
| `pnpm test:int` | 471 prošlo, 1 selhal: `seoAudit40` (adresa Plynární v `src/lib/companyFacts.ts`). Soubor #69 nemění. |
| Nové int testy | `catalogueRequest` 16, `twoVariants` 13, `catalogue` 7, vše prošlo |
| E2E proti `next start` | #69 a formulář poptávky (`catalogue`, `landingLeadForm`, `leadSource`, `offlineConversions`): 60 prošlo, 0 selhalo, 14 přeskočeno podmínkou v testech |
| `next build` | Prošel |
| `docker build` | Prošel: `payload migrate` (nová migrace), kompilace, 56/56 statických stran. Obraz po spuštění vrátil 200 pro `/cs/cenik`, `/en/pricing`, `/cs`, `/llms.txt`. Obraz je smazaný. |
| PDF | cs i en 6 stran, žádná strana nepřetéká |

## Známá omezení

| Omezení | Dopad |
|---|---|
| E2E proti `pnpm dev`: krátce po načtení jsou na stránce dva formuláře poptávky. Stejné selhání má i výchozí commit `d180367`. Test „industry select“ v dev režimu selže ve 2 ze 4 běhů na této větvi a v 0 ze 4 na `d180367`. Příčinu jsem nenašel (vykreslení Suspense při streamování). | Proti `next start` vše prošlo. |
| `pnpm test:int` přepíše místní úvodní stránku (testy `homeComments`). | Před e2e spusťte znovu `pnpm seed:two-variants`. |
| Limit 5 žádostí za hodinu platí na instanci. | Stejné jako poptávka |
| `catalogue:build` načítá písma z Google Fonts. | Sestavení potřebuje internet. |
| Reference v PDF jsou 3 případové studie z API, texty z administrace. | Výňatky obsahují dlouhé pomlčky z administrace. |
| `docker build` proti databázi, kterou změnil `pnpm dev` (push schématu), se zastaví na otázce `payload migrate` o ztrátě dat. | Obraz jsem sestavil proti čisté databázi jen s migracemi (`NODE_ENV=production pnpm seed`). Produkční databáze push nemá. |
| Colima VM má 2 GiB RAM. `next build` v obrazu bez swapu skončí chybou paměti. | Pro ověření jsem dočasně přidal 4 GB swap ve VM a po sestavení ho odstranil. |
| Místně Payload e-mail jen vypíše a `catalogueSentAt` se vyplní. | Doručení přes Resend ověřit po nasazení (riziko v architektuře) |

## Texty k přepsání

Všechny texty níže jsou pracovní. Věty z `product.md` (hlavní věty karet, příklad pravidla, názvy variant, fakta a ceny) přepisovat jen se zachováním významu a čísel.

| Soubor | Klíč | Jazyk |
|---|---|---|
| `seed-assets/copy/two-variants/{cs,en}.json` | `comparison.heading`, `comparison.text` (řádky 2 a 3), `comparison.groups[].label`, popisky řádků | cs, en |
| tamtéž | `photoPrices` (formulace kolem čísel) | cs, en |
| tamtéž | `twoPaths.heading`, `twoPaths.text`, `cards[].points`, `cards[].linkLabel` | cs, en |
| tamtéž | `catalogueForm.heading`, `catalogueForm.text` | cs, en |
| tamtéž | `catalogueSettings.emailSubject`, `emailBody`, `newsletterConsentText` | cs, en |
| tamtéž | `replacements[].new`, `appends[].markdown` | cs, en |
| tamtéž | `privacy.markdown` (právní text, ověřit) | cs, en |
| tamtéž | `faqUpdates[].question`, `faqUpdates[].answer` | cs, en |
| `src/i18n/messages/{cs,en}.json` | `catalogue.*` (11 klíčů), `forms.privacyNotice` | cs, en |
| `catalogue/content/{cs,en}.json` | všechny texty. `examples` a `pricesAtWriting` měnit jen spolu. | cs, en |

`replacements[].old` jsou přesné produkční texty z 30. 11. 2026. Neměnit.
