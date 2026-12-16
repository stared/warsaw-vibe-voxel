# Warsaw scene review · 15 December 2026

The review covers 314 labels and 738 named building footprints from the current map. Of the 314 pins, 160 fall inside 154 of those footprints. A shared location can represent different things, such as a venue and its host building. The 1,052 views therefore overlap.

I compared the 121 labels visible from at least 1,800 m against GUGiK aerial imagery at contact-sheet scale. The full set has paired overhead captures and automated checks. Street elevations, entrances, signs, lighting and seasonal activity remain unverified by this pass. The model uses the same survey as an input, so a close match shows how much the pipeline retained. It provides limited independent evidence of present-day conditions.

The [review table](scene-review.csv) lists every record. IDs refer to this snapshot. In the table, `bias` is the median signed height difference in metres and `mae` is the median absolute difference. Positive bias means the model stands higher. Pin offsets are in metres before and after the crossing correction. Canopy and water are percentages of a 120 m square centred on each record, clipped at the map edge. Street object counts include all mapped points within a 60 m radius before filtering for the separate ground test below.

## What to inspect from street level

| Where | Evidence | Check |
|---|---|---|
| Plac Grzybowski, Plac Centralny and Ogród Saski | Around these three pins, respectively 44 of 44, 42 of 43 and 39 of 39 mapped benches have no raised solid cell within a 3 × 3 m neighbourhood. | Look for paired benches, low walls used as seats, shaded seating and the path space between them. The [city's 2025 account](https://zdm.waw.pl/aktualnosci/podsumowujemy-2025-rok-na-stolecznych-ulicach/) counts 106 benches and seats across the whole of Plac Centralny. The survey predates completion there. |
| Multimedialny Park Fontann | The aerial image shows rings and a curved nozzle line. The exported scene contains a plain water surface and no jets within 100 m of the pin. | Separate the permanent basin geometry from seasonal spray and lighting. Use the [operator's schedule](https://estrada.com.pl/multimedialny-park-fontann/) for active times. |
| Rynek Starego Miasta, Plac Konstytucji and Torwar | The summer render loses the perimeter activity around the market square and much of the parking around the latter two sites. | Compare café canopies, parking bays, road markings and pedestrian access. Compare more than one date before treating a parked vehicle or stall as permanent. |
| Wisła near Most Poniatowskiego and Most Śląsko-Dąbrowski | The bank edge, sandbars and groynes differ. Blue water also makes small park ponds look like the river. | Match water stage before changing shorelines. Check piers, landings and passage under the bridges separately. |
| Rynek Starego Miasta, Barbakan and the cathedral | Roof shapes survive better than the variation in tile colour. | Check ridges, dormers and changes of material across adjoining houses in oblique photos. |
| Warszawa Stadion, Arkady Kubickiego and the Poniatowski approach | Movement samples intersect solid voxels or pass above gaps. | Follow a moving pedestrian or tram through each level change. Check stairs, ramps and crossings before editing a route. |

## Checks and limitations

- **Footprints.** Count only nonempty building IDs in the one-metre zone grid, excluding building parts as in `scripts/zones.py`. Of 7,410 occupied footprints, 738 have an OSM name. A named footprint can be a shed, canopy or part of a larger venue.
- **Height.** Compare exported top minus local ground to 2025 surface minus terrain. Take the median of four surface samples per metre. Exclude cells under taller modelled foliage and remove a two-metre border where at least ten cells remain. Of 675 named footprints with at least 30 usable cells, 651 have an absolute median signed difference at most 1 m and 11 reach 3 m or more. The other 63 footprints have too few usable cells. Opposing errors can cancel. Inspect tree cover at Otwarta Pracownia and overlapping geometry at Narodowe Centrum Sportu before drawing conclusions about their roofs.
- **Pins.** Compare the stored height with the top of the solid column at the pin. Four pins were below the crossing surface, by 16 m at Kładka pieszo-rowerowa, 18 m at Most Łazienkowski and Most Średnicowy, and 6 m at Wiadukt Markiewicza. All eight bridge and viaduct pins now pass `pnpm check:data`. Ten other pins differ by at least 6 m. Check the surrounding footprint because a monument may extend beyond its anchor cell.
- **Street objects.** For each mapped point away from the boundary, examine the maximum solid height above local ground in its 3 × 3 m neighbourhood. Exclude indoor and underground tags. No raised cell appeared for 3,374 of 3,801 bench points, 1,235 of 1,542 bicycle parking points and 1,195 of 1,449 bin points. One bicycle parking point can represent many racks. A nearby raised object might be unrelated. This check misses details drawn only by shaders or dynamic meshes.
- **Movement.** Sample the exported paths using the offsets and intersection tests in `scripts/surface_check.py` against the one-metre solid tiles. Counts are route samples, roughly one per metre, and can repeat on shared routes. They are inspection leads.

| Route | Samples | Intersect solid cells | Lack support within 2 m |
|---|---:|---:|---:|
| Pedestrian | 1,154,586 | 2,824 | 1,515 |
| Road | 356,560 | 264 | 197 |
| Tram | 194,666 | 0 | 62 |

The largest pedestrian intersection cluster is near grid (3675, 1905), east of Warszawa Stadion. Inspect unsupported samples at (2007, 993) near Arkady Kubickiego and tram samples at (1076, 2843) near Rotunda. Grid coordinates are metres east and south in the rotated map grid.

Sources include the project's [GUGiK](https://www.geoportal.gov.pl/) 2025 orthophoto, terrain and surface data, [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and the local production build. Camera centres within 60 m of a map edge are clamped. Perspective can displace tall roofs relative to their ground footprints.
