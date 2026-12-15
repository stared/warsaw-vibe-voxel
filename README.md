# Warsaw in voxels

[Explore central Warsaw in 3D](https://p.migdal.pl/warsaw-vibe-voxel/) · [Palace of Culture](https://p.migdal.pl/warsaw-vibe-voxel/?view=pkin&date=10-12&hour=9) · [Centralna at night](https://p.migdal.pl/warsaw-vibe-voxel/?view=station&date=10-12&hour=22) · [National Stadium](https://p.migdal.pl/warsaw-vibe-voxel/?view=stadium&date=06-10&hour=12)

Explore the streets around the Palace, cross the Vistula or follow a tram. The 3,950 × 4,430 m model reaches from the Old and New Towns to Trasa Łazienkowska, and from the Rondo ONZ towers to PGE Narodowy. Each detailed voxel measures one metre. The grid follows the Palace axes, rotated 21.5° to keep the central street grid straight.

![The Palace of Culture and Science on an October morning, with map controls and labels](docs/palace.jpg)

## Finding your way

- **Search** for a place or select a suggested view. Try `pkin`, `zlota 44` or `centralna`. On a keyboard press `/`, use the arrow keys and press Enter. Selecting a viewpoint updates the address so you can share it.
- **Move** by dragging. Right-drag to turn and scroll to zoom. On a touchscreen, pinch to zoom and turn with two fingers.
- **Walk** takes you to a nearby street. Drag to look around and select a spot to walk there. Select a pedestrian, car or tram to follow it. Choose **↑ Map** or press Escape to fly up.
- **Time & weather** changes the date, Warsaw local time and sky. Near the Vistula you can also change the river level. Weather, traffic and water levels are simulations.
- **Labels** hides or shows place names. Select a name to visit the place. An explicit **Website ↗** link opens a separate tab.
- **Help → Graphics settings** adjusts map detail. **Auto** adapts it to frame times. Pale blocks outside the detailed area gain colour as you approach.

## Run locally

Use Node.js 22.18 or newer, pnpm and a browser with WebGL 2. The map data is checked in. Local builds can leave `VITE_POSTHOG_PROJECT_TOKEN` and `VITE_BUILD` unset. Vite warns about the missing placeholders and the viewer skips analytics.

```sh
cd web
pnpm install --frozen-lockfile
pnpm dev
```

Open the local address printed by Vite. Try `?view=pkin&date=10-12&hour=9&ui=0` for a clean render.

## Verify a production build

From `web/`, run these in order.

```sh
pnpm build
pnpm check:data
pnpm check:visitor
```

The build type-checks the viewer. The data check verifies every deployed tile against its source, dimensions, palette indices, labels, block costs and traffic. The visitor check starts a local preview and uses installed Google Chrome with WebGL 2. It exercises desktop and touch controls, reloads a shared view and simulates network and graphics failures. Set `OUT` to choose where to save screenshots. Inspect the images for framing, detail and label placement. The checks use geometry and browser state, so they can miss visual regressions.

## Streaming and detail

The production build groups 2,190 independently compressed tiles into 146 files of up to 4 × 4 neighbours. The viewer fetches packs on demand and shares pending downloads. Workers unpack and mesh the requested tiles. Ground and buildings have a 1 m layer and an 8 m fallback. Grass and tree crowns use a separate 1 m layer, retained around the view with a 256 m margin for shadows and turns.

The detail budget uses measured base mesh triangles allocated to city blocks by area. The block at the focus always gets priority, even if a single large landmark exceeds the budget. The phone budget tops out at 750,000 triangles, before foliage and moving objects. The city shadow map updates when geometry or lighting changes. Moving traffic and people use a separate shadow map.

### Measuring a fixed view

Run this from `web/` after the build. Set `DIST` to the path of another production build for a comparison.

```sh
pnpm bench:map 'cam=3172.5,225,2973.5,3579.5,58,2621.5&date=06-10&hour=12'
```

Local Chrome, 1,100 × 700, maximum desktop detail, looking at PGE Narodowy. Both builds used the same installed dependencies. Tile requests are cumulative from page load through the maximum detail measurement.

| Metric | Baseline `9104d330f` | Updated viewer |
|---|---:|---:|
| Tile requests | 2,190 | 88 |
| Tile response bodies | 16.4 MB | 7.7 MB |
| Ground and building vertex attributes | 420.4 MB | 419.4 MB |
| Foliage vertex attributes | 1,303.8 MB | 129.5 MB |
| Median frame interval over 120 frames | 16.7 ms | 16.7 ms |

Vertex sizes are estimates from the tile meshes. They exclude indices, textures, framebuffers, CPU column data and driver overhead. Actual usage varies with the view, hardware and detail setting. In the terminal, the second row shows minimum detail after the previous meshes retire.

## How the data is fused (scripts/)

| Source | Used for |
|---|---|
| **GUGiK NMPT 2025** (LiDAR surface model, 0.5 m) | Building heights and roof shapes, tree crowns, parked vehicles |
| **GUGiK NMT 2025** (terrain model, 1 m) | Ground relief, including the rail cut by Varso |
| **GUGiK orthophoto 2025** (5 cm) | Roof colours, green roofs, foliage tones, vehicle colours, grass OSM doesn't map |
| **OpenStreetMap** (cached or refreshed extract) | Footprints and 3D parts, facade and roof colours and materials, road and sidewalk surfaces, bike paths, zebras, lane counts, tram tracks, 3 000+ trees, street lamps, shelters, fountains |
| **research.md** | Facts about what changed after the 2025 flight, with sources |

Cross-checks that run at build time, logged to `data/debug/report.json`:
- **LiDAR vs OSM height, for each building part.**
  - OSM wins only for thin spires the LiDAR under-samples: Varso goes to 310 m, Q22's crown to 195 m.
  - OSM also wins where the LiDAR sees nothing tall, meaning the building went up after the flight.
  - Elsewhere LiDAR wins. It caught a wrong OSM part on Złota 44 and Ilmet's 103 m tag, which counts the antenna (the roof is ~83 m).
- **Misregistered footprints.** Where the LiDAR tower is taller than the OSM part under it, the facade comes from the nearest OSM part tall enough to explain it. This fixed Centrum LIM.
- **Vegetation.** A cell counts as a tree only if it is LiDAR-high, ortho-green or near an OSM tree, and not a building's wall edge.
- **Trees planted after the flight.** OSM trees with no 2025 LiDAR crown become young voxel trees. This covers Plac Centralny (opened Jun 2025) and the Złota elms (opened Aug 2026).
- **Current state, Oct 2026, from OSM:**
  - The TR Warszawa site is an excavation.
  - MSN (opened Oct 2024) is white concrete.
  - Ilmet is still standing.
  - Roma and Lilium towers are not built, so they are left out.

Curated details are in `scripts/landmarks.py`:
- the PKiN Millennium Clock, on the plain shaft at ~170 m
- the Złote Tarasy glass canopy
- the dark glass of Centrum LIM, home to the [Warsaw Presidential Hotel](https://www.presidential.pl/) (formerly Marriott)
- the station canopy, glazed hall and illuminated lettering in `scripts/centralna.py`
- Jazdów’s [timber cottages](https://jazdow.pl/images/dsc04022-large.jpeg) and the [pale facade at 3/5](https://domkifinskie.etnograficzna.pl/?p=783). Each roof in `scripts/jazdow.py` has an estimated ridge, height and colour from the 2025 GUGiK data. Where trees obscure the ridge, nearby cottages guide the estimate. Door positions follow nearby paths and the window spacing is approximate.
- the stadium membrane and 72 perimeter masts

Labels (`scripts/labels.py`, `uv run python scripts/labels.py` refreshes them in `meta.json` from the cached build):
- The curated landmarks in `scripts/landmarks.py`, including the groups in the Jazdów Finnish houses.
- About 150 more places picked by hand from the Wikidata items located on the map (`scripts/notable.py`), ordered by how much people read about them: Polish and English Wikipedia page views over a year. Events, organisations, streets, lost buildings and rooms inside a labelled building are left out.
- How far away a label shows comes from those page views: the Palace from anywhere, a church from ~2 km, a monument from a few hundred metres. Closer in, a label adds its English name or kind, then its facts and website.

## Rebuild the data

From the repository root, use uv, Python 3.13+ and Node.js. The first run downloads large survey files and needs tens of gigabytes of free disk space and memory. Rebuilding replaces generated files under `web/public/data`.

```sh
sh scripts/build_data.sh
```

With a populated `data/raw`, use `REUSE_SURVEY=1 sh scripts/build_data.sh` to keep the OSM and GUGiK inputs. Other missing source caches can still require network access. The last step measures the meshes and writes the cost digest. For a tile-only change with unchanged block boundaries, run `uv run --locked python scripts/costs.py` before rebuilding the viewer.

OSM comes from the daily Geofabrik extract for Mazowieckie, cut to the AOI by `scripts/osm_pbf.py` into the same JSON
as Overpass `out geom(bbox)` (the full query is too heavy for the public Overpass servers; `OVERPASS=1` uses them).
GUGiK sheet ids come from the orthophoto index WFS (`PZGIK/ORTO/WFS/Skorowidze`).

## Comparing the model to photographs

Use the following viewpoints in the search box. Check the building silhouette with labels off, then turn them on to check that each pin belongs to its building.

| View | What to check | Reference photographs |
|---|---|---|
| Pałac Kultury i Nauki | The spire stays above the clock and clear of the controls in portrait and landscape. | [Tower](https://commons.wikimedia.org/wiki/File:IMG_Pa%C5%82ac_Kultury_i_Nauki_5.jpg) |
| Warszawa Centralna | The recessed sign spans roughly a third of the canopy. A texture draws the narrow letters on the dark panel above the windows. | [Entrance, April 2026](https://commons.wikimedia.org/wiki/File:Warszawa_Centralna_train_station,_2026,_Warsaw,_Poland.jpg), [side elevation, August 2025](https://commons.wikimedia.org/wiki/File:Dworzec_Centralny_w_Warszawie_2025.jpg) |
| PGE Narodowy | Check the red and white exterior, roof opening and ring of angled masts. The label belongs over the stadium bowl. | [Exterior](https://commons.wikimedia.org/wiki/File:Stadion_Narodowy_-_panoramio.jpg), [night silhouette](https://commons.wikimedia.org/wiki/File:Stadion_narodowy_noc%C4%85.jpg) |
| Vistula | Check the bridge pylon and cable fan against the far bank. | [Most Świętokrzyski](https://commons.wikimedia.org/wiki/File:Varsovio,_most_%C5%9Awi%C4%99tokrzyski_kaj_stadiono_3.jpeg) |
| Złota 44 | The view should include the asymmetric crown. The voxel steps approximate the curved facade. | [View from the Palace](https://commons.wikimedia.org/wiki/File:Z%C5%82ota_44_from_Palace_of_Culture_and_Science_observation_deck.jpg) |

| [Świętokrzyski Bridge at 22:00](docs/bridge-night.jpg) | [Stadium at 22:00](docs/stadium-night.jpg) |
|---|---|
| ![Bridge stays above the Vistula at night](docs/bridge-night.jpg) | ![Stadium masts and illuminated red and white panels](docs/stadium-night.jpg) |

## Known limits
- Architectural lighting is an interpretation of the reference photographs. The stadium shows its red and white display every night.
- Windows are procedural, generated in the shader from floor height and material. They are not real window positions.
- OSM maps 44 of the 81 elms reported on Złota, and only those 44 are drawn.
- OSM maps almost no lamps on the Vistula bridges; they get one every 32 m on each kerb (inferred, like Złota's).
- Most Świętokrzyski's mast comes from the LiDAR; its 48 stays are drawn from the published layout (semi-fan, 12 per
  side per plane), not measured.
- The map ends a block east of PGE Narodowy (Targowa, Ząbkowska are outside).
- The 51 parked cars are frozen from the moment of the 2025 LiDAR flight. The trams are animated on the real OSM track geometry; their positions are not real.

## Curating a building (scripts/overrides.json)

Use **overrides.json**, keyed by OSM id, for standard facade and roof details. Each entry can set:
- facade zones along the footprint's long axis
- wall and roof colour and material
- a crown or sign band
- a label
- **source URLs**

The pipeline applies every entry the same way, and also derives from it:
- a label
- a camera preset, chosen by a line-of-sight search through the voxels

To add or fix a building:
1. Find it in OSM. Prefer fixing `building:colour`, `height` and `building:part` in OSM itself, so everyone benefits.
2. For what OSM can't express (facade rhythm, signage, two-character facades), add an `overrides.json` entry, with photo sources.
3. Run `sh scripts/build_data.sh`. Then compare `pnpm shot` renders against the reference photos.

Example: Astoria (Brokla 2, formerly Przeskok 2; Quesma's office). Details are in `research_astoria.md`.
- The west half is near-black glass with bronze mullions and floor bands.
- The east half is off-white pilasters.
- A gold-lettered crown band runs round the round tip.

## Sources

Data the model is built from:
- **[GUGiK](https://www.geoportal.gov.pl/)** (Główny Urząd Geodezji i Kartografii) via [opendata.geoportal.gov.pl](https://opendata.geoportal.gov.pl/):
  - NMPT 2025, the LiDAR surface model (0.5 m)
  - NMT 2025, the terrain model (1 m)
  - the 2025 orthophoto (5 cm)

  These are open data, free to reuse under Art. 40a of the Polish Geodetic and Cartographic Law.
- **[OpenStreetMap](https://www.openstreetmap.org/)**: © OpenStreetMap contributors, under the [ODbL](https://opendatacommons.org/licenses/odbl/). It is read from the [Geofabrik](https://download.geofabrik.de/europe/poland/mazowieckie.html) daily extract for Mazowieckie.

- **Trees** (`scripts/fetch_trees.py`, `scripts/trees.py`; the register is written to `web/public/data/trees.json`):
  - **Warsaw's green-areas database.** The city's *Baza Obiektów Zieleni*, as shown in the [mapa.um.warszawa.pl](https://mapa.um.warszawa.pl/) "Zieleń" map and served by its MapViewer data server. It gives each tree's inventory number, Polish and Latin species, trunk circumference, managing unit and data date, for 35 k trees in the area. It also includes the *Mapa Koron Drzew*, a remote-sensing map of tree crowns.
  - **The city's open-data tree inventory**, from [api.um.warszawa.pl](https://api.um.warszawa.pl/), surveyed 2010–13. It adds height, crown diameter and condition.
  - **OpenStreetMap** `natural=tree` nodes. They are used where the city database has no tree within 2 m.
- **Seasons and weather** (`scripts/phenology.py`, `scripts/climate.py`):
  - **[Deutscher Wetterdienst](https://opendata.dwd.de/climate_environment/CDC/)** phenological observations (source: Deutscher Wetterdienst, [Datenlizenz Deutschland – Namensnennung 2.0](https://www.govdata.de/dl-de/by-2-0)): when each species leafs out, colours and drops its leaves.
  - **[iNaturalist](https://www.inaturalist.org/)** "Leaves" annotations, weekly counts, for the species the DWD does not record.
  - **[Wikimedia Commons](https://commons.wikimedia.org/)** photos of each species' canopy in autumn and summer, for the autumn colours; the photos are listed in `scripts/foliage_photos.json`.
  - **[Open-Meteo](https://open-meteo.com/)** ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)): the historical archive (ERA5) for when snow can fall.
- **Lit windows at night** (`scripts/window_photos.py`, `scripts/window_stats.py`, `scripts/windows.py`): 324 dated night photos of Warsaw from [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Night_in_Warsaw) (EXIF time, sun below −4°), 268 facades counted window by window (`scripts/window_counts.json`). Per building type (from OSM), the median share of lit windows by clock time and weekday or weekend, how much buildings of a type differ, whether they light whole floors, and the colour of the light.
- **Labels** (`scripts/notable.py`, `scripts/wikidata.py`, `scripts/labels.py`):
  - **[Wikidata](https://www.wikidata.org/)** ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)): the places on the map, their Polish and English names and official websites.
  - **[Wikimedia pageviews](https://wikimedia.org/api/rest_v1/)** for Polish and English Wikipedia, Oct 2025 – Sep 2026, to rank them.
  - Jazdów has 26 Finnish houses and one fire-damaged site (3/4) in the OSM data. Search and labels share the same addresses in `scripts/jazdow.py`. Group names draw on the [Wolny Jazdów](https://jazdow.pl) map (February 2026), the August 2025 anniversary programme and the [December 2026 programme](https://jazdow.pl/plakaty/aktualny.png) for Domek Pod Palmą (10/2).

References used to check and curate details (these are not redistributed):
- **[Wikimedia Commons](https://commons.wikimedia.org/)** photos of each landmark. They are compared side by side with renders: facades, colours, bridge structure.
- **[Wikipedia](https://pl.wikipedia.org/)** (pl and en) for dimensions: heights, bridge spans and pier counts, opening dates.
- Architecture and construction press, and city announcements, for changes since the 2025 flight. Sources include [eurobuildcee.com](https://eurobuildcee.com/), [inzynierbudownictwa.pl](https://www.inzynierbudownictwa.pl/), [muratorplus.pl](https://architektura.muratorplus.pl/) and [um.warszawa.pl](https://um.warszawa.pl/). Each fact is cited with its link in [research.md](research.md) and [visual_ref.md](visual_ref.md).

Software:
- **Viewer:** [three.js](https://threejs.org/), [postprocessing](https://github.com/pmndrs/postprocessing), [N8AO](https://github.com/N8python/n8ao) and [Vite](https://vite.dev/).
- **Data pipeline:** [NumPy](https://numpy.org/), [SciPy](https://scipy.org/), [Shapely](https://shapely.readthedocs.io/), [rasterio](https://rasterio.readthedocs.io/), [pyproj](https://pyproj4.github.io/pyproj/) and [Pillow](https://python-pillow.org/).
- The look follows the MagicaVoxel renders by [ephtracy](https://ephtracy.github.io/).

## Usage stats

The hosted viewer can send cookieless usage and performance events to PostHog (EU). They include the page path, browser and graphics information, timing and interaction categories. Search text and camera parameters are excluded. The viewer respects Do Not Track and Global Privacy Control. See `web/src/stats.ts` and `web/index.html`. Set the Actions variable `POSTHOG_PROJECT_TOKEN` to enable analytics on the hosted site. Builds without a project key skip analytics.

## License

The code is under the [MIT license](LICENSE), © 2026 Piotr Migdał. The generated data in `web/public/data` derives from OpenStreetMap, so it is under the ODbL (© OpenStreetMap contributors), and from GUGiK open data.
