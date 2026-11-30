# Issue #69: test kola 2

Commit `2902ec8` proti `6d47df1` (12 souborů). Místní web `localhost:3069`. 30. 11. 2026.

## Verdikt

**Prošlo.** Všech pět oprav funguje. Novou chybu jsem nenašel. Níže jsou poznatky bez hodnocení (P1 až P5).

## Stav oprav

| Chyba | Stav | Důkaz |
|---|---|---|
| S1 | Opraveno | Viz S1 níže |
| S2 | Opraveno pro stejnou adresu | Viz S2 níže, obejití přes `+tag` a tečky v P1 |
| D1 | Opraveno | Viz D1 níže |
| D2 | Opraveno | Viz D2 níže |
| D3 | Opraveno | Viz D3 níže |

## S1: místní web vrací aktuální PDF

| Kontrola | Výsledek |
|---|---|
| Čerstvý `catalogue:build` proti `localhost:3069` | cs i en 6 stran, bez přetečení |
| PDF z `/api/catalogue/{cs,en}` proti čerstvému buildu | Text všech stran shodný, odkazy shodné. Bajty se liší, protože build není bajtově stejný (P3). |
| Otisk zdrojů čerstvého buildu | Shodný s otiskem v `catalogue/dist` |
| Anglické PDF | € 17×, Kč 0×, CZK 0×, Jan Jelínek ano |
| České PDF | Kč 17×, € 0×, CZK 0×, Jan Jelínek ano |

Pokus s testem `catalogueFresh` (vše vráceno, `git status` čistý, `catalogue/dist` obnoven ze zálohy):

| Změna | Výsledek testu |
|---|---|
| Bez změny | 2 prošly |
| `catalogue/content/en.json`, jeden znak v `title` | en selhal: „catalogue texts changed after the build“ |
| Řádek na konec `catalogue/print.css` | cs i en selhaly |
| Do `dist` jiné PDF (build bez uploadu) | en selhal: „the site serves another PDF than the build“ |
| Po vrácení | 2 prošly |

## S2: limit podle příjemce

Nový test `tests/e2e/catalogueTester2.e2e.spec.ts`. Každý požadavek má jinou hlavičku `X-Forwarded-For`.

| Pokus | Výsledek |
|---|---|
| 3× stejná adresa | 3× úspěch, 3 záznamy, 3 e-maily v logu serveru |
| 4. pokus: `S2.…@KOALA42.COM` (velká písmena) | „Too many attempts“, nic neuloženo, nic neodesláno |
| 4. pokus: `S2.…@Koala42.Com` (smíšená) | „Too many attempts“ |
| 4. pokus: mezery před a za adresou | „Too many attempts“ (server adresu ořízne) |
| Po limitu: `+x` v adrese | Projde, uloží, pošle |
| Po limitu: adresa bez tečky v místní části | Projde, uloží, pošle |
| Po limitu: tečka navíc v místní části | Projde, uloží, pošle |
| Formulář poptávky se stejnou adresou po limitu | Projde, záznam `inquiry` uložen |

Formulář poptávky má vlastní limit (`submitLead.ts`). Limit katalogu na něj podle kódu nesahá. Pokus to potvrdil.

## D1: hraniční e-maily

Formulář karty na `/cs/cenik` a `/en/pricing`, Chrome. Server a prohlížeč mají jeden vzor (`EMAIL_PATTERN`). Unit test hlídá shodu se vzorem zod.

| Vstup | cs | en |
|---|---|---|
| `jan@firma.c` | Zadejte platný e-mail | Please enter a valid email |
| `jiří@firma.cz` | Zadejte platný e-mail | Please enter a valid email |
| `jan @firma.cz` | Zadejte platný e-mail | Please enter a valid email |
| `jan.firma.cz` | Zadejte platný e-mail | Please enter a valid email |
| Diakritika v doméně (`…@firmá.cz`) | Úspěch (P4) | Úspěch (P4) |
| 318 znaků, doména 250 znaků | Úspěch (P5) | Úspěch (P5) |
| 245 znaků, platné části | Úspěch | Úspěch |

Obecná chyba „Odeslání se nezdařilo“ se neukázala v žádném případě. Server pro chybný e-mail vrací `email` (int test `catalogueRequest`, D1). Starý e2e test D1 v `catalogueTester` nyní prochází.

## D2: pole novinek nad tlačítkem

Poloha změřena skriptem (`boundingBox`, y v px), `/cs/cenik` a `/en/pricing`:

| Jazyk, šířka | Karta: e-mail, novinky, tlačítko | Patička: e-mail, novinky, tlačítko |
|---|---|---|
| cs 1280 | 369, 435, 469 | 366, 428, 458 |
| en 1280 | 369, 435, 469 | 366, 428, 458 |
| cs 390 | 357, 423, 457 | 358, 420, 450 |
| en 390 | 357, 423, 457 | 366, 428, 458 |

