# #69 Dvě varianty kontroly a katalog: zpráva testera

Datum: 30. 11. 2026. Větev `feat/69-online-offline-catalogue`, testovaný commit `54ffe8a`. Prostředí: místní web `http://localhost:3069` (`next start`), databáze `robopipe-web-69-db`. Žádný zásah do produkce. Žádný e-mail neodešel: místně chybí `RESEND_API_KEY`, Payload e-mail jen zapíše do logu. Testovací záznamy mají adresu `@koala42.com` a testy je po sobě smažou.

## Souhrn

| | Počet |
|---|---|
| Kritéria prošla | 10 z 11 (kritérium 11 s výhradou) |
| Kritéria neprošla | 1 (kritérium 9 pro PDF na místním webu) |
| Chyby blokující | 0 |
| Chyby střední | 2 |
| Chyby drobné | 6 |

## Akceptační kritéria

| # | Kritérium | Výsledek | Důkaz |
|---|---|---|---|
| 1 | Ceník cs, en: tabulka, pravidlo, cena za fotku u Standard a Pro | Prošlo | Text `/cs/cenik` a `/en/pricing` (curl). Tabulka 6 řádků podle faktů, pravidlo ve 3 řádcích. Standard „0,15 Kč za každou fotku od první“ / „€0.006 per photo from the first one“. Pro „5 000 Kč … (asi 33 000 fotek)“ / „€200 … (about 33,000 photos)“. E2E `criterion 1` cs, en prošlo. |
| 2 | Úvod cs, en: „Dvě cesty“, karty vedou správně | Prošlo | E2E `criterion 2` cs, en. Hlavní věty přesně podle zadání. Štítek „v taktu linky i offline“ / „Line-Speed works offline“. Poznámka: `pnpm test:int` přepíše místní úvodní stránku. Po něm je nutný `seed:two-variants` (zapsal jsem ho, potom `--dry-run`: `changed (0)`, `missing (0)`). |
| 3 | „do 5 sekund“, bez 10 sekund, žádný slib, že snímky z jedné fotky zůstanou v závodě | Prošlo | Prohledáno všech 24 en a všech cs adres ze `sitemap.xml` a 4 PDF. Žádné „až 5 sekund“, „10 sekund“, „up to 5 seconds“. Věty o závodu platí jen pro kontrolu v taktu linky. |
| 4 | Žádné „online model“ a „offline model“ jako názvy variant | Prošlo s poznámkou | Na stránkách variant, v Ceníku, na úvodu, v `/llms.txt` a v PDF nic. Stránky automatické anotace mají „offline model“ v jiném významu (chyba D5). |
| 5 | Platný e-mail uloží záznam „katalog“ a pošle e-mail s odkazem na PDF v jazyce | Prošlo | Int `catalogueRequest` (criterion 5 cs, en), e2e `criteria 5 and 6`. Log serveru: e-mail „Katalog a ceník Robopipe“ návštěvníkovi a „New catalogue request“ obchodu. `/api/catalogue/cs` a `/en`: 302, `no-store`, PDF 200. `/api/catalogue/xx` a `/CS`: 404. Obsah PDF na místním webu je ale starý (chyba S1). |
| 6 | Bez zaškrtnutí „ne“, se zaškrtnutím čas a znění | Prošlo | Int `criterion 6` (2 testy), e2e `criteria 5 and 6` (cs bez souhlasu) a `criterion 6` (en, patička, 390 px, `givenAt` a text „I want to receive news“). |
| 7 | Neplatný e-mail, past na roboty, limit nic neuloží a nepošlou | Prošlo | Int `criterion 7` (3 testy), e2e `criterion 7`. Nové e2e: prázdné pole ukáže chybu, past na roboty ukáže úspěch a nic neuloží, dvojklik uloží 1 záznam. Chyby D1 a S2 se týkají hlášky a obejití limitu. |
| 8 | Poptávka beze změny, odkaz na zásady, měření zůstává | Prošlo | Diff `LeadForm.tsx` přidává jen větu s odkazem. `submitLead.ts` je jen přesun kódu (stejný limit 5 za hodinu, stejný klíč IP, stejné upozornění). E2E `landingLeadForm` + `leadSource`: 24 prošlo, 14 přeskočeno podmínkou v testech. E2E `consent` + `offlineConversions` prošly. |
| 9 | Katalog cs, en nejvýš 6 stran, čísla podle zadání | Neprošlo pro PDF na místním webu, prošlo pro sestavené PDF | Sestavené PDF ve výstupní složce: 6 stran, žádný text mimo stranu (PyMuPDF), čísla správně. PDF, které místní web vrací a posílá e-mailem, je starší a anglické má ceny v CZK (chyba S1). |
| 10 | `/llms.txt`, Časté otázky, Ochrana osobních údajů | Prošlo | `/llms.txt` má oddíl „Dvě varianty kontroly / Two inspection variants“ s tabulkou a pravidlem v cs i en. Časté otázky: internet (Kusová výroba, Kamerová kontrola kvality), kam jdou snímky, kolik stojí vyhodnocení (Ceník), jak přejít (Ceník, Kusová výroba). Zásady cs, en: odstavec „Katalog a ceník“ a věta o cloudu Google. |
| 11 | Testy, lint, `next build`, Docker, mobil | Prošlo s výhradou | Lint 0 chyb. Docker obraz se sestavil a odpovídá. Mobil bez vodorovného posunu. Int: kromě známého `seoAudit40` selhávají náhodně jiné staré testy (viz Testy). Nové e2e zachytilo chybu D1. |

