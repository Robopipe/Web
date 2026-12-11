# Rozšíření případových studií Robopipe

## Část 1: Česká verze (CS)

### 1. Obecné sekce pro všechny případové studie

#### Jak probíhá spolupráce

Na první schůzce společně projdeme výrobu a najdeme místa pro kamerovou kontrolu. Při shodě přijedeme nasnímat zkoušku přímo k vám do provozu. Neposíláte vzorky do kanceláře. Po ověření namontujeme kameru nad linku a zaškolíme obsluhu pro práci v aplikaci Robopipe Studio.

#### Co je na lince

Kontrolní místo tvoří utěsněná kamera s rozlišením 12 Mpx a krytím IP67 a řídicí jednotka. Systém nabízí dva způsoby kontroly. Lokální model vyhodnotí snímek v jednotce do 50 ms bez internetu. Cloudový model Robopipe Vision kontroluje podle jedné fotky do 5 s přes internet.

#### Data a snímky

Pohyb dat závisí na způsobu kontroly. Lokální model vyhodnocuje obraz v jednotce u linky a snímky bez vašeho souhlasu neopouštějí závod. U modelu Robopipe Vision odchází každý kontrolovaný snímek přes internet do cloudu. V provozu umí systém ukládat snímky s časovým razítkem pro audit.

#### Podobné úlohy

- [Kamerová kontrola kvality](/cs/kamerova-kontrola-kvality)
- [Detekce vad na výrobní lince](/cs/detekce-vad-na-vyrobni-lince)
- [Počítání kusů kamerou](/cs/pocitani-kusu-kamerou)
- [Kontrola kompletnosti balení](/cs/kontrola-kompletnosti-baleni)
- [Kontrola etiket](/cs/kontrola-etiket)

### 2. Rozšíření jednotlivých případových studií

#### Crocodille: kontrola kvality na sendvičové lince

##### Výchozí stav

Crocodille vyrábí v sendvičové hale čerstvé sendviče a bagety tempem 3 600 kusů za hodinu na lince. Každá bageta vyžaduje 26 kontrol. Namátková kontrola každého desátého kusu propouští celé vadné šarže. Zanášení dávkovací hlavy nebo jiný řez salátu ukáže směnový přehled pozdě.

##### Řešení

Nad sendvičovou linku jsme namontovali kameru pro snímání každé bagety. Model hlubokého učení vyhodnotí 26 kontrol, například chybějící, posunuté nebo zaměněné suroviny. Obrazovka v hale ukazuje živě počet kusů, známku produkce, takt a snímky tří nejčastějších vad za poslední hodinu.

##### Průběh

Kameru jsme upevnili nad pás a nastavili s obsluhou první výrobek. Další výrobky si tým přidal sám v aplikaci Robopipe Studio, kde Robopipe Vision předkreslí rámečky ke schválení.

##### Výsledek

Kvalita výroby na sendvičové lince stoupla. Obsluha sleduje známku produkce celou směnu. Vedoucí kvality říká: „Na směnový report už nikdo nečeká. Když skóre klesne, někdo tam prostě dojde a příčinu do pár minut odstraní.“ Možný směr rozšíření je navázání odměn na známku.

##### Technika

Model hlubokého učení vyhodnotí 26 kontrol na bagetě do 50 ms bez psaní pravidel. Kamera s krytím IP67 snáší páru, tlakové mytí, prach i chlad. Nové produkty tým chystá v Robopipe Studio s funkcí Robopipe Vision.

#### Wolfberry: počítání kapslí před plněním dóz

##### Výchozí stav

Wolfberry plní kapsle doplňků stravy do malých dóziček. Každá dózička musí z výroby odejít se správným počtem kusů. Chybějící kapsle vedou k reklamacím a kapsle navíc zvyšují náklady šarže. Ruční přepočítávání výrobu zpomaluje a namátková kontrola nechává většinu plnění bez jakéhokoli ověření.

##### Řešení

Ve vibračním bubnu zapadají kapsle do otvorů šablonového dílu. Kamera zkontroluje zaplnění šablony před každým vysypáním v taktu asi 5 s na otáčku. Kontrolu jsme napojili na automat (PLC) Siemens Simatic. Pro panel obsluhy (HMI) na stroji jsme vytvořili vlastní vizualizaci.

##### Průběh

Model se naučil počítat kapsle ze snímků šablonového dílu bez ručních pravidel. Výstup jsme propojili s automatem stroje a upravili HMI obrazovku. Po vysypání do dózičky se zde nic dalšího nekontroluje.

##### Výsledek

