# SEO title
Camera Quality Control for Sheet Metal Parts | Robopipe

# SEO description
Camera quality control for sheet metal parts on automated lines and small batches. Check cracks, welded and pressed parts, count pieces, and save audit photos.

# Slug
camera-quality-control-sheet-metal-parts

# Hero eyebrow
Sheet metal manufacturing

# Hero heading
Camera quality control for sheet metal parts on lines and small batches

# Hero text
A Robopipe camera counts parts and checks cracks, welded elements, and press-fit nuts and studs. High-volume lines run an offline model directly at the machine. Small batches learn online from one image of a sample part.

# Hero button label
Book a demo

# Content

## What the camera checks on sheet metal parts

In stamping, bending, welding, and custom sheet metal fabrication, one 12 MP industrial camera runs several checks at once:

- **Cracks and splits.** The camera compares each part with an approved reference and flags visible cracks, splits, and shape or surface deviations. The [defect detection](/en/defect-detection) page explains this principle.
- **Welded elements.** The model verifies in the image that welded lugs, plates, grommets, and similar elements sit in place. It also flags any extra, swapped, or misplaced component.
- **Pressed-in parts.** The camera checks the presence and position of pressed-in components, such as press-fit nuts and studs.
- **Part counting.** The camera counts parts on the line or in open cartons and flags incomplete packs at once. It saves an image of every check for audit, as shown under [part counting with a camera](/en/camera-part-counting).

## High-volume production on automated lines

In high-volume runs, a defective part that reaches the customer causes serious trouble. This applies above all to automotive suppliers, where a claim brings costly batch sorting and extra expense. Random sampling lets defects slip through across entire batches. Manual inspection of every piece requires extra staff along the line.

For automated lines, an offline model runs on the AI PLC control unit directly at the line. You mount the sealed IP67 Robopipe camera above your existing conveyor, even in a dusty shop. The camera captures images in line rhythm using an encoder pulse, a light barrier, or a fixed frame rate. The control unit evaluates each part within 50 milliseconds at 3,600 parts per hour and works without internet access.

When the model spots a defective part, the control unit triggers your existing reject mechanism or signal beacon. It also sends results through digital outputs, RS485, Modbus, or EtherCAT to your PLC. You train the deep-learning model in the Studio application using line images of good and defective parts. The [camera quality inspection](/en/camera-quality-inspection) page describes the camera and control unit setup.

## Small batches at a manual workstation

Custom sheet metal shops often produce small batches, for example runs of 20 parts. Preparing and training a separate offline model for every small order costs too much. For these orders, Robopipe uses an online model that is smarter than the model on the control unit. The online model learns the part from a single image of a sample piece or from CAD data. It then inspects the entire small batch.

Inspection runs at a manual workstation, assembly bench, or dispatch table. The operator places the sheet metal part under the camera. The camera detects the new part itself and starts the check. The operator presses nothing, and the bench needs no sensor. The online model requires an internet connection, and one part check takes up to 5 seconds. The operator sees the result on a tablet or shop-floor screen. Read more on the [camera quality control for small-batch and custom production](/en/camera-quality-control-small-batch-production) page.

## Where camera inspection fits and where its limits lie

Nobody programmes the camera with fixed rules for every defect. You add new parts yourself without an external integrator, and the system does not limit stored products. On a shop-floor display, operators see part counts, the share of good parts, top defects, downtime, and cycle time. Production and quality managers track trends in the analytics portal. Images of all good and defective parts stay in the archive for audits and claim handling.

The camera has clear operating boundaries. It assesses only what it sees in the image. It does not measure part dimensions or tolerances to hundredths of a millimetre or microns. Dedicated measuring tools handle precise dimensional checks. The camera checks only defects and features visible in the image. It fits wherever you currently rely on human eyes for visual inspection and part counting.

# FAQ

## Frequently asked questions about sheet metal inspection

**Can the camera spot a missing press-fit nut, stud, or unwelded lug?**
Yes. The 12 MP industrial camera compares the part image with an approved reference. It flags any missing, extra, swapped, or misplaced element. It checks welded lugs, plates, and grommets as well as press-fit nuts and studs.

**Does camera inspection make sense for small batches of around 20 parts?**
Yes. For small batches, you use the online model at a manual workstation. The model learns from one image of a good part or from CAD data. You do not prepare a sample batch or train an expensive offline model. The system also does not limit the number of stored products.

**Will the camera find cracks and splits and measure part dimensions?**
The camera flags cracks, splits, and other surface or shape defects that it sees in the image. During a demo, we verify on your sample parts how specific defects appear under the camera. The camera does not measure dimensions or tolerances in microns or hundredths of a millimetre. Traditional measuring tools handle those checks.

**Does inspection work without internet access, and how fast does it evaluate a part?**
That depends on the mode you choose. The offline model on the AI PLC control unit at an automated line works without internet access. It evaluates each part within 50 milliseconds. The online model for small batches at a manual workstation requires an internet connection. One part check there takes up to 5 seconds.

**Will the camera survive dust in a press or welding shop and reject defective parts?**
Yes. The camera has a sealed IP67 housing, so dust, moisture, and washdowns do not harm it. At the line, the AI PLC control unit triggers your existing reject mechanism or signal beacon on a defect. It also sends results over digital outputs, RS485, Modbus, or EtherCAT.

**How much does camera quality control for sheet metal parts cost?**
You rent the hardware and software for one flat monthly fee per camera. You pay no upfront hardware purchase or integration charge. The Standard plan with an industrial camera costs €390 excl. VAT per month. The Pro plan costs €590 excl. VAT per month. It adds the AI PLC control unit, on-site installation, operator training, and unlimited model trainings.

# Contact form heading
Send us an enquiry

# CTA heading
Test camera inspection on your own sheet metal parts.

# CTA text
Book a 30-minute demo. We will review your parts and tell you honestly what the camera checks and where it does not fit.

# CTA button label
Book a demo
