# Motorlist

## Real inventory mode

The default [live inventory](https://amit-dommeti.github.io/motorlist/) reads public VIN-specific dealer snapshots from `data/rx.json`, `data/new.json`, `data/used.json` and `data/other.json`. It refreshes the published feeds automatically while open and on demand; this is periodically checked public inventory, not a real-time dealer reservation/API. Photos link to the vehicle’s original dealer gallery; failed images show a no-photo state. Verified tracker matches are separate from leads and unknown fees/audio/availability are not silently filled. The original inventory, Watch, Saved, Compare and matching tools work with these feeds. [Tracker leads](https://amit-dommeti.github.io/motorlist/?tracker=leads) include out-of-area listings. Synthetic fixtures stay in [sample mode](https://amit-dommeti.github.io/motorlist/?demo=1).

See [feed contract](data/README.md) for evidence, refresh, and privacy rules.

**How much can a dealer add before a great price stops being a great price?** Motorlist compares similar SUVs, shows the offers behind each rating and lets a buyer test a quote before calling a seller.

[Open Motorlist](https://amit-dommeti.github.io/motorlist/) · [See what a $1,000 fee changes](https://amit-dommeti.github.io/motorlist/?demo=1&fees=1000#DEMO-001) · [Read the design decisions](docs/decisions.md) · [Architecture](docs/architecture.md) · [Changelog](CHANGELOG.md)

[![Inventory with a blue RAV4, red Lexus NX and silver Lexus RX, each priced against its own comparison group](docs/images/shortlist.jpg)](https://amit-dommeti.github.io/motorlist/)

I built this while comparing plug-in SUVs. I cared about premium audio, which often appears in a seller’s description without any supporting paperwork. I also kept seeing the same vehicle at different prices. That led to two design choices. Give each vehicle one vote in the benchmark, and let the buyer distinguish a seller’s claim from equipment documented on a window sticker.

## Find hidden deal opportunities

[Try retired loaners](https://amit-dommeti.github.io/motorlist/?opportunity=loaner) or [aged inventory](https://amit-dommeti.github.io/motorlist/?opportunity=aged). Filter by documented opportunity, view supporting evidence on each vehicle, and save the filter as a watched search. Signals are independent of the price grade: certification, prior use, inventory age, clearance, lease returns, cancelled orders, trade-ins, transfers, cosmetic damage, buyback risks, promotional finance and price history never stack into an invented discount. A first-seen date is not actual lot age. Only the optional demo uses fictional opportunities. Browser watches track published changes locally.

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

```sh
npm ci
npm test
npm run dev
```

Open [localhost on port 4173](http://127.0.0.1:4173/). Run `npm run build` to generate a static site in `dist/`.

The optional sample mode uses **40 fictional vehicles**, including one pickup-only listing hidden by default. All sellers, identifiers, prices, histories and equipment evidence are simulated. The browser stores saved vehicles, watched searches, comparison selections and calculator inputs locally. The demo needs no sign-in, live inventory, outbound messages or device location access.

[How the benchmark works](docs/decisions.md#how-a-badge-is-earned) · [Source map](docs/decisions.md#source-map) · [Regression tests](tests/market.test.js)

