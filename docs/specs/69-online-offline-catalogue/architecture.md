# #69 Dvě varianty kontroly a katalog: architektura

Závazné zadání je `product.md`. Tento dokument určuje, kam patří každá změna. Kód zatím nic nemění.

## Hlavní rozhodnutí

| Téma | Rozhodnutí | Důvod |
|---|---|---|
| Poptávka katalogu | Záznam v kolekci `leads`, nové pole `kind` = `catalogue` | Jedna kolekce poptávek. Žádná nová kolekce ani Form Builder. |
| Serverová akce | Nová `src/actions/requestCatalogue.ts`. Společné části vytáhnout ze `submitLead.ts` do `src/lib` | Žádná zkopírovaná logika ochrany, zdroje a upozornění. |
| Ceny na webu | Pole `photoPrice` u tarifu v bloku `pricingTable` na stránce Ceník | Tarify už mají jeden zdroj (`source: pricingPage`). Pronájem cenu převezme sám. |
| Srovnání variant | Existující blok `planComparison` s novým polem `text` a příznakem `isVariantComparison` | Tabulka už existuje. Příznak čte `/llms.txt` i katalog. |
| Blok „Dvě cesty“ | Existující blok `featureGrid` s novým polem `points` u karty | Karta už má název, text a odkaz. Chybí jen 3 parametry. |
| PDF v administraci | `site-settings.catalogue.file`, lokalizované pole typu upload do `media` | Jeden soubor na jazyk. Filip ho vymění bez nasazení. |
| Odkaz v e-mailu | Stálá adresa `/api/catalogue/{locale}` přesměruje na aktuální soubor | Starý e-mail vede vždy na platný ceník. |
| Sestavení PDF | `catalogue/build.ts`: HTML šablona, Google Chrome přes `playwright-core` | Playwright už je v repu. Chrome 158 je na stroji. Nic placeného. |
| Ceny v PDF | Skript je při sestavení čte z API stránky Ceník | PDF nemá vlastní ceník. Zdroj pravdy zůstává administrace. |
| Texty obsahu | Administrace, do produkce je dá seed `seed:two-variants` z `seed-assets/copy/two-variants/` | Stejný postup jako `seed:seo-geo`. |
| Popisky formulářů | `src/i18n/messages/{cs,en}.json` | Stejně jako popisky formuláře poptávky. |

## Rozpor se zadáním a návrh

| Bod `product.md` | Problém | Návrh |
|---|---|---|
| 5: „Zdroj katalogu je v repu“ a „Ceny jsou obsah v administraci“ | Ceny v repu by byly druhý zdroj pravdy | Texty katalogu v repu. Ceny a tabulku variant skript načte z administrace. Příklady výpočtu hlídá kontrola (krok 9). |
| 3: Časté otázky „Co když nemám internet“ | V produkci už jsou dvě otázky („Funguje kontrola bez internetu?“, „Funguje kontrola na dílně bez připojení k internetu?“) | Upravit odpovědi těchto otázek. Nevytvářet třetí otázku. |
| 5: „Filip ho vymění bez nasazení“ | Nové PDF vznikne jen příkazem v repu | Filip nahraje hotové PDF v administraci. Nové PDF z nových textů sestaví vývojář nebo asistent. |
| 3: Kusová výroba | Dnešní text slibuje „jiný podklad, například podklad…“ (CAD) | Seed tuto větu nahradí. Bez slibu podkladu z CADu. |

## Dotčené soubory

