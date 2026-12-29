"""Offline regression tests for the redesigned RAV4."""
import unittest
from urllib.parse import parse_qs, urlparse

import assemble
import search


class RegionalRav4(unittest.TestCase):
    def test_year_coverage(self):
        url = search.page_url('toyota-rav4_plug_in_hybrid', 1)
        query = parse_qs(urlparse(url).query)
        self.assertEqual(query.get('year_min'), ['2026'])
        self.assertNotIn('year_max', query)
        self.assertEqual(min(search.RAV4_YEARS), 2026)
        self.assertIn(2027, search.RAV4_YEARS)

    def test_xse_powertrain(self):
        car = dict(vin='JTMTEST00VA000000', model='RAV4', year=2027, price=42000,
                   seller='Test Dealer', city='Alpharetta', state='GA', zip='30009',
                   source='Cars.com', url='https://example.org/car', condition='Used')
        for trim, plug in [('PHEV XSE', True), ('XSE Plug-in Hybrid', True),
                           ('RAV4 Plug In XSE AWD', True), ('XSE Hybrid', False), ('XSE', False)]:
            with self.subTest(trim=trim):
                row, = assemble.assemble([[dict(car, trim=trim)]])
                self.assertEqual(row['trim'], 'XSE')
                self.assertEqual(row['fuel'], 'Plug-in hybrid' if plug else 'Hybrid')
