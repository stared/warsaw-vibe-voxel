"""Warszawa Centralna, main hall. References in window_photos.json, 0896 and 0897.

Use the surveyed roof outline. At metre resolution the curved canopy is
represented by stepped strips, and the glazed hall by a recessed curtain wall.
"""
import numpy as np

BOX = (2701, 2793, 373, 517)

# Five rows of three pixels (five for W), most significant bit on the left.
LETTERS = {
    "W": (17, 17, 21, 21, 10), "A": (2, 5, 7, 5, 5), "R": (6, 5, 6, 5, 5),
    "S": (7, 4, 7, 1, 7), "Z": (7, 1, 2, 4, 7), "C": (7, 4, 4, 4, 7),
    "E": (7, 4, 6, 4, 7), "N": (9, 13, 11, 9, 9), "T": (7, 2, 2, 2, 2),
    "L": (4, 4, 4, 4, 7), " ": (0,) * 5,
}


def station(vol, g, pal, note):
    r0, r1, c0, c1 = BOX
    ground = int(g[2747, 444])
    hall = vol[ground:ground + 24, r0:r1, c0:c1]
    roof = hall[17] != 0
    if roof.sum() < 9000:
        note("Centralna: roof missing, keeping input geometry")
        return
    glass = pal((80, 112, 132), 2)
    steel = pal((176, 184, 188), 6)
    trim = pal((236, 236, 224), 0)
    skin = pal((160, 176, 176), 12)
    dark = pal((32, 52, 72), 0)
    neon = pal((176, 224, 252), 16)

    # Keep the existing ground-level passages and pillars. Above them the
    # concourse glazing sits back from the projecting white fascia.
    y, x = np.mgrid[r0:r1, c0:c1]
    hall[4:, roof] = 0
    inner = roof & (x >= 388) & (x <= 503) & (y >= 2719) & (y <= 2775)
    hall[4:19, inner] = glass
    hall[4, inner] = hall[11, inner] = steel
    hall[5:17, inner & ((x - 388) % 8 == 0) & ((y == 2719) | (y == 2775))] = steel
    # A shallow barrel spanning north to south, with a slim projecting lip.
    rr, cc = np.nonzero(roof)
    top = 20 - np.rint(3 * ((rr + r0 - 2747) / 44) ** 2).astype(int)
    hall[top - 1, rr, cc] = trim
    hall[top, rr, cc] = skin
    for r in (2713, 2781):
        for c in range(393, 503, 18):
            vol[int(g[r, c]):ground + 18, r, c] = steel
            vol[ground + 16:ground + 18, r, c - 2:c + 3] = trim
    # The glazed east end above the main entrance, facing Emilii Plater.
    for r in (2720, 2733, 2761, 2774):
        vol[int(g[r, 503]):ground + 5, r:r + 2, 502:504] = steel
    # Keep the lettering in one plane beneath the projecting lip.
    vol[ground + 9:ground + 16, 2708:2786, 504:511] = dark
    vol[ground + 16:ground + 18, 2708:2786, 504:511] = glass
    text = "WARSZAWA CENTRALNA"
    widths = [max(LETTERS[ch]).bit_length() or 3 for ch in text]
    # Facing west, left to right runs south to north.
    left = 2747 + sum(w + 1 for w in widths) // 2
    for ch, width in zip(text, widths):
        for j, bits in enumerate(LETTERS[ch]):
            for i in range(width):
                if bits & (1 << (width - 1 - i)):
                    r = left - i
                    vol[ground + 14 - j, r, 510] = neon
        left -= width + 1
    note("Centralna: glazed hall and canopy", int(roof.sum()), "m²")
