# Styl ui.com (UniFi): naměřená pravidla

Měřeno 28. 12. 2026 ve 22:40 v Chrome (Playwright, `getComputedStyle`), šířka 1440 px.
Stránky: https://ui.com/, https://ui.com/cloud-gateways, https://store.ui.com/us/en.
Surová data: `mereni/ui-com-home.json`, `mereni/ui-com-3-stranky.json`, `mereni/probe.json`. Snímky: `predloha/`.

## Naměřené hodnoty

| Prvek | ui.com |
|---|---|
| Dlaždice v obchodě (29 kusů) | pozadí #f9f9fa, radius 8 px, vnitřní okraj 24 px, bez okraje, bez stínu |
| Dlaždice po najetí | stín `2px 4px 16px rgba(0,0,0,0.16)`, zvětšení 1,01, přechod 0,3 s |
| Velký panel na úvodu | pozadí #f9fafa, radius 16 px, vnitřní okraj 0 32 px, bez okraje |
| Karty porovnání (cloud-gateways) | bílé, radius 6 až 8 px, stín `0 0 10px rgba(0,0,0,0.1)` |
| Obrázky | 19 z 20 bez radiusu a bez okraje. Radius dává dlaždice (8 px) |
| Hlavní tlačítko | výplň #006fff, radius 4 px, výška 39 až 42 px, okraj 10 × 16 px, písmo 14 px / 400. Po najetí světlejší #338cff |
| Vedlejší tlačítko | průhledné, obrys 1 px (#006fff nebo šedá #808893), radius 4 px, výška 42 px, písmo 13 až 14 px / 400 |
| Tlačítko v hlavičce („Store“) | výška 29 px, okraj 8 × 12 px, radius 4 px, písmo 13 px |
| Pole formuláře | výška 39 px, radius 4 px, okraj 1 px #dbdce1, bílé, písmo 16 px |
| Přepínací pilulky | výška 32 px, radius 30 px, obrys 1 px #c2c6cb (vnitřní stín) |
| Štítek kategorie | radius 6 px, pozadí #f4f5f6, okraj 7 × 10 px, písmo 14 px / 400 |
| Štítek „Stocked“, „New“ | jen barevný text 14 px / 700, bez pozadí |
| Nadpis h1, h2 sekce | 42 px / 700, řádkování normal (asi 1,2), barva #212327 |
| Nadpis sekce v obchodě | 32 px / 700, prostrkání −0,64 px (−0,02 em) |
| Nadpis dlaždice | 24 / 32 px / 700, prostrkání −0,02 em (obchod), 18 / 24 px (cloud-gateways) |
| Text | 16 / 20 px / 400, #50565e. Drobný text 12 / 16 px, #676f79 |
| Odkazy | bez podtržení, barva značky, šipka „›“. Menu 14 px / 400 černé, po najetí jen barva značky, bez pozadí |
| Oddělovače | 1 px #eef0f1 (52× v tabulce porovnání), 1 px #dee0e3 pod záložkami |
| Tabulka porovnání | bez rámu a bez pruhů, jen vodorovné čáry #eef0f1 |
| Časté otázky | řádky oddělené čarou, bez rámečků, šipka vpravo |
| Hlavička | 48 px, bílá, místo čáry vnitřní stín 1 px rgba(0,0,0,0.05) |
| Rozbalené menu | bílý pás přes celou šířku, bez radiusu, okraje a stínu, pod ním ztmavení rgba(0,0,0,0.4) |
| Patička | pozadí #f6f6f8, nadpisy 14 / 24 px / 700 rgba(0,0,0,0.65), odkazy 14 / 24 px rgba(0,0,0,0.45) |
| Sekce | bílé, šedé sekce #f6f6f8, tmavé #151a29 |
| Mezery | mřížka dlaždic 16 až 24 px, uvnitř dlaždice 8 px |
| Focus z klávesnice | obrys `3px none`, tedy neviditelný |

## Pravidla (11)

1. **Dlaždice (karty):** bez okraje a bez stínu. Pozadí světle šedé (#f9f9fa), radius 8 px, vnitřní okraj 24 px.
2. **Velké panely:** stejná šedá, radius 16 px, vnitřní okraj 32 px.
3. **Najetí na dlaždici:** objeví se měkký stín `2px 4px 16px rgba(0,0,0,0.16)` (0,3 s). Jinde stín v klidu není.
4. **Plovoucí prvky** (vyskakovací okna, cookie lišta, panely): bílé, bez okraje, oddělené měkkým stínem.
5. **Obrázky:** bez vlastního okraje. Radius dává dlaždice, ve které obrázek leží.
6. **Tlačítka:** radius 4 px, výška asi 40 px, písmo 14 px, normální tloušťka. Hlavní tlačítko má plnou výplň a po najetí zesvětlá. Vedlejší tlačítko má obrys 1 px a průhledné pozadí.
7. **Pole formulářů:** bílá, okraj 1 px světle šedý (#dbdce1), radius 4 px, výška 39 px, písmo 16 px.
8. **Štítky:** pilulka (radius 30 px) pro přepínače, radius 6 px pro kategorie. Malé značky jsou jen barevný tučný text.
9. **Nadpisy:** tučné 700, těsné řádkování (asi 1,2), prostrkání −0,02 em. Sekce 32 až 42 px, dlaždice 18 až 24 px.
10. **Text a odkazy:** text 16 / 20 px v šedé #50565e. Odkazy bez podtržení, s šipkou. Menu po najetí mění jen barvu textu.
11. **Čáry, tabulky, časté otázky:** jen tenké světlé čáry (#eef0f1). Tabulka bez rámu, otázky jako řádky bez rámečků.

## Přenos do Robopipe (feat/109-ui-style)

| Pravidlo | Robopipe | Proč jinak |
|---|---|---|
| 1, 2 | karta `surface-card`: #f5f5f5, radius 8 px, bez okraje. V šedé sekci je karta bílá | neutrální šedá místo modravé #f9f9fa, o odstín tmavší, aby karta byla na bílé vidět |
| 3 | `surface-card-hover`: stín `2px 4px 16px rgba(0,0,0,0.16)` | bez zvětšení 1,01 (rozmaže text) |
| 4 | `surface-float`: bílé, radius 8 px, stejný stín, bez okraje (menu, dialog, nabídka jazyka, cookie lišta) | rozbalené menu zůstává panel, ne pás přes celou šířku se ztmavením (nový prvek a jiné rozložení) |
| 5 | obrázky bez okraje, radius karty | beze změny |
| 6 | tlačítka 40 px, radius 4 px, písmo 14 px tloušťka 500, limetková výplň, po najetí světlejší #dcfb7c. Vedlejší obrys #8f8f8f | tloušťka 500 místo 400 (Space Grotesk 400 je na limetce slabé) |
| 7 | pole 40 px, radius 4 px, písmo 16 px, okraj #bdbdbd | okraj zůstává #bdbdbd: světlejší #dbdce1 by snížil kontrast okraje pole |
| 8 | štítky Robopipe (limetková pilulka) beze změny | už odpovídají |
| 9 | h1 48 px, h2 40 px, h3 28 px, řádkování asi 1,2, prostrkání −0,02 em | velikosti mezi Robopipe a ui.com, aby se nerozbilo rozložení |
| 10 | text #555555, menu po najetí barva značky bez pozadí | odkazy v textu zůstávají podtržené (přístupnost) |
| 11 | čáry #e5e5e5, časté otázky jako řádky s čarou | |
| hlavička, patička | hlavička s čarou #e5e5e5, patička zůstává tmavá | tmavá patička je barva značky |
| focus | viditelný obrys focusu zůstává | ui.com focus nezobrazuje, to je chyba přístupnosti |
