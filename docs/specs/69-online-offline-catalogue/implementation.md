# #69 Dvě varianty kontroly a katalog: implementace

Stav k 30. 11. 2026. Kroky 1 až 11 plánu jsou hotové. Změna zadání od Filipa z 30. 11. 12:06 je hotová (oddíl níže). Oprava hlavičky se 7 položkami je hotová. Krok 12 (seed a PDF do produkce) zůstává na schválení Filipa a Lukáše.

## Co je hotové

| Krok | Výsledek | Hlavní soubory |
|---|---|---|
| 1 | Společné funkce, chování poptávky beze změny | `src/lib/rateLimit.ts`, `leadAttribution.ts`, `leadNotification.ts`, `newsletterStore.ts` |
| 2 | Schéma a jedna migrace (jen přidání, uvolnění `NOT NULL`) | `Leads.ts`, `SiteSettings.ts`, bloky, `src/migrations/20261130_104219_two_variants_catalogue.ts` |
| 3 | `catalogue` nejde do exportu Google Ads. Změna zadání A to ruší: viz oddíl níže. | `src/lib/googleAds.ts` |
| 4 | Serverová akce a e-mail návštěvníkovi | `src/actions/requestCatalogue.ts`, `src/lib/catalogueEmail.ts` |
| 5 | Formulář na Ceníku (blok) a v patičce, věta o zásadách v poptávce, karty a cena za fotku | `CatalogueForm.tsx`, `src/blocks/CatalogueForm/` (patička bez formuláře od bodu 18) |
| 6 | `/api/catalogue/{locale}` (302, 404, `no-store`) a oddíl variant v `/llms.txt` | `src/app/api/catalogue/[locale]/route.ts`, `src/lib/llmsTxt.ts`, `src/lib/variantComparison.ts` |
| 7, 8 | `seed:two-variants` s `--dry-run`, `--production`, `--remote`, zapojený do `pnpm seed` | `src/seed/twoVariants.ts`, `seed-assets/copy/two-variants/{cs,en}.json` |
| 9 | Katalog PDF, kontrola 6 stran, přetečení a cen | `catalogue/` (`build.ts`, `upload.ts`, `template.ts`, `prices.ts`, `print.css`, `content/`) |
| 10 | E2E pro #69 (12 testů) | `tests/e2e/catalogue.e2e.spec.ts` |
| 11 | Lint, testy, `next build`, `docker build` | výsledky níže |

## Změna zadání od Filipa (30. 11. 12:06)

Změna ruší rozhodnutí 1 ze zadání a pravidlo „`kind === 'catalogue'` vrací false“. Architektura (`architecture.md`, řádky 197 a 220) popisuje stav před změnou.

### A. Katalog je konverze Google Ads s menší hodnotou

| Bod | Výsledek | Soubory |
|---|---|---|
| A1 | Nová pole `catalogueConversionName` (text) a `catalogueConversionValue` (číslo, čte jen přihlášený uživatel, min 0) v `site-settings.measurement`. Pole nejsou povinná. Měna je společná `conversionCurrency`. | `src/globals/SiteSettings.ts`, migrace `src/migrations/20261130_122333_catalogue_conversion.ts` (jen `ADD COLUMN`) |
| A2 | `conversionActions` vrací `{ lead, closed, catalogue }`. `catalogue` je null bez jména nebo platné hodnoty. Chybějící `lead`, `closed` nebo měna dává null jako dříve (export odpoví 500). | `src/lib/googleAds.ts` |
| A3 | `isGoogleAdsLead` má stejné pravidlo pro poptávku i katalog. `toExportRows` dá pro katalog jeden řádek s akcí `catalogue` a `Order ID` `lead-{id}`. Nikdy nedá řádek `lead` ani `closed`, ani při zaškrtnutém uzavřeném zákazníkovi. Bez akce `catalogue` dá nic. | `src/lib/googleAds.ts` |
| A4 | `requestCatalogue` vrací `adsUserData` (hash e-mailu) se stejnou podmínkou jako `submitLead`. Formulář katalogu potom volá `sendAdsUserData` jako formulář poptávky. Událost GA4 `catalogue_request` zůstává, `generate_lead` se neposílá. | `src/actions/requestCatalogue.ts`, `src/components/CatalogueForm.tsx` |
| A5 | Seed zapíše jméno „Stazeni katalogu“ jen do prázdného pole. Hodnotu nezapíše. Místní databáze má hodnotu 300 pro testy. | `src/seed/twoVariants.ts` (`CATALOGUE_CONVERSION_NAME`) |
| A6 | Popisy polí v administraci (`catalogueConversion*`, `conversionCurrency`, `leads.googleAdsExport`), komentáře a README. | `SiteSettings.ts`, `Leads.ts`, `README.md` |