| Soubor | Změna |
|---|---|
| `src/collections/Leads.ts` | Pole `kind`, `newsletterConsent`, `catalogueSentAt`. `name` a `message` povinné jen pro `inquiry`. Sloupec `kind` v seznamu. |
| `src/globals/SiteSettings.ts` | Skupina `catalogue` (tabulka níže) |
| `src/blocks/PricingTable/config.ts`, `Component.tsx` | Pole tarifu `photoPrice`, zobrazit pod `subNote` |
| `src/blocks/PlanComparison/config.ts`, `Component.tsx` | Pole `text` pod nadpisem (`whitespace-pre-line`), příznak `isVariantComparison` |
| `src/blocks/FeatureGrid/config.ts`, `Component.tsx` | Pole karty `points` (pole textů, max 3), seznam pod textem |
| `src/blocks/CatalogueForm/config.ts`, `Component.tsx` (nový) | Blok `catalogueForm`: `heading`, `text`. Zaregistrovat v `src/blocks/index.ts` a `RenderBlocks.tsx` |
| `src/components/CatalogueForm.tsx` (nový) | Klientský formulář. Vzor `LeadForm.tsx` a `NewsletterForm.tsx` |
| `src/components/Footer.tsx` | Formulář v patičce, varianta `compact` |
| `src/components/LeadForm.tsx` | Věta s odkazem na zásady pod tlačítkem. Jinak beze změny. |
| `src/actions/requestCatalogue.ts` (nový) | Kontrakt níže |
| `src/actions/submitLead.ts`, `subscribeNewsletter.ts` | Jen převod na společné funkce. Chování beze změny. |
| `src/lib/rateLimit.ts` (nový) | `createRateLimiter({ windowMs, max })`. Nahradí dvě kopie v akcích |
| `src/lib/leadAttribution.ts` (nový) | `ownHosts` a `attributionForRequest(payload, headers, formData)` ze `submitLead.ts` řádky 66 až 136 |
| `src/lib/leadNotification.ts` (nový) | `sourceLines` a `notifySales(payload, { subject, lines })` |
| `src/lib/newsletterStore.ts` (nový) | `addNewsletterSubscriber(payload, data)` ze `subscribeNewsletter.ts` |
| `src/lib/catalogueEmail.ts` (nový) | Čistá funkce `catalogueEmail({ subject, body, link })` vrací `{ subject, text, html }` |
| `src/lib/googleAds.ts` | `isGoogleAdsLead`: `kind === 'catalogue'` vrací `false`. `LeadForAds` dostane `kind` |
| `src/app/api/catalogue/[locale]/route.ts` (nový) | 302 na URL souboru `site-settings.catalogue.file`, 404 bez souboru, `Cache-Control: no-store` |
| `src/lib/llmsTxt.ts`, `src/app/llms.txt/route.ts` | Oddíl variant z bloku s `isVariantComparison` na stránce Ceník |
| `src/lib/paths.ts` | `PRICING_SLUGS` (`cenik`, `pricing`) vedle `PRIVACY_SLUGS` |
| `src/i18n/messages/{cs,en}.json` | Jmenný prostor `catalogue`, klíč `forms.privacyNotice` |
| `src/migrations/<datum>_two_variants_catalogue.ts` a `.json`, `index.ts` | Jedna migrace |
| `src/payload-types.ts` | `pnpm generate:types` |
| `src/seed/twoVariants.ts`, `applyTwoVariants.ts` (nové), `index.ts` | Obsah do existující databáze a do čistého seedu |
| `catalogue/` (nový) | `build.ts`, `upload.ts`, `template.ts`, `print.css`, `content/{cs,en}.json` |
| `package.json` | `seed:two-variants`, `catalogue:build`, `catalogue:upload` |
| `.gitignore`, `.dockerignore` | `/catalogue/dist/`, `catalogue` |
| `README.md` | Odstavec o seedu a o katalogu |

## Datový model

