"""The missile cruiser (the player's ship since 2026-12-11) as SVG, for the app
icon. A port of src/v3/ui/cruiser.ts paintCruiser + paintCruiserMountsAtRest in
the navy skin (render.ts CARRIER_SKINS.navy), in hull units, bow +x, port -y.
    python3 -I tools/store/cruiser_svg.py   # prints the <g> to paste into an icon
"""
import math

PORT = [91, 0, 86, -2.5, 80, -4.9, 72, -7.6, 62, -10.2, 50, -12.5, 38, -14, 26, -14.8, 14, -15, -66, -15, -74, -14.6,
        -80, -13.4, -83.6, -11.4, -85, -8.5]


def mirrored(p):
    out = list(p)
    for i in range(len(p) - 2, 1, -2):
        if p[i + 1] != 0:
            out += [p[i], -p[i + 1]]
    return out


HULL = mirrored(PORT)
DECK = [v * 0.84 if i % 2 else v * 0.975 - 0.6 for i, v in enumerate(HULL)]
S = dict(deck='#5b6570', edge='#8b98a5', marks='rgba(255,255,255,0.62)', lines='rgba(240,200,70,0.75)',
         hull='#4b545e', house='#8e99a3', top='#a7b1bb', gun='#9aa5b0')
GUN_R = 8.4


def mix(a, b, k):
    x = [int(a[i:i + 2], 16) for i in (1, 3, 5)]
    y = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join('%02x' % round(v + (w - v) * k) for v, w in zip(x, y))


def pts(p):
    return ' '.join('%.2f,%.2f' % (p[i], p[i + 1]) for i in range(0, len(p), 2))


def poly(p, fill, extra=''):
    return '<polygon points="%s" fill="%s"%s/>' % (pts(p), fill, extra)


def rect(x, y, w, h, fill, extra=''):
    return '<rect x="%.2f" y="%.2f" width="%.2f" height="%.2f" fill="%s"%s/>' % (x, y, w, h, fill, extra)


def dot(x, y, r, fill):
    return '<circle cx="%.2f" cy="%.2f" r="%.2f" fill="%s"/>' % (x, y, r, fill)


def block(x0, y0, x1, y1, col, k=1.5):
    o = [poly([x0 + k, y0, x1 - k, y0, x1, y0 + k, x1, y1 - k, x1 - k, y1, x0 + k, y1, x0, y1 - k, x0, y0 + k], col,
              ' stroke="rgba(12,16,20,0.75)" stroke-width="0.55"')]
    o.append(rect(x0 + k, y0 + 0.1, x1 - x0 - 2 * k, 0.8, 'rgba(255,255,255,0.16)'))
    o.append(rect(x0 + k, y1 - 1.1, x1 - x0 - 2 * k, 1, 'rgba(0,0,0,0.18)'))
    return ''.join(o)


def radar(x, y, a, ln=8.4):
    return '<g transform="translate(%.2f %.2f) rotate(%.2f)">%s</g>' % (
        x, y, math.degrees(a), rect(-1.3, -ln / 2, 2.4, ln, '#232a31', ' stroke="rgba(160,180,200,0.45)" stroke-width="0.35"'))


def ciws(x, y, a):
    return ('<g transform="translate(%.2f %.2f)">%s%s<g transform="rotate(%.2f)">%s'
            '<ellipse cx="-0.4" cy="0" rx="2.1" ry="1.8" fill="#eef1f3" stroke="rgba(12,16,20,0.6)" stroke-width="0.35"/></g></g>') % (
        x, y, dot(0.5, 0.8, 2.9, 'rgba(0,0,0,0.3)'), dot(0, 0, 2.8, '#59636d'), math.degrees(a), rect(1, -0.5, 3.8, 1, '#20262b'))


def mk45(r, ang):
    ln = r * 2.4
    x0 = r * 0.3
    bw = r * 0.36
    col = S['gun']
    o = [rect(x0, -bw / 2 - 0.35, ln + 0.4, bw + 0.7, '#1c2227'), rect(x0, -bw / 2, ln, bw, '#3a434b'),
         rect(x0, -bw / 2, ln, bw * 0.3, 'rgba(255,255,255,0.22)'), rect(x0 + ln - r * 0.32, -bw * 0.7, r * 0.32, bw * 1.4, '#15191d'),
         poly([r * 0.95, -r * 0.42, r * 0.95, r * 0.42, -r * 0.2, r * 0.86, -r, r * 0.62, -r, -r * 0.62, -r * 0.2, -r * 0.86], col,
              ' stroke="rgba(8,12,16,0.9)" stroke-width="0.7"'),
         poly([r * 0.72, -r * 0.26, r * 0.72, 0, -r * 0.72, 0, -r * 0.72, -r * 0.42, -r * 0.2, -r * 0.62], mix(col, '#ffffff', 0.35))]
    return '<g transform="rotate(%.2f)">%s</g>' % (math.degrees(ang), ''.join(o))


