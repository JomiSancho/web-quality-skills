"""Read-only UTF-8 source checks. Interpret findings alongside the rendered DOM."""
import json
from html.parser import HTMLParser
from pathlib import Path
import sys


class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.flags = dict.fromkeys(('doctype', 'lang', 'charset', 'viewport', 'title'), False)
        self.title = None
        self.excluded = []
        self.problems = []

    def handle_decl(self, decl):
        if decl.lower().split() == ['doctype', 'html']:
            self.flags['doctype'] = True

    def handle_starttag(self, tag, attrs):
        if tag in ('svg', 'template', 'noscript', 'textarea', 'style', 'script'):
            self.excluded.append(tag)
        if self.excluded:
            return
        a = {key: (value or '').strip() for key, value in reversed(attrs)}
        if tag == 'html':
            self.flags['lang'] |= bool(a.get('lang'))
        elif tag == 'meta':
            if a.get('name', '').lower() == 'viewport':
                self.flags['viewport'] |= bool(a.get('content'))
            if a.get('http-equiv', '').lower() == 'content-type':
                a['charset'] = a.get('content', '').lower().partition('charset=')[2].strip()
            self.flags['charset'] |= a.get('charset', '').lower() == 'utf-8'
        elif tag == 'title':
            self.title = []
        if tag == 'img' and 'alt' not in a:
            self.problems.append((self.getpos()[0], 'image-alt'))
        if any(a.get(k, '').lower().startswith('http://') for k in ('src', 'href', 'action')):
            self.problems.append((self.getpos()[0], 'http-url'))

    def handle_endtag(self, tag):
        if self.excluded:
            if self.excluded[-1] == tag:
                self.excluded.pop()
        elif tag == 'title' and self.title is not None:
            self.flags['title'] |= bool(''.join(self.title).strip())
            self.title = None

    def handle_data(self, data):
        if self.title is not None and not self.excluded:
            self.title.append(data)


def scan(target):
    directory = target.is_dir()
    if not directory and not target.is_file():
        raise ValueError('Provide an existing file or directory')
    paths = sorted(p for p in target.rglob('*') if p.suffix.lower() in ('.html', '.htm')
                   and not p.is_symlink() and p.is_file()) if directory else [target]
    issues, warnings = [], []
    for path in paths:
        doc = Document()
        doc.feed(path.read_text(encoding='utf-8-sig'))
        doc.close()
        name = path.relative_to(target) if directory else path.name
        for key, present in doc.flags.items():
            if not present:
                group = warnings if key == 'charset' else issues
                group.append(f'{name}:0: missing or invalid {key}')
        for line, rule in doc.problems:
            warnings.append(f'{name}:{line}: {rule}')
    status = 'fail' if issues or warnings else 'pass' if paths else 'no-data'
    return dict(success=True, scope='source', status=status, files=len(paths),
                issueCount=len(issues), warningCount=len(warnings),
                issues=issues[:100], warnings=warnings[:100],
                truncated=max(len(issues), len(warnings)) > 100)


if __name__ == '__main__':
    try:
        if len(sys.argv) != 2 or not sys.argv[1]:
            raise ValueError('Pass one HTML file or directory')
        print(json.dumps(scan(Path(sys.argv[1]))))
    except (ValueError, OSError, AssertionError) as error:
        print(json.dumps(dict(success=False, status='no-data', error=dict(
            type='invalid_input', message=str(error), retryable=False,
            suggestion='Check the path, permissions and UTF-8 encoding'))))
        sys.exit(1)