Pole `googleAdsExport` u záznamu ukazuje, že záznam splní pravidlo. U katalogu jde řádek do exportu jen s nastavenou akcí. Popis pole to říká.

Hash e-mailu u katalogu přijde i bez nastavené akce `catalogue`. Formulář poptávky to dělá stejně: hash nezávisí na nastavení akcí.

### B. Dvě položky v menu

| Bod | Výsledek | Soubory |
|---|---|---|
| B1 | `seed:two-variants` přidá v cs „Kusová výroba“ a „Pásová výroba“ před položku, která vede na Ceník. Bez položky Ceník je přidá na konec. Položku se stejnou cílovou stránkou nepřidá podruhé, ani když má jiný popisek. Anglický průchod jen doplní prázdný anglický popisek („Small batches“, „Conveyor lines“). Druhý běh hlásí `changed (0)`. | `src/seed/twoVariants.ts` (`applyNavItems`), `seed-assets/copy/two-variants/{cs,en}.json` (`navItems`) |
| B2 | Menu a karty „Dvě cesty“ vedou na stejné stránky. Test to kontroluje v textech seedu i na stránce. | `tests/int/twoVariants.int.spec.ts`, `tests/e2e/catalogue.e2e.spec.ts` |
| B3 | Snímky v `/Users/m1/.openclaw/workspace/output/robopipe-web-69/`. Výsledek níže. | |

`pnpm seed` (čistá databáze) už nevytvoří položku „Úvod“. Produkce ji nemá (`removeHomeNavItem.ts`). Jinak by čistá databáze měla 8 položek a limit 7 by zápis zastavil. Na čisté databázi chybí stránka Kusové výroby, proto seed přidá jen „Pásová výroba“ (`allowMissing`).

Místní databáze měla „Úvod“ a popisek „Přihlášení do aplikace“. Obojí jsem srovnal s produkcí (5 položek, „Přihlášení“), aby snímky ukazovaly produkční stav.

### Hlavička se 7 položkami: položky se nevejdou

Snímky proti `next start` se 7 položkami. Pro srovnání jsou uloženy snímky produkce s 5 položkami (`header-production-5-items-*`). Nic jsem neobcházel.

| Šířka | cs | en |
|---|---|---|
| 1280 | Vejde se. Jeden řádek, mezi logem a první položkou je 16 px. `header-cs-1280.png` | Nevejde se. „Industries“ zasahuje 13 px do loga, „App login“ se zalomí na dva řádky. `header-en-1280.png` |
| 1024 | Nevejde se. „Obory“ leží přes logo, „Případové studie“, „Kusová výroba“ a „Pásová výroba“ se zalomí na dva řádky. `header-cs-1024.png` | Nevejde se. „Industries“ leží přes logo, „Case studies“, „Piece production“ a „Conveyor production“ se zalomí. `header-en-1024.png` |
| 390 (mobilní menu) | Všech 7 položek pod sebou, bez chyby. `mobile-menu-cs-390.png` | Všech 7 položek pod sebou, bez chyby. `mobile-menu-en-390.png` |

Desktopové menu se ukáže od 1024 px (`lg`). Produkce s 5 položkami se vejde na obou šířkách. Řešení (kratší popisky, menší mezery, přechod na mobilní menu do 1280 px) je rozhodnutí pro Filipa.

### Oprava hlavičky (30. 11. odpoledne)

Filip rozhodl: desktopové menu od 1280 px, pod 1280 px mobilní menu. Popisky, data menu a seed jsou beze změny.

