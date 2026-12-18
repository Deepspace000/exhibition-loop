# Brisbane Trains (Early Access)

A living 3D diorama of Brisbane's inner-city railway: South Bank, South Brisbane, Roma Street, Central, Fortitude Valley, Bowen Hills, the Exhibition loop, the Doomben line, the Airport line, the Shorncliffe line and the lines to Petrie and Kippa-Ring, with the city and suburbs around it at real size.

**Play it:** open the GitHub Pages link for this repository in Chrome or Edge on a PC with a decent graphics card.

## What it shows

- Every track in the area from map data, with elevations solved so tunnels, bridges and cuttings sit correctly. Track positions were checked against the Queensland Government rail centrelines: the median difference is about 1 m.
- NGR (700 series) and IMU/SMU trains running to a timetable on the Suburban, Main and Ferny Grove lines, plus an Exhibition loop service (Roma Street, Central, Fortitude Valley, Mayne Fork, Exhibition, Normanby, Roma Street).
- The trains follow the real Queensland Rail timetable (Translink open data, CC BY 4.0, `tools/make_timetable.py`, about two months ahead): every train that stops on this map, its platform line and its times. The Exhibition loop train is an extra. Delays and cancellations on the day are not known to the program.
- A red Live button: Brisbane's time, weather and train timetable of this moment.
- The Doomben line: Albion, Wooloowin, Eagle Junction, Clayfield, Hendra, Ascot and Doomben, with each station built to look like the real one. One train at a time uses the single track, and trains turn back at Doomben.
- The suburbs along it, with about 7,600 more buildings in the style of each suburb: workers' cottages in Albion, gabled timber houses in Wooloowin, Queenslanders, stucco houses and brick flats in Clayfield, large white houses in Ascot and new rendered houses in Hendra. Eagle Farm and Doomben racecourses have grandstands and horses on the track.
- The Airport line: Toombul, Nundah, International Airport and Domestic Airport stations, with the raised railway and its single track, and the suburbs of Nundah, Kalinga and Toombul beside it.
- Brisbane Airport: both runways, the taxiways, 164 stands, the two terminals, the control tower, and bridges that move out to the planes. At night the lights on the field come on.
- Planes that follow one real weekday and one real weekend day: 463 flights in and 446 out, with their real times, runways, paths and types of plane. "Next plane" follows the next one to land or take off.
- The Airport Link toll tunnel entrances at Kalinga and Toombul, and the Sandgate Road tunnel in Nundah.
- Central station has its concourse over the tracks, with twelve moving escalators: eight between the platforms and the concourse, and four in two flights up from Ann Street.
- Four-aspect signals with route locking, platform starters, AWS magnets, speed boards and stop marks. Run numbers follow the Queensland Rail pattern.
- The southern tip of the city: the City Botanic Gardens, Parliament House, Old Government House, the Riverstage, South Bank, the Riverside Expressway with moored boats, and the Captain Cook, Kangaroo Point, Goodwill and Neville Bonner bridges.
- Lined railway tunnels with concrete mouths, lamps, walkways and tiled station halls.
- A signaller's panel, signal IDs, run-number tags, a tunnel cutaway, a day-night clock and a tilt-shift lens.
- About 9,600 buildings from their real footprints, 24,000 trees, street traffic, pedestrians, birds, CityCats and other boats on the river.
- People in twelve kinds of clothes (suits, office shirts, hi-vis, school uniform and more) walk the streets, wait on the platforms, ride the trains and ferries. They are sculpted by `tools/make_people.py`.
- Rain falls only where there is open sky: not in tunnels, under roofs or inside trains. Rain and thunder are heard as the weather changes, and thunder comes later the further away the lightning is.
- Dark see-through train windows: close by, the passengers, the seats, the cab and the driver behind the glass are all really there.
- Railway staff: station staff on the platforms, a driver and a guard in the cabs, the guard on the platform while the doors are open, and track workers beside the line.
- Queen Street Mall, with its paving, garden beds, the steel and glass roof at Albert Street, the stage and the shops' awnings.
- Victoria Bridge, for buses only, with footpaths and a two-way cycle path.
- Places near the Doomben line, laid out from aerial photographs: Albion Park Paceway with harness horses racing, Allan Border Field, the rugby fields at Crosby Park, Oriel Park and its playground, Holy Cross Laundry, Clayfield College, Hendra State School, and the empty block beside Albion station where the flour mill stood until 2013.
- Twenty different faces among the passengers and railway staff, ten men and ten women.
- Graffiti and painted murals on walls, tunnel mouths, platform edges and equipment rooms along the line. All of it was made up for this game.
- A **Weather / Traffic / Settings** window (button in the panel, or the O key): set the weather, the time, and how many cars, buses, people and boats there are, without leaving the view.
- Brisbane buses that stop at their stops: the blue, white and yellow city bus, the blue and the maroon CityGlider, the 18 m articulated bus and the three-car Brisbane Metro.
- CityCats (one deck and two decks) and KittyCats that run between the river terminals in the real order.
- The South Bank arts precinct: the Gallery of Modern Art, the State Library, the Art Gallery, the Museum, QPAC, the Glasshouse Theatre, and Streets Beach.
- The raised railway beside Grey Street, with South Brisbane and South Bank stations, the 1891 station building, and the Convention and Exhibition Centre.
- Double click (or double tap) anywhere on the map to go there.
- Crowds and traffic that follow the time and day: packed trains and full platforms in the weekday peaks, busy footpaths at lunch, a very busy Friday night in Fortitude Valley, and empty streets at 3 am. Pick the day and jump to a time from the panel.
- The Shorncliffe line: Northgate, Virginia, Bindha, Banyo, Nudgee, Boondall, North Boondall, Deagon, Sandgate and Shorncliffe, with their suburbs, roads, level crossings, station car parks, Sandgate Town Hall, the Entertainment Centre, Shorncliffe Pier, the sea wall along the bay and the forest of the Boondall Wetlands up to the motorway. The houses and trees of these suburbs load when you come near.
- The line north to Petrie: Sunshine, Geebung, Zillmere, Carseldine, Bald Hills, Strathpine, Bray Park, Lawnton and Petrie, with the Caboolture and Kippa-Ring trains, their suburbs and roads, the bridges over the South Pine and North Pine Rivers, the Arnott's biscuit factory, the Bald Hills radio mast and Strathpine Centre.
- The Ipswich line: every station from Milton to Ipswich and the branch station at Richlands, with their suburbs, and the old buildings of Ipswich modelled by hand: the Town Hall and Post Office, the churches, the hotels, the flour mill and the Railway Workshops.
- The Cleveland line: every station from Buranda to Cleveland with its suburbs, the marina at Manly, the old lighthouse at Cleveland Point, the Grand View Hotel and Ormiston House. The map and the roads now also reach the Gold Coast.
- The Beenleigh and Gold Coast line: thirty stations from Fairfield to Varsity Lakes with the suburbs beside them, twelve level crossings, Dreamworld and Movie World with moving roller coasters, a pendulum ride, a carousel and other rides that run and stop, people on the water slides, and the stadium at Robina. The trains follow the real timetable.
- The line north to Gympie: twenty-two more stations from Dakabin to Gympie North with their towns (Caboolture, Glass House Mountains, Landsborough, Nambour, Cooroy, Pomona and the rest), about 190 km of track, sixteen level crossings, and the bush and farms between the towns. North of Beerburrum the line is single track: trains wait for each other in the loops at the stations. Trains run to the real timetable to Caboolture, Nambour and Gympie North.
- The Glass House Mountains as they stand: Beerwah, Coonowrin, Tibrogargan, Ngungun, Tunbubudla, Beerburrum, Tibberoowuccum, the Coochin Hills and Wild Horse Mountain, with heights every 5 metres, bare rock faces on the steep sides and forest on the rest.
- Trains you can drive yourself, with jobs, marks for each stop, and a cab where every button, switch, handle and dial works. Click a button, or pull a handle up or down. Pulling a handle takes over the train. The door behind the driver is solid, as on the real trains, with a small peephole to see the passengers (E).
- The bay suburbs north of the Pine River: North Lakes, Griffin, Burpengary East, Beachmere, Godwin Beach and the south of Bribie Island, with the Bribie Island Bridge.
- Moreton Bay with its measured depths: sand banks, channels and the shipping channel show through the water.
- The trains, stations and tracks in detail from close by: signs and warnings on the doors, floors, speakers, cameras, sleepers, clips, switch machines and the arms that hold the wires.
- The Western Freeway below Mount Coot-tha, with the mouth of the Legacy Way tunnel, its sign and camera gantries and the bicycle bridge. Cars on the motorways drive 90 to 110 km/h.
- The Kangaroo Point cliffs, with climbers and abseilers, a flat path along the river with walkers, cyclists and skaters, and kayaks from Riverlife.
- North Stradbroke Island, with its beaches, bush and Brown Lake.
- Hamilton, Bulimba, Balmoral and Teneriffe, along the bends of the river.
- Forests of detailed trees on North Stradbroke Island and Bribie Island.
- Cars, buses and planes you can drive and fly yourself, and a bicycle and a skateboard.
- Water that moves: small ripples on the river, bigger waves on the ocean.
- People who mow their lawns during the day. In the "Walk freely" view you can wade and swim, and boats and swimmers leave wakes.
- The Kippa-Ring line and the Redcliffe peninsula: Kallangur, Murrumba Downs, Mango Hill, Mango Hill East, Rothwell and Kippa-Ring, with Deception Bay, Scarborough, Redcliffe, Margate, Woody Point, Clontarf and Brighton. Redcliffe Jetty, Woody Point Jetty, Suttons Beach, Settlement Cove Lagoon, Bee Gees Way, the Gayundah wreck, the Hornibrook Bridge gateways, the Dolphins' stadium, the airfield and Scarborough marina, with boats on Moreton Bay, Bramble Bay and Deception Bay.
- Go to a place (L): jump to any train, station, suburb, park or popular place, or sit inside 41 kinds of cars, trucks, buses, emergency vehicles and motorbikes, each with a dashboard that works.
- Hire scooters in the inner city. Walk up to one and press Enter, or pick one from the menu, and ride it anywhere.
- Ducks on the lakes, lagoons and creeks.
- Walk inside any train, get off at a station, walk the platforms and the streets, and get on another train. Cars stop for you.
- The whole Gold Coast from Alberton to Coolangatta: about 190,000 houses and 900 towers, with Q1 and 57 other well-known towers, lit windows at night, and gardens, palms, beach-front pines and forests around them.
- 28 churches of Brisbane, from St John's Cathedral and the Cathedral of St Stephen to St Nicholas Russian Orthodox Cathedral, each in its own place, with lit windows at night.
- Nudgee and Nudgee Beach, with tides, sand flats, the boardwalk and the golf course.
- Level crossings with flashing lights and boom gates: Zillman Road at Hendra, Nudgee Road near Doomben, one on the Exhibition line at Mayne and two on sidings, where a works locomotive crosses. Cars wait at the stop line.
- Works on an iPad in Safari (iPadOS 16.4 or newer) with a lighter picture that loads by itself. One finger turns the view, two fingers move the map and zoom, and a round stick on the screen walks. Share, then Add to Home Screen, opens it full screen.
- Every panel can be moved by its title bar, resized from any corner and minimised. The layout is remembered. "Put panels back" returns everything to its normal place.
- The Windows app checks for an update every time it starts, downloads it and offers a restart. The main menu shows how the check went and has a "Check for update" button.

