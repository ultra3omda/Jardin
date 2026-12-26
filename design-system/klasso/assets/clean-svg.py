"""Cleans an illustration that the image generator returned as SVG, without redrawing it:
   takes away the background painted over the whole canvas, and gives every dark shape the ink of the system.
   The provenance block (<metadata>) is kept.   python clean-svg.py <in.svg> <out.svg>"""
import io, re, sys

INK = (20, 38, 46)          # --primitive-color-ink-900
DARK = 90                   # a shape whose three channels are all under this is an outline, hair or a shadow

def clean(svg: str) -> tuple[str, int, int]:
    width = float(re.search(r'viewBox="0 0 ([\d.]+) ', svg).group(1))
    full_canvas = re.compile(r'<path[^>]* d="M 0 0 L %g 0 [^"]*"[^>]*/>\s*' % width)
    svg, backgrounds = full_canvas.subn('', svg)
    recoloured = 0
    def ink(match: re.Match) -> str:
        nonlocal recoloured
        channels = tuple(int(c) for c in match.groups())
        if max(channels) < DARK and channels != INK:
            recoloured += 1
            return 'rgb(%d,%d,%d)' % INK
        return match.group(0)
    return re.sub(r'rgb\((\d+),\s*(\d+),\s*(\d+)\)', ink, svg), backgrounds, recoloured

if __name__ == '__main__':
    source, target = sys.argv[1:3]
    result, backgrounds, recoloured = clean(io.open(source, encoding='utf-8').read())
    io.open(target, 'w', encoding='utf-8', newline='\n').write(result)
    print(f'{target}: {backgrounds} fond(s) retiré(s), {recoloured} forme(s) passée(s) à l’encre, {len(result.encode("utf-8"))} octets')
