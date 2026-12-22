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