## Ověření výpočtů

Spočítal jsem nezávisle.

| Hodnota | cs | en | Web | PDF (sestavené) | Časté otázky | `pricesAtWriting` |
|---|---|---|---|---|---|---|
| Fotka | 0,15 Kč | €0.006 | souhlasí | souhlasí | souhlasí | souhlasí |
| Pro v ceně | 5 000 Kč = 33 333 fotek, „asi 33 000“ | €200 / €0.006 = 33 333, „about 33,000“ | souhlasí | souhlasí | souhlasí | souhlasí |
| Příklad 1 | 9 900 + 10 000 × 0,15 = 11 400 Kč | 390 + 10 000 × 0,006 = €450 | – | souhlasí | – | – |
| Příklad 2 | 14 900 + (7 500 − 5 000) = 17 400 Kč | 590 + (300 − 200) = €690 | – | souhlasí | – | – |
| Tarify | 9 900 Kč, 14 900 Kč, Individuálně | €390, €590, Custom | souhlasí | souhlasí | – | souhlasí |

Kurz 25 Kč/€ dává 0,15 Kč = €0.006 a 5 000 Kč = €200. Anglický text kursové výroby, Ceníku a Častých otázek neobsahuje Kč ani CZK. Český text neobsahuje €. Kontrola: všechny adresy ze `sitemap.xml`. Jediné místo s CZK v angličtině je PDF na místním webu (chyba S1).

## Fakta proti product.md

| Fakt | Výsledek |
|---|---|
| Do 5 sekund, do 50 ms | Souhlasí na webu, v kartách, v tabulce, v `/llms.txt` a v PDF |
| Internet nutný / není nutný | Souhlasí |
| Kam jdou snímky | „cloud Google“ bez země a doby uložení. Zásady uvádějí Frankfurt jen pro web, ne pro snímky. |
| Stejná kamera a tarif | Souhlasí („Stejné pro obě“) |
| Zakázané sliby | Přesnost variant, cena přechodu a CAD jako nový slib nejsou v textech #69. „Jak přejít“ nemá cenu. Vyhazovač se zmiňuje jen na stránkách kontroly na lince a v tarifu Pro, ne u kontroly z jedné fotky. |

## Katalog PDF

| Kontrola | cs | en |
|---|---|---|
| Strany (výstupní složka) | 6 | 6 |
| Text mimo stranu | žádný | žádný |
| Jazyk | čeština | angličtina (jediná diakritika: jméno Jan Jelínek) |
| Kontakt | Jan Jelínek, jan.jelinek@robopipe.io, +420 728 488 116 | totéž |
| Odkazy | žádný klikací odkaz (D3) | žádný klikací odkaz (D3) |
| PDF z `/api/catalogue/{cs,en}` | 6 stran, starší texty, bez jména Jan Jelínek | 6 stran, ceny v CZK, bez jména Jan Jelínek (S1) |

