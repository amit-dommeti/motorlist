"""U.S. electric RZ badges. The 450e is unrelated to the 450h+ plug-in."""
import re

YEARS = {
    '300e': (2024, 2025),
    '350e': (2026, 2027),
    '450e': (2023, 2024, 2025, 2026, 2027),
    '550e': (2026, 2027),
}
DRIVE = {'300e': 'FWD', '350e': 'FWD', '450e': 'AWD', '550e': 'AWD'}
VIN_YEAR = {2023: 'P', 2024: 'R', 2025: 'S', 2026: 'T', 2027: 'V'}
WHEELS = re.compile(
    r'\b(?:Wheels:\s*)?(?P<size>18|20)(?:-?inch|["″”]|\x27\x27)?\s+'
    r'(?:(?:\d+-spoke|premium|alloy|aluminum|machined|black)\s+)*wheels?\b'
    r'|\bWheels:\s*(?P<label>18|20)\b', re.I)


def wheels(text, url):
    """Use VIN-specific wheel descriptions only. Some pages mention both options."""
    matches = {int(m['size'] or m['label']): m.group() for m in WHEELS.finditer(text)}
    if len(matches) != 1:
        return {}
    size, description = matches.popitem()
    return dict(wheelSize=size, wheelEvidence=description, wheelSource=url)


def audio_source(items):
    for item in items:
        for feature in item.get('features', []):
            if (isinstance(feature, str) and len(feature) <= 115
                    and re.search(r'\bmark\s*levinson\b', feature, re.I)
                    and not re.search(r'\b(no|without|optional)\b', feature, re.I)):
                return item['source']
    return None


def trim_for(year, text):
    """Keep only a single valid badge and explicitly listed grade."""
    text = re.sub(r'\bRZ(?=\d)', 'RZ ', str(text), flags=re.I)
    badges = {v.lower() for v in re.findall(r'\b(\d{3}e)\b', text, re.I)}
    if len(badges) != 1 or re.search(r'\b(?:hybrid|\d{3}h)\b', text, re.I):
        return None
    badge = badges.pop()
    if year not in YEARS.get(badge, ()):
        return None
    grades = {g for g, pattern in [('Premium', r'\bpremium\b'), ('Luxury', r'\bluxury\b'),
                                   ('F SPORT', r'\bf[ -]?sport\b')] if re.search(pattern, text, re.I)}
    if len(grades) > 1 or (grades and ('F SPORT' in grades) != (badge == '550e')):
        return None
    return ' '.join([badge, *grades])
