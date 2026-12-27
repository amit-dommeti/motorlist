"""Offline regression checks for the regional inventory collector."""
import json
import unittest

import assemble
import edmunds
import rz
import search


def listing(**changes):
    row = dict(vin='JTJTEST00PA000000', year=2023, model='RZ', trim='RZ 450E Luxury AWD',
               price=30000, seller='Test Dealer', city='Alpharetta', state='GA', zip='30009',
               source='Cars.com', url='https://example.org/car', condition='Used')
    return {**row, **changes}


class RegionalRZ(unittest.TestCase):
    def test_search_and_drive(self):
        for badge, years in rz.YEARS.items():
            slug = 'lexus-rz_' + badge
            self.assertIn(slug, search.models)
            self.assertIn('year_min=2023', search.page_url(slug, 1))
            for year in years:
                with self.subTest(badge=badge, year=year):
                    vin = 'JTJTEST00' + rz.VIN_YEAR[year] + 'A000000'
                    raw = listing(year=year, vin=vin, trim=badge.upper(), drive='Rear-wheel drive')
                    item, = assemble.assemble([[raw]])
                    self.assertEqual(item['trim'], badge)
                    self.assertEqual(item['drive'], 'FWD' if badge.startswith('3') else 'AWD')
                    self.assertEqual(item['fuel'], 'Electric')
                    self.assertFalse(item['phev'])
        self.assertEqual(rz.trim_for(2026, '550e F-SPORT AWD'), '550e F SPORT')

    def test_badges_years_and_distance(self):
        for changes in (dict(trim='300e Luxury'), dict(trim='450h+'), dict(trim='350e 450e'),
                        dict(trim='450e F SPORT'), dict(year=2024), dict(pickupOnly=True),
                        dict(city='Savannah', zip='31401')):
            self.assertEqual(assemble.assemble([[listing(**changes)]]), [])
        self.assertIsNone(rz.trim_for(2025, '350e'))
        self.assertIsNone(rz.trim_for(2026, '300e'))

    def test_evidence_and_deduplication(self):
        raw = listing(features=['Premium Sound System', '220 mi EPA-estimated range'])
        item, = assemble.assemble([[raw]])
        self.assertEqual(item['trim'], '450e Luxury')
        self.assertEqual(item['features'], ['Premium Sound System'])
        self.assertNotIn('audio', item)
        self.assertNotIn('wheelSize', item)
        self.assertAlmostEqual(item['distance'], 18, delta=0.1)
        second = listing(source='Edmunds', url='https://example.org/other', features=['Mark Levinson'])
        raw.update(rz.wheels('20 Premium Alloy Wheels', raw['url']))
        second.update(rz.wheels('18" Wheels', second['url']))
        item, = assemble.assemble([[second], [raw]])
        self.assertEqual(item['source'], 'Cars.com')
        self.assertEqual(item['audio'], 'Mark Levinson')
        self.assertIn('Edmunds', item['audioEvidence'])
        self.assertNotIn('wheelSize', item)
        second['seller'] = 'Different seller'
        item, = assemble.assemble([[raw], [second]])
        self.assertNotIn('audio', item)
        self.assertEqual(item['wheelSize'], 20)

    def test_edmunds_linked_offer(self):
        vin = listing()['vin']
        graph = [
            {'@type': 'Vehicle', 'manufacturer': 'Lexus', 'name': '2023 Lexus RZ 450e Luxury',
             'vehicleIdentificationNumber': vin, 'vehicleModelDate': 2023,
             'model': {'@id': 'style'}, 'offers': [{'@id': 'offer'}]},
            {'@id': 'offer', 'price': 30000, 'availability': 'https://schema.org/InStock',
             'seller': {'@id': 'dealer'}},
            {'@id': 'dealer', 'name': 'Test Dealer',
             'address': {'addressLocality': 'Alpharetta', 'addressRegion': 'GA', 'postalCode': '30009'}},
        ]
        page = '<script type="application/ld+json">' + json.dumps({'@graph': graph}) + '</script>'
        self.assertFalse(list(edmunds.parse(page)))
        page += f'<div class="clickable-card test"><a href="/lexus/rz/2023/vin/{vin}/">Car</a></div>'
        item, = edmunds.parse(page)
        self.assertEqual(item['trim'], '450e Luxury')
        self.assertEqual(item['seller'], 'Test Dealer')

    def test_original_watchlist(self):
        for model in ('NX', 'RX'):
            self.assertFalse(assemble.assemble([[listing(model=model, trim='350')]]))
            hybrid, = assemble.assemble([[listing(model=model, trim='350h Premium')]])
            self.assertEqual(hybrid['fuel'], 'Hybrid')
            plug, = assemble.assemble([[listing(model=model, trim='450h+', year=2024)]])
            self.assertEqual(plug['fuel'], 'Plug-in hybrid')
        self.assertFalse(assemble.assemble([[listing(model='RAV4', year=2025, trim='SE')]]))
        rav, = assemble.assemble([[listing(model='RAV4', year=2026, trim='XSE')]])
        self.assertEqual(rav['fuel'], 'Hybrid')
