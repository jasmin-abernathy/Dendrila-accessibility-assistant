"""Verify every literal translation is present in the shipped catalogs."""
import gettext
import json
import re
from pathlib import Path
domain = 'dendrila-accessibility-assistant'
languages = Path('languages')
with (languages / (domain + '-fr_FR.mo')).open('rb') as f:
    french = gettext.GNUTranslations(f)
pattern = re.compile(r"\b(?:__|esc_html__|esc_attr__)\(\s*'((?:[^'\\]|\\.)*)'\s*,\s*'" + domain + r"'\s*\)")
handles = {
    'block-guide': 'daa-block-guide', 'builder-guide': 'daa-builder-guide',
    'media-help': 'daa-media-help', 'media-role': 'daa-media-role',
    'render-audit': 'daa-render-engine', 'render-panel': 'daa-render-panel',
    'scan': 'daa-scan',
}
count = set()
for file in [*Path('includes').glob('*.php'), *Path('assets').glob('*.js')]:
    strings = {m.replace("\\'", "'").replace('\\\\', '\\') for m in pattern.findall(file.read_text())}
    count.update(strings)
    for message in strings:
        assert message in french._catalog and french.gettext(message), (file, message)
    if file.stem in handles:
        data = json.loads((languages / (domain + '-fr_FR-' + handles[file.stem] + '.json')).read_text())['locale_data']['messages']
        assert set(data) == strings | {''}, file
        for message in strings:
            assert data[message] == [french.gettext(message)], (file, message)
assert len(count) >= 440, len(count)
print(f'{len(count)} source messages verified against French MO and all seven JavaScript catalogs.')