Náhled všech stran: `test-pdf-sheet-cs.png`, `test-pdf-sheet-en.png` ve výstupní složce.

## Vzhled

Snímky jsou ve `/Users/m1/.openclaw/workspace/output/robopipe-web-69/` s předponou `test-`. Měření skriptem (rámečky odkazů).

| Šířka | cs | en |
|---|---|---|
| 390, 1024, 1279 | Mobilní menu: 7 položek, Přihlášení, Domluvit demo. Bez vodorovného posunu. | Totéž |
| 1280, 1440 | 7 položek na jednom řádku (vše `top` 16 px), bez překryvu, mezi logem a první položkou 92 px | Totéž, 101 px |

Na 390 px bez vodorovného posunu: Ceník cs, en, Kusová výroba cs, en, Kamerová kontrola kvality cs, en, Pronájem cs, en, úvod cs, en. Tabulka srovnání na Ceníku má `min-width` 640 px a posouvá se uvnitř svého rámečku. Stránka se neposouvá.

## Chyby

### S1 (střední): místní web vrací a posílá staré PDF, anglické má ceny v korunách

Reprodukce:

1. Spusťte `curl -L -o en.pdf http://localhost:3069/api/catalogue/en`.
2. Přečtěte text strany 5.

Výsledek: „One-Photo Inspection: CZK 0.15 per photo“, „Total CZK 11,400 per month“. Strana 6 nemá jméno Jan Jelínek. České PDF má starší texty (například „Co potřebuje na začátku“). Soubory v Media mají čas 11:06 UTC. Sestavené PDF ve výstupní složce mají čas 13:36 UTC a jsou správné.

Dopad: formulář na místní verzi posílá odkaz na starý katalog. Filip a Lukáš schvalují místní verzi. Na produkci stejné riziko nastane, když se po změně textů nespustí `catalogue:upload`. E2E `criterion 5` kontroluje jen typ `application/pdf`, ne obsah. Automatický test obsahu PDF jsem nepřidal: v repu není knihovna pro čtení textu PDF.

Oprava: `pnpm catalogue:build --base=http://localhost:3069 --locale=all`, potom `pnpm catalogue:upload`.

### S2 (střední, nelze ověřit bez produkce): limit formuláře obejde hlavička `X-Forwarded-For`

`clientIp` bere první hodnotu z `X-Forwarded-For`. Klient ji může poslat sám. Místně to platí: e2e testy obcházejí limit právě touto hlavičkou (`uniqueIp`). Stejný mechanismus má poptávka od dřívějška. U katalogu je dopad větší: každý požadavek pošle e-mail z `web@robopipe.io` na libovolnou adresu. Útočník tak může zaplavit cizí schránku a poškodit pověst domény. Zda produkční proxy hlavičku přepíše, jsem neověřil (zákaz sahat na produkci).

Důkaz místně: e2e `catalogue` a `catalogueTester` odeslaly v jedné hodině více než 5 formulářů, každý s jinou hlavičkou `x-forwarded-for`. Všechny se uložily.

### D1 (drobná): e-mail s jednopísmennou doménou dá obecnou chybu

Reprodukce:

1. Otevřete `/cs/cenik`.
2. Zadejte `jan@firma.c` do formuláře katalogu.
3. Klikněte na „Poslat katalog“.

Výsledek: „Odeslání se nezdařilo. Zkuste to prosím znovu.“ Očekáváno: „Zadejte platný e-mail“. Klientská kontrola (`EMAIL_PATTERN`) adresu pustí, server (zod) ji odmítne jako `validation`, formulář ukáže obecnou chybu. Záznam se neuloží, kritérium 7 tedy platí. Test: `tests/e2e/catalogueTester.e2e.spec.ts`, „an email the client accepts but the server rejects shows the email error“ (selhává).

### D2 (drobná): zaškrtávací pole novinek je pod tlačítkem odeslat

