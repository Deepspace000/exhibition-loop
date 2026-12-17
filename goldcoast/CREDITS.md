# Gold Coast buildings • sources and reuse

Retain this notice with the files. In the host map credits include © Overture Maps Foundation and © OpenStreetMap contributors, ODbL 1.0, plus the source acknowledgements below. Link to this notice and the openly available derived data. The standalone preview, source, models and build tools have different roles.

## Building geography

The building database, placements and transformed geometry in data/, Landmarks/, the CSV files, recovered source/plans.npz and source/large.gz derive from [Overture Maps Foundation](https://overturemaps.org/) Buildings, release 2026-12-16.0, accessed 17 December 2026. The derived building database is supplied under [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Changes include clipping by locality, simplification, height inference, plan fitting, tower and podium matching, projection, and binary encoding. A copy of the working database and conversion code is supplied in this package. Preserve the [Overture attribution and licensing information](https://docs.overturemaps.org/attribution/#buildings).

The two original extracts identify three input datasets.

- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0.
- [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints), ODbL 1.0.
- [Esri Community Maps contributors](https://communitymaps.arcgis.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Locality selection

© State of Queensland, [Administrative Boundaries, locality layer](https://spatial-gis.information.qld.gov.au/arcgis/rest/services/Boundaries/AdministrativeBoundaries/MapServer/2), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Filtered for Gold Coast City, simplified and projected for selection. The WGS84 selection is in source/upstream/areas.geojson and locality names in source/districts.json. No state endorsement is implied.

## Heights and visual references

- [Wikipedia contributors, List of tallest buildings on the Gold Coast](https://en.wikipedia.org/wiki/List_of_tallest_buildings_on_the_Gold_Coast), [history and attribution](https://en.wikipedia.org/w/index.php?title=List_of_tallest_buildings_on_the_Gold_Coast&action=history). Numeric reference heights, level counts, approximate coordinates and public tower names were selected, reformatted and cross-matched with building plans. The reference selection in source/upstream/targets.json and source/names.json is shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) where applicable.
- [Q1 structural and facade reference](https://trsc.au/assets/q1-tower) for the spire height and tower form.
- [DBI, Jewel](https://www.dbi.com.au/project/jewel) for the three crystal-like towers.
- [Burleigh on the Beach](https://m.burleighonthebeach.com.au/facilities) for a low-rise height sanity check.

## Code and presentation

The modelling and loader code, original templates, preview layout, proof renders, logs, camera settings, validation scripts and written instructions were created for Brisbane Trains. You may use, adapt and redistribute the original work in this project under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) to the extent rights exist in it. The underlying third-party datasets retain their separate terms. The preview pages bundle Three.js r160 and OrbitControls under the MIT licence in THREE-LICENSE.txt. The build tools and validator are development dependencies. No photos, proprietary meshes, map imagery or third-party texture maps were included.


## Detailed edition reference notes

Three supplied photographs informed the overall composition, open Q1 spire and stepped tower crowns. Additional visual checks included [the older beachfront from Q1](https://commons.wikimedia.org/wiki/File:Q1_view.jpg), [the Gold Coast skyline at twilight](https://commons.wikimedia.org/wiki/File:Gold-Coast-Skyline-at-Night.jpg), [Jewel at night](https://commons.wikimedia.org/wiki/File:Buildings_in_Surfers_Paradise_at_night,_Queensland,_2026,_05.jpg), [Surfers Paradise at dusk](https://commons.wikimedia.org/wiki/File:Surfers_Paradise_Dusk.jpg), [the Circle on Cavill screen](https://www.ulagroup.com/portfolio-item/circle-on-cavill/) and [Pacific Fair’s exterior display](https://digitalplacesolutions.com/amp-pacific-fair-external/). These images were studied as references. None was embedded or used as a texture.

The facade atlas and embedded PNGs are rendered from the geometry, public building names, illustrations and lettering routines in source/art.py. The preview uses original artwork on the two screens. No fonts or reference photographs are redistributed. The same data terms as the first edition apply. NightLens.js is an original optional preview effect. Only use it if the host has no comparable pass.


Q1 revision. The supplied beach photograph informed the fit, glazing and upper frame. [SkyPoint Climb](https://www.skypoint.com.au/climb) and [TRSC](https://trsc.au/assets/q1-tower) give height references. The roof and climb are visual approximations.


## Optional layers and Varsity Lakes

- The road lines and street orientations use [Overture Maps Transportation](https://docs.overturemaps.org/attribution/#transportation), release 2026-12-16.0, © Overture Maps Foundation and [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), data from TomTom. Road data in paths/*.gcr and its index, and derived building data including source/vl.gz, source/order.npz and replacement_ids.bin, are provided under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Roads were filtered, split, projected, assigned local node IDs and encoded. Overture segment query bounds were 153.161, −28.266, 153.555, −27.69. Retain all source acknowledgement when publishing the map.
- [Translink SEQ GTFS](https://www.data.qld.gov.au/dataset/1c4c0295-135f-48d8-bc26-7391ffc5fd70/resource/e43b6b9f-fc2b-4630-a7c9-86dd5483552b), State of Queensland (Department of Transport and Main Roads), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The 12 December 2026 archive entries supplied the route shapes and stops in paths/Glink.geojson. Selected two L1 trips, removed operational points and calculated stop distances.
- [Queensland contour series](https://www.data.qld.gov.au/dataset/contours-queensland-series), © State of Queensland (Department of Natural Resources and Mines, Manufacturing and Regional and Rural Development), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [elevation service](https://spatial-gis.information.qld.gov.au/arcgis/rest/services/Elevation/Contours/MapServer) provided generalised 5 m LiDAR contours, selected low 1 m lines and supplementary 10 m SRTM contours for areas farther from the LiDAR samples. Projected, interpolated by inverse distance, smoothed, sampled and tiled for visual use in ground/ and landmark_levels.csv. These are approximate AHD values. There is no agency endorsement.
- Varsity Lakes visual references included aerial thumbnails of Reedy Creek and Lake Orr from Alamy, iStock and Shutterstock and [Skyepics aerial photography](https://skyepics.com.au/varsity-lakes-from-4000ft-12798-04), reviewed for local form and palette. No source photographs are redistributed. Street-facing cutbacks and architectural details were inferred. The roof precomputation used [py_straight_skeleton 0.1.0](https://pypi.org/project/py-straight-skeleton/), with the resulting planes retained in vl.gz. No library code is bundled.
