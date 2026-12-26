"""Rebuilds preview.html from preview.src.html and tokens.css, so that the preview always shows the real values.
   python design-system/klasso/build-preview.py   (after: node <skill>/scripts/generate-tokens.cjs --config tokens.json -o tokens.css)"""
import io, os
here = os.path.dirname(os.path.abspath(__file__))
read = lambda name: io.open(os.path.join(here, name), encoding='utf-8').read()
page = read('preview.src.html').replace('/*__TOKENS__*/', read('tokens.css'))
io.open(os.path.join(here, 'preview.html'), 'w', encoding='utf-8', newline='\n').write(page)
print('preview.html', len(page), 'characters')
