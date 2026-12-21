# Motorlist architecture

[Open the fee scenario](https://amit-dommeti.github.io/motorlist/?fees=1000#DEMO-001) · [Rating rules](decisions.md) · [Guide](../README.md)

**Motorlist prices a vehicle before it filters the inventory.** A shopper can narrow the list to one SUV and still see the market evidence behind its rating.

## From inventory to a decision

GitHub Pages serves a [bundled React app](../build.js). The browser generates 40 fictional vehicles from [fixed examples](../src/fixtures.js). Prices, histories, sellers and equipment evidence all belong to that sample. There is no live dealer feed or background polling in this edition.

```mermaid
flowchart TD
    sample["40 fictional vehicles"] --> evidence["Opportunity tags and risk flags"]
    evidence -->|One offer per ID| grade["Validate and group peers"]
    grade -->|Medians and ratings| inventory["Rated inventory in React"]
    inventory --> search["Filters and watched searches"]
    inventory --> finder["Find my match"]
    search -->|Select a vehicle| detail["Vehicle details and evidence"]
    finder -->|Select a vehicle| detail
    detail --> scenario["Fee scenario"]
    detail --> estimate["Purchase calculator"]
    scenario -->|Counteroffer| draft["Quote draft to copy"]
    estimate -->|Itemized request| draft
    classDef input fill:#f8eddd,stroke:#ad7435,color:#442913
    classDef logic fill:#dff4ee,stroke:#357b6e,color:#123e35
    classDef output fill:#e5eefb,stroke:#547baa,color:#1a385b
    class sample input
    class evidence,grade,inventory,search,finder logic
    class detail,scenario,estimate,draft output
```

[Opportunity rules](../src/opportunities.js) use documented fields. A [retired loaner](https://amit-dommeti.github.io/motorlist/?opportunity=loaner) can also be factory certified and have 90 days in stock. Those tags help a shopper find it without changing the price. A documented manufacturer buyback raises a history flag before grading, excluding the car from other vehicles’ benchmarks.

## Follow the blue RAV4

1. [App.jsx](../src/App.jsx) calls [prepare](../src/search.js) at initialization. [The grading engine](../src/market.js) rejects duplicate vehicle IDs and excludes the subject from its own comparison. Five eligible peers give this RAV4 a $44,000 median including known delivery costs. Fewer than four peers or fewer than two sellers would suppress the benchmark.
2. [Search](../src/search.js) and [Find my match](../src/match.js) use that same rated inventory. A history flag can appear in search with a warning. The finder excludes flagged vehicles and reports a budget shortfall when eligible matches cost too much.
3. [The fee scenario](../src/fees.js) adds $1,000 to the $39,800 ask without repricing any peer. The resulting $40,800 exceeds the top rating’s $40,480 ceiling by $320. The draft asks for $39,480 before fees. Without a defensible ceiling, the scenario skips the counteroffer.

## What the shopper controls

| Boundary | Behavior |
| --- | --- |
| Shareable link | [Scenario.jsx](../src/Scenario.jsx) ties a whole-dollar fee of $0–$6,000 to one vehicle ID. Switching cars clears the fee. |
| Browser storage | Saved IDs, comparisons, watched searches, the activity baseline and [calculator inputs](../src/CostLab.jsx) stay local. Watch results come from the sample history. |
| Separate estimates | [The purchase calculator](../src/pricing.js) uses its own tax, delivery, fee and financing assumptions. It shares the rating ceiling with the slider. |
| Outputs | The shopper can download a CSV or copy a quote draft. The app never contacts a seller. |

Run `npm test` from the repository root with Node.js 22 or newer. [Market tests](../tests/market.test.js) check peer eligibility, stable medians and exact fee boundaries. [Match tests](../tests/match.test.js) cover evidence filters and budget gaps. [Opportunity tests](../tests/opportunities.test.js) check documented stock dates and the buyback warning.
