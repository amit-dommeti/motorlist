"""VIN-level report evidence, independent of the prices offered by each seller."""
import re


def warning(row):
    """A clean title or a zero accident count alone cannot clear a warning."""
    if row.get('risk') or row.get('riskReason'):
        return row.get('riskReason') or (row['risk'] if isinstance(row['risk'], str) else 'History warning')
    if row.get('historyFlags'):
        return ' • '.join(row['historyFlags'])
    title = str(row.get('title', '')).casefold()
    if (any(row.get(k) for k in ('buyback','lemon','salvage','branded','rebuilt','flood','totalLoss'))
            or re.search(r'lemon|salvage|branded|rebuilt|buyback|flood|junk|total loss|frame damage|odometer discrepancy', title)):
        return 'Title issue'
    if 'issue reported' in title and 'no issue' not in title:
        return 'Title issue'
    if (row.get('accidentReported') or row.get('damageReported') or row.get('frameDamage') or row.get('structuralDamage') or
            re.match(r'[1-9]|accident|damage', str(row.get('accidents', '')), re.I)):
        return 'Accident or damage reported'
    proof = row.get('historyEvidence')
    if isinstance(proof, dict) and any(proof.get(k) is False for k in ('cleanTitle','noAccidents','noDamage')):
        return 'Conflicting history report'
    if row.get('historyStatus') == 'flagged':
        return 'History warning'
    if str(row.get('recalls', '')).casefold() == 'open recalls reported':
        return 'Open recall'


def flag(row, reason):
    row.update(historyStatus='flagged', risk=reason)
    row.pop('historyEvidence', None)


def merge(row, reports):
    """Keep warnings from any source. Never stitch two partial reports into proof."""
    warnings = list(dict.fromkeys(filter(None, map(warning, reports))))
    if warnings:
        flag(row, ' • '.join(warnings))
        return
    proofs = [p for r in reports if r.get('historyStatus') == 'clean'
              and isinstance(p := r.get('historyEvidence'), dict) and p.get('vin') == row['vin']
              and p.get('provider') in ('AutoCheck', 'CARFAX') and p.get('checkedAt')
              and str(p.get('url')).startswith('https://')
              and all(p.get(k) is True for k in ('cleanTitle','noAccidents','noDamage'))]
    if proofs:
        row.update(historyStatus='clean', historyEvidence=max(proofs, key=lambda p: p['checkedAt']))
    else:
        row.pop('historyEvidence', None)
        if row.get('historyStatus') == 'clean':
            row.pop('historyStatus')


def apply_flags(rows, records):
    """A sold offer is scoped to its seller. History stays with the VIN."""
    for row in rows:
        record = records.get(row['vin'])
        if record:
            if record.get('soldSeller', '').casefold() == row['seller'].strip().casefold():
                continue
            flag(row, record['reason'])
        yield row
