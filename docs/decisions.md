# Why a deal can lose its badge

[Back to Motorlist](../README.md) · [Open the example](https://amit-dommeti.github.io/motorlist/?fees=1000#DEMO-001)

## Start with the harder choice

A buyer has two promising listings. One is cheaper, but its accident history complicates the comparison. The other appears to be a bargain, until the dealer adds fees. A single ranking hides both uncertainties.

Motorlist keeps three judgments separate.

- **Fit** depends on the shopper. Recommended rotates among RAV4, NX and RX models and favors plug-in power, premium audio, proximity and relative value. A strict price sort is available.
- **Value** depends on the other eligible offers in the market. Applying a budget filter cannot make a vehicle look artificially expensive by hiding its higher-priced peers.
- **Confidence** depends on evidence. A history warning overrides the price rating. A listing claim and a documented equipment option get different labels.

## How a badge is earned

1. Accept one primary offer per vehicle ID. If two sites show the same car, retain alternative prices in its details. The rating engine rejects duplicate IDs.
2. Match year, model, trim, powertrain, drivetrain and condition. Certified vehicles must share the same certification program. Used and certified peers must be within 15,000 odometer miles of the candidate.
3. Exclude the subject, history warnings and pickup-only listings. Require four remaining vehicles across at least two sellers. Otherwise, return **Limited data**.
4. Add known delivery charges and calculate the median. The median reduces the influence of one extreme price. It cannot correct a market dominated by a single dealer.
5. Apply the rules below, starting with the strongest discount. A new car must also be below its documented MSRP to earn **STEAL**.

| Display | Rule |
| --- | --- |
| STEAL | At least 8% and $3,000 below the median |
| Good deal | At least 3% below and short of the top rating |
| Fair price | Less than 3% away in either direction |
| High price | At least 3% and less than 8% above |
| Bad deal | At least 8% above |

The cutoffs are product judgments. The sample cannot establish resale value, realized savings or a likely transaction price.

### Work through the blue RAV4

The five other qualifying offers cost $42,500, $43,100, **$44,000**, $45,100 and $45,950 with known shipping. The two discount rules cap the top rating at $40,480 and $41,000 respectively. The stricter limit wins.

| Decision | Amount |
| --- | ---: |
| Original ask | $39,800 |
| Additional charges this offer can absorb | $680 |
| Cost with the example fee | $40,800 |
| Reduction needed to regain the top rating | $320 |

The dealer can keep the $1,000 fee and still reach the ceiling by quoting $39,480 for the vehicle. The generated draft spells out both charges so the seller can respond with an itemized quote. If the offer already qualifies or lacks a reliable benchmark, the demo skips the counteroffer.

The slider changes only this offer. The purchase calculator has separate inputs for taxes, fees, delivery and financing. A buyer can compare up to four vehicles, apply common loan terms and copy a draft requesting an itemized quote. Nothing is sent.

## What I would validate next

Give shoppers two versions of the same task. One shows price badges alone and the other includes the fee slider. Ask them to identify which quote still meets the discount rule after a required add-on. Measure correct decisions and time to a shortlist. Also check whether shoppers misread **Limited data** as a warning about the vehicle’s condition. These are proposed tests, with no user outcomes claimed.

## Source map

| Module | Responsibility |
| --- | --- |
| [fixtures.js](../src/fixtures.js) | Deterministic offers, equipment claims and recorded price changes |
| [market.js](../src/market.js) | Peer selection, offer costs, rating rules and threshold shared by the slider and calculator |
| [search.js](../src/search.js) | Equipment matching, filters, sort modes and model rotation |
| [fees.js](../src/fees.js) | Reproducible scenarios, delivery-inclusive limits and a draft with the exact reduction |
| [pricing.js](../src/pricing.js) | Purchase estimates and draft quote text |
| [App.jsx](../src/App.jsx) | Navigation, local selections, saved searches and CSV export |
| [Details.jsx](../src/Details.jsx) · [Scenario.jsx](../src/Scenario.jsx) | Evidence, comparison and fee simulation |
| [Watch.jsx](../src/Watch.jsx) · [CostLab.jsx](../src/CostLab.jsx) | Price history, target monitoring and quote comparison |
| [Vehicle.jsx](../src/Vehicle.jsx) | SVG illustrations derived from model and paint |

The full product uses changing inventory. This public edition substitutes a fixed sample to make each example reproducible. The live collection pipeline, private search location, dealer images and external services are excluded.

[Return to the walkthrough](../README.md#try-a-decision-in-under-a-minute)