Kamera kontroluje 100 % plnění s přesností 99,95 % při taktu asi 5 s na otáčku. Obsluha sleduje plnění jen na HMI panelu stroje bez obrazového archivu. Možný směr rozšíření je kontrola hladiny v dózičce a archiv snímků pro audit.

##### Technika

Model hlubokého učení sčítá zaplněné pozice šablonového dílu ve vibračním bubnu u 100 % dávek. Výsledek jde do PLC Siemens Simatic a zobrazuje se pouze na HMI panelu stroje bez ukládání snímků.

#### MG Servis: pět kontrol balení ve studii proveditelnosti

##### Výchozí stav

Potravinářský provoz MG Servis vyrábí a balí porce fazolek ve slanině. Zákazníci vracejí každé vadné balení a ruční kontrola po hodinách směny chybuje. Netěsný svar zkracuje trvanlivost, špatně zabalená porce kazí vzhled v obchodě a cizí předmět ohrožuje bezpečnost potraviny.

##### Řešení

U MG Servis jde o studii proveditelnosti, ne o ostré nasazení. Studii jsme připravili s firmou Foodstr, dodavatelem jednoúčelových linek. Jedna kamera ověřila 5 kontrol na balení. Hlídala viditelné vady zavaření, zabalení fazolek ve slanině a cizí předměty v obalu.

##### Průběh

S firmou Foodstr jsme nasnímali dobrá i vadná balení a natrénovali model hlubokého učení bez psaní pravidel. Kamera ve studii vyhodnotila každé balení pod objektivem. Výsledek zatím nešel do dalšího stroje.

##### Výsledek

Studie s firmou Foodstr potvrdila, že jedna kamera zvládne všech 5 kontrol balení bez dalšího člověka u pásu. V provozu systém zatím neběží. Možný směr rozšíření při nasazení zahrnuje obrazovku obsluhy, vyhazovač zmetků a archiv snímků.

##### Technika

Model hlubokého učení provádí z jednoho snímku 5 kontrol. Pozná viditelné vady zavaření jako zvlněný svar či surovinu ve svaru, hlídá ovinutí slaniny a hledá cizí předměty. Kamera hodnotí jen vady patrné v obraze.

#### E-commerce prodejce: AI tagování produktů

##### Výchozí stav

Zalistování novinek v e-shopu vytěžuje jednoho pracovníka na plný úvazek. Musí zboží vyfotit, poznat, najít parametry na webu a přepsat metadata do administrace. V rutinní práci vznikají překlepy a nejednotné štítky jako „černá“ a „černý“, takže zákazníci zboží na webu nenajdou.

##### Řešení

Pro rozjednaného prodejce z e-commerce jsme připravili studii proveditelnosti před nasazením. Kamera položku vyfotí a model počítačového vidění určí produkt i barvu, materiál, velikost a styl. Systém použije jednotný slovník štítků, dohledá parametry na internetu a předvyplní kartu ke kontrole člověkem.

##### Průběh

Ve studii jsme ověřili automatický postup od vyfocení položky po předvyplnění karty produktu. Test spojil čtení vlastností z fotky s dohledáním údajů na internetu. Systém zatím neběží v ostrém provozu.

##### Výsledek

Studie ověřila identifikaci produktu, dohledání parametrů a doplnění metadat v čase < 10 s. Možný směr rozšíření do provozu cílí na zalistování s kontrolou pod 1 min a převzetí přepisování za 1 plný úvazek.

##### Technika

Model počítačového vidění klasifikuje produkt z fotky a určí barvu, tvar, materiál, texturu i styl v jednotném slovníku. Další krok dohledá parametry na internetu a vyplní záznam za < 10 s ke schválení člověkem.

## Část 2: Anglická verze (EN)

### 1. Shared sections for all case studies

#### How cooperation works

In our first meeting, we review your production and find suitable inspection points. When we agree on scope, we capture the trial directly at your plant. You send no samples to our office. Afterward, we mount the camera and train operators in Robopipe Studio.

#### What is on the line

Each station pairs a sealed 12 Mpx IP67 camera with a line-side control unit. Two evaluation modes exist. A local model trained on your images decides in the unit within 50 ms offline. The cloud model Robopipe Vision checks against one reference photo within 5 s online.

#### Data and images

Data flow depends on the inspection mode. The local model evaluates images in the line-side unit, and images do not leave your plant without your consent. With Robopipe Vision, every checked image goes to the cloud online. Systems can save timestamped images for audits.

#### Related inspection tasks

- [Camera quality inspection](/en/camera-quality-inspection)
- [Defect detection](/en/defect-detection)
- [Camera part counting](/en/camera-part-counting)
- [Packaging completeness inspection](/en/packaging-completeness-inspection)
- [Label inspection](/en/label-inspection)

