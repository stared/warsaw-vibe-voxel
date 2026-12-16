"""Jazdów addresses shared by the landmark labels, search index and cottage models."""

# the groups in the Finnish houses, by address on Jazdów (Wolny Jazdów map, Feb 2026, December 2026 programme for 10/2; 80th anniversary programme, Aug 2025)
GROUPS = {
    "3/5": dict(name="Chata Numinosum", en="Numinosum Cottage", kind="folk dance, dance nights", alt="tańce ludowe potańcówki śpiew", site="https://chata.numinosum.pl"),
    "3/6": dict(name="Otwarta Pracownia", en="Open Studio", kind="architecture students' studio", alt="Otwarta Pracownia Jazdów architektura wykłady", site="https://otwartapracownia.pl"),
    "3/8": dict(name="Miejskie Pszczoły", en="Urban Bees", kind="urban beekeeping", alt="pszczelarstwo pasieka", site="https://www.panstwomiasto.pl/pasieka"),
    "3/9": dict(name="Solatorium", kind="community garden", alt="ogród społecznościowy Motyka i Słońce ekologia", site="https://www.facebook.com/solatorium"),
    "3/12": dict(name="Państwomiasto", en="City-State", kind="urban farm, workshops", alt="miejska farma kurnik warsztaty PM na trawie", site="https://www.panstwomiasto.pl"),
    "3/17": dict(name="Zaczarowany Ogród", en="Enchanted Garden", kind="art, concerts, open-air cinema", alt="sztuka koncerty kino plenerowe", site="https://www.facebook.com/ZaczarowanyOgr"),
    "3/18": dict(name="Rotacyjny Dom Kultury", en="Rotating Culture Centre", kind="a new project every season", alt="Dom Kultury Śródmieście", site="https://dks.art.pl/rotacyjny-dom-kultury2"),
    "3/20": dict(name="Ambasada Muzyki Tradycyjnej", en="Embassy of Traditional Music", kind="folk music and dances", alt="Dom Tańca muzyka tradycyjna potańcówki", site="https://domtanca.art.pl"),
    "5a/1": dict(name="Fundacja Bullerbyn", en="Bullerbyn Foundation", kind="democratic school", alt="szkoła demokratyczna warsztaty dla dzieci", site="https://www.bullerbyn.pl"),
    "5a/4": dict(name="Autonomiczna Przestrzeń Edukacyjna", en="Autonomous Education Space", kind="alternative education", alt="APE edukacja alternatywna"),
    "7/14": dict(name="Ladom", kind="alternative music, improv", alt="Lado ABC koncerty impro", site="https://ladoabc.com"),
    "8/1": dict(name="Odjazdów", kind="kids' nature workshops, boatbuilding", alt="Fundacja Odjazdów Fundacja Potwory szkutnictwo", site="https://www.facebook.com/Odjazdow"),
    "8/2": dict(name="Domek Przygody", en="Adventure House", kind="outdoor education, kids' science", alt="OsiemPrzezDwa Pracownia Nauki i Przygody", site="https://naukaprzygoda.edu.pl"),
    "10/2": dict(name="Domek Pod Palmą", kind="community house", alt="Urząd Wolnego Jazdowa"),
    "10/5": dict(name="Sołectwo", en="Village Hall", kind="estate office, climate reading room", alt="Wolny Jazdów Otwarty Jazdów Czytelnia Klimatyczna", site="https://jazdow.pl"),
    "10/8": dict(name="Towarzystwo Polska-Finlandia", en="Poland–Finland Society", kind="Finnish culture", alt="kultura fińska", site="https://www.facebook.com/puolasuomiseura"),
}


def houses(osm):
    for _, _, tags, poly in osm.areas:
        number = tags.get("addr:housenumber", "")
        if tags.get("addr:street") != "Jazdów" or "/" not in number or tags.get("building") not in ("detached", "house", "ruins", "yes"):
            continue
        address = f"Jazdów {number}"
        group = GROUPS.get(number.lower(), {})
        # Keep unconfirmed occupants as aliases. The association at 5A/3
        # also has a separately mapped office under the same name.
        name = group.get("name", address)
        kind = "fire-damaged ruins" if tags["building"] == "ruins" else group.get("kind", "Finnish house")
        aliases = [address, "domek fiński domki fińskie Finnish house", group.get("alt"), group.get("en"), tags.get("name")]
        if name != address:
            kind = f"{address} · {kind}"
        facts = dict(group, name=name, kind=kind, far=220 if group else 110,
                     alt=" ".join(a for a in aliases if a and a != name))
        yield tags, facts, poly