## Controls

| Key | Action |
| --- | --- |
| Left drag / right drag / middle drag / wheel | Turn around a place / look around from where you are / move the map / zoom |
| L | Go to a place |
| Enter | Walking: ride the scooter beside you. Riding: get off |
| W A S D or arrows | Move the map (Shift is faster). In the "Walk inside" view: walk through the train, and get off when the doors are open at a station. In the "Walk freely" view: walk anywhere, and into any open train door to get on (Shift runs) |
| E | In "Walk freely": go between the street and the nearest platform |
| G / R / N | Signal IDs / run numbers / station names |
| P | Signal panel: track diagram, trains, departures. Click a signal to hold it at red |
| F | List of trains on the map |
| I | Information on the chosen train |
| B | Bottom readout on or off |
| V, 1 to 9, 0 | Camera views |
| X | Tunnel cutaway |
| T | Tilt-shift |
| H | Horn of the train you are following. Hold it down for a long one |
| C | Save a photo of the view without the buttons, at itch.io size (choose the size in the settings) |
| Esc | Stop following |

## What is real and what is assumed

- Track layout, platforms, roads, parks and building footprints come from OpenStreetMap and Overture Maps.
- Building heights use OpenStreetMap storey counts where tagged, otherwise machine-estimated heights from Overture, otherwise a default for the building type. A few Kelvin Grove Urban Village heights are estimates.
- Only two signal names come from map data. All other signals are placed by rule (starters, homes, and automatics roughly every 400 m) and marked with `*`.
- The two crossings on sidings are in the map data with lights only. The boom gates and the works locomotive are additions, and so is the public access road over the Mayne crossing on the Exhibition line.
- Some road bridges over the railway were too low in the source data. They are raised so that trains fit under them.
- The loop service is shown running all day. In reality Exhibition station only opens for events.
- Shop and building names are real names on plain signs. No logos are copied.

