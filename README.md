# Motorlist

[Browse Atlanta inventory](https://amit-dommeti.github.io/motorlist/) · [2026+ RAV4 Plug-in Hybrid XSE with JBL](https://amit-dommeti.github.io/motorlist/?watch=rav-plug) · [All Lexus RZ](https://amit-dommeti.github.io/motorlist/?model=rz) · [2023 RZ](https://amit-dommeti.github.io/motorlist/?model=rz&year=2023) · [2026 RZ 350e on 18-inch wheels](https://amit-dommeti.github.io/motorlist/?watch=rz) · [Price by year](https://amit-dommeti.github.io/motorlist/value.html) · [Luxury %](https://amit-dommeti.github.io/motorlist/luxury.html)

## Atlanta inventory

[Verified steals](https://amit-dommeti.github.io/motorlist/?deal=steal) require a recent VIN report confirming a clean title and no reported accidents or damage. This applies to all models, including new vehicles and certified vehicles. Existing price and comparison rules still apply. An otherwise qualifying price without enough documentation shows **History pending**. A reported issue shows **Check history** and excludes the listing from the comparison group. See [history evidence](data/README.md#history-evidence-and-steal-eligibility).

The production interface is in `src/atlanta`. It includes the original grid, list, clustered seller map, local comparisons, Watch, Saved, Compare, cost calculator and CSV export. The public reference point is Lindbergh Center station. The optional location button recalculates straight-line distances within the current browser tab.

The application merges the [regional market scan](collect/README.md) and the [dealer and tracker feeds](data/README.md) by VIN. Each open tab checks periodically and the refresh button requests the latest published data. This is a collection of advertised offers. Check a VIN's observation date, fees, incentives and availability with the seller. Older sources and conditional prices cannot earn a price badge. Gallery images come from seller listings and may be unavailable.

The model-year chart is a separate, dated comparison. It includes national and Atlanta averages and estimates possible resale loss from age curves. The inventory refresh does not re-date this research.

The [Luxury % chart](https://amit-dommeti.github.io/motorlist/luxury.html) compares 41 original U.S. sticker configurations and 15 national used estimates from December 24, 2026. Select rows to compare only those vehicles. The share is the estimated comfort and brand premium divided by the reference price. These estimates stay separate from inventory pricing and deal ratings. The chart ships from `static/` with the data in `luxury-data.js`.

## Sample scenarios

The examples below use the isolated demonstration entry point. Keep the default build entry on the Atlanta marketplace. All fictional VINs stay in sample mode.

**How much can a dealer add before a great price stops being a great price?** Motorlist compares similar SUVs, shows the offers behind each rating and lets a buyer test a quote before calling a seller.

[Open Motorlist](https://amit-dommeti.github.io/motorlist/) · [See what a $1,000 fee changes](https://amit-dommeti.github.io/motorlist/?demo=1&fees=1000#DEMO-001) · [Read the design decisions](docs/decisions.md) · [Architecture](docs/architecture.md) · [Changelog](CHANGELOG.md)

[![Inventory with a blue RAV4, red Lexus NX and silver Lexus RX, each priced against its own comparison group](docs/images/shortlist.jpg)](https://amit-dommeti.github.io/motorlist/)

I built this while comparing plug-in SUVs. I cared about premium audio, which often appears in a seller’s description without any supporting paperwork. I also kept seeing the same vehicle at different prices. That led to two design choices. Give each vehicle one vote in the benchmark, and let the buyer distinguish a seller’s claim from equipment documented on a window sticker.

## Find hidden deal opportunities

[Try retired loaners](https://amit-dommeti.github.io/motorlist/?demo=1&opportunity=loaner) or [aged inventory](https://amit-dommeti.github.io/motorlist/?demo=1&opportunity=aged). Filter by documented opportunity, view supporting evidence on each vehicle, and save the filter as a watched search. Signals are independent of the price grade: certification, prior use, inventory age, clearance, lease returns, cancelled orders, trade-ins, transfers, cosmetic damage, buyback risks, promotional finance and price history never stack into an invented discount. A first-seen date is not actual lot age. Only the optional demo uses fictional opportunities. Browser watches track published changes locally.

## Find a match

[Try Find my match](https://amit-dommeti.github.io/motorlist/?demo=1&match=1) with the $45,000 budget and sticker-verified audio. Switch from **Lowest price** to **Most below median**. The $35,600 NX is cheapest, but the $39,800 RAV4 beats its own local median by $4,200. Change the budget to $37,000 and choose **Plug-in hybrid** to see the exact gap without quietly relaxing your requirements.

## Try a decision in under a minute

1. [Filter for plug-ins with JBL](https://amit-dommeti.github.io/motorlist/?demo=1&fuel=phev&audio=jbl) and sort by **Lowest price**. The $36,100 RAV4 has an accident flag. It stays visible and drops out of the price benchmark.
2. [Open the blue RAV4](https://amit-dommeti.github.io/motorlist/#DEMO-001). Its $39,800 asking price is $4,200 below the median of five other offers. Expand **View comparable cars** to inspect them.
3. Select **Try $1,000**. The price with fees rises to $40,800, just $320 above the $40,480 **STEAL** ceiling. Open **Draft a request for $320 off** to see the exact counteroffer of $39,480 before fees. Nothing is sent.

[Open this scenario](https://amit-dommeti.github.io/motorlist/?demo=1&fees=1000#DEMO-001) or drag the slider to try a different amount. Copy the page URL to share the same vehicle and fees. **Reset** returns to the original offer.

[![A $1,000 fee brings the example total to $40,800. The original STEAL rating remains visible alongside the simulated Good deal rating.](docs/images/fees.jpg)](https://amit-dommeti.github.io/motorlist/?demo=1&fees=1000#DEMO-001)

## How the product changed

| Question | What I changed | Tradeoff |
| --- | --- | --- |
| Which cars deserve a closer look? | Grouped offers by vehicle and matched trim, powertrain, drivetrain, year and condition. | Narrow segments sometimes leave too little evidence for a rating. |
| What changed since I last looked? | Added [watched searches](https://amit-dommeti.github.io/motorlist/?demo=1&tab=watch), price history, sticker evidence and separate certification programs. | A stricter evidence filter can hide well-equipped cars with incomplete listings. |
| Would I take this deal in writing? | Added a purchase calculator and a quote draft. The fee simulation now shows both prices and calculates the smallest reduction that earns the top rating. | The simulation adjusts one offer. Comparable sellers may also charge extra. |

## Run locally

Use Node.js 22 or newer and npm.