| Kolekce nebo blok | Pole | Typ | Poznámka |
|---|---|---|---|
| `leads` | `kind` | select `inquiry` / `catalogue`, výchozí `inquiry`, postranní panel | Popisek „Typ“. Existující řádky dostanou `inquiry`. Kód bere `null` jako `inquiry`. |
| `leads` | `name`, `message` | bez `required`, `validate`: povinné, když `kind !== 'catalogue'` | Migrace odstraní `NOT NULL` |
| `leads` | `newsletterConsent.given` | checkbox, výchozí `false` | Skupina jen pro čtení jako `attribution` |
| `leads` | `newsletterConsent.givenAt` | date | Čas souhlasu. Prázdné bez souhlasu. |
| `leads` | `newsletterConsent.text` | textarea | Přesné znění, které návštěvník viděl |
| `leads` | `catalogueSentAt` | date, jen pro čtení | Prázdné = e-mail s katalogem neodešel |
| `site-settings` | `catalogue.file` | upload `media`, `localized` | PDF pro daný jazyk |
| `site-settings` | `catalogue.emailSubject` | text, `localized` | Předmět e-mailu návštěvníkovi |
| `site-settings` | `catalogue.emailBody` | textarea, `localized` | Text e-mailu se značkou `{link}` |
| `site-settings` | `catalogue.newsletterConsentText` | textarea, `localized` | Popisek zaškrtávacího pole a uložené znění |
| `pricingTable.tiers` | `photoPrice` | text, `localized` | Cena kontroly z jedné fotky |
| `planComparison` | `text` | textarea, `localized` | Pravidlo výběru, 3 řádky |
| `planComparison` | `isVariantComparison` | checkbox | Nejvýš jeden blok na stránce Ceník |
| `featureGrid.features` | `points` | array `{ text }`, `localized`, `maxRows: 3` | Parametry karty |
| blok `catalogueForm` | `heading`, `text` | text, textarea, `localized` | Nový blok |

Migrace: `pnpm payload migrate:create two_variants_catalogue`. Vznikne včetně tabulek verzí `_pages_v_*`. Změny jsou jen přidání a uvolnění `NOT NULL`. Starý běžící kontejner s novým schématem funguje. To je nutné, protože Docker build spustí `payload migrate` na produkční databázi před přepnutím.

## Kontrakt serverové akce

`requestCatalogue(prev: CatalogueFormState, formData: FormData): Promise<CatalogueFormState>`

| Vstup (FormData) | Pravidlo |
|---|---|
| `email` | `z.string().trim().email().max(320)` |
| `newsletter` | `'on'` nebo chybí |
| `locale` | `cs` / `en` |
| `sourcePage` | max 500 |
| `website` | past na roboty, prázdná |
| utm a referrer | doplní `appendPageSource`, čte `sourceFromForm` jako dnes |

`CatalogueFormState = { status: 'idle' | 'success' | 'error', error?: 'validation' | 'rate-limit' | 'server' }`. Bez `adsUserData`.

