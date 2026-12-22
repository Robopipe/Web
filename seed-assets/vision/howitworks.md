## A. Jak to funguje

### 1. Založíte projekt a vyberete kameru

Založíte nový projekt, zvolíte typ Online model a zadáte název projektu. Vyberete alespoň jednu volnou kameru pro pracoviště. Pořadí, ve kterém kamery zaškrtnete, vytvoří stanoviště Kamera 1, Kamera 2 a další.

Snímek: `cs-02-new-project-details.png`
Alt popis: Okno pro nový projekt typu Online model se zadaným názvem a vybranou kamerou.

### 2. Nastavíte výřez Zóna u kamery

V části Nastavení kamer otevřete kameru a upravíte obdélníkový výřez obrazu Zóna. Model dostane jen tuto část záběru. Když kus v provozu zakryje optický kód QR značky Robopipe uvnitř výřezu Zóna, kamera spustí automatickou kontrolu.

Snímek: `cs-05-camera-settings-zone.png`
Alt popis: Okno Nastavení kamer se zeleným rámečkem Zóna kolem kontrolovaného kusu.

### 3. Přidáte produkt a referenční fotku

Na stránce Reference zadáte název produktu a kliknete na tlačítko +, nebo nahrajete tabulku s fotkami přes Importovat produkty. Každý Krok produktu patří jedné kameře a má jednu referenční fotku správného kusu. Fotku přidáte ze souboru přes Nahrát referenci, nebo kus vyfotíte přímo na pracovišti přes Nasnímat referenci.

Snímek: `cs-03-empty-project-how-it-works.png`
Alt popis: Stránka Reference s polem pro nový produkt a tlačítkem Importovat produkty.

### 4. Upravíte seznam Co model hlídá a potvrdíte změny

Model z fotky sám rozpozná režim Sada položek nebo Kontrola dílu a vyplní panel Co model hlídá. Bez programátora upravíte položky, počty kusů i kontrolu polohy, orientace, rozměru nebo vad povrchu a hran. Kliknete na tlačítko Potvrdit úpravy, model fotku znovu projde a zpřístupní produkt pro kontrolu u kamery.

Snímek: `cs-04-product-reference-checklist.png`
Alt popis: Stránka Reference s označenými prvky na fotce kusu, seznamem kontrol a tlačítkem Potvrdit úpravy.

### 5. Kontrolujete kusy u kamery na stránce Provoz

Režim Automatická kontrola spustí kontrolu bez tlačítek a čidla, jakmile obsluha kus položí, nebo kliknete na Zkontrolovat. Pracoviště potřebuje internet, protože každý snímek opouští závod a cloud Robopipe Vision ho vyhodnotí do 5 sekund. Obsluha vidí výsledek OK, NOK nebo Chyba na displeji u kamery a stránka Provoz ukazuje živý stav pracovišť.

Snímek: `cs-07-run-overview-ok-nok.png`
Alt popis: Stránka Provoz s denním přehledem kontrol a kartami dvou kamer se stavy OK a NOK.

### 6. Sledujete záznamy Historie kontrol a Prostoj

Záložka Historie kontrol ukládá každý snímek, čas, kameru, Krok, výsledek i popis zjištěné vady. V detailu záznamu porovnáte kontrolovaný snímek s fotkou Reference a v záložce Nastavení upravíte Důvody prostoje. Zaznamenaný Prostoj pozastaví kontroly u dané kamery a uloží vybraný důvod i dobu, po kterou linka stála.

Snímek: `cs-09-check-detail-wrong-place.png`
Alt popis: Záložka Historie kontrol s řádkem Prostoj v tabulce a detailem vady NOK na snímku.

## B. Co obsluha vidí při NOK

Když kontrola najde vadu, obsluha vidí výsledek NOK na displeji u kamery. Výsledek kontroly ukáže, která položka chybí, má jiný počet nebo leží v záběru navíc. Označí také prvek na špatném místě, otočený prvek nebo špatnou velikost. Podle volby Po NOK u kamery obsluha kus opraví a spustí Zkontrolovat znovu, nebo kus odloží a pokračuje. Vedoucí vidí stejný stav i popis vady živě na kartě kamery na stránce Provoz.

## C. Popisky do diagramu

1. Reference správného kusu
2. Seznam Co model hlídá
3. Kus ve výřezu Zóna
4. Kontrola v cloudu
5. Výsledek a Historie kontrol

Když potvrdíte seznam kontrol tlačítkem Potvrdit úpravy, cloud Robopipe Vision vyhodnotí každý snímek přes internet do 5 sekund.

---

## D. English version (British English)

### How it works

#### 1. Create a project and select a camera

Create a new project, select the Online model type, and enter a project name. Select at least one free camera for the workstation. The order in which you tick the cameras creates stations Camera 1, Camera 2, and so on.

Image: `en-02-new-project-details.png`
Alt text: Create Project dialogue for an Online model with the project name and one selected camera.

#### 2. Set the camera Zone

Under Camera settings, open a camera and adjust the rectangular frame area named Zone. The model receives only this part of the frame. When a part covers the Robopipe QR code inside the Zone, the camera starts an automatic check.