def cells(x, y):
    cols, rows, cell = 6, 4, 2.6
    w, h = cols * cell, rows * cell
    lid = mix(S['gun'], '#5d6771', 0.5)
    o = [rect(x - w / 2 - 0.8, y - h / 2 - 0.8, w + 1.6, h + 1.6, '#1e242a')]
    for i in range(cols):
        for j in range(rows):
            cx, cy = x - w / 2 + i * cell, y - h / 2 + j * cell
            o.append(rect(cx + 0.3, cy + 0.3, cell - 0.6, cell - 0.6, lid))
            o.append(rect(cx + 0.3, cy + 0.3, cell - 0.6, 0.45, 'rgba(255,255,255,0.14)'))
    return ''.join(o)


def cruiser(outline=3.0):
    """`outline`: a dark rim round the hull (hull units), so it reads at icon size against the dark background."""
    o = ['<g stroke-linejoin="round">']
    if outline:
        o.append('<polygon points="%s" fill="#03080c" stroke="#03080c" stroke-width="%.1f"/>' % (pts(HULL), outline * 2))
    o.append('<g transform="translate(1.8 2.8)">%s</g>' % poly(HULL, 'rgba(0,0,0,0.32)'))
    o.append(poly(HULL, S['hull']))
    o.append(poly(DECK, S['deck']))
    seams = ''.join('M%d -13V13' % x for x in range(-78, 84, 10))
    o.append('<path d="%s" stroke="rgba(0,0,0,0.12)" stroke-width="0.4"/>' % seams)
    lines = ''.join('M74 %.1fL56 %.1fM-60 %.1fL-79 %.1f' % (s * 4.6, s * 9.2, s * 11.2, s * 10.2) for s in (-1, 1))
    o.append('<path d="%s" stroke="%s" stroke-width="0.6" stroke-dasharray="2.2 1.6" fill="none"/>' % (lines, S['lines']))
    o.append(dot(82, -2.4, 0.9, '#2b3137') + dot(82, 2.4, 0.9, '#2b3137'))
    o.append('<path d="M76 -5L79 0L76 5" stroke="rgba(20,24,28,0.6)" stroke-width="0.8" fill="none"/>')
    house, top = S['house'], S['top']
    o.append(poly([8, -9.5, 38, -9.5, 40, 12.5, 10, 12.5], 'rgba(0,0,0,0.26)'))
    o.append(block(6, -10.6, 36, 10.6, house, 3.6))
    for x, y, a in [(35, -8, -0.65), (35, 8, 0.65), (8, -10.4, -1.57), (8, 10.4, 1.57)]:
        o.append(radar(x, y, a))
    o.append(block(15, -6.6, 33, 6.6, top, 2.6))
    o.append(rect(31.2, -4.8, 1, 9.6, '#16202a'))
    o.append('<path d="M22 -7.4L22 7.4M18 0L26 0" stroke="#262d34" stroke-width="0.9"/>')
    o.append(dot(22, 0, 1.9, '#eef1f4'))
    for x in (0, -16):
        o.append(rect(x - 4, -4, 10.5, 11, 'rgba(0,0,0,0.25)'))
        o.append(block(x - 5, -5.2, x + 5, 5.2, mix(house, '#000000', 0.12), 1.6))
        for s in (-1, 1):
            o.append(rect(x - 3.5, s * 2.5 - 1.4, 7, 2.8, '#121619'))
    o.append(rect(-41, -8, 17, 19.5, 'rgba(0,0,0,0.24)'))
    o.append(block(-43, -9.8, -26, 9.8, house, 3))
    for x, y, a in [(-42.6, -6.8, 0.62), (-42.6, 6.8, -0.62)]:
        o.append(radar(x, y, a, 7.6))
    o.append(block(-38, -5, -29, 5, top, 1.6))
    o.append(ciws(39, -8, -math.pi / 2))
    o.append(ciws(-45.5, 9.2, math.pi / 2))
    for s in (-1, 1):
        o.append(rect(-64, s * 9.4 - 1.6, 7, 3.2, '#3b444d', ' stroke="rgba(12,16,20,0.6)" stroke-width="0.35"'))
    o.append('<polygon points="%s" fill="none" stroke="%s" stroke-width="1"/>' % (pts(HULL), S['edge']))
    # The mounts at rest: the missile cells, then each gun on its barbette (fore ahead, aft astern).
    o.append(cells(46, 0) + cells(-54, 0))
    for (x, y), ang in (((64, 0), 0), ((-70, 0), math.pi)):
        o.append('<g transform="translate(%d %d)">%s%s%s%s</g>' % (
            x, y, dot(0.7, 1.1, GUN_R * 1.12, 'rgba(0,0,0,0.35)'), dot(0, 0, GUN_R * 1.06, '#2f373f'),
            dot(0, 0, GUN_R * 0.98, '#3c454e'), mk45(GUN_R, ang)))
    o.append('</g>')
    return ''.join(o)


if __name__ == '__main__':
    print(cruiser())