| Krok | Chování |
|---|---|
| 1 | Neplatný vstup: vyplněná past vrací `success`, jinak `validation`. Nic se neuloží ani neodešle. |
| 2 | Limit 5 za hodinu na IP, vlastní instance `createRateLimiter`. Překročení vrací `rate-limit`. |
| 3 | `findGlobal('site-settings', { locale, depth: 1 })` |
| 4 | Souhlas: zaškrtnuto = `{ given: true, givenAt: now, text: settings.catalogue.newsletterConsentText }`. Znění bere server, ne klient. Jinak `{ given: false }`. |
| 5 | `attributionForRequest` (souhlasy cookies, kliknutí, zdroj #61) |
| 6 | `createLeadWithAttribution(payload, { kind: 'catalogue', email, locale, sourcePage, newsletterConsent }, attribution)` |
| 7 | Zaškrtnuto: `addNewsletterSubscriber` (duplicitní e-mail přeskočí). Chyba jen do logu. |
| 8 | Je PDF pro jazyk: `payload.sendEmail({ to: email, replyTo: settings.contactEmail, ...catalogueEmail(...) })`, potom `update` pole `catalogueSentAt`. Chyba jen do logu. |
| 9 | `notifySales`: předmět `New catalogue request: {email}`, řádky typ, jazyk, stránka, novinky ano/ne, zdroj. Bez PDF nebo po chybě e-mailu řádek `Catalogue email NOT sent`. |
| 10 | Vrací `success`. Chyba uložení vrací `server`. |

Odkaz v e-mailu: `absoluteUrl('/api/catalogue/' + locale)`. Chybí-li `{link}` v textu, funkce odkaz připojí na konec. HTML verze vznikne z textu (escapování, odstavce, odkaz). Odesílatel zůstává `web@robopipe.io` z `payload.config.ts`.

## Tok dat formuláře

| Krok | Místo |
|---|---|
| Blok nebo patička předá `consentText` z `settings.catalogue.newsletterConsentText` | `CatalogueForm/Component.tsx`, `Footer.tsx` |
| Formulář se nevykreslí, když `settings.catalogue.file` pro jazyk chybí | stejné komponenty |
| Klient: skrytá pole `locale`, `sourcePage`, `website`, `appendPageSource`, kontrola e-mailu | `CatalogueForm.tsx` |
| Úspěch: `trackEvent('catalogue_request', { form_location })`. Ne `generate_lead`. | `CatalogueForm.tsx` |
| `id` polí přes `useId`, protože na Ceníku jsou dva formuláře (blok a patička) | `CatalogueForm.tsx` |

## Kde leží který text

| Text | Místo | Změna bez nasazení |
|---|---|---|
| Srovnávací tabulka, pravidlo výběru | Ceník, blok `planComparison` (`heading`, `text`, `columns`, `groups`) | Ano |
| Cena za fotku | Ceník, `pricingTable.tiers[].photoPrice` | Ano |
| Karty „Dvě cesty“ | Úvodní stránka, `featureGrid` (`heading`, `features[].title`, `text`, `points`, `link`) | Ano |
| Nadpis a text formuláře na Ceníku | blok `catalogueForm` | Ano |
| Znění souhlasu, e-mail návštěvníkovi | `site-settings.catalogue` | Ano |
| Opravy stránek, Časté otázky, Ochrana osobních údajů | Stránky a `faqs` v administraci | Ano |
| Popisky, tlačítko, chyby, úspěch formuláře, věta o zásadách | `src/i18n/messages/{cs,en}.json`, `catalogue.*`, `forms.privacyNotice` | Ne |
| Nadpis oddílu v `/llms.txt` | `src/lib/llmsTxt.ts` (řádky tabulky jsou z administrace) | Ne |
| Texty katalogu | `catalogue/content/{cs,en}.json` | Ne, nové PDF příkazem |

Gemini píše do těchto souborů. Seed je čte, kód ne:

| Soubor | Obsah |
|---|---|
| `seed-assets/copy/two-variants/cs.json`, `en.json` | `comparison`, `photoPrices`, `twoPaths`, `catalogueForm`, `catalogueSettings`, `replacements`, `appends`, `faqUpdates`, `privacy` |
| `catalogue/content/cs.json`, `en.json` | Texty 6 stran, `examples`, `pricesAtWriting` |
| `src/i18n/messages/{cs,en}.json` | Popisky formuláře |

`replacements` jsou páry `{ slug, old, new }`. `old` je celý řetězec pole nebo celý text uzlu Lexical. Nenalezený `old` ukončí skript kódem 2 bez zápisu, jako `seed:cookie-policy`. `appends` přidá odstavec Markdown (`mdToLexical`) na konec prvního bloku `content`. Opakovaný běh nic nezmění.

## Dotčené stránky (produkce, cs / en)

| Stránka | id | Změna |
|---|---|---|
| `cenik` / `pricing` | 2 | Nový `planComparison` za `hero`, za ním `catalogueForm`, `photoPrice` u Standard a Pro |
| `home` | 5 | `featureGrid` „Dvě cesty“. Štítek „funguje i offline“ (blok statistik) a odpověď „stačí ukázat několik kusů“ přes `replacements` |
| `kamerova-kontrola-kusova-vyroba` / `camera-quality-control-small-batch-production` | 22 | `replacements` v bloku `content` a v Častých otázkách |
| `kamerova-kontrola-kvality-na-pronajem` / `subscription-ai-camera-quality-inspection` | 15 | `replacements`: „snímky neopouštějí závod“ jen pro kontrolu v taktu linky |
| `detekce-vad-na-vyrobni-lince` / `defect-detection`, `kamerova-kontrola-kvality` / `camera-quality-inspection` | 8, 7 | `appends`: jedna věta s odkazem |
| `ochrana-osobnich-udaju` / `privacy-policy` | 4 | `appends`: katalog, Resend, zpracování snímků v cloudu Google |

## Katalog PDF

| Část | Řešení |
|---|---|
| Zdroj | `catalogue/template.ts`: čistá funkce `renderCatalogue(content, facts, tiers, tokens)` vrací HTML |
| Vzhled | Barvy z bloku `@theme` v `src/app/(frontend)/styles.css` (skript ho přečte, nekopírovat). Písma Inter, Barlow, Space Grotesk z Google Fonts. Logo `public/logo.svg`. |
| Ceny a fakta | `GET {base}/api/pages?where[slug][equals]={PRICING_SLUGS[locale]}&locale={locale}&depth=0`. Tarify z `pricingTable`, fakta z `planComparison` s `isVariantComparison`. |
| Příklady výpočtu | V `content` s čísly. `pricesAtWriting` drží ceny, ze kterých autor počítal. Rozdíl proti API ukončí sestavení s výzvou „přepište příklady“. |
| Příkaz | `pnpm catalogue:build --base=https://robopipe.io --locale=all`. Před nasazením `--base=http://localhost:3000`. |
| Vykreslení | `chromium.launch({ channel: 'chrome' })`, `page.setContent`, `page.pdf({ format: 'A4', printBackground: true })`. Bez stahování prohlížeče. Paměť do 1 GB. |
| Limit 6 stran | Každá strana je `section.page` s pevnou výškou A4. Před tiskem skript ověří počet sekcí ≤ 6 a že žádná nepřetéká (`scrollHeight > clientHeight`). Jinak konec s chybou. |
| Výstup | `catalogue/dist/robopipe-catalogue-{cs,en}.pdf` (v `.gitignore`) |
| Nahrání | `pnpm catalogue:upload --remote=https://robopipe.io`: `createRemoteClient` (`SEED_REMOTE_EMAIL`, `SEED_REMOTE_PASSWORD`), `create` v `media` se souborem, potom `updateGlobal('site-settings', { catalogue: { file } }, locale)`. Funguje i ruční nahrání v administraci. |
| Starý soubor | Zůstane v Media. Odkazy jdou přes `/api/catalogue/{locale}`, ukážou nový. |

Ověřeno 30. 11. 2026: `@playwright/test` 1.58.2 v `devDependencies`, Google Chrome 158 v `/Applications`. Mezipaměť Playwright má jen WebKit, proto `channel: 'chrome'`. Záloha: `pnpm exec playwright install chromium` (zdarma). `pdfinfo`, `qpdf` ani `gs` na stroji nejsou. Proto kontrola stran v prohlížeči.

## Docker obraz

| Kontrola | Proč |
|---|---|
| Žádný soubor v `src/` neimportuje ani nečte `seed-assets/`, `catalogue/`, `docs/` za běhu ani při `next build` | `.dockerignore` je vylučuje. Tak selhalo nasazení před `d180367`. |
| Seed čte JSON přes `fs` v době běhu skriptu, ne přes `import` | `tsconfig` zahrnuje `**/*.ts`, statický import chybějícího JSON rozbije kontrolu typů v obrazu |
| Přidat `catalogue` do `.dockerignore` | Skript a PDF do obrazu nepatří |
| Migrace je v `src/migrations/index.ts` | Build spouští `pnpm payload migrate` před `pnpm build` |
| Prerender Ceníku a úvodní stránky čte nové sloupce | Migrace musí proběhnout před buildem, to Dockerfile dělá |
| Nové texty jsou v `src/i18n/messages` | Ty v kontextu jsou |
| `docker build` lokálně se secret `DATABASE_URL` na místní databázi | Akceptační kritérium 11 |

## Okrajové případy

| Případ | Chování |
|---|---|
| PDF pro jazyk chybí | Formulář se neukáže. Při souběhu: záznam uložen, obchod dostane `Catalogue email NOT sent`, návštěvník vidí úspěch. |
| Resend selže nebo chybí `RESEND_API_KEY` | Záznam zůstane, `catalogueSentAt` prázdné, obchod je upozorněn. Lokálně Payload e-mail jen vypíše. |
| Stejný e-mail podruhé | Nový záznam. Limit brání zahlcení. |
| Filip změní znění souhlasu mezi zobrazením a odesláním | Uloží se znění z odeslání. Riziko přijato. |
| Záznam `catalogue` se souhlasem s marketingem a firemním e-mailem | Do exportu Google Ads nejde (`isGoogleAdsLead`) |
| `isTestLead` bez jména | Volat s `name ?? ''` |
| Dva bloky `isVariantComparison` | `/llms.txt` a katalog vezmou první, seed nastaví jen jeden |
| `/api/catalogue/xx` | Neznámý jazyk vrací 404 |

## Rizika

| Riziko | Opatření |
|---|---|
| Úprava `submitLead.ts` rozbije poptávku | Jen přesun kódu. Spustit `landingLeadForm`, `leadSource`, `offlineConversions*` testy beze změny |
| `replacements` nenajdou text, protože Filip stránku upravil | Kód 2 a výpis, oprava v administraci |
| Doručitelnost e-mailu z `web@robopipe.io` mimo firmu | Ověřit doménu v Resend a poslat test na Gmail a Seznam |
| PDF je veřejné i bez formuláře | Přijato, formulář je měkká brána |
| Text Lexical rozdělený formátováním | Celý odstavec nahradit přes `appends` a ručně smazat starý, zapsat do výstupu skriptu |

## Co se nemění

Chování formuláře poptávky, `generate_lead`, export Google Ads pro poptávky, měření zdroje (#61), hlavní tlačítko demo, kolekce `newsletter-subscribers` (jen sdílená funkce), Media, `payload.config.ts`, Dockerfile.

## Plán pro vývojáře

1. Vytáhnout `createRateLimiter`, `attributionForRequest`, `notifySales`, `addNewsletterSubscriber`. Spustit stávající testy.
2. Změnit `Leads`, `SiteSettings`, bloky, přidat `catalogueForm`. Spustit `migrate:create`, `migrate`, `generate:types`, `generate:importmap`.
3. Upravit `isGoogleAdsLead`. Přidat test, že `catalogue` nejde do exportu.
4. Napsat `requestCatalogue` a `catalogueEmail`. Testy int pro kritéria 5, 6, 7.
5. Napsat `CatalogueForm.tsx`, blok, patičku, větu o zásadách v `LeadForm`.
6. Přidat `/api/catalogue/[locale]` a oddíl v `/llms.txt` s testy.
7. Napsat `seed:two-variants` s `--dry-run`, `--remote`, čtením JSON přes `fs`. Zapojit do `pnpm seed`.
8. Vyplnit `seed-assets/copy/two-variants/*.json` a `messages` texty ze `product.md`. Konečné texty doplní hlavní session.
9. Napsat `catalogue/` a `catalogue:build`, sestavit cs a en proti místní databázi.
10. E2E: Ceník a úvodní stránka cs, en, mobil. Formulář na Ceníku a v patičce.
11. Spustit `pnpm lint`, `pnpm test`, `pnpm build`, `docker build`.
12. Po nasazení spustit `seed:two-variants --remote` a `catalogue:upload --remote`. Až po souhlasu Filipa a Lukáše.

## Otevřené otázky pro Filipa

| Otázka | Doporučení |
|---|---|
| Má poptávka katalogu jít do Google Ads jako konverze? | Ne. Vlastní událost GA4 `catalogue_request`, konverzi lze přidat později. |
| Zapsat zaškrtnuté novinky i do `newsletter-subscribers`? | Ano. Jeden seznam pro rozesílku, doklad souhlasu u záznamu v `leads`. |
| Kam vedou karty „Dvě cesty“? | Z jedné fotky na Kusovou výrobu (22). V taktu linky na Kamerovou kontrolu kvality (7). |
| Smí být PDF dostupné přes odkaz bez formuláře? | Ano |
