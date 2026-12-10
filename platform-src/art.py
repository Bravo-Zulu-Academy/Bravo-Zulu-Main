"""Artwork for the Bravo Zulu site: international maritime signal flags and the three school emblems.

The flags are the real signal flags. B + Z is the signal for "well done"; each school flies the
flag of its initial: K (Kilo) for Kea, O (Oscar) for Orca, T (Tango) for Tuatara.
"""

RED, YELLOW, BLUE, BLACK, WHITE = "#D7262E", "#FFC915", "#1D4FA0", "#000000", "#FFFFFF"
EDGE = 'stroke="#10213A" stroke-opacity=".18" stroke-width="1" vector-effect="non-scaling-stroke"'


def _svg(view, body, label, cls):
    a11y = f'role="img" aria-label="{label}"' if label else 'aria-hidden="true" focusable="false"'
    return f'<svg class="{cls}" viewBox="{view}" {a11y}>{body}</svg>'


def flag(letter, label=True, cls="flag"):
    """A signal flag, 60 x 40 (Bravo is a swallowtail of the same size)."""
    names = {"B": "Bravo", "Z": "Zulu", "K": "Kilo", "O": "Oscar", "T": "Tango"}
    if letter == "B":
        body = f'<polygon points="0,0 60,0 46,20 60,40 0,40" fill="{RED}" {EDGE}/>'
    elif letter == "Z":
        body = (f'<polygon points="0,0 60,0 30,20" fill="{YELLOW}"/>'
                f'<polygon points="60,0 60,40 30,20" fill="{BLUE}"/>'
                f'<polygon points="60,40 0,40 30,20" fill="{RED}"/>'
                f'<polygon points="0,40 0,0 30,20" fill="{BLACK}"/>'
                f'<rect width="60" height="40" fill="none" {EDGE}/>')
    elif letter == "K":
        body = (f'<rect width="30" height="40" fill="{YELLOW}"/><rect x="30" width="30" height="40" fill="{BLUE}"/>'
                f'<rect width="60" height="40" fill="none" {EDGE}/>')
    elif letter == "O":
        body = (f'<polygon points="0,0 60,40 0,40" fill="{YELLOW}"/><polygon points="0,0 60,0 60,40" fill="{RED}"/>'
                f'<rect width="60" height="40" fill="none" {EDGE}/>')
    elif letter == "T":
        body = (f'<rect width="20" height="40" fill="{RED}"/><rect x="20" width="20" height="40" fill="{WHITE}"/>'
                f'<rect x="40" width="20" height="40" fill="{BLUE}"/><rect width="60" height="40" fill="none" {EDGE}/>')
    else:
        raise ValueError(letter)
    lab = f'Signal flag {names[letter]} ({letter})' if label else ""
    return _svg("0 0 60 40", body, lab, cls)


# ---------- School emblems: each creature in a round badge with its home ----------

def _kea_bird():
    # The Kea Flight School mascot, as in the app.
    return '''<path fill="#55662A" d="M9 64 C9 47 17 34 30 31 C45 28 55 39 56 53 L57 64 Z"/>
  <path fill="#E8641B" d="M11 64 C13 55 18 48 25 46 C24 52 22 58 21 64 Z"/>
  <path fill="none" stroke="#3C4A18" stroke-width="1.6" stroke-linecap="round" d="M25 42 q4 3 8 0 M33 46 q4 3 8 0 M41 42 q4 3 8 0 M28 53 q4 3 8 0 M38 55 q4 3 8 0"/>
  <ellipse fill="#6E8030" cx="33" cy="25" rx="15" ry="14"/>
  <path fill="none" stroke="#3C4A18" stroke-width="1.6" stroke-linecap="round" d="M25 23 q3 2 6 0 M29 16 q3 2 6 0"/>
  <path fill="#3A3F46" d="M43 18 C54 17 60 26 56.5 38 C55 33.5 51 30.5 46 30 Z"/>
  <path fill="#727985" d="M45 29 C49 30 51 32.5 51 35.5 C48 34.5 46 33 44 32 Z"/>
  <circle fill="#16110C" cx="38" cy="21" r="3.4"/><circle fill="#FFFFFF" cx="39.2" cy="19.8" r="1.1"/>
  <path fill="none" stroke="#1E232B" stroke-width="3" stroke-linecap="round" d="M21 19 C22 7 41 4 47 12"/>
  <rect fill="#1E232B" x="16" y="18" width="8" height="12" rx="3.5"/>
  <path fill="none" stroke="#1E232B" stroke-width="1.8" stroke-linecap="round" d="M20 30 C20 36 25 39 30 39"/>
  <circle fill="#1E232B" cx="31" cy="39" r="2.2"/>'''


