# River Bends for Brisbane Trains

Hamilton, Bulimba, Balmoral and Teneriffe · Fable 5.2 · Standalone handoff A

This is one region with four separately identified suburb outlines. The land, roads and plantings cross suburb boundaries on a common grid. No vehicles, people, boats, traffic logic, skeletons or new lights are in the module. The original game and numbered sections have not been modified.

## Tour

Open the separate RiverBends-Viewer.html offline. It contains everything for inspection and keeps the compressed download embedded. Preview.html in the folder is the small streaming page. Load it in Electron or run `python -m http.server 8765 --bind 127.0.0.1` here and visit http://127.0.0.1:8765/Preview.html. In a normal browser the file-streaming page needs HTTP. Select a view, drag to orbit, right-drag to pan, scroll to zoom, press H for clean captures. Street takes you to the Oxford Street cinema. The blank land outside the four districts, sky, river surface, rain and shadow light belong only to the review scene.

| Suburb | Buildings | Highlights |
| --- | ---: | --- |
| Hamilton | 1,682 | Elevated villas and gardens, Toorak House, Eldernell, Kingsford Smith Drive, Portside towers, Northshore market |
| Bulimba | 2,132 | Two riverfront stretches, Bulimba House, Oxford Street cinema and shops, Memorial Park |
| Balmoral | 1,329 | Stepped hillside homes, contemporary pavilions, verandahs, hedges and pools |
| Teneriffe | 553 | Repeated brick woolstore bays, roof monitors, converted warehouses, ridge houses and park |
| Total | 5,696 | 14,161 tree placements, 422 pool details, 30 near squares and four distant groups |

The surveyed inputs locate the area and approximate building envelopes. Heights use mapped levels and estimated heights where available. 5,547 placements derive from Overture footprints and 149 from lots. Rectangles are oriented, resized for setbacks and aligned to terrain. The shapes, mansion details, pool positions, hedges, terraces, shop styles and jetty forms are interpretations. The 82 Bulimba riverfront homes and 56 Hamilton estate placements are visual categories. They do not identify the market value, occupancy or exact design of any property. No home addresses or owner names. No claim to an exact current tenancy or measured restoration. The large wharf, military and industrial sites are generalised. Small auxiliary structures and some buildings intersecting road or land masks have been omitted.

## Game placement

Use the original local map coordinates. East is +X, up is +Y, south is +Z. North is −Z. One unit is a metre. Zero is 153.027° E, 27.455° S. Sea and river level is Y = 0.25 m.

```js
const x = (longitude - 153.027) * 98782.386;
const z = -(latitude + 27.455) * 110750;
```

The supplied transforms already account for scale and map origin. Give the region an identity parent. Keep the game river and sky. Do not add a second ground or street surface. The exported hAt uses each loaded ground grid. Sample it inside the land mask before falling back to the game's ordinary hAt. Use the host dispatch for walkable and movable objects. Terrain is interpolated from Queensland 1 m elevation contours, prepared on a 4 m grid then sampled into a 10 m near grid and 20 m distant grid with extra perimeter vertices. The baked ground placement sampler and runtime hAt use the same grid interpolation. The individual rendered triangles may differ a little on slopes. At tile boundaries, steep terraces and near the river there can be small visible seams. For a different base DEM re-bake against the replacement heights. The independent module has no access to the private host hAt.

- boundaries.geojson contains the four Queensland locality polygons in WGS84. land.geojson removes waterways and gives the masks for suppressing existing land. Combined dry area is about 6.75 km². Game land extent is approximately X 1478 to 6159, Z −2643 to 958.
- replacements.csv contains all modelled building rectangles, Overture feature IDs with OSM record references where present or parcel IDs for inferred placements, plus 2,041 mapped street and path references and 50 pier references. Width follows local X, depth local Z, yaw in radians around Y. IDs are overlap candidates, particularly for piers at the map edge. Some geometries are clipped, grouped or approximated. Suppress covered portions only. Retain game road routing, stops, train tracks, ferry routes, interactive crossings and anything outside the masks.
- Suppress base trees, other building generators, duplicate landmark copies and duplicated piers in the replaced areas. Coordinate any existing ferry terminals separately. The piers here are scenic decks, not simulations of moving pontoons.
- places.csv contains GO TO locations, longitude and latitude, game X and Z coordinates and camera offsets. The review view positions are for the desktop camera.

