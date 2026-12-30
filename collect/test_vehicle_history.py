"""Exercise public history parsing without network access or real VINs."""
import os
import tempfile
import unittest
from pathlib import Path

import assemble
import cars
import run
import vehicle_history

VIN = 'JTJTEST00RA000000'
STAMP = '2026-01-01T00:00:00+00:00'
PANEL = ('History Reported by Experian AutoCheck Title Clean title '
         'Accidents No accidents or damage reported Owners 1 owner '
         'Prior use Personal use only Recalls No open recalls reported')


def offer(**fields):
    return dict(dict(vin=VIN, year=2024, model='RX', trim='350', condition='Used',
                     city='Atlanta', state='GA', zip='30324', seller='Example', miles=12000,
                     price=43000, source='Cars.com', url='https://www.cars.com/vehicledetail/example/'),
                **fields)


class VerifiedHistory(unittest.TestCase):
    def test_detail_vin_and_report_time(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / VIN
            for vin in (VIN, 'JTJTEST00RA000001'):
                path.write_text(f'VIN: {vin} <li data-qa="basics-entry">Gray exterior color</li>'
                                f'<section>{PANEL}</section> Seller&#39;s notes Other car {VIN}')
                os.utime(path, (1767225600, 1767225600))
                row = offer(observedAt='2026-01-02T00:00:00+00:00')
                cars.enrich(row, offline=True, fp=path)
                if vin == VIN:
                    self.assertEqual(row['historyStatus'], 'clean')
                    self.assertEqual(row['historyEvidence'], dict(
                        vin=VIN, provider='AutoCheck', checkedAt=STAMP, url=row['url'],
                        cleanTitle=True, noAccidents=True, noDamage=True))
                else:
                    self.assertNotIn('historyEvidence', row)

    def test_partial_and_unknown_reports_do_not_qualify(self):
        for panel in ('', PANEL.replace('AutoCheck', 'Dealer'), PANEL + PANEL,
                      PANEL.replace('Clean title', 'Unavailable'),
                      PANEL.replace('No accidents or damage reported', '0 accidents')):
            row = offer()
            cars.autocheck(row, panel, STAMP)
            self.assertNotIn('historyEvidence', row)
        row, = assemble.assemble([[offer(title='Clean', historyStatus='clean')],
                                  [offer(accidents=0, accidentReported=False)]])
        self.assertNotEqual(row.get('historyStatus'), 'clean')

    def test_any_warning_overrides_a_clean_report(self):
        clean = offer()
        cars.autocheck(clean, PANEL, STAMP)
        for fields in (dict(title='Issue reported'), dict(title='Manufacturer buyback'),
                       dict(accidentReported=True), dict(accidents=1),
                       dict(accidents='Accidents or damage reported'), dict(structuralDamage=True),
                       dict(recalls='Open recalls reported'), dict(historyFlags=['Lemon reported'])):
            conflict = offer(seller='Another dealer', **fields)
            for offers in ([clean, conflict], [conflict, clean]):
                row, = assemble.assemble([offers])
                self.assertEqual(row['historyStatus'], 'flagged')
                self.assertNotIn('historyEvidence', row)
                self.assertTrue(row['risk'])

    def test_flags_and_sold_offers(self):
        record = {VIN: dict(reason='Lemon reported', soldSeller='EXAMPLE')}
        rows = [offer(), offer(seller='Another dealer')]
        for row in rows:
            cars.autocheck(row, PANEL, STAMP)
        current, = vehicle_history.apply_flags(rows, record)
        self.assertEqual(current['seller'], 'Another dealer')
        self.assertEqual(current['risk'], 'Lemon reported')
        self.assertNotIn('historyEvidence', current)

    def test_low_ask_gets_a_report_lookup(self):
        nearby = [offer(vin=VIN[:-1] + n) for n in '1234']
        targets = run.history_targets([*nearby, offer(price=35000)])
        self.assertEqual([x['vin'] for x in targets], [VIN])
