"""Warszawa Centralna, Emilii Plater entrance. See README for the April 2026
front view and August 2025 side view. Dimensions are estimates on the 1 m grid.
"""
import numpy as np

BOX = (2701, 2793, 373, 517)


def station(vol, g, pal, note):
    r0, r1, c0, c1 = BOX
    ground = int(g[2747, 444])
    hall = vol[ground:ground + 24, r0:r1, c0:c1]
    roof = hall[17] != 0
    if roof.sum() < 9000:
        note("Centralna: roof missing, keeping input geometry")
        return
    glass = pal((80, 100, 116), 24)
    steel = pal((176, 184, 188), 6)
    trim = pal((236, 236, 224), 0)
    skin = pal((160, 176, 176), 12)
    panel = pal((64, 68, 72), 0)
    nameplate = pal((64, 68, 72), 23)

    # Keep the ground-level passages. The continuous window strip sits
    # between two dark bands, with the clerestory set back above them.
    y, x = np.mgrid[r0:r1, c0:c1]
    hall[4:, roof] = 0
    inner = roof & (x >= 388) & (x <= 506) & (y >= 2719) & (y <= 2775)
    hall[4:12, inner] = panel
    hall[6:9, inner] = glass
    upper = inner & (y >= 2725) & (y <= 2769)
    hall[12:19, upper] = glass
    hall[12:14, upper & (x == 506)] = panel
    # The east sign spans about a third of the 88 m canopy. Its thin strokes
    # are drawn on the east faces of this strip by voxelMaterial.ts.
    hall[11:14, (x == 506) & (y >= 2732) & (y < 2762)] = nameplate

    # The middle vault dips over the two supports, then the outer wings
    # sweep upward. Fill the space between the arch and the straight fascia.
    rr, cc = np.nonzero(roof)
    d = abs(rr + r0 - 2747)
    soffit = np.rint(np.where(d <= 21, 19 - 2 * (d / 21) ** 2,
                              17 + 2 * ((d - 21) / 23) ** 2)).astype(int)
    for h in range(17, 20):
        mask = soffit <= h
        hall[h, rr[mask], cc[mask]] = trim
    hall[20, roof] = skin
    for r in (2726, 2768):
        for c in (381, 510):
            vol[int(g[r, c]):ground + 17, r, c] = steel
            vol[ground + 16, r - 1:r + 2, c - 1:c + 2] = trim
    for r in (2720, 2733, 2761, 2774):
        vol[int(g[r, 506]):ground + 5, r:r + 2, 505:507] = steel
    note("Centralna: recessed entrance and canopy", int(roof.sum()), "m²")
