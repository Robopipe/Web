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

## 2. kolo (28. 12. 2026, 23:40)

Filip k 1. kolu: „moc se to netrefilo, pouzivaji tam tenkou sedou linku hodne a vyrazne stiny, chtel bych toho vic prevzit“.
1. kolo měřilo hlavně obchod store.ui.com. 2. kolo měří produktové stránky ui.com podle šesti Filipových snímků (f1 až f6).
Měřeno v Chrome (Playwright, `getComputedStyle`), šířka 1440 px. Surová data: `output/robopipe-web/vzhled-ui-2026-12-28/kolo2/mereni/`.

### Naměřené hodnoty

| Prvek | Stránka | ui.com |
|---|---|---|
| f1 tabulka parametrů | ui.com/switching | buňka: `border-bottom` a `border-left` 1 px #eef0f1, poslední buňka i `border-right`. První sloupec bez levé linky. Vnitřní okraj buňky 16 × 8 px (první sloupec 16 16 16 8). Hodnota 14 / 16,8 px, #50565e, prostrkání −0,28 px, na střed. Název řádku 14 px / 700 #50565e, ikona 30 × 30 px #212327, mezera 8 px. Zaškrtnutí a pomlčka jsou ikony |
| f2 dlaždice | ui.com/switching, ui.com/integrations | bílé, radius 8 px, stín `rgba(0,0,0,0.1) 0 0 10px 0`, bez okraje, vnitřní okraj 20 12 24 24 px, výška 240 px, mezera mřížky 20 px (řádky 16 px). Ikona 50 × 50 px, #3b3f45. Název 18 až 21 px / 700, #3b3f45 až #50565e. Kulaté tlačítko 22 × 22 px, radius 50 %, pozadí #3b3f45, bílá šipka 4 × 8 px, 12 px od pravého a dolního okraje |
| f3 mega menu | ui.com/switching, najetí na „Start Here“ | panel `nav` přes celou šířku (1440 px), bílý, okraj 20 × 16 px, bez stínu. Levý seznam 179 px, položka 16 px / 700, 39 px vysoká, barva #36373c, vybraná #006fff. Linka u vybrané položky 2 px #006fff na pravém okraji seznamu. Svislá dělicí linka 1 px #dee0e3, vpravo okraj 40 px. Karta 182 px, obrázek, název 16 px / 700 #212327, odkaz „Learn More ›“ 13 / 16 px #006fff. Ztmavení `rgba(0,0,0,0.4)`, `backdrop-filter: blur(20px)`, `position: fixed` pod hlavičkou 48 px. Aktivní položka hlavičky: pozadí #f4f5f6, radius 6 px, okraj 7 × 10 px, 14 px, barva #006fff |
| f4 segmentový přepínač | ui.com/wifi | pruh #f4f5f6, radius 8 px, okraj 2 px. Položka radius 6 px, okraj 4 × 12 px, mezera 6 px, 14 / 20 px / 400. Vybraná: bílá, #006fff. Ostatní #676f79. Stín vybrané položky v computed style není (na snímku je jemný okraj bílé pilulky) |
| f5 časté otázky | ui.com/camera-security | řádek 60 px, okraj 18 px nahoře a dole, 0 vlevo a vpravo. Otázka h3 18 / 24 px / 700, #212327. Dělicí `hr`: `border-top 1px solid rgba(33,35,39,0.07)`. Šipka dolů 20 × 20 px, #808893. Odpověď 16 / 24 px, #808893 |
| f6 velký panel | ui.com/integrations | pozadí #f9fafa, radius 16 px, bez okraje. Textový sloupec 400 px, okraj 48 8 8 48 px, mezera 24 px. Štítek: pozadí #dee0e3, radius 4 px, okraj 4 × 6 px, 10 px, #50565e. Nadpis h3 30 px / 700 #212327. Linka pod nadpisem 1 px #dee0e3. Popis 16 / 20 px #676f79. Rámeček parametrů: #f4f5f6, okraj 1 px #e8e8e8, radius 4 px, okraj 8 × 16 px, ikona 32 px, název 14 px / 700 #3b3f45, svislá linka 1 px #dee0e3, hodnoty 14 / 20 px #676f79. Odkaz 14 / 20 px #006fff se šipkou 18 px. Přechod přes fotku: `linear-gradient(to left, rgba(0,0,0,0), #f9f9fa)` a pět vrstev `backdrop-filter: blur(1 až 16px)` s maskou |
| Hlavička | všechny | 48 px, místo čáry vnitřní stín `rgba(0,0,0,0.05) 0 -1px 0 0 inset` |
| Šipky karuselu | ui.com/integrations | 44 px, radius 50 %, `rgba(255,255,255,0.8)`, stín `rgba(0,0,0,0.25) 0 0 10px` |
| Cookie lišta | ui.com | bílá, radius 2,5 px, stín `rgba(0,0,0,0.2) 0 0 18px` |

### Přenos do Robopipe (2. kolo)