| Změna | Soubor |
|---|---|
| Desktopové menu, odkaz Přihlášení a tlačítko se ukážou od `xl` (1280 px). Tlačítko menu a panel mobilního menu mají `xl:hidden`. | `src/components/Header.tsx`, `src/components/MobileNav.tsx` |
| Položky menu a Přihlášení mají `whitespace-nowrap`. Odsazení položky `px-3` je nyní `px-2`, mezera v menu `gap-1` je `gap-0.5`, mezery v hlavičce `gap-4` jsou `gap-3`. | `src/components/Header.tsx` |
| Nový e2e test: pod 1280 px je vidět tlačítko mobilního menu se 7 položkami. Od 1280 px je 9 odkazů na jednom řádku, bez překryvu s logem a mezi sebou. | `tests/e2e/catalogue.e2e.spec.ts` |

Obsah hlavičky má od 1152 px stále šířku 1088 px (`container-site`). Vzhled na 1280 px, 1440 px a 1920 px je proto stejný. Anglický řádek potřeboval 1149 px. Po změně zbývá na 1280 px mezi logem a první položkou 31 px (en) a 92 px (cs).

Snímky proti `next start`, změřeno skriptem (rámečky odkazů, počet řádků textu):

| Šířka | cs | en |
|---|---|---|
| 1024 | Mobilní menu. `header-cs-1024.png`, otevřené menu `mobile-menu-cs-1024.png` (9 odkazů, každý na 1 řádku) | Totéž. `header-en-1024.png`, `mobile-menu-en-1024.png` |
| 1279 | Mobilní menu. `header-cs-1279.png` | Mobilní menu. `header-en-1279.png` |
| 1280 | Jeden řádek, logo a první položka 92 px. `header-cs-1280.png` | Jeden řádek, logo a první položka 31 px. `header-en-1280.png` |
| 1440 | Stejné jako 1280. `header-cs-1440.png` | Stejné jako 1280. `header-en-1440.png` |
| 390 | Otevřené menu, 9 odkazů, bez vodorovného posunu. `mobile-menu-cs-390.png` | Totéž. `mobile-menu-en-390.png` |

Tlačítko „Domluvit demo“ v liště je vidět na všech šířkách, také na telefonu. Třída `.inline-flex` stojí v CSS za `.hidden`, proto `hidden` nic neskryje. Tak to bylo už před změnou (`hidden lg:inline-flex`) a produkce to tak má. Neměnil jsem to.

E2E na tomto stroji potřebují `PLAYWRIGHT_CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`. Chromium od Playwright není stažený.

Výsledky: `npm run lint` 0 chyb (2 stará varování). `twoVariants.int` 15 prošlo. E2E `catalogue`, `consent`, `offlineConversions` proti `next start`: 60 prošlo, 0 selhalo.

### Schválené texty (30. 11. odpoledne)

Zdroj: `texty-navrh.json` (67 hodnot). Každá stará hodnota souhlasila. Diff mění jen tyto hodnoty.

| Soubor | Hodnot |
|---|---|
| `seed-assets/copy/two-variants/cs.json` | 16 |
| `seed-assets/copy/two-variants/en.json` | 25 |
| `catalogue/content/cs.json` | 9 |
| `catalogue/content/en.json` | 16 |
| `src/i18n/messages/en.json` | 1 |

Anglické položky menu jsou nyní „Small batches“ a „Conveyor lines“. Testy `twoVariants.int` a `catalogue.e2e` jsou upravené.

Místní databáze měla starší verzi textů z předchozího seedu. Seed proto hlásil `missing (6)` a nic nezapsal. Jednorázový skript (není v repu) vrátil 6 nahrazených textů na produkční znění. Odstranil staré připojené odstavce (Detekce vad, Ochrana osobních údajů) a přepsal 2 anglické popisky menu. Seed nepřepíše vyplněný popisek. Potom `seed:two-variants` prošel a `--dry-run` hlásí `changed (0)`, `missing (0)`. Produkce seed #69 ještě nemá, tam tento krok není potřeba.

Katalog PDF (opraveno, viz další oddíl): `catalogue:build` selže pro cs i en. Strana 4 (Parametry) přeteče o 8 px. Vysvětlení u řádku „Internet“ má nyní dva řádky místo jednoho. Na náhledu se nic neořízne, ale kontrola sestavení PDF nevytvoří. Texty jsem neměnil. Náhledy bez kontroly: `texty-diag-robopipe-catalogue-*` ve výstupní složce. Rozhodnutí (kratší text nebo menší mezery) je na Filipovi.

