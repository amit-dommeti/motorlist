# Public inventory refresh

Run from the repository root with Python 3.10+ and curl. Keep the working directory outside the repository. Do not place credentials, cookies or nonpublic data there.

```sh
python3 collect/run.py --workdir /tmp/motorlist-public
```

This reads the last successful `data/atlanta.json.gz`, or the public GitHub main copy if absent. It gathers Cars.com, Edmunds, CarMax, Carvana and Autotrader listings. Search pages can be unavailable or incomplete. It checks manufacturer, model year, VIN, seller, advertised price and proximity to Lindbergh Center station in Atlanta. A Carvana pickup address is labeled separately from vehicle location. Premium audio needs explicit listing evidence. A missing audio value means unknown.

- Retry the command in the same directory to reuse successful pages for up to six hours. Daily runs naturally request fresh listings. Use a new empty work directory to force a fresh search.
- `--pack-only --workdir /tmp/motorlist-public` uses local cached pages and the local prior snapshot without networking. Supply the prior gzip locally to preserve history. `--bootstrap` skips the GitHub fallback only for first deployment.
- `--workers 4 --details 60` are defaults. Details are additional VIN pages for equipment, not a cap on search results.
- Review the printed page counts, missing pages and per-source coverage. A partial source can carry unobserved listings flagged stale for up to three days from last observation. A severely incomplete run, duplicate VINs or an older scan aborts before replacement.
- Publish only the verified gzip output after a successful run. Never publish cache directories or HTML. The collector does not push changes or contact sellers.

## Regional Lexus RZ coverage

The general inventory includes new, used and certified RZ listings within 150 straight-line miles of Lindbergh Center. A pickup offer alone cannot qualify an RZ. Distances usually use a ZIP or city center. The correction for Alpharetta ZIP 30009 uses [GeoNames](https://www.geonames.org/postal-codes/3345779).

| U.S. model year | Front-wheel drive | All-wheel drive |
| --- | --- | --- |
| [2023](https://pressroom.lexus.com/the-next-chapter-of-electrified-the-all-new-2023-lexus-rz-450e/) | — | 450e |
| [2024](https://pressroom.lexus.com/whats-new-2024-lexus-rz/) and [2025](https://pressroom.lexus.com/2025-lexus-rz-expands-its-all-electric-lineup/) | 300e | 450e |
| [2026](https://pressroom.lexus.com/2026-lexus-rz-adds-more-power-and-performance-2/) and [2027](https://pressroom.lexus.com/vehicle/2027-lexus-rz/) | 350e | 450e and 550e F SPORT |

The collector checks the RZ badge, listed model year and tenth VIN character before combining listings for the same VIN and seller. Update the tables in `collect/rz.py` when Lexus publishes the next U.S. lineup. The separate 350e tracker retains its own equipment requirements.

Trim alone does not establish wheel size or premium audio. Wheel evidence comes from seller notes or vehicle configuration. Conflicting wheel sizes remain unknown. Generic range estimates and battery range scores are excluded from equipment because the source may assume a different wheel size.

Run offline collector checks from the repository root with `python3 -B -m unittest discover -s collect`.

## Vehicle history

Up to half of the VIN detail requests prioritize unusually low used and certified asking prices. This lookup order has no effect on the price thresholds for a STEAL. For each matching VIN the collector checks for an Experian AutoCheck panel with both a clean title and an explicit statement of no reported accidents or damage. The report link and check time stay attached to that VIN, even if a different marketplace supplies the price. Partial reports, a zero accident count alone and dealer certification cannot verify a clean history.

History warnings take precedence across duplicate listings. Keep `data/history-flags.json` with the inventory when running the collector so documented VIN warnings persist through later scans. A sold offer is removed only for its named seller. The history warning applies even if a new seller lists the vehicle.
