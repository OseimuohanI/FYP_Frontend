"""Version local CSS/JS URLs so updated pages cannot reuse an old asset revision."""
from hashlib import sha256
from pathlib import Path
import re

FRONTEND = Path(__file__).resolve().parents[1]
ASSET_URL = re.compile(r'(?P<prefix>\b(?:src|href)=["\'])(?P<path>[^"\'?#]+\.(?:css|js))(?:\?[^"\']*)?(?P<quote>["\'])')


def version_html(source: str, directory: Path = FRONTEND) -> str:
    def replace(match):
        path = match['path']
        if '://' in path or path.startswith(('/', '//')):
            return match.group(0)
        asset = (directory / path).resolve()
        if not asset.is_relative_to(directory.resolve()) or not asset.is_file():
            return match.group(0)
        revision = sha256(asset.read_bytes()).hexdigest()[:12]
        return f"{match['prefix']}{path}?v={revision}{match['quote']}"

    return ASSET_URL.sub(replace, source)


def main():
    changed = []
    for page in FRONTEND.glob('*.html'):
        before = page.read_text()
        after = version_html(before)
        if before != after:
            page.write_text(after)
            changed.append(page.name)
    print('Frontend asset versions: ' + (', '.join(changed) if changed else 'up to date'))


if __name__ == '__main__':
    main()