## Loader

Deploy only riverbends.js, tiles.js and data/. The 36 files in data/ together weigh 5,461,390 bytes, about 0.81 MB per km². Keep all source, viewer, CSV and GeoJSON files out of the startup bundle. Import the bare Three.js package from the host. Tested with r160. Do not place the offline viewer in the game.

Register one regional trigger using the host's spatial index. Use the land polygon union expanded by roughly 3 km for entry, 4 km for exit. Handle entry after startup if starting nearby. A CBD viewpoint can be within range of Teneriffe. Use one region instance, remove the scheduler callback on exit and guard an import that completes after leaving.

```js
// In the host's existing region entry handler
const {createRiverBends} = await import('./riverbends/riverbends.js');
const bends = createRiverBends({scene, onError: console.error});
function updateNearby() {
  const {x, y, z} = camera.position;
  bends.update(x,y,z);
  bends.night(sharedNight);   // 0 in daylight to 1 at night
}
updateNearby();
// Schedule updateNearby about four times a second while in range.
// Inside the land mask, sample bends.hAt(x,z) ?? previousHAt(x,z).
// On exit unregister the callback, call bends.dispose() and drop the handle.
```

The module takes an optional base URL ending in a slash, or read(relativePath) returning a Promise of a raw ArrayBuffer relative to data/. Serve .sbr as raw bytes with no extra Content-Encoding. Each file carries its own gzip stream. No external requests or runtime canvas painting. Use a modern Electron with DecompressionStream, WebP and createImageBitmap. A cold camera jump can request `bends.update(x,y,z,true)` and await `bends.ready()` before taking a capture. Never await this in the render loop.

The scheduler uses 800 m square centres. Default range 3650 m, removal 950 m further out, detail 1220 m plus 140 m hysteresis. Near houses and facade details switch around 636 m horizontally and below 350 m above ground. The highest tree detail uses 400 m cells. Distant silhouettes share the far groups. Small objects are pinned to terrain. Repeated houses, trees and flowering bushes are instanced. Unique structures, repeating trim and pier furniture are batched by square, with batches split as needed for 16-bit indices. Mesh transforms are frozen with names and far/dull metadata. A shader uses the shared night scalar for tinted glazing. Avoid re-tiling this module or discarding its LOD group visibility. The activity scheduler handles stationary map content without a per-frame scan of every house. The small imported module and tile index may stay cached after disposal.

## Verification

Visible Windows Electron 45.7.0, 3840 × 2160 display and canvas, device scale 1, WebGL enabled, frame limit and GPU vsync disabled. A 45-second warm-up preceded the checks. This measured the file-streaming page alone. Full-game performance, live hAt dispatch, overlap with existing sections and host water reflections still require integration testing. Camera and resource records are in checks.csv.

| Check | Result |
| --- | --- |
| All four districts from above | 60 added draw calls, 121,138 triangles |
| Bulimba at 500 m | 22 calls, 156,357 triangles |
| Hamilton at 500 m | 28 calls, 175,030 triangles |
| Balmoral at 500 m | 31 calls, 246,632 triangles |
| Teneriffe at 500 m | 35 calls, 161,437 triangles |
| Most calls / materials across 24 views | 101 calls / 13 loaded materials |
| Closest street view | 2,625,634 triangles. The 1.5 million target applies at 500 m. |
| Longest instrumented synchronous loading or update slice | 3.0 ms |
| Unloading | renderer.info.memory returned from the active region to the starting 3 geometries and 1 texture twice, including after re-entry |
| Appearance | Day, night, rain, street and overhead views inspected. No recorded console errors. |
| Determinism | Second bake matched all 36 data files and the index byte for byte on the same toolchain. |

Draw counts remove the preview river and plain context land. Rain can add one draw. The preview sky, rain and shadow resources remain outside the region. Timings cover instrumented synchronous JS work. File I/O, async image decoding, driver stalls and GPU upload are separate. This is not an FPS claim. All 5,696 model rectangles and 14,161 tree centres passed land and main-road checks, and tree centres cleared the model rectangles. These tests use mapped roads 5 m and wider. They do not prove every branch, eave, step, driveway, alley or footpath is clear. Waterside platforms deliberately extend beyond shore. This is scenery without traffic, collisions or interiors.

