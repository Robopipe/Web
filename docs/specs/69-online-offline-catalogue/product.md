# Dvě varianty kontroly a formulář pro katalog

Zadání odsouhlasil Filip Molčík 30. 11. 2026 (issue #69).
Výzkum: https://docs.google.com/document/d/1KgO2aaTUDKuimcuRGsTy0pViFc-E39D0RvfM6AwyhXI/edit

## Cíl

Návštěvník webu pozná, že Robopipe má dvě varianty kontroly, a vybere si správnou.
Návštěvník, který ještě nechce hovor, si nechá poslat katalog s ceníkem e-mailem.

## Komu to pomáhá

- Výrobní firmě, která vybírá kamerovou kontrolu a neví, zda jí stačí jedna fotka.
- Obchodu Robopipe: získá e-mail zájemce. Zájemcům píše Lukáš Řezník.

## Názvy (závazné, jedno jméno pro jednu věc)

| Varianta | Česky | Anglicky | Interní název |
|---|---|---|---|
| Cloud | Kontrola z jedné fotky | One-Photo Inspection | online model |
| U linky | Kontrola v taktu linky | Line-Speed Inspection | offline model |

Slova „online“ a „offline“ se na webu ani v katalogu jako názvy variant nepoužívají.

## Fakta od Filipa (jiná čísla nevymýšlet)

| Parametr | Z jedné fotky | V taktu linky |
|---|---|---|
| Co potřebuje na začátku | 1 fotku správného kusu | Sadu snímků, označení a trénink |
| Kde se snímek vyhodnotí | V cloudu Google | V jednotce u linky |
| Doba jednoho vyhodnocení | Do 5 sekund | Do 50 ms |
| Internet | Nutný | Není nutný |
| Snímky opouštějí závod | Ano, každý snímek | Ne bez souhlasu zákazníka |
| Kamera a měsíční tarif | Stejné jako dnes | Stejné jako dnes |

Cena:

| Tarif | Cena za kameru a měsíc | Kontrola z jedné fotky |
|---|---|---|
| Standard | 9 900 Kč | 0,15 Kč za každou fotku od první |
| Pro | 14 900 Kč | Vyhodnocení za 5 000 Kč měsíčně v ceně (asi 33 000 fotek). Další fotka 0,15 Kč |
| Enterprise | Individuálně | Individuálně |

- Kontrola v taktu linky: tarify beze změny, bez poplatku za fotku.
- Ceny jsou obsah v administraci. Filip je změní bez nasazení.
- Místo zpracování: jen „snímky zpracuje cloud Google“. Zemi a dobu uložení neuvádět, dokud je Arthur neověří.
- Neuvádět: přesnost variant, signál pro vyhazovač u kontroly z jedné fotky, cenu přechodu mezi variantami, podklad z CADu jako nový slib.

## Body

### 1. Ceník

- Nahoře srovnávací tabulka dvou variant (parametry z tabulky faktů).
- Pravidlo výběru ve 3 řádcích. Příklad: „Jeden kus za 5 sekund nebo pomaleji? Stačí jedna fotka.“
- U tarifů Standard a Pro cena kontroly z jedné fotky podle tabulky cen.
- Kalkulačka není v rozsahu.

### 2. Úvodní stránka

- Blok „Dvě cesty“ se dvěma kartami (název, hlavní věta, 3 parametry, odkaz).
- Hlavní věta 1: „Ukážete jednu fotku správného kusu a kontrolujete ještě ten den.“
- Hlavní věta 2: „Model naučený na vašich snímcích zkontroluje každý kus do 50 ms, i bez internetu.“
- Štítek „funguje i offline“ a odpověď „stačí ukázat několik kusů“ přiřadit ke správné variantě.

### 3. Opravy textů

| Místo | Změna |
|---|---|
| Kusová výroba | Nový název varianty, „do 5 sekund“, cena a cloud |
| Pronájem | Věta „snímky neopouštějí závod“ platí jen pro kontrolu v taktu linky |
| Detekce vad, Kontrola kvality | Jedna věta s odkazem na druhou variantu |
| Časté otázky | Co když nemám internet, kam jdou snímky, kolik stojí vyhodnocení, jak přejít na druhou variantu |
| `/llms.txt` | Obě varianty |
| Ochrana osobních údajů | Odstavec o katalogu a o zpracování snímků v cloudu |

### 4. Formulář „Stáhnout katalog a ceník“

- Pole: e-mail (povinný), zaškrtávací pole „Chci dostávat novinky“ (nepovinné, výchozí prázdné), věta s odkazem na zásady ochrany osobních údajů.
- Skrytá pole jako dnešní poptávka: jazyk, stránka, zdroj návštěvy, past na roboty.
- Umístění: stránka Ceník, u srovnávací tabulky, patička. Hlavní tlačítko webu zůstává demo.
- Po odeslání: záznam v dnešní kolekci `leads` s typem „katalog“, souhlas s časem a zněním, e-mail návštěvníkovi s odkazem na PDF v jeho jazyce, upozornění obchodu jako u poptávky.
- Stejná ochrana jako dnešní poptávka (kontrola vstupu, past na roboty, limit).
- Dnešní formulář poptávky dostane větu s odkazem na zásady.
- Žádná nová placená služba. Žádný doplněk Form Builder (zdvojil by ukládání poptávek).

### 5. Katalog PDF

- Česky a anglicky, nejvýš 6 stran, vzhled podle webu.
- Osnova: úvod, dvě varianty (tabulka), výběr (tabulka situací a pravidlo), parametry, ceník se 2 příklady výpočtu, reference a kontakt.
- Soubor leží v administraci (Media), jeden pro každý jazyk. Filip ho vymění bez nasazení.
- Zdroj katalogu je v repu a PDF z něj vzniká příkazem.

### 6. Texty

- Všechny texty pro čtenáře (web, e-mail, katalog) píše model Gemini, cs i en. Bez dlouhých pomlček.
- Vývojář staví strukturu s texty z tohoto zadání. Hlavní session doplní konečné texty před kontrolou.

## Akceptační kritéria

1. Ceník (cs, en) ukazuje srovnávací tabulku, pravidlo výběru a cenu kontroly z jedné fotky u tarifů Standard a Pro.
2. Úvodní stránka (cs, en) ukazuje blok „Dvě cesty“ a obě karty vedou na správné stránky.
3. Žádná stránka netvrdí „až 5 sekund“ jinak než „do 5 sekund“, neuvádí 10 sekund a neslibuje, že snímky kontroly z jedné fotky zůstávají v závodě.
4. Web ani katalog nepoužívá „online model“ a „offline model“ jako názvy variant.
5. Formulář s platným e-mailem uloží záznam typu „katalog“ a pošle e-mail s funkčním odkazem na PDF ve správném jazyce.
6. Bez zaškrtnutí je souhlas s novinkami uložen jako „ne“. Se zaškrtnutím je uložen čas a znění souhlasu.
7. Neplatný e-mail, vyplněná past na roboty a překročený limit záznam neuloží a e-mail nepošlou.
8. Dnešní formulář poptávky funguje beze změny chování a má odkaz na zásady. Měření zdroje a konverzí zůstává.
9. Katalog cs i en má nejvýš 6 stran a jeho čísla souhlasí s tabulkami tohoto zadání.
10. `/llms.txt`, Časté otázky a Ochrana osobních údajů obsahují změny z bodu 3.
11. Testy, lint, `next build` i sestavení Docker obrazu projdou. Mobil bez rozbitého rozvržení.

## Schválení

Filip a Lukáš zkontrolují web i katalog na místní verzi. Nasazení až po souhlasu obou.

## Mimo rozsah

- Nová vstupní stránka pro kontrolu z jedné fotky (až podle dat hledanosti).
- Kalkulačka bodu zlomu.
- Automatická řada dalších e-mailů.
- Měření a účtování fotek v produktu.