### 2. Expanded case studies

#### Crocodille: quality inspection on a sandwich line

##### Baseline

Crocodille makes fresh sandwiches and baguettes in its sandwich hall at 3,600 pieces per hour on the line. Every baguette requires 26 checks. Spot checks on every tenth piece miss whole defective batches. Dosing drift or changed lettuce cuts appear in shift reports too late.

##### Solution

We mounted a camera over the sandwich line to capture every baguette. A deep-learning model runs 26 checks, such as missing, misplaced, or swapped ingredients. A hall dashboard shows today's count, the production grade, cycle rate, and photos of the top three hourly defects.

##### Process

We mounted the camera above the belt and configured the first product with operators. The team added all further products in Robopipe Studio, where Robopipe Vision proposes boxes for human approval.

##### Result

Line quality rose. Operators watch the grade all shift. The Head of Quality says: "Nobody waits for the end-of-shift report anymore. If the score dips, someone walks over and fixes the cause within minutes." Tying bonuses to the grade is a possible direction for expansion.

##### Technology

A deep-learning model runs 26 checks per baguette within 50 ms without manual rules. The sealed IP67 camera withstands steam, pressure washing, dust, and frost. The team prepares new products in Robopipe Studio with Robopipe Vision.

#### Wolfberry: capsule counting before jar filling

##### Baseline

Wolfberry fills dietary supplement capsules into small jars. Every jar must leave the line with the exact capsule count. Missing capsules cause complaints, while extra capsules raise batch costs. Manual recounting slows production, and spot checks leave most fills unverified.

##### Solution

In a vibratory drum, capsules fill slots of a template part before jar discharge. A camera checks the template before each discharge at about 5 s per rotation. We connected a Siemens Simatic programmable logic controller (PLC) and built a custom human-machine interface (HMI) visualisation.

##### Process

The model learned to count capsules from images of the filled template without manual rules. We connected the output to the machine PLC and added the custom HMI view. No check runs after discharge into the jar.

##### Result

The camera checks 100% of fills at 99.95% counting precision and roughly 5 s per rotation. Operators view results only on the machine HMI panel with no image archive. Jar fill-level checks and an audit archive represent a possible direction for expansion.

##### Technology

A deep-learning model counts filled slots in the vibratory-drum template on 100% of fills. The verdict goes to the Siemens Simatic PLC and appears only on the machine HMI panel without saving images.

#### MG Servis: five packaging checks in a feasibility study

##### Baseline

The food plant MG Servis produces and packs green beans wrapped in bacon. Customers return faulty packs, and manual inspection misses defects after hours on shift. Leaky seals shorten shelf life. Poor bacon wrapping harms shelf appearance, and foreign objects risk a product recall.

##### Solution

At MG Servis, this project is a feasibility study, not a live deployment. We ran the study with special-purpose line supplier Foodstr. One camera verified 5 checks per pack. It checked visible seal defects, bacon wrapping around the beans, and foreign objects inside the pack.

##### Process

With Foodstr, we captured images of good and faulty packs. Then we trained a deep-learning model without manual defect rules. The camera evaluated every pack passing under it, while outputs did not connect to downstream equipment.

##### Result

The study with Foodstr confirmed that one camera handles all 5 pack checks without an extra operator at the belt. The system is not in live production yet. Adding an operator display, rejector, and image archive is a possible direction for expansion.

##### Technology

A deep-learning model runs 5 checks on one image. It spots visible seal flaws such as wavy seals or product trapped in the seal. It also checks bacon wrapping and foreign objects using visible cues only.

#### E-commerce retailer: AI product tagging

##### Baseline

Listing new products in an online store takes one full-time employee. Staff photograph each item, identify it, find specifications online, and type metadata into the catalogue. Routine entry creates typos, gaps, and inconsistent tags like "black" and "Black", which hurts store search.

##### Solution

We ran a feasibility study for a prospective e-commerce seller before deployment. A camera photographs the item. A computer-vision model identifies the product, colour, material, size, and style. It applies one tag list, finds missing specs online, and pre-fills the card for human review.

##### Process

In the study, we verified the automated flow from item capture to a pre-filled product record. The workflow combined visual attribute reading with online specification lookup. The solution is not in live operation yet.

##### Result

The study verified item identification, online lookup, and metadata entry in < 10 s. Live deployment is a possible direction for expansion, with full listing and review under 1 min. Automation can then handle routine entry for 1 full-time role.

##### Technology

A computer-vision model classifies the item from a photo. It extracts colour, shape, material, texture, and style into a unified tag list. Online lookup adds non-visible specs and prepares the draft within < 10 s for human approval.