## Reproduction

Use a fresh copy and work inside source/. The supplied frozen layout.gz and elev.npy contain the processed design inputs. Keep ../data/canopy.png. Rebuild with Python 3.11, NumPy 2.4.6, SciPy 1.17.1, OpenCV 5.0 and Shapely 2.2 as tested.

```
python mesh.py
python bake.py
python audit.py
```

The Python scripts write the data folder and tile index. The JS source module is already at the top level. For optional preview regeneration install three@0.160.0 and esbuild locally in source/ then run `node bundle.mjs`. The standalone viewer is written beside the kit. Optional filetest.cjs launches a visible 4K Electron test and saves local captures and measurements. Upstream scripts show the original data collection steps. They are archival, need network access and matching public releases, and are unnecessary to reproduce the frozen design. Run fetch.py, acquire Overture building GeoJSON in raw/footprints.geojson for the combined envelope, then prep.py, scan.py, terrain.py and layout.py. Refresh metadata if the design is changed. Raw map downloads and any personal metadata in them are excluded.

Each .sbr block uses typed arrays, delta-coded XYZ positions quantised at 1/64 m, signed 8-bit normals, sRGB8 colours, 16-bit indices and optional atlas coordinates. Placements are packed transforms. Ground atlases are WebP. The readable encoder and decoder define the format. The original geometry templates use a 32-bit vertex count, nine floats per vertex and 32-bit triangle indices. Original canopy, tree, cottage and garden templates are shared with the earlier Nudgee project.

## Sources and credits

Original software, preview assets, geometric templates, captures and procedural designs are provided for use and adaptation in Brisbane Trains. No third-party model library, street photographs, aerial imagery or copied brand artwork is included. The two viewers bundle Three.js and OrbitControls under MIT. Retain THREE-LICENSE.txt.

For public display include the following credits and licence links. These apply to the layouts, tile packs, land polygons, placement tables, maps and views as applicable.

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The OSM public API supplied streets, paths, pier locations, parks and other area features. Clipped, resampled and simplified.
- [Overture Maps Foundation](https://docs.overturemaps.org/attribution/), Buildings release 2026-12-16.0, ODbL 1.0. Includes OpenStreetMap contributors, Microsoft Global ML Building Footprints and Esri Community Maps contributors. Building shapes, class and available height information were filtered and adapted. Share the derived geodata under ODbL and retain the underlying attributions. The processed layouts and replacement lists are included.
- © State of Queensland, [Queensland spatial services](https://spatial-gis.information.qld.gov.au/arcgis/rest/services/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). AdministrativeBoundaries layer 2, QSCF FoundationData layer 63, Contours layer 30 and LandParcelPropertyFramework_TimeAware layer 40. Boundary and water polygons were combined, contour samples interpolated and current parcels used for inferred placement. No endorsement implied.
- Research only. [Brisbane River Heritage Trail](https://www.brisbane.qld.gov.au/events-arts-and-culture/art-and-culture/heritage-trails/brisbane-river-heritage-trail), [Hamilton river trail](https://www.brisbane.qld.gov.au/content/dam/brisbanecitycouncil/corpwebsite/events%2C-arts-and-culture/documents/roam-the-river-from-creek-to-wharf-breakfast-creek-to-bretts-wharf.pdf), [Eldernell](https://heritage.brisbane.qld.gov.au/heritage-places/822), [Toorak House](https://en.wikipedia.org/wiki/Toorak_House%2C_Brisbane), [Bulimba House](https://heritage.brisbane.qld.gov.au/heritage-places/450), [Bulimba Residence](https://wp.architecture.com.au/qld-awards-archive/2014-brisbane-regional-architecture-awards-results/), [Balmoral architecture](https://www.zarch.com.au/works/voir), [cinema](https://cineplex.com.au/Cinemas/Balmoral) and [Teneriffe woolstores](https://heritage.brisbane.qld.gov.au/sites/default/files/citation/queensland-primary-producers-woolstore-former-_1226.pdf). These informed the visual interpretation and were not used as textures.