def emblem_kea(label="Kea, a mountain parrot, wearing a pilot's headset"):
    body = (f'<circle cx="50" cy="50" r="50" fill="{YELLOW}"/>'
            '<path d="M0 78 L22 56 L34 66 L52 44 L74 68 L86 58 L100 72 L100 100 L0 100 Z" fill="#F2D35C"/>'
            '<path d="M44 51 L52 44 L60 53 L55 51 L51 55 L48 51 Z" fill="#FFFFFF" opacity=".85"/>'
            f'<g transform="translate(12 22) scale(1.22)">{_kea_bird()}</g>')
    return _svg("0 0 100 100", f'<defs><clipPath id="ck"><circle cx="50" cy="50" r="50"/></clipPath></defs><g clip-path="url(#ck)">{body}</g>', label, "emblem")


def emblem_orca(label="Orca leaping over a wave"):
    orca = '''
  <path fill="#11161D" d="M21 42 C30 31 47 25 64 25 C78 25 90 30 96 38 C98 41 97 44 94 46 C86 51 72 54 58 54 C44 54 32 50 21 46 Z"/>
  <path fill="#11161D" d="M23 44 C17 40 11 37 5 36 C9 41 11 44 12 46 C10 49 8 53 6 58 C12 55 18 51 24 47 Z"/>
  <path fill="#11161D" d="M54 27 C55 18 58 10 63 5 C64 13 67 20 72 26 Z"/>
  <path fill="#11161D" d="M70 50 C73 57 71 63 65 66 C63 60 64 55 66 51 Z"/>
  <path fill="#FFFFFF" d="M97 42 C92 48 80 51 68 51 C63 51 60 50 57 49 C63 47 72 46 80 45 C88 44 93 43 97 42 Z"/>
  <path fill="#FFFFFF" d="M36 50 C33 47 32 44 34 42 C40 46 47 49 55 51 C48 52 41 52 36 50 Z"/>
  <path fill="#C9D3DA" d="M52 28 C60 26 68 27 74 29 C68 31 59 32 52 31 Z"/>
  <ellipse fill="#FFFFFF" cx="82" cy="33" rx="7" ry="3.1" transform="rotate(-14 82 33)"/>
  <circle fill="#FFFFFF" cx="89.5" cy="37.5" r="2.3"/><circle fill="#11161D" cx="90" cy="37.6" r="1.2"/>'''
    body = (f'<circle cx="50" cy="50" r="50" fill="#2B6CB8"/>'
            '<path d="M0 66 C10 60 20 60 30 66 S50 72 60 66 S80 60 90 66 S104 70 110 66 L110 100 L0 100 Z" fill="#1D4FA0"/>'
            '<path d="M0 66 C10 60 20 60 30 66 S50 72 60 66 S80 60 90 66 S104 70 110 66" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" opacity=".9"/>'
            '<path d="M14 80 C20 77 26 77 32 80 M58 86 C64 83 70 83 76 86" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity=".55"/>'
            '<circle cx="22" cy="60" r="2" fill="#FFFFFF" opacity=".8"/><circle cx="28" cy="55" r="1.4" fill="#FFFFFF" opacity=".7"/>'
            f'<g transform="translate(2 8) rotate(-8 50 40)">{orca}</g>')
    return _svg("0 0 100 100", f'<defs><clipPath id="co"><circle cx="50" cy="50" r="50"/></clipPath></defs><g clip-path="url(#co)">{body}</g>', label, "emblem")


