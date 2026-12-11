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

##### Průběh

Kameru jsme upevnili nad pás a nastavili s obsluhou první výrobek. Další výrobky si tým přidal sám v aplikaci Robopipe Studio, kde Robopipe Vision předkreslí rámečky ke schválení.

##### Technika

Model hlubokého učení vyhodnotí 26 kontrol na bagetě do 50 ms bez psaní pravidel. Kamera s krytím IP67 snáší páru, tlakové mytí, prach i chlad. Nové produkty tým chystá v Robopipe Studio s funkcí Robopipe Vision.

#### Wolfberry: počítání kapslí před plněním dóz

##### Průběh

Model se naučil počítat kapsle ze snímků šablonového dílu bez ručních pravidel. Výstup jsme propojili s automatem stroje a upravili HMI obrazovku. Po vysypání do dózičky se zde nic dalšího nekontroluje.

##### Technika

Model hlubokého učení sčítá zaplněné pozice šablonového dílu ve vibračním bubnu u 100 % dávek. Výsledek jde do PLC Siemens Simatic a zobrazuje se pouze na HMI panelu stroje bez ukládání snímků.

#### MG Servis: pět kontrol balení ve studii proveditelnosti

##### Průběh

S firmou Foodstr jsme nasnímali dobrá i vadná balení a natrénovali model hlubokého učení bez psaní pravidel. Kamera ve studii vyhodnotila každé balení pod objektivem. Výsledek zatím nešel do dalšího stroje.

##### Technika

Model hlubokého učení provádí z jednoho snímku 5 kontrol. Pozná viditelné vady zavaření jako zvlněný svar či surovinu ve svaru, hlídá ovinutí slaniny a hledá cizí předměty. Kamera hodnotí jen vady patrné v obraze.

#### E-commerce prodejce: AI tagování produktů

##### Průběh

Ve studii jsme ověřili automatický postup od vyfocení položky po předvyplnění karty produktu. Test spojil čtení vlastností z fotky s dohledáním údajů na internetu. Systém zatím neběží v ostrém provozu.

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

##### Process

We mounted the camera above the belt and configured the first product with operators. The team added all further products in Robopipe Studio, where Robopipe Vision proposes boxes for human approval.

##### Technology

A deep-learning model runs 26 checks per baguette within 50 ms without manual rules. The sealed IP67 camera withstands steam, pressure washing, dust, and frost. The team prepares new products in Robopipe Studio with Robopipe Vision.

#### Wolfberry: capsule counting before jar filling

##### Process

The model learned to count capsules from images of the filled template without manual rules. We connected the output to the machine PLC and added the custom HMI view. No check runs after discharge into the jar.

##### Technology

A deep-learning model counts filled slots in the vibratory-drum template on 100% of fills. The verdict goes to the Siemens Simatic PLC and appears only on the machine HMI panel without saving images.

#### MG Servis: five packaging checks in a feasibility study

##### Process

With Foodstr, we captured images of good and faulty packs. Then we trained a deep-learning model without manual defect rules. The camera evaluated every pack passing under it, while outputs did not connect to downstream equipment.

##### Technology

A deep-learning model runs 5 checks on one image. It spots visible seal flaws such as wavy seals or product trapped in the seal. It also checks bacon wrapping and foreign objects using visible cues only.

#### E-commerce retailer: AI product tagging

##### Process

In the study, we verified the automated flow from item capture to a pre-filled product record. The workflow combined visual attribute reading with online specification lookup. The solution is not in live operation yet.

##### Technology

A computer-vision model classifies the item from a photo. It extracts colour, shape, material, texture, and style into a unified tag list. Online lookup adds non-visible specs and prepares the draft within < 10 s for human approval.