Ve formuláři na Ceníku je pole „Chci dostávat novinky“ pod tlačítkem „Poslat katalog“ (`test-390-form-cs-card.png`). Návštěvník ho může přehlédnout nebo zaškrtnout až po odeslání.

### D3 (drobná): PDF nemá klikací odkazy

E-mail, `robopipe.io/cs/kontakt` a `robopipe.io/cs/cenik` jsou v PDF jen text. PyMuPDF nenašel na žádné straně odkaz.

### D4 (drobná): reference v PDF mají dlouhé pomlčky

Strana 6 obou PDF má „—“ ve výňatcích případových studií z administrace. Product.md (bod 6) chce texty bez dlouhých pomlček. Implementace to uvádí jako známé omezení.

### D5 (drobná): „offline model“ na stránce automatické anotace

`/en/auto-annotation` a `/cs/automaticka-anotace` mají v textu a v Častých otázkách „offline model“ ve významu modelu pro anotaci. Nejde o název varianty, ale čtenář si ho může splést s kontrolou v taktu linky. Text je z produkce, #69 ho nemění.

### D6 (drobná): odpovědi o ceně nezmiňují poplatek za fotku

- Kusová výroba, otázka „Kolik kontrolní stanice s kamerou stojí?“ uvádí jen tarify. Stránka přitom nabízí kontrolu z jedné fotky s poplatkem za fotku.
- Ceník, odpověď „Placené tarify mají jednu měsíční cenu za kameru“ už neplatí úplně.

## Další poznatky (nejsou chyby)

- Každé vyžádání katalogu dá v exportu Google Ads novou konverzi s hodnotou, i pro stejný e-mail. Zadání to připouští („Stejný e-mail podruhé: nový záznam“). Hodnota konverzí může růst opakovaným stažením.
- `seed:two-variants --dry-run` hlásí jako „changed“ i stránky, které ostrý běh přeskočí kvůli chybějícímu textu. Výpis tak může působit, že se zapíše víc.

## Testy

| Kontrola | Výsledek |
|---|---|
| `npm run lint` | 0 chyb, 2 stará varování |
| `npm run test:int`, běh 1 (místní databáze) | 478 prošlo, 2 selhaly: `seoAudit40` (známé), `homeCommentsEdge` („adds a missing memberships block“). Samostatně prošel 6/6. |
| `npm run test:int`, běh 2 (čistá databáze ze seedu větve, souběžně s Docker buildem) | 477 prošlo, 3 selhaly: `seoAudit40`, `caseStudiesListing` a `landingLeadForm` (limit 5 s). Samostatně: `landingLeadForm` 3× 11/11, `caseStudiesListing` prošel. |
| `test:int` na `master` (čistá databáze) | 435 prošlo, 1 selhal: `seoAudit40` |
| Příčina dalších selhání | Větev nemění tyto testy ani kód, který testují (`git diff` prázdný). Selhání se mění podle běhu a samostatně neselžou. Jde o nestabilní testy (sdílená databáze, limit 5 s), ne o chybu z #69. |
| E2E `catalogue` + `consent` + `offlineConversions` | 60 prošlo, 0 selhalo |
| E2E `landingLeadForm` + `leadSource` | 24 prošlo, 14 přeskočeno podmínkou v testech |
| Nové E2E `catalogueTester` | 5 prošlo, 1 selhal (D1) |
| `docker build` | Prošel. Viz níže. |

Nový soubor `tests/e2e/catalogueTester.e2e.spec.ts`: prázdný e-mail, dvojklik, e-mail s jednopísmennou doménou (D1), e-mail o 300 znacích (uloží se, e-mail odejde), past na roboty, stránky variant na 390 px bez vodorovného posunu.

## Docker obraz