Výsledky: `npm run lint` 0 chyb (2 stará varování). Int `twoVariants` 15, `catalogue` 7, `catalogueRequest` 21: 43 prošlo. E2E `catalogue`, `consent`, `offlineConversions` proti `next start`: 60 prošlo, 0 selhalo. Hlavička en na 1280 px: jeden řádek, mezi logem a první položkou 101 px. Snímky `texty-*-1280.png`.

### Ceny v eurech, kontakt a oprava strany 4 (30. 11. odpoledne)

Rozhodli Filip a Arthur.

| Změna | Soubory |
|---|---|
| Vysvětlení u řádku „Internet“ má znovu krátký text. Strana 4 se vejde. Mezery a kontrola přetečení jsou beze změny. | `catalogue/content/{cs,en}.json` |
| Anglické texty mají cenu za fotku v eurech: €0.006 za fotku, v tarifu Pro vyhodnocení za €200 měsíčně. České texty zůstávají v Kč. | `seed-assets/copy/two-variants/en.json` (`photoPrices`, `replacements[2]`, `faqUpdates[6]`), `catalogue/content/en.json` |
| Anglický katalog: příklady €450 a €690, nová poznámka pod ceníkem. `pricesAtWriting.locale` je nyní `en`, ceny se tedy porovnají s anglickým Ceníkem. Kód to už uměl. | `catalogue/content/en.json` |
| Katalog, strana 6: kontaktní osoba Jan Jelínek. E-mail a telefon jdou z nastavení webu jako dříve. | `catalogue/content/{cs,en}.json` |
| Testy: ceny podle jazyka, nový test „cs v Kč, en v €“. | `tests/int/catalogue.int.spec.ts`, `tests/int/twoVariants.int.spec.ts`, `tests/e2e/catalogue.e2e.spec.ts` |

Anglická cena za fotku je v administraci v bloku Pricing table na stránce `pricing` (en), pole `photoPrice` u tarifů Standard a Pro. Seed ji zapíše z `photoPrices`. `catalogue:build` ji porovná s `pricesAtWriting`.

Místní databáze měla anglický text Kusové výroby s cenou v CZK. Seed nahrazuje jen produkční znění, proto hlásil `missing (1)`. Jednorázový SQL příkaz (není v repu) vrátil tento text na produkční znění. Potom seed prošel a `--dry-run` hlásí `changed (0)`, `missing (0)`.

Výsledky: `npm run lint` 0 chyb (2 stará varování). Int `twoVariants` 16, `catalogue` 7, `catalogueRequest` 21: 44 prošlo. E2E `catalogue`, `consent`, `offlineConversions` proti `next start`: 60 prošlo. `catalogue:build` s kontrolou: cs i en 6 stran. Žádná anglická stránka v sitemap místního webu neukazuje CZK. Snímky `eur-*.png`, PDF a náhledy `robopipe-catalogue-*` ve výstupní složce.

### Kolo 2: opravy chyb z test-report.md (30. 11. večer)