## Run it locally

```
python tools/serve.py 8079
```

then open http://localhost:8079/. For the Windows app: `npm install`, then `npm start`, or `npm run pack` to build `dist/Brisbane Trains - From Gympie to Coolangatta - City to Coast Train Simulator-win32-x64/`.

To rebuild the scene from source data: `python tools/build_scene.py` (needs numpy, scipy, Pillow; the Overture buildings file is fetched with the `overturemaps` tool, see `tools/`).

## Credits and licences

Sounds: recordings from freesound.org (CC0) and, for rain and thunder, Wikimedia Commons (public domain, and two by Richard Humphries under CC BY). The list is in [sounds/CREDITS.md](sounds/CREDITS.md).

- Map data © OpenStreetMap contributors, Open Database Licence.
- Plane movements at Brisbane Airport: adsb.lol contributors, Open Database Licence. `data/planes.json` is made from their history of 8 to 9 and 12 to 13 December 2026 and is shared under the same licence.
- Auchenflower and Toowong: houses, shops, hospital, schools, gardens and the places of the trees modelled by Astra on OpenStreetMap lines (ODbL), with suburb boundaries, land parcels and contours © State of Queensland, CC BY 4.0. Roof colours, house fronts, gardens and the heights of buildings without mapped storeys are an interpretation, not a record.
- Scarborough Boat Harbour and its boats: modelled by Astra on OpenStreetMap lines (ODbL). Boats, signs and building details are an interpretation, not a record.
- Ferry terminals (positions and sizes from Brisbane City Council open data, CC BY 4.0) and the flower beds of Roma Street Parkland: modelled by Astra. The flower beds are planting designs in the style of the garden, not a record of it.
- Positions of traffic lights: checked against Brisbane City Council open data (CC BY 4.0). Shops, lanes and turn arrows: OpenStreetMap.
- Building footprints and heights: Overture Maps Foundation (includes OpenStreetMap and Microsoft ML Buildings data).
- Rail centrelines used for checking: Transport features, Queensland series, © State of Queensland, CC BY 4.0.
- Ground heights: Queensland Government laser survey, Brisbane 2019, © State of Queensland, CC BY 4.0. Outside it: Mapzen terrain tiles on AWS Open Data.
- Depth of Moreton Bay (`data/bay.png`): Queensland Government elevation service, © State of Queensland, CC BY 4.0. Made by `tools/fetch_bay.py` and `tools/make_bay.py`.
- North Stradbroke Island (`stradbroke/`): modelled by Astra on OpenStreetMap lines (ODbL), with coastline, heights and vegetation maps © State of Queensland (CC BY 4.0), ESA WorldCover (CC BY 4.0) and DEA Intertidal © Geoscience Australia (CC BY 4.0).
- Hamilton, Bulimba, Balmoral and Teneriffe (`riverbends/`): modelled by Astra on OpenStreetMap lines and Overture Maps buildings (both ODbL, the second including Microsoft and Esri data), with boundaries and heights © State of Queensland (CC BY 4.0). House fronts, colours and gardens are an interpretation, not a record.
- The Gold Coast buildings (`goldcoast/`): modelled for this game by Astra. Sources and licences: `goldcoast/CREDITS.md`. Where its trees stand: `tools/make_gcwoods.py`, from OpenStreetMap. The kinds of trees are an interpretation.
- Where the trees stand on North Stradbroke Island and Bribie Island (`woods/`): made from ESA WorldCover 2021 (CC BY 4.0; contains modified Copernicus Sentinel data) by `tools/make_woods.py`. The kinds of trees are an interpretation.
- Moreton Island (`moreton/`): copied from the Moreton Island Simulator by `tools/make_moreton.py`. Imagery: Sentinel-2 cloudless by EOX (Copernicus data 2016). Aerial photos and elevation: © State of Queensland (Department of Natural Resources and Mines, Manufacturing and Regional and Rural Development). Map data © OpenStreetMap contributors.
- Roof colours: read from Queensland Government aerial photos (State Remotely Sensed Image Library), © State of Queensland, CC BY-NC (free for non-commercial use). Only one colour per building is kept; the photos themselves are not part of the game. If the game is ever sold, remove `data/roofs.json` (the game then picks roof colours itself, as before) or get permission.
- The Glass House Mountains (`peaks/`, `woods/gh_*.png`, `tools/make_glasspeaks.py`): heights from the Queensland Government's elevation survey, © State of Queensland.
- Bush along the line north of Petrie (`woods/nl_*.png`, `tools/make_northwoods.py`): where trees stand, read from the same Queensland Government aerial photos (© State of Queensland, CC BY-NC). Only a yes or no for each 8 metres of ground is kept; the photos themselves are not part of the game.
- Layout of the places near the Doomben line: traced from aerial photographs, Latest State Program, © State of Queensland.
- Rendering: three.js (MIT).
- Code in this repository: MIT.

This is a fan project. It is not affiliated with or endorsed by Queensland Rail, TransLink or Brisbane City Council.