| Prvek | Robopipe | Převzato | Jinak a proč |
|---|---|---|---|
| Linky | `--color-border-12` #dee0e3, `--color-line` #eef0f1, `--color-border-card` #e6e7e9 | barvy linek ui.com | #e6e7e9 u dlaždice: ui.com dlaždice okraj nemá, linku dělá stín. Filip chce linku vidět |
| Stíny | `--shadow-tile` `0 0 10px rgba(0,0,0,0.1)` v klidu, `--shadow-float` po najetí a u plovoucích prvků, `--shadow-seg` u vybrané položky přepínače | stín dlaždic ui.com | |
| f2 dlaždice | `surface-card` (všechny karty), `surface-card-hover`, `tile-arrow` a komponenta `TileArrow` | bílá, radius 8 px, stín, linka, kulaté tlačítko #3b3f45 se šipkou, šedá poznámka vlevo dole, ikona nahoře bez výplně | tlačítko 24 px místo 22 px |
| f1 tabulka | `spec-table` (srovnání tarifů na ceníku, doplňky pod ním), tabulky v článcích | linky mezi řádky i sloupci, okraj buňky 16 × 8 px, hodnoty 14 px na střed, tučný název řádku, zaškrtnutí a pomlčka jako ikony | ikony u názvů řádků nejsou: Robopipe je u řádků nemá |
| f3 mega menu | rozbalovací menu „Řešení“ (`Header.tsx`) | panel přes šířku, levý seznam úloh tučně, linka 2 px v barvě značky u vybrané položky, svislá linka #dee0e3, vpravo karty oborů s obrázkem, tučným názvem a šipkou, ztmavení `rgba(0,0,0,0.4)` s `blur(20px)`, otevřená položka hlavičky #f4f5f6 radius 6 px | bez textu „Learn More“ (nový obsah), jen šipka. Odkaz „Všechny obory ›“ pod kartami |
| f4 přepínač | `seg`, `seg-item`: výběr tarifu nad srovnáním tarifů na telefonu (`TierPicker`, pod 768 px), stránkování blogu | pruh #f4f5f6, radius 8 px, okraj 2 px, bílá pilulka radius 6 px, barva značky | Robopipe neměl žádný přepínač záložek ani variant. Výběr tarifu je nové chování jen na telefonu (místo posunu tabulky do strany). Stránkování se ukáže až při více stránkách blogu. Stín vybrané položky `--shadow-seg` navíc (Filipův snímek ukazuje jemný okraj) |
| f5 FAQ | `faq-row` (`FAQList`) | řádky s linkou #eef0f1, otázka 18 / 24 px / 700, šipka dolů 20 px #808893, bez rámečků | odpověď v #555555 místo #808893 (kontrast 4,5:1) |
| f6 panel | `surface-panel`, `panel-rule`, `panel-fade-left/right`, `label-tag` (blok TextMedia vedle obrázku, IndustrySection na /obory, úvodní blok Hero s rozložením vedle sebe, formulář katalogu) | radius 16 px, šedý přechod, linka pod nadpisem, štítek, rámeček s čísly a svislými linkami, odkaz v barvě značky se šipkou, fotka přechází do šedé | stín `--shadow-tile` navíc (Filip chce výrazné stíny). Snímek aplikace v okně se nepřekrývá přechodem |
| Štítky | `Chip` = `label-tag` | šedý štítek s linkou | 12 px místo 10 px (čitelnost) |
| Vedlejší tlačítko | obrys 1 px #dee0e3, bílé, po najetí #8f8f8f | tenká šedá linka | |

## 3. kolo: pravidlo pro panely (29. 12. 2026)

Filip k 2. kolu: „nelibi jak jdou dve karty za sebou v detailu oboru… navic druha karta je na sedem pozadi a vypada to divne“.
Na detailu oboru stál pod úvodním panelem hned druhý panel („text + obrázek“) na šedém pruhu.

### Pravidlo

1. Velký panel (`surface-panel`, karta se stínem) leží vždy na bílém pozadí stránky. Nikdy neleží na šedém pruhu (`bg-surface-3`).
2. Dva velké panely nikdy nejdou hned za sebou. Mezi dvěma panely stojí vždy alespoň jedna plochá sekce.
3. Blok, který může být panelem a stojí hned za panelem, je plochý. Plochá sekce má bílé pozadí bez pruhu, nemá rámeček, stín ani šedý přechod. Mřížka zůstává: text vlevo, obrázek vpravo. Obrázek má radius 16 px. Nadpis, tenká linka pod ním, text a odkazy zůstávají.
4. Stránka s úvodním blokem ve tvaru panelu má proto další sekci „text + obrázek“ plochou.
5. Jde-li za sebou více bloků, které mohou být panelem, střídají se: panel, plochá, panel, plochá.

### Provedení

- Bloky, které mohou být panelem: úvodní blok s rozložením vedle sebe (Hero split), TextMedia s obrázkem vlevo nebo vpravo, IndustrySection a formulář katalogu.
- `src/blocks/panelPlan.ts` projde pořadí bloků stránky a určí každému bloku `panel`, `flat` nebo nic. `RenderBlocks` předá blokům vlastnost `flat`. Úvodní blok je panel vždy.
- Sekce TextMedia s obrázkem vedle textu a IndustrySection mají vždy bílé pozadí. Volba „Tinted“ v CMS u nich šedý pruh už nekreslí. U ostatních sekcí (TextMedia bez obrázku nebo se schématem pod textem) zůstává.
- Bez změny schématu a obsahu v CMS, bez migrace. Test: `tests/int/panelPlan.int.spec.ts`.
- Malé dlaždice (`surface-card`) na šedém pruhu pravidlo nemění. Nejsou to velké panely.