| Chyba | Změna | Soubory |
|---|---|---|
| S1 | Katalog je znovu sestavený a nahraný do místního webu (media#71 cs, media#72 en). Build zapíše vedle PDF otisk SHA-256 zdrojů katalogu (`*.source-sha256`). Nový e2e test pro každý jazyk ověří dvě věci. Otisk odpovídá aktuálním zdrojům, jinak chybí `catalogue:build`. `/api/catalogue/{locale}` vrací přesně sestavený soubor (SHA-256), jinak chybí `catalogue:upload`. Bez sestaveného katalogu se test přeskočí. | `catalogue/sourceHash.ts`, `catalogue/build.ts`, `tests/e2e/catalogueFresh.e2e.spec.ts` |
| S2 | Čtení IP je beze změny. Druhý limit nezávisí na IP: jedna adresa příjemce (malá písmena) dostane nejvýš 3 katalogy za hodinu. Další požadavek vrátí `rate-limit`, nic neuloží a nic nepošle. Limit je v paměti instance jako limit podle IP. | `src/actions/requestCatalogue.ts`, `tests/int/catalogueRequest.int.spec.ts` |
| D1 | Prohlížeč i server používají jeden vzor e-mailu (`EMAIL_PATTERN`, shodný se vzorem zod). Unit test hlídá shodu se zod. Server pro chybný e-mail vrací `email` a formulář ukáže „Zadejte platný e-mail“. | `src/lib/emailAddress.ts`, `src/actions/requestCatalogue.ts`, `src/components/CatalogueForm.tsx` |
| D2 | Pole novinek je nad tlačítkem odeslat v kartě i v patičce. Tlačítko je pod polem e-mailu, na mobilu přes celou šířku. Text se nezměnil. | `src/components/CatalogueForm.tsx` |
| D3 | V PDF jsou klikací odkazy: e-mail (`mailto:`), telefon (`tel:`), `robopipe.io/cs/kontakt`, `robopipe.io/cs/cenik` (en obdobně) a `robopipe.io` v patičce. Odkazy mají barvu okolního textu. Viditelný text se nezměnil. | `catalogue/template.ts`, `catalogue/print.css` |

Proč druhý limit u S2 a ne jiné čtení IP: zadání chce čtení IP stejné jako u poptávky. Limit podle příjemce chrání cizí schránku i při jakékoli hlavičce. Daň: kdo zná cizí adresu, může jejímu majiteli na hodinu zablokovat katalog. Majitel přitom dostane nejvýš 3 e-maily.

**Pravidlo pro S1:** po každé změně textů katalogu (`catalogue/content`, `template.ts`, `print.css`, `prices.ts`) nebo údajů v administraci, které katalog používá, spusťte `catalogue:build` a potom `catalogue:upload`. Na produkci s `--remote`. Test `catalogueFresh` zachytí změnu souborů katalogu bez buildu a build bez uploadu. Změnu údajů v administraci nezachytí.

Výsledky: `npm run lint` 0 chyb (2 stará varování). Int `catalogue`, `catalogueRequest`, `twoVariants`: 49 prošlo. E2E `catalogue`, `catalogueTester`, `catalogueFresh`, `consent`, `offlineConversions` proti `next start`: 68 prošlo, 0 selhalo. `catalogue:build` s kontrolou přetečení: cs i en 6 stran. Anglické PDF má eura a Jana Jelínka. `/api/catalogue/cs` a `/en` vrací soubory se stejným SHA-256 jako sestavené PDF. Po testech `seed:two-variants --dry-run`: `changed (0)`, `missing (0)`. Snímky `kolo2-form-*.png`.

## Odchylky od architektury

| Místo | Architektura | Implementace | Důvod |
|---|---|---|---|
| Patička | Formulář v patičce | Patička ukáže formulář jen na stránce bez formuláře poptávky (`section#contact`). Vykreslí ho klient. | Jedna stránka má jeden formulář. Stávající e2e testy hledají `form button[type="submit"]` a musí projít beze změny. |
| Čtení nastavení katalogu | `findGlobal` s jazykem | `getCatalogueSettings` bez záložního jazyka (`fallbackLocale: false`) | Jinak by anglický návštěvník dostal český PDF a formulář by se ukázal bez anglického PDF. |
| Popisek pole `kind` | „Typ“ | „Type“ | Administrace je anglicky. |
| „Stačí ukázat několik kusů“ | `replacements` na úvodní stránce | Odpověď je v Častých otázkách („Můžeme nové produkty přidávat sami?“), proto `faqUpdates`. Stejné tvrzení v kartě „Nastavíte si sami“ mění `replacements`. | Odpověď na úvodní stránce v produkci není. |
| Časté otázky Kusové výroby | Jen dvě otázky o internetu | Upraveny i dvě otázky s „online model“ a CAD. Tři nové otázky (kam jdou snímky, cena vyhodnocení, přechod) seed vytvoří a přidá na Ceník a Kusovou výrobu. | Kritéria 3, 4, 10 |
| Kusová výroba | Cena | Věta s cenou je v textu stránky | Zadání chce cenu na stránce. Při změně ceny je to druhé místo k úpravě. |
| Ceny v angličtině | – | Cena za fotku je v € (€0.006), stejně jako tarify na webu. Příklady v en katalogu jsou v €, `pricesAtWriting.locale = en`. | Rozhodnutí Filipa a Arthura z 30. 11. |
| Katalog, strana 6 | Kontakt | Jan Jelínek, e-mail a telefon z nastavení webu | Rozhodnutí Filipa a Arthura z 30. 11. |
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
| Export | `/api/google-ads/company-leads.csv` (HTTP Basic). Hodnotu katalogu nastavte v Site settings → Measurement. |
| PDF | `pnpm catalogue:build --base=http://localhost:3069 --locale=all --preview`, potom `pnpm catalogue:upload`. Platí po každé změně textů katalogu. |
| Stránky | `/cs/cenik`, `/en/pricing`, `/cs`, `/en`, `/cs/kamerova-kontrola-kusova-vyroba`, `/llms.txt`, `/api/catalogue/cs` |
| Testy | `pnpm lint`, `pnpm test:int`, `E2E_BASE_URL=http://localhost:3069 pnpm test:e2e tests/e2e/catalogue.e2e.spec.ts --project=chromium --workers=1` |

Místní databáze obsahuje kopii 7 produkčních stránek (Ceník, úvod, Kusová výroba, Pronájem, Kamerová kontrola, Detekce vad, Ochrana osobních údajů) a jejich častých otázek. Kopie vznikla jednorázovým skriptem přes veřejné API (jen čtení). Skript není v repu. Seed tak běžel proti skutečným produkčním textům: `missing (0)`.

## Výsledky

Výsledky po změně zadání (30. 11. odpoledne). Na stroji není `pnpm`. Skripty z `package.json` jsem spustil přes `npm run`.

| Kontrola | Výsledek |
|---|---|
| `npm run lint` | 0 chyb, 2 varování ve starých souborech (`postcss.config.mjs`, `admin.e2e.spec.ts`) |
| `npm run test:int` | 2 běhy: 477 a 475 prošlo z 479. Vždy selže `seoAudit40` (adresa Plynární, známá chyba). Další selhání se mění podle běhu: `homeCommentsEdge`, `landingLeadForm`, `serviceVideo`. Jde o limit 5 s na test při pomalém zápisu stránek. Samostatně a s `--testTimeout=30000` všechny prošly. Tyto soubory změna nemění. |
| Dotčené int testy | `catalogueRequest` 21, `twoVariants` 15, `closedCustomer` 15, `closedValue` 7, `offlineConversions` 36, `offlineConversionsRound2` 14: vše prošlo |
| E2E proti `next start` | `catalogue`, `landingLeadForm`, `leadSource`, `offlineConversions`: 62 prošlo, 0 selhalo, 14 přeskočeno podmínkou v testech |
| `next build` | Prošel |
| `docker build` | Prošel proti čisté databázi jen s migracemi, o jednu migraci pozadu. Build spustil `payload migrate` (nová migrace `20261130_122333_catalogue_conversion`), kompilaci a 56/56 statických stran. Obraz vrátil 200 pro `/cs`, `/en`, `/cs/cenik`, `/en/pricing`, `/llms.txt`. Obraz, databáze pro build a dočasný swap jsou smazané. |
| PDF | Beze změny od předchozího běhu: cs i en 6 stran |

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
| Na Macu chybí `docker buildx`. Dockerfile potřebuje BuildKit. | `docker build` jsem spustil ve VM (`colima ssh`). Hodnoty šly jako BuildKit secrets: prázdná montáž secretu přepíše build arg. |
| Místní databáze má záznam migrace `dev` (push schématu). `payload migrate` se zeptá na ztrátu dat. | Novou migraci jsem na místní databázi spustil přímo v SQL (2× `ADD COLUMN`) a zapsal ji do `payload_migrations`. |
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
| tamtéž | `navItems[].label` (cs „Kusová výroba“, „Pásová výroba“ jsou od Filipa. en „Small batches“, „Conveyor lines“ jsou schválené.) | en |
| `src/i18n/messages/{cs,en}.json` | `catalogue.*` (11 klíčů), `forms.privacyNotice` | cs, en |
| `catalogue/content/{cs,en}.json` | všechny texty. `examples` a `pricesAtWriting` měnit jen spolu. | cs, en |

`replacements[].old` jsou přesné produkční texty z 30. 11. 2026. Neměnit.