Image: `en-05-camera-settings-zone.png`
Alt text: Camera settings window with a green Zone rectangle around the part.

#### 3. Add a product and a reference photo

On the Reference page, enter the product name and click the + button or upload a spreadsheet with photos through Import products. Each Step of a product belongs to one camera and holds one reference photo of a good part. Add the photo from a file with Upload reference, or photograph the part at the line with Capture reference.

Image: `en-03-empty-project-how-it-works.png`
Alt text: Reference page with a field for the first product and an Import products button.

#### 4. Review What the model checks and confirm

The model reads the photo, selects Set of items or Part check, and fills What the model checks. Without a programmer, edit the items, piece counts, and checks for position, orientation, size, edges, or surface defects. Click Confirm changes so the model rechecks the photo and unlocks the product at the camera.

Image: `en-04-product-reference-checklist.png`
Alt text: Reference page with numbered features on the part photo, the check list, and the Confirm changes button.

#### 5. Check parts at the camera in Run

Automatic check starts without buttons or a sensor when a part enters the Zone, or you click Check. The workstation needs internet because every image leaves the plant and the Robopipe Vision cloud evaluates it within 5 seconds. The operator sees OK, NOK, or Error on the display at the camera, while Run shows live status.

Image: `en-07-run-overview-ok-nok.png`
Alt text: Run page with daily totals and two camera cards that show OK and NOK results.

#### 6. Track Check history and Downtime

The Check history tab stores every image, time, camera, Step, result, and defect note for quality audits. Open any record to compare the check photo with the Reference, and edit Downtime reasons in the Settings tab. A recorded Downtime pauses checks at that camera and saves the chosen reason and stop length.

Image: `en-09-check-detail-wrong-place.png`
Alt text: Check history tab with a Downtime row in the table and a NOK defect detail panel.

### What the operator sees on NOK

When a check finds a defect, the operator sees the NOK result on the display at the camera. The check result lists missing or extra items and reports any wrong piece count. It also marks a feature in the wrong place, a turned item, or the wrong size. Under After NOK, the operator either fixes the part and runs Check again or puts it aside. The manager sees the same live state and defect note on the camera card on the Run page.

### Diagram labels

1. Reference of good part
2. What the model checks
3. Part in camera Zone
4. Check in the cloud
5. Result and Check history

After you click Confirm changes, the Robopipe Vision cloud evaluates every camera image over the internet within 5 seconds.

---

## E. Doplnění stránky česky

### E1. Úvodní odstavec

Robopipe Vision je doplněk k tarifům Standard a Pro, kde z jedné fotky spustíte kontrolu kvality ještě ten den. Hledá odchylky od správného kusu (detekce anomálií) u rozmanitých dílů, v měnícím se prostředí, na ručních pracovištích i v kusové výrobě. Zvládne také proměnlivost dílů, kde jeden rozdíl představuje vadu a jiný rozdíl je v pořádku. Kontrolu sami průběžně zpřesníte bez trénování, když vyměníte fotku Reference, upravíte Co model hlídá a kliknete na Potvrdit úpravy.

### E2. Kdy se hodí

- Pracoviště kontroluje jeden kus za 5 sekund nebo pomaleji, třeba na ručním pracovišti nebo v kusové výrobě.
- Kontrolujete rozmanité díly či malé série, často měníte produkty a potřebujete spustit kontrolu ještě ten den.
- Hledáte odchylky od správného kusu podle jedné fotky, aniž byste fotili sadu kusů a trénovali model.
- Prostředí na pracovišti se mění nebo se díly liší a potřebujete odlišit vadu od přípustného rozdílu.
- Potřebujete kontrolu průběžně zpřesňovat: vyměníte fotku Reference, upravíte Co model hlídá a kliknete na Potvrdit úpravy.
- Kamera hlídá také úplnost sad, obaly, štítky nebo kódy šarží.

### E3. Doplnění na konec sekce Cena

Přehled všech tarifů a parametrů najdete na stránce [Celý ceník](/cs/cenik).

---

## F. Page additions in English (British English)

### F1. Opening paragraph

Robopipe Vision is an add-on to Standard and Pro plans that starts checks from one photo the same day. It finds deviations from a good part (anomaly detection) across diverse parts, variable conditions, manual workstations, and piece production. It also handles variable parts where one difference is a defect and another difference is acceptable. To refine a check without training, you replace the Reference, edit What the model checks, and click Confirm changes.

### F2. When it fits

- The workstation checks one part every 5 seconds or slower, such as at manual workstations or in piece production.
- You check diverse parts or small batches, change products often, and need to start checks the same day.
- You look for deviations from a good part with one photo, without a labelled dataset or model training.
- Line conditions change or parts vary, and you must separate real defects from acceptable differences.
- You want to refine checks over time: replace the Reference, edit What the model checks, and click Confirm changes.
- The camera also checks kit completeness, packaging, labels, or batch codes.

### F3. Addition to the end of Pricing

See all plans and specifications on the [Full pricing](/en/pricing) page.
