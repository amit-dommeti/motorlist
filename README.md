# Motorlist

**How much can a dealer add before a great price stops being a great price?** Motorlist compares similar SUVs, shows the offers behind each rating and lets a buyer test a quote before calling a seller.

[Open the demo](https://amit-dommeti.github.io/motorlist/) · [Try the fee slider](https://amit-dommeti.github.io/motorlist/#DEMO-001) · [Read the design decisions](docs/decisions.md)

[![Inventory with a blue RAV4, red Lexus NX and silver Lexus RX, each priced against its own comparison group](docs/images/shortlist.jpg)](https://amit-dommeti.github.io/motorlist/)

I built this while comparing plug-in SUVs. I cared about premium audio, which often appears in a seller’s description without any supporting paperwork. I also kept seeing the same vehicle at different prices. That led to two design choices. Give each vehicle one vote in the benchmark, and let the buyer distinguish a seller’s claim from equipment documented on a window sticker.

## Try a decision in under a minute

1. [Filter for plug-ins with JBL](https://amit-dommeti.github.io/motorlist/?fuel=phev&audio=jbl) and sort by **Lowest price**. The $36,100 RAV4 has an accident flag. It stays visible and drops out of the price benchmark.
2. [Open the blue RAV4](https://amit-dommeti.github.io/motorlist/#DEMO-001). Its $39,800 asking price is $4,200 below the median of five other offers. Expand **View comparable cars** to inspect them.
3. Move **What if the dealer adds fees?** to $1,000. The offer still beats the median, but it loses its **STEAL** badge. You now know to ask for **$320 off** to get it back.

[![A $1,000 fee brings the example total to $40,800. The original STEAL rating remains visible alongside the simulated Good deal rating.](docs/images/fees.jpg)](https://amit-dommeti.github.io/motorlist/#DEMO-001)

## How the product changed

| Question | What I changed | Tradeoff |
| --- | --- | --- |
| Which cars deserve a closer look? | Grouped offers by vehicle and matched trim, powertrain, drivetrain, year and condition. | Narrow segments sometimes leave too little evidence for a rating. |
| What changed since I last looked? | Added [watched searches](https://amit-dommeti.github.io/motorlist/?tab=watch), price history, sticker evidence and separate certification programs. | A stricter evidence filter can hide well-equipped cars with incomplete listings. |
| Would I take this deal in writing? | Added a purchase calculator and a quote draft. In this demo I added a fee slider that recalculates the badge while keeping the original offer visible. | The simulation adjusts one offer. Comparable sellers may also charge extra. |

## Run locally

Use Node.js 22 or newer and npm.

```sh
npm ci
npm test
npm run dev
```

Open [localhost on port 4173](http://127.0.0.1:4173/). Run `npm run build` to generate a static site in `dist/`.

This edition uses **40 fictional vehicles**, including one pickup-only listing hidden by default. All sellers, identifiers, prices, histories and equipment evidence are simulated. The browser stores saved vehicles, watched searches, comparison selections and calculator inputs locally. No sign-in, live inventory, outbound messages or location access.

[How the benchmark works](docs/decisions.md#how-a-badge-is-earned) · [Source map](docs/decisions.md#source-map) · [Regression tests](tests/market.test.js)