1. Databáze `t69_deploy`: migrace a `pnpm seed` z `origin/master` (`d180367`). Poslední migrace `20261120_085941_lead_source`, tedy stav produkce před #69.
2. `docker buildx build` ve VM Colima se secrets `DATABASE_URL`, `PAYLOAD_SECRET`, `NEXT_PUBLIC_SERVER_URL` a dočasným swapem 4 GB.
3. Build spustil obě nové migrace (`20261130_104219_two_variants_catalogue` 102 ms, `20261130_122333_catalogue_conversion` 8 ms), potom `next build`: 56/56 statických stran.
4. Kontejner z obrazu: `/cs`, `/en`, `/cs/cenik`, `/en/pricing`, `/llms.txt` 200. `/api/catalogue/cs` 404, protože PDF ještě není nahrané (očekávané).
5. Obraz `robopipe-web-69-tester:t69`, kontejner a swap jsem smazal.

## Migrace a seed

| Kontrola | Výsledek |
|---|---|
| Migrace na kopii schématu `master` | Prošla. Starý záznam poptávky dostal `kind = inquiry`, `newsletter_consent_given = false`. |
| Migrace jen přidávají | Ano. Jediná změna existujících sloupců: `leads.name` a `leads.message` bez `NOT NULL`. |
| `seed:two-variants --dry-run` na čisté databázi ze seedu `master` | `changed (25)`, `missing (16)`, kód 2. Neprošlo proti očekávání `missing (0)`. |
| Příčina | Seed `master` nevytvoří stránky Kusová výroba a Pronájem a má jiný text úvodu než produkce. Seed nahrazuje jen produkční znění. Na místní kopii produkčních stránek dá `missing (0)`, `changed (0)`. Shodu s dnešní produkcí jsem neověřil (zákaz sahat na produkci). |
| `pnpm seed` větve na čisté databázi | Prošel (`allowMissing`): 23 změn, 18 chybí. Úvod nedostane blok „Dvě cesty“, protože chybí stránka Kusové výroby. |

## Kroky nasazení podle kódu

1. Sloučit větev. Coolify sestaví obraz. `Dockerfile` spustí `pnpm payload migrate` (2 nové migrace) a `pnpm build`.
2. Nové proměnné prostředí nejsou. Pro odesílání e-mailů musí na produkci být `RESEND_API_KEY` (už je potřeba pro poptávku). Bez něj se záznam uloží, ale e-mail neodejde.
3. Po nasazení spustit `SEED_REMOTE_EMAIL=… SEED_REMOTE_PASSWORD=… pnpm seed:two-variants --remote=https://robopipe.io --dry-run`. Očekávané `missing (0)`. Jinak kód 2 a oprava v administraci.
4. Spustit stejný příkaz bez `--dry-run`. Druhý `--dry-run` musí hlásit `changed (0)`.
5. Spustit `pnpm catalogue:build --base=https://robopipe.io --locale=all`. Build porovná ceny z Ceníku s `pricesAtWriting`. Potřebuje internet (Google Fonts).
6. Spustit `pnpm catalogue:upload --remote=https://robopipe.io`. Do té doby formulář katalogu není vidět a `/api/catalogue/{locale}` vrací 404.
7. V administraci, Site settings → Measurement: vyplnit `catalogueConversionValue`. Seed zapíše jen jméno „Stazeni katalogu“. Bez hodnoty se katalog do exportu Google Ads nedostane.
8. V Google Ads založit konverzní akci se stejným jménem „Stazeni katalogu“. Tento krok jsem neprováděl.
9. Zkontrolovat v administraci kontaktní e-mail v Site settings. PDF ukazuje jméno Jan Jelínek s e-mailem a telefonem z nastavení. Produkční hodnotu jsem neviděl.
10. Poslat zkušební formulář na vlastní adresu a ověřit doručení přes Resend.

## Co jsem neověřil

- Doručení e-mailu přes Resend: místně chybí klíč, e-mail jde jen do logu.
- Chování produkční proxy u `X-Forwarded-For` (S2).
- Shodu produkčních textů s `replacements[].old` a produkční kontaktní e-mail.
- Export Google Ads přes HTTP: místní globál `google-ads-export` nemá uživatele (401). Pravidlo ověřuje int test `company-leads.csv`, který volá skutečnou route s dočasným přihlášením. V obou bězích prošel.
- Měření v prohlížeči se skutečnými ID Google: místně nejsou nastavená. Události ověřují e2e testy přes záznam `gtag`.
