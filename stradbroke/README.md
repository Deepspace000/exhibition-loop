# North and South Stradbroke Islands

**For Fable 5.2 · Brisbane Trains · standalone scenery handoff A**

Use this as a hand-modelled region. There is no new numbered line, live-project edit, publish step, train, boat, person or car. Keep existing routes and moving objects. Both islands use the same coordinate system and streamer. Both are present by default. The 590 detailed squares include shore fringes, 510 north and 80 south. The duplicate water-only square at Jumpinpin has been removed.

## Open and explore

The separate Stradbroke-Viewer.html opens offline and contains all data. It is for inspection only. Preview.html here uses real file requests. Open it in Electron or run `python -m http.server 8765 --bind 127.0.0.1` in this folder and open http://127.0.0.1:8765/Preview.html in a browser. Choose from 16 views. Left drag orbits, right drag pans, the wheel zooms, H hides controls. The viewer displays a shallow-water tint, rain and a simple sky. These effects stay outside the game module.

## Fable integration

Copy only **stradbroke.js**, **tiles.js** and **data/** to a fresh scenery folder. The runtime uses the game's existing bare `three` import, tested with r160. Keep the async import behind a region trigger in the existing spatial index. Include the attribution below with the game. Avoid adding the preview page, source files, base64 data, CSV or GeoJSON to the start path.

1. Register the two polygons in outlines.geojson offline. Use their union buffered by 4 km for entry and by 5 km for exit. North bounds in map metres are (36173.53, −7278.46) to (51350.72, 31638.21). South bounds are (37489.45, 31159.79) to (41818.04, 53024.74). The independent islands share one loader. Register once and guard against an import completing after exit.
2. At entry, pass a scene or an identity parent. The module already uses the game's world coordinates. Supply a custom `read(relativePath)` returning a Promise of an ArrayBuffer for a packaged protocol if needed. The default resolves paths inside data/ relative to stradbroke.js. Serve .sbr as raw application/octet-stream. Do not add a gzip Content-Encoding header. Files already contain gzip bytes.
3. Call update from the nearby-region scheduler at about 4 Hz, including during motion. There is no built-in timer or per-frame object scan. On exit unregister the callback, call dispose and drop the handle. The small JS import and index may remain in the module cache. The heavy resources unload. Do not register these already-split meshes for a second geometry splitting pass.

```js
// Only in the active region. Use one instance for the pair.
const {createStradbroke} = await import('./stradbroke/stradbroke.js');
const coast = createStradbroke({scene, onError: console.error});
const tick = () => {
  const {x, y, z} = camera.position;
  coast.update(x, y, z);
  coast.night(sharedNight); // 0 at noon, 1 at night
};
tick();
// Register tick with the nearby-region scheduler.
// When leaving, first remove tick, then call coast.dispose().
```

For a cold jump, call `coast.update(x,y,z,true)` and optionally await `coast.ready()` before a screenshot. No wait belongs in the render loop. The camera's ground position selects squares within 3,250 m of their centres. Loaded outer squares stay up to 950 m further. Terrain, buildings and woodland switch to their detailed packs within 1,300 m with a 140 m hysteresis band. The branch models switch in 400 m cells inside the nearest squares. The distant landscape is an opaque coloured mesh. It intentionally omits individual houses. Only use `previewSea:true` for a standalone inspection with the supplied preview ocean.

**Ground contract.** Metres. East is +X, up +Y, north −Z. World zero is longitude 153.027°, latitude −27.455°. X = (lon − 153.027) × 98782.386. Z = −(lat + 27.455) × 110750. Sea is Y = 0.25. No translation, rotation, scale or local recentering is needed. Mesh-local coordinates are packed in 1/64 m units and the transforms already decode them. Do not reset mesh scale.

These islands provide their own terrain. Register the island sampler with the game's hAt dispatch inside the land mask. Use `coast.hAt(x,z) ?? previousHAt(x,z)` there. Only apply on land. Unloaded squares return undefined. Heights in a distant mesh are coarser. The baking sampler places buildings and tree roots on the same triangle surface that coast.hAt reads. Existing base ground is to be suppressed on the island, including any previous island mesh. The standalone kit cannot call or replace the live game's private hAt function. If keeping a different DEM, re-bake against it first. Keep the game sea and moving ferries. The underwater apron is artistic and cannot be used for navigation or tides.

## Suppress duplicate features

- outlines.geojson is the WGS84 coastline mask, including the Couran Cove water cut. This is a land mask, not suburb administration boundaries. Approximate areas in the source grid are 269.62 and 21.98 km². Sand spits, especially Jumpinpin and the Seaway, change over time.
- replacements.csv lists 580 mapped building IDs and 938 road, path, runway, pier and other line IDs near the island footprint. Suppress only covered segments on the island and the named pier approaches. Preserve graph routing, stops, boats and mainland portions. Roads and paths are baked into the near ground textures. Bridge decks, piers and North Gorge Walk have geometry. Keep the existing game road layer instead only if you re-bake the textures without duplicate roads.
- placements.csv lists all 1,956 building envelopes. Use their oriented rectangles to suppress duplicates from other datasets, including Overture. Width is local X, depth local Z, yaw is right-handed about +Y in radians. 580 placements use mapped footprints, 1,371 are inferred from lots and 5 are manual. The light and recreation deck are additional special structures. No inference establishes an actual dwelling, occupancy, facade, shop tenant or property boundary.
- Remove duplicate procedural forest, lighthouse, gorge boardwalk, shoreline, marina, jetty and ferry-shelter scenery within this region. Retain the game water, sky and shared weather. places.csv has suggested GO TO targets in both WGS84 and game coordinates.

## What was modelled

North includes the North Gorge headland, boardwalk and basalt, Point Lookout Light, Cylinder Beach, the hotel area, surf club, Amity Point, both Dunwich landings, village shopping streets, runway, Bummiera, Kaboora, Eighteen Mile Swamp and long ocean beaches. South includes Tipplers, Couran Cove's channels, indicative pool deck and cabins, Currigee and the southern spit. Buildings use representative coastal roofs, verandahs, raised floors, timber colours, shade awnings and simple glazing. Mangroves, gums, coastal foliage and the tree atlas are shared. The 1,008,664 tree positions are deterministic scenery samples. They are loaded by square only.

The source coastline is detailed. Rendered geometry samples terrain at 5, 10 or 20 m locally and 40 m in the distance. Small coves, dune crests and cliff edges are generalised. Streets and small paths soften near ground level. Architecture, marina fingers, shelter designs, boardwalk slopes, foliage, colours and digital shoreline treatments are interpretations. Couran Cove is depicted as a resort scene with no claim about current operations. This is a diorama for an elevated view. It has no surveyed facades, interiors, collision or navigable road mesh.

## Measured checks

17 December 2026. Separate visible Electron 45.7.0 window on Windows, WebGL enabled, 3840 × 2160 physical display, content and canvas, scale 1, frame rate limit and GPU vsync disabled. Warmed for 45 seconds. The original game was never started. These are standalone draw and resource counts, not whole-game FPS. See checks.csv. The 4K runs preceded the final removal of one misplaced tree at Home Beach.

| Check | Observed |
| --- | --- |
| 500 m over Point Lookout | 24 extra draws, 398,286 triangles, 10 materials |
| 500 m over Dunwich | 20 extra draws, 376,027 triangles, 9 materials |
| 500 m over Couran Cove | 18 extra draws, 537,399 triangles, 9 materials |
| Max across 23 inspection views | 50 extra draws, 1,356,410 triangles, 11 materials |
| Longest instrumented synchronous step | 3.1 ms for the file-streaming test, 6.0 ms in embedded review |
| Streaming exit and second exit after return | 1 geometry and 0 textures before, 1 and 0 after each exit. The one geometry is the preview sea. |
| Data on disk | 44,142,217 bytes across 631 files, about 0.151 MB per km² of land. Largest individual detail square 419,880 bytes. |
| Night, rain, street and overhead | Reviewed in the viewer. No console errors recorded. |
| Coverage and collision checks | 1,956 base rectangles inside shore and outside tested road buffers. All 1,008,664 tree centres clear of sea, tested roads and building rectangles. No rail line is part of this kit. |

Counts are for visible streamed areas. The two complete islands are never forced resident at once. A full-island simultaneous draw count was therefore not measured. Timing covers instrumented main-thread tile processing and updates. File I/O, asynchronous decoding, GPU upload and final game integration require separate host profiling. The rain preview adds its own line geometry on first use. The streaming unload test ran without that weather overlay. The checks use trunk points and rectangular building bases. Roof overhangs, leaves, driveways, footpaths and all last-metre shoreline contacts were not exhaustively checked. Piers and walkways intentionally span water. The 631 data files matched byte for byte in a second bake with the same toolchain.

## Rebuild from the included design data

Work in a separate copy. Inside source/, use Python 3.11 with NumPy 2.4.6, SciPy 1.17.1, Shapely 2.2 and OpenCV 5.0 as tested. Keep ../data/canopy.png. Run in order.

```
python mesh.py
python bake.py 1 0
python setup.py
python audit.py
```

The .npz grids and gzip layouts are the frozen, compact design inputs. Files in templates/ are the authored geometry sources. A rebuild needs no online map calls. Binary .sbr files store typed mesh and transform blocks, delta-coded signed 16-bit XYZ, 8-bit normals and sRGB colours, 16-bit indices, and compressed atlas images. Source/runtime.js is copied to ../stradbroke.js by setup.py. No runtime canvas painting. Changes to map inputs require regenerating the replacement and placement lists. Upstream scripts document the original extraction and require the original GIS services, pyproj, rasterio and the indicated raster inputs. Live data can change. The large original GIS downloads are intentionally excluded.

For the review pages install three@0.160.0 and esbuild in source/ and run `node bundle.mjs`. The standalone file is written next to the kit folder. The optional Electron checks in source/check.cjs and source/stream.cjs open visible windows and save local test artifacts. No game code is required.

## Sources, credits and usage

- Original project modelling, scripts, preview UI, templates, canopy cutouts and contact sheets were created for this diorama. Reuse and modify them in Brisbane Trains. The foliage, weatherboard houses and garden geometry are shared with the project's earlier Nudgee kit. No third-party model library or aerial photograph was incorporated.
- The bundled viewer includes [Three.js](https://threejs.org/) and OrbitControls under the MIT licence. See THREE-LICENSE.txt. The game module only imports the host's Three.js.
- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Source via the OSM map API. Roads, piers, building envelopes, feature positions and selected water and sand areas were filtered and simplified. Retain visible attribution and make the derived database available under ODbL when required. The processed layouts and CSV feature lists are provided for this purpose. Treat the mixed derived geodata as ODbL with the following additional attribution.
- © State of Queensland, [Queensland spatial services](https://spatial-gis.information.qld.gov.au/arcgis/rest/services/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). QSCF FoundationData layers 55 and 63, LandParcelPropertyFramework_TimeAware layer 40 and Elevation/Contours layers 20 and 30. Coast polygons were cut, projected and sampled. Lots were used to estimate dwelling sizes and orientation. The 5 m contours and local 1 m contours were interpolated, smoothed and adjusted along the shore. No endorsement implied.
- © [ESA WorldCover project 2021](https://doi.org/10.5281/zenodo.7254221), v200, CC BY 4.0. Contains modified Copernicus Sentinel data (2021) processed by the ESA WorldCover consortium. Classes were resampled for ground colours and planting. © Commonwealth of Australia (Geoscience Australia), [DEA Intertidal](https://knowledge.dea.ga.gov.au/data/product/dea-intertidal/), 2024, CC BY 4.0. Used as an intermediate coastal reference. The visible sea falloff is illustrative. These credits apply to design grids, layout data, outlines, tile packs, maps and rendered views as applicable.
- Reading and visual references only, with no copied imagery. [Queensland Parks, North](https://parks.qld.gov.au/parks/naree-budjong-djara/maps-resources), [South](https://parks.qld.gov.au/parks/south-stradbroke-island/things-to-do), [Redland lighthouse heritage card](https://www.redland.qld.gov.au/files/61552388-8dde-49d4-87ac-56a486a5db15/Heritage_Card_28__Point_Lookout_Lighthouse.pdf), [Dunwich ferry landings](https://stradbrokeisland.com/getting-here/by-boat/), [Couran Cove historic plan, page 7](https://www.aer.gov.au/system/files/Phillip%20Allen%20Submission%20-%20South%20Stradbroke%20Utilities%20Pty%20Ltd%20application%20for%20individual%20exemption%20-%2030%20July%202020.pdf#page=7), [coastal architecture](https://www.ona.com.au/karboora).