def _crest():
    # Spines along the tuatara's back, following the line of its back.
    def base(x):
        return 34.2 + 7.6 * ((76 - x) / 40) ** 2 if x < 76 else 34.2 + (x - 76) * 0.02
    pts = []
    xs = list(range(36, 92, 4))
    for x in xs:
        pts.append(f"{x},{base(x) + 0.6:.1f}")
        tip = base(x + 2) - (4.6 if 44 <= x <= 84 else 3)
        pts.append(f"{x + 2},{tip:.1f}")
    pts.append(f"{xs[-1] + 4},{base(xs[-1] + 4) + 0.6:.1f}")
    return '<polygon fill="#F1E9C9" points="' + " ".join(pts) + '"/>'


def emblem_tuatara(label="Tuatara on a rock"):
    tuatara = f'''
  <path fill="#3F4F22" d="M46 50 C45 56 43 60 39 63 L44 63 C47 60 50 56 51 51 Z"/>
  <path fill="#3F4F22" d="M82 47 C84 53 84 58 82 62 L86 62 C88 58 88 53 86 48 Z"/>
  <path fill="#5E7330" d="M33 46 C23 46 13 50 5 58 C10 58 14 56 19 54 C25 52 29 51 34 51 Z"/>
  <path fill="#6F8538" d="M32 44 C42 36 60 33 76 34 C83 34.5 88 35 92 33 C100 27 110 29 114 35 C117 40 114 45 106 46.5 C99 48 92 48 86 47 C78 51 62 55 48 55 C40 55 34 52 30 48 Z"/>
  {_crest()}
  <path fill="#A9B86A" d="M48 52 C60 52 72 50 84 47 C78 51 64 54.5 50 54.5 Z"/>
  <ellipse fill="#4E6127" cx="54" cy="43" rx="2.6" ry="1.6"/><ellipse fill="#4E6127" cx="63" cy="42" rx="2.2" ry="1.4"/>
  <ellipse fill="#4E6127" cx="72" cy="41.5" rx="2.4" ry="1.5"/><ellipse fill="#4E6127" cx="45" cy="45" rx="2" ry="1.3"/>
  <path fill="#4E6127" d="M78 47 C81 53 81 58 78 63 L83 63 C85 58 85 53 83 48 Z"/>
  <path fill="#4E6127" d="M40 50 C40 56 37 60 33 63 L38 63 C41 60 44 56 45 51 Z"/>
  <path d="M31 63 L41 63 M76 63 L86 63" stroke="#3F4F22" stroke-width="2" stroke-linecap="round"/>
  <circle fill="#F1B83A" cx="104" cy="36" r="3.8"/><ellipse fill="#11161D" cx="104.2" cy="36" rx="1.1" ry="2.9"/>
  <circle fill="#FFFFFF" cx="102.8" cy="34.4" r=".9"/>
  <path d="M105 44 C108 45 111 44.2 113 41.5" fill="none" stroke="#2E3A18" stroke-width="1.3" stroke-linecap="round"/>'''
    body = ('<circle cx="50" cy="50" r="50" fill="#9FC28A"/>'
            '<path d="M0 30 C14 22 26 26 36 20 C48 13 62 18 74 12 C86 6 96 10 100 8 L100 0 L0 0 Z" fill="#B8D3A5"/>'
            '<path d="M8 72 C14 58 30 60 44 62 C58 60 76 58 92 62 C100 64 104 70 104 76 L104 100 L-4 100 Z" fill="#7D8A86"/>'
            '<path d="M18 66 C30 63 40 64 50 65" fill="none" stroke="#A7B1AD" stroke-width="2" stroke-linecap="round"/>'
            f'<g transform="translate(-12 8) scale(0.9)">{tuatara}</g>')
    return _svg("0 0 100 100", f'<defs><clipPath id="ct"><circle cx="50" cy="50" r="50"/></clipPath></defs><g clip-path="url(#ct)">{body}</g>', label, "emblem")


def bz_mark(cls="bz-mark"):
    """Bravo over Zulu, as a small hoist for the logo."""
    return (f'<svg class="{cls}" viewBox="0 0 34 52" aria-hidden="true" focusable="false">'
            '<line x1="2" y1="0" x2="2" y2="52" stroke="currentColor" stroke-width="2"/>'
            f'<g transform="translate(3 3) scale(.5)">{flag("B", False, "f")[flag("B", False, "f").index(">") + 1:-6]}</g>'
            f'<g transform="translate(3 27) scale(.5)">{flag("Z", False, "f")[flag("Z", False, "f").index(">") + 1:-6]}</g>'
            '</svg>')