Na 390 px má tlačítko šířku formuláře (308 a 358 px). Snímky jsem prohlédl: pořadí e-mail, novinky, tlačítko, poznámka o ochraně údajů. Nic se nepřekrývá.

## D3: odkazy v PDF

PyMuPDF, cs i en, 6 stran, žádný text mimo stranu.

| Odkaz | cs | en |
|---|---|---|
| Patička stran 1 až 6 | `https://robopipe.io/` | `https://robopipe.io/` |
| Ceník, strana 5 | `https://robopipe.io/cs/cenik` | `https://robopipe.io/en/pricing` |
| E-mail, strana 6 | `mailto:jan.jelinek@robopipe.io` | stejné |
| Telefon, strana 6 | `tel:+420728488116` | stejné |
| Kontakt, strana 6 | `https://robopipe.io/cs/kontakt` | `https://robopipe.io/en/contact` |

Text pod každým odkazem odpovídá cíli. Cíle vrací 200 na místním webu i na `robopipe.io` (jen dotaz HEAD). Kořen `robopipe.io` přesměruje podle jazyka prohlížeče: `cs` na `/cs`, jinak na `/en`.

## Poznatky bez hodnocení

| # | Poznatek |
|---|---|
| P1 | Limit S2 počítá přesnou adresu po oříznutí a převodu na malá písmena. Varianta s `+tag` nebo s jinými tečkami je pro limit nová adresa a dostane další 3 katalogy. Gmail a jiné služby takové varianty doručí do jedné schránky. Zadání S2 to neřeší. |
| P2 | Limit S2 je v paměti instance jako limit podle IP. Restart nebo nasazení ho vynuluje. Více instancí má každá svůj limit. |
| P3 | `catalogueFresh` se přeskočí bez `catalogue/dist`, tedy v čistém checkoutu a v CI. Otisk nezahrnuje `catalogue/build.ts` ani údaje z administrace (vývojář to uvádí). Build PDF není bajtově stejný, každý nový build bez uploadu dá selhání testu. |
| P4 | Chrome převede doménu s diakritikou na punycode (`xn--firm-8na.cz`), server ji přijme a e-mail jde na tuto adresu. Stejná adresa poslaná na server bez prohlížeče dá chybu `email`. |
| P5 | Vzor přijme doménu s částí delší než 63 znaků. Záznam se uloží, e-mail na takovou adresu nedojde. Stejné chování měl zod v kole 1. |

## Testy

| Kontrola | Výsledek |
|---|---|
| `npm run lint` | 0 chyb, 2 stará varování |
| Int `catalogue`, `catalogueRequest`, `twoVariants` | 49 prošlo, 0 selhalo |
| Plný `test:int` | 484 prošlo, 1 selhal: `seoAudit40` (známé). Kolo 1: 478/2 a 477/3. Náhodná selhání na limitu 5 s tentokrát nenastala. |
| E2E `catalogue`, `catalogueTester`, `catalogueFresh`, `consent`, `offlineConversions` | 68 prošlo, 0 selhalo |
| Nové E2E `catalogueTester2` + `catalogueFresh` | 11 prošlo, 0 selhalo (1 worker i výchozí počet) |
| Pokus se změnou zdrojů pro `catalogueFresh` | 4 změny, 4× očekávané selhání |
| `seed:two-variants`, potom `--dry-run` | `changed (0)`, `unchanged (37)`, `missing (0)` |
| Testovací záznamy po běhu | 0 v `leads`, 0 v `newsletter_subscribers` |

Nový soubor `tests/e2e/catalogueTester2.e2e.spec.ts`: S2 (limit a varianty adresy, poptávka po limitu), D1 (7 vstupů, cs, en), D2 (poloha a snímky, 2 jazyky, 2 šířky). Test S2 čte log serveru (`E2E_SERVER_LOG`). Bez logu se přeskočí.

## Docker

`Dockerfile`, `.dockerignore` a `package.json` se nezměnily. Obraz jsem nesestavil. `.dockerignore` vynechá `catalogue` a `tests`. Kód v `src` nic z `catalogue/` neimportuje. `sourceHash.ts` a soubor s otiskem potřebuje jen `catalogue:build` a e2e test, oba běží mimo obraz. Nový `src/lib/emailAddress.ts` v obrazu je.

## Co jsem neověřil

| Oblast | Důvod |
|---|---|
| Zda produkční proxy přepíše `X-Forwarded-For` | Zákaz sahat na produkci |
| Doručení e-mailu přes Resend | Místně chybí `RESEND_API_KEY`, ověřeno jen podle logu |
| Klikání na odkazy v Acrobatu a Náhledu | Ověřeny jen anotace odkazů v PDF (PyMuPDF) |
| Firefox a Safari | E2E běží jen v Chrome |
| Limit S2 na více instancích | Místně běží jedna instance |