# Ridge direction in grid coordinates, centre across the ridge at the footprint
# centroid, height above ground and roof colour. Estimated from the 2025 GUGiK
# surface and ortho. Under tree crowns, continue the neighbouring roof profile.
# The shorter wings (e.g. behind 3/18) stay down at eaves height.
ROOFS = {
    "3/4":  ("y", 1784, 5, "#797975"),
    "3/5":  ("y", 1794, 5, "#434750"),
    "3/6":  ("y", 1788, 5, "#695853"),
    "3/8":  ("y", 1777, 5, "#565859"),
    "3/9":  ("y", 1766, 5, "#484850"),
    "3/11": ("y", 1757, 5, "#99a3a4"),
    "3/12": ("x", 4094, 5, "#606064"),
    "3/17": ("x", 4122, 5, "#696860"),
    "3/18": ("x", 4141, 5, "#515553"),
    "3/19": ("x", 4052, 5, "#62676d"),
    "3/20": ("x", 4104, 5, "#696b65"),
    "5A/1": ("y", 1751, 5, "#67696e"),
    "5A/3": ("y", 1752, 5, "#7e8986"),
    "5A/4": ("y", 1738, 6, "#808c95"),
    "5A/7": ("y", 1726, 6, "#7b7b7a"),
    "5A/8": ("y", 1739, 6, "#343845"),
    "7/14": ("y", 1792, 5, "#373b3a"),
    "7/29": ("y", 1745, 5, "#33373e"),
    "7/30": ("y", 1757, 5, "#6e716e"),
    "8/1":  ("x", 4094, 5, "#3b4248"),
    "8/2":  ("x", 4112, 5, "#656a69"),
    "10/1": ("x", 4005, 5, "#5c5d61"),
    "10/2": ("x", 4020, 5, "#696c6c"),
    "10/4": ("x", 4047, 6, "#707a7a"),
    "10/5": ("y", 1880, 5, "#858f94"),
    "10/6": ("y", 1893, 5, "#363c41"),
    "10/8": ("y", 1870, 5, "#35393f"),
}


def build(vol, g, pal, osm, cells_of, note, topi=None):
    """Keep the surveyed footprints, including porches, in the one-metre grid."""
    import numpy as np
    from shapely.geometry import Point
    from shapely.strtree import STRtree

    paths = STRtree([line for _, t, line in osm.lines if t.get("highway") in ("path", "footway", "pedestrian")])
    # Small unnumbered sheds and extensions mapped separately along a shared wall.
    annexes = STRtree([p for _, _, t, p in osm.areas if t.get("building") in ("outbuilding", "yes", "house")
                       and not t.get("addr:housenumber") and p.area <= 32])
    boards = pal("#603f31", 25)
    sash = pal("#526576", 26)
    door = pal("#916543", 25)
    plaster = pal("#e6dfce")
    count = 0
    for tags, _, poly in houses(osm):
        nr = tags["addr:housenumber"]
        if nr not in ROOFS:
            continue
        axis, centre, peak, colour = ROOFS[nr]
        roof = pal(colour, 12)
        rr, cc = cells_of(poly)
        if not len(rr):
            continue
        base = int(np.median(g[rr, cc]))
        # The paths and the two rows of houses turn slightly on this grid.
        if axis == "x":
            offset = rr + 0.5 - centre - 0.18 * (cc + 0.5 - poly.centroid.x)
        else:
            offset = cc + 0.5 - centre + 0.18 * (rr + 0.5 - poly.centroid.y)
        heights = np.maximum(3, peak - np.floor(np.abs(offset) * 0.65).astype(int))
        footprint = set(zip(rr, cc))
        wall = plaster if nr == "3/5" else boards
        for index in annexes.query(poly, predicate="touches"):
            annex = annexes.geometries[index]
            if annex.intersection(poly).length < 1:
                continue
            for r, c in zip(*cells_of(annex)):
                footprint.add((r, c))
                for k in range(int(g[r, c]), base + 6):
                    if pal.entries[vol[k, r, c]][3] == 1:
                        vol[k, r, c] = wall
        openings = []
        for r, c, height in zip(rr, cc, heights):
            z = int(g[r, c])
            end = base + int(height)
            col = vol[:, r, c]
            # Clear only superseded building cells, leaving nearby foliage alone.
            for k in range(end, base + 10):
                if pal.entries[col[k]][3] in (1, 12):
                    col[k] = 0
            col[z:end - 1] = wall
            col[end - 1] = roof
            if topi is not None:
                topi[r, c] = end - z
            if tags["building"] == "ruins":
                continue
            # Single exposed faces only, so windows do not wrap corners.
            exposed = [(dr, dc) for dr, dc in ((0, 1), (0, -1), (1, 0), (-1, 0))
                       if (r + dr, c + dc) not in footprint]
            if len(exposed) == 1 and end - z >= 3:
                openings.append((r, c))
        # Estimate an entrance on the path side. Space the remaining sashes
        # along each wall, leaving solid boards between them.
        if openings:
            def distance(rc):
                point = Point(rc[1] + 0.5, rc[0] + 0.5)
                return paths.geometries[paths.nearest(point)].distance(point) if len(paths) else 0
            entrance = min(openings, key=distance)
            r, c = entrance
            z = int(g[r, c])
            vol[z:z + 2, r, c] = door
            used = [entrance]
            for r, c in openings:
                if all((r - y)**2 + (c - x)**2 >= 8 for y, x in used):
                    vol[int(g[r, c]) + 1, r, c] = sash
                    used.append((r, c))
        count += 1
    note(f"Jazdów: {count} cottage footprints")
