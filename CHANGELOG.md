# Motorlist changelog

## 2026-12-27

- Made the [Luxury % chart](https://amit-dommeti.github.io/motorlist/luxury.html) easier to use with a keyboard. Select two vehicles and activate **Show selected**. Focus moves to the first selected vehicle so you can review or change the comparison immediately. Activate **Back to results** to return to the full list with focus on the same button.

## 2026-12-25

- Added the [Luxury % chart](https://amit-dommeti.github.io/motorlist/luxury.html). Compare estimated spending on the vehicle, comfort and brand across 56 configurations. Switch between original MSRP and used prices, filter by make or model and compare selected rows.

## 2026-12-21

- Restored the Atlanta inventory UI with grid, list and clustered map views, saved searches, local price badges and a working Watch view for saved VINs. Try the Map button and save a vehicle.
- Added a regional public inventory snapshot with VIN history, dealer feeds, and a dedicated [RZ 350e 18-inch filter](https://amit-dommeti.github.io/motorlist/?model=rz). Wheel evidence and audio evidence are evaluated separately.
- Open [Price by year](https://amit-dommeti.github.io/motorlist/value.html) to compare local and national used prices, test a purchase offer and change the ownership period.

## 2026-12-20

- **Hidden deal opportunities.** Added evidence-backed sample tags, filters, watch support and CSV export for loaners, demos, CPO, aged inventory, financing, returns and other sourcing routes. Risk flags and independent market ratings remain separate.

- **Find my match.** Choose a budget, powertrain and audio preferences to compare the lowest delivered price, closest option and largest documented discount. When nothing fits the budget, the shortlist shows how far over budget the closest match is. [Screenshot](docs/images/motorlist-picks.jpg) · [Open demo](https://amit-dommeti.github.io/motorlist/?match=1)
- **Compare the offer.** Published a searchable sample inventory with one primary offer per vehicle, a breakdown of comparable prices and a way to try additional fees. [`4d6e3c68`](https://github.com/amit-dommeti/motorlist/commit/4d6e3c687fb7270419597fcba67d06dfce1e0b38)
- **Draft the counteroffer.** Added the maximum price for the top rating and a shareable fee scenario. The quote request now asks for the precise reduction needed to get back under that ceiling. [`002b1b57`](https://github.com/amit-dommeti/motorlist/commit/002b1b575abe7154374ca8a8a860b7c4130b6f39)

## How the comparison evolved

**From listings to vehicles.** One vehicle advertised at three prices could distort the median. The shortlist keeps the other offers available for inspection while giving each vehicle one vote. The vehicle being rated sits out of its own comparison.

**From a bargain badge to a price limit.** In the [sample quote](https://amit-dommeti.github.io/motorlist/?fees=1000#DEMO-001), the $39,800 asking price leaves $680 for fees. A $1,000 fee takes the buyer $320 over the threshold. The draft asks for a $39,480 selling price and lists the fee separately.

**When to withhold a number.** Fewer than four eligible peers or fewer than two sellers triggers **Limited data**. Without a benchmark, there is no target price to put in the draft.

[Review the comparison rules and worked example](docs/decisions.md)
