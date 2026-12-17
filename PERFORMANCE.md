# Making the game fast enough for every suburb

Written for whoever works on this next, person or model. It says what the problem is, what was measured, what is already done, what is being built now, and where a better idea would help most. Every number here was measured; guesses are marked as guesses.

**The goal.** The owner wants every suburb of the Brisbane region modelled in the end. So speed, memory and start time must depend on what is near the camera, and must not grow with the number of suburbs. **The target is the Windows app (Electron).** The owner has said that the browser version on itch.io can go if the game outgrows it, so browser download limits must not shape the design. The look must not get worse.

**The size of it.** The map has 689 suburbs and localities. About 102 are modelled. Of the 587 left, 169 are larger than 20 km² and mostly bush or farms. A rough guess for the whole map is one million buildings, against 215,000 today.

**Version 0.42.0 (17 December 2026), same window and screen, with eight more bay suburbs, Stradbroke, more cars on the motorways, 532 motorway signs and the new cab:** freeway entrance 109, cliffs 61, Bribie 70, city 65, city street 52, on foot 74, Indooroopilly 81, Ipswich 128, high over the city 68 frames per second. The signs are one shape for each different sign, and only those within 900 m are in the list to draw.

**Version 0.41.0 (17 December 2026): the slow part was not where we had looked.** All earlier speeds were measured in headless Chrome at 1920x1080. In the real Windows app on a 3840x2160 screen the game ran at only about 30 frames per second everywhere, and two thirds of each frame went to one thing: after every picture step three.js copied the multisampled *depth and stencil* layers, which nothing used, and the Direct3D layer of Chrome is very slow at that (25 ms a frame at 4K). `resolveDepthBuffer: false, resolveStencilBuffer: false` on the render targets removes it; the edges look the same. **Always measure in the app window at the size of the real screen.**

| Real app window, 4K, frame rate limit off | 0.40.0 | 0.41.0 |
|---|---|---|
| City | 20 | 72 |
| City street | 29 | 56 |
| On foot in the city | 31 | 79 |
| Indooroopilly | 27 | 85 |
| Ipswich | 31 | 143 |
| High over the city | 29 | 74 |

Also new in 0.41.0:

- **Fewer pieces to look at.** `src/cull.js` tests the pieces of still groups (Bardon, Coot-tha, Nudgee, Toowong, region roads, ground) one by one and only updates the places of things that can move. Draws in the city went from about 2,500 to 1,760.
- **Trees by plots of 800 m.** Beyond 1,500 m a plot is one mesh of round crowns.
- **A shell for each still group of copies.** three.js prepares the shared shape again each time pieces with one shape but other copies are drawn in turn. Each now has its own small geometry object with the same numbers.
- **The mirror in the river** is drawn every second frame while the camera stands still (and every frame while it moves), without roads, rails, and anything too far from water.
- **People outside the picture** are worked out every fourth frame.
- **Fewer pauses while flying.** No waiting for shader error reports (`?check` turns them on), the water test uses squares of 400 m, and Nudgee is put together in small parts.
- `userData.far` on a mesh is the distance up to which it is drawn; `userData.dull` keeps it out of the mirror.

What is left is spread thinly: drawing about 9 ms in the city, people and traffic 2 to 4 ms, the trains 1 ms, choosing what to draw 1.4 ms.

**State on 17 December 2026.** Suburb packs are finished for all 36 line sections and go live with version 0.40.0.

| | 0.39.1 | 0.40.0 |
|---|---|---|
| Start on the same PC | 55 to 60 s | 22 to 26 s |
| Script memory after the start | 1,446 MB | 375 MB |
| All memory (`performance.memory`) after the start | 2,719 MB | 1,535 MB |
| The same after visiting 8 places | 3,392 MB | 2,286 MB |
| Frames per second, 8 places | 30 to 42 | 31 to 43 |
| Files read by the game | 118 MB of line files | 24 MB of railway files, then packs as needed (212 MB in all) |

Suburbs added from now on cost nothing at the start apart from their ground heights and railway.

## 1. What limits the game

Measured in headless Chrome on a PC with an RTX 5080, at 1920x1080, with the frame rate limit off.

- (Only true in headless Chrome at this size, see the note on 0.41.0 above.) **The processor is the limit, not the graphics card.** With a very small picture the speed went from 39 to 40 frames per second. Bloom, tilt-shift, anti-aliasing and shadows made almost no difference. With nothing drawn it reached 119 frames per second.
- The cost is the number of separate drawn pieces, plus the loops that run for every frame.
- **Memory has two parts, and only one has a hard limit.** This was tested in Electron 45.7. A page crashes at about 3.8 GB of *script objects* (lists, points, maps). Plain number arrays (`Float32Array` and so on) do not count: 7 GB of them was no problem, so they are limited only by the memory of the computer. `performance.memory` adds the two together, so its 3.1 to 3.8 GB looked far more dangerous than it is. Measure with `Runtime.getHeapUsage` of the browser's debugging protocol: `usedSize` is the part with the limit.
- Script objects: about 1,450 MB in 0.39.1, 1,190 MB with the changes below, **907 MB with the Cleveland line in packs**. So memory is no longer the first problem. The start time is.
- **The start takes about 55 seconds** here. The game reads 36 line files (118 MB of JSON) and works through 214,605 buildings and 68,671 roads each time.
- The time and the memory are spread thinly over about 35 modules. The largest single function of the game holds about 6 % of the sampled script memory. No single fix will solve it.

### What one railway line costs

The eight map sections of the Cleveland line hold 62,000 buildings and 17,000 roads.

| | Start | `performance.memory` | Buildings held |
|---|---|---|---|
| Everything (36 sections) | 54.9 s | 3146 MB | 214,605 |
| Cleveland line: railway only, no suburbs | 46.3 s | 2695 MB | 152,214 |
| Without the Cleveland sections at all | 35.9 s | 2464 MB | 152,214 |

These are single runs, and start times vary by some seconds. The gap between rows two and three is mostly ground heights, stations and track. Heights are a 5 m grid per section, and each section is held in full from the start.

## 2. Done and live in 0.39.0

| Place | Before | Now |
|---|---|---|
| Indooroopilly | 17 | 35 |
| City | 19 | 36 |
| City street | 25 | 37 |
| High over the city | 25 | 37 |
| Cleveland | 28 | 40 |
| Ipswich | 17 | 39 |

Frames per second with the camera still. The worst freezes while flying fell from about 500 ms to 30 to 100 ms.

- `src/cull.js`: pieces that never move are kept in map cells of 1600 m. A cell out of view is skipped in one step. `scene.children` is swapped for the visible list while a frame is drawn. The shadow and the water mirror have their own tests. `scene.matrixAutoUpdate` is off.
- `src/tiles.js`: the `FAR` table gives each kind of small piece a distance beyond which it is not drawn. **Add every new kind of small mesh there by name.**
- `src/spread.js`: the trees of Mount Coot-tha and Bardon are cut into 300 m squares, with simple crowns far away.
- `src/river.js`: the mirror is skipped when no water is visible (occlusion query), and drawn every second frame when the view stands still.
- `src/life.js`: standing people are looked up by square, and roads are picked with a binary search.

**A fault that froze the game, fixed on this branch.** Near Moreton Island, including at Manly, the picture stopped or the graphics device was lost. The island code painted 552 houses one at a time through a canvas blur. The blur covers the whole 2048-pixel picture each time, so the graphics card was busy for many seconds and Windows reset it. All houses are now drawn in one go (`tools/make_moreton.py`). Lesson: a canvas `filter` costs the whole picture for every drawing call.

**On this branch, about 250 MB fewer script objects** (1,446 to 1,192 MB without packs). The map is the same, checked mesh by mesh.

- `src/cells.js`: `packCells` turns a finished "cell to list" map into three number arrays. It is used for the drawn road surface, the roads by square, and the track points. Use it for every new lookup of this kind.
- Lists that were only needed to choose places are emptied after loading (`roadsigns.js`, `tip.js`, `platfit.js`, `tunnels.js`, road nodes). A function that lives on keeps every list of the function it was made in, also those it never uses.
- The building and road lists that remain (`buildTraffic`, `walkfree.js`, `nearby.js`, `views.js`) shrink by themselves as more lines go into packs.

Still poor: the first 30 to 45 seconds after the start are jerky while nearby squares are worked out on the main thread. One test on a fresh download showed a single freeze of 9 seconds.

## 3. The idea being built: suburb packs

Work out each 800 m map square completely on the developer's PC, save the finished result as one small file, and let the game fetch only the squares near the camera.

1. The game starts with the city as before, but for a packed line it loads only the railway: tracks, platforms, signals, ground heights and water.
2. When the camera comes within about 4.2 km of a square (further from high up), its pack is fetched and decoded in a worker thread.
3. The main thread only makes meshes from finished arrays, for a few milliseconds per frame.
4. When the camera moves away, the square is removed and its memory is given back.

### How a pack is made

`tools/bake_packs.py` opens the game twice in headless Chrome:

- once as `?packs=bare`, with only the railway of the packed lines;
- once as `?packs=0`, with everything worked out as before.

It saves every triangle and every instance that the second world has and the first one lacks. None of the 35 builder modules has to be rewritten, and later changes to them are picked up by making the packs again.

Two comparisons made this look safe:

- The difference between the two worlds is confined to the packed suburbs and a narrow join around them.
- Every missing instanced piece uses a shape that the small world already has. The materials match as well, apart from some shop-front pictures and the platforms (which belong to the railway and are skipped). A pack therefore names a material and a shape by its place in a list instead of storing them.

### The format

One file per square, `data/packs/<i>_<j>.bin`, compressed with `deflate-raw`, which browsers can unpack themselves.

- A JSON header lists the meshes. The numbers follow.
- Positions are 16-bit steps within each mesh. Normals are 8-bit. Tree turns, sizes and colours are 8-bit.
- Each number is stored as the difference from the one before, with low and high bytes apart.
- Triangle indices are stored as the distance from the highest index used so far, so most of them are tiny.

This is format 2. Going from format 1 to format 2 took the shapes from 69.7 to 47.8 MB, with every triangle in place:

- each corner of the map is stored once, and meshes refer to it;
- flat normals are worked out from the triangle instead of stored;
- repeated values go into a short list (a dictionary);
- each column of numbers is predicted from the one before or from four before, whichever is smaller;
- values that select a window pattern are kept exact. Rounding them in format 1 gave wrong windows.

### The files

| File | What it does |
|---|---|
| `src/lines.js` | `PACKED`: the lines that use packs. `?packs=0` and `?packs=bare` for testing |
| `src/packs.js` | Chooses, asks for, builds and removes squares |
| `src/packwork.js` | Worker: fetches and decodes one pack |
| `tools/make_rail.py` | Makes the railway-only file of a line (`data/rail`) |
| `tools/packs_page.js` | Runs in the page: compares the worlds and writes the numbers |
| `tools/bake_packs.py` | Drives the whole job |
| `src/farground.js`, `src/world.js` | Load the painted ground of a packed section as a picture instead of painting it |

How to run it (the game must be served on port 8079; Python needs `playwright` and `Pillow`):

```
python tools/make_rail.py
python tools/bake_packs.py
```

The full list of steps is in section 4.

### First results, for the Cleveland line only (16 December 2026)

234 squares. Shapes 47.8 MB, shop-sign pictures 10 MB, painted ground 5.6 MB: **63.5 MB in all**. That is about 1 KB for each building. The source JSON of the same eight sections is smaller, but has to be worked out on the player's PC.

| | Everything at the start | Packs |
|---|---|---|
| Start, three runs each | 83.8, 55.9, 55.4 s | 67.2, 66.6, 45.7 s |
| Memory after the start | 2928, 3078, 3049 MB | 2490, 2491, 2763 MB |
| Memory after visiting 8 places | 3707, 3672 MB | 3407, 3382 MB |
| Frames per second, still and flying, 8 places | 29 to 42 | 30 to 41 |

- The start times vary too much between runs to claim a gain. Memory is lower in every run.
- Two old-way readings are left out of the last row (25 at Boggo Road, 11 and 27 at street level). They look like a busy moment, not a lasting difference.
- No pack failed to load. The most time spent on packs in one frame was 5.3 ms.
- Pictures from eight places match. Missing: parked and moving cars, and some lights at night.
- **Hand-built places made of several parts are not in the packs.** The game must still build them itself, so `data/rail` must keep the outlines they need. The Gabba stadium, the road tunnels under Woolloongabba (with the holes they cut in the ground) and eight station shelters were missing until `make_rail.py` kept what they need (`extra` in the file, `S.far` in the game). Now the two worlds have the same groups. Run `tools/perf/packgroups.py` after packing any line.

## 4. What lives in a packed suburb

A square has a second, smaller part next to its shapes: streets with their lanes and lights, outlines of houses and parks, parked cars, footpaths and walkers, standing people, birds, power lines and street lamps. `tools/bake_life.py` makes it, `unlife` in `src/packwork.js` reads it, and `src/packlife.js` hands it to the modules. Each module (`life.js`, `roadsigns.js`, `kerbside.js`, `stepaside.js`, `green.js`, `powerlines.js`, `lamplight.js`) has an `add` and a `drop` for one square.

- **The number of cars and people follows the length of the streets in memory**, so streets are as busy as before and stay so when the map grows (`FULL_STREETS`, `FULL_PATHS` in `src/life.js`).
- Questions about a place (is there a wall, which street is nearest, how high is the road) go to the city first and then to the loaded squares, through small hooks named `more`.
- Streets of level crossings and the few houses, roads and parks that hand-built places look up are kept in `data/rail/<line>.json` under `extra`. `tools/find_need.py` finds them (`src/need.js`).
- `tools/join_packs.py` joins nine squares into one file, so that the game ships about 290 files for 801 squares.

### How it was checked

| Test | Result |
|---|---|
| `tools/perf/allcmp.py`: pictures at 79 stations | all pairs match |
| `tools/perf/placecheck.py`: 118,500 points round the stations | no wall differs; road height at 116 points and nearest street at 63 (edges) |
| `tools/perf/packgroups.py bare`: hand-built places | the same, apart from one rail post |
| `tools/perf/lifecheck.py`: people, birds | equal |
| Trains, 10 hours in two parts | 377 of 377 ran, lateness as before |
| Level crossings: a car sent at every approach | all stop at the line |

### Making the packs again

```
python tools/find_need.py
python tools/make_rail.py
python tools/snapshot.py          (leave it running: a frozen copy on port 8179)
python tools/bake_packs.py 8179   (27 minutes with three browsers)
python tools/bake_life.py 8179    (3 minutes)
python tools/join_packs.py
```

This is needed after any change to the map data of a line, or to a module that builds houses, streets or trees. `data/packraw` is the workshop and is not published. `?packs=0` shows the game with everything worked out, for comparing.

### Packing new sections only (since the Gold Coast line)

```
python tools/bake_new.py <new section> ...     (server on port 8079; about 45 minutes for 19 sections)
```

The whole map no longer fits in one browser page, so this is now the way to do it. It finds the neighbours itself, opens a few sections at a time with `?keep&packs=0&full=a,b` and ends with `join_packs.py`. `FROM=far`, `need`, `packs` or `life` starts again at that step. `?packs=0&keep&full=<section>` is also the quick way to look at one changed section before it is packed. Each run adds the new sections to the totals in `data/packraw/index.json`, so put the old totals back before a second run.

### Still open

1. **Ground heights** stay in memory for every section and make up most of the railway files. They could be split into squares too.
2. **The far view.** Beyond about 4 km a suburb is only its painted ground. A light far version of each square would help.
3. **The city itself** (about 10,000 buildings) is still worked out at every start. This is most of what is left of the start.
4. A pack names materials by their order in the city. If a builder changes that order, old packs show wrong materials. The game warns only when the counts differ.
5. (Done: `tools/bake_new.py`.) Making the packs needed the full world in one browser page.
6. Hosting: see section 5.

## 5. The plan for every suburb

Written by Fable 5.2 after the trial, with the Windows app as the target.

**Keep finished shapes. Do not switch to compact house plans.** The question was whether one million houses need a smaller form that the game builds itself. With files on the player's disk they do not. At today's rate one million buildings need roughly 1 GB (an estimate from one line). That is normal for a Windows game. Finished shapes look exactly like the originals, cost almost nothing to load, and work for every builder module without changing it, whoever wrote the model.

The order of work:

1. **Finish one line.** Done.
2. **Ground heights per square**, loaded with the pack. Only a coarse grid for the whole map stays in memory.
3. **Pack the other 28 sections** (done), then the suburbs inside the first city model.
4. **Make the packs with only the neighbouring sections loaded.** The pack maker opens the full world in one page, which is already close to the memory limit. This has to be solved before many more suburbs are added.
5. **A light far version of each square**, one mesh of plain blocks, so that a suburb is not bare ground beyond the loading distance.
6. **Then add new suburbs.** From here a new suburb is data plus a pack, and costs nothing at the start.

For the Windows app:

- Read the packs from disk through the app's own small server, as now. Join squares into larger files if thousands of small files make installing slow.
- **The updater is the hosting limit.** `electron/updater.js` downloads changed files one by one from GitHub Pages, and a Pages site is limited to about 1 GB (check the current limit). Before the packs reach some hundred MB they need another home, such as GitHub Releases or the itch.io app.
- A change to a builder module changes many packs, and so causes a large download. Keep the bake repeatable, so that unchanged squares give identical files.
- The limit of the script memory is the same in Electron: see section 1.

## 6. Other ways that were considered

- **Compact plans instead of finished meshes.** Store only outlines, roads and trees, and build the houses in the game when near, as `src/squares.js` does now. Files should be much smaller, which matters only for a browser download. The work returns to the player's PC, and all 35 builders must learn to work on a part of the map.
- **The builders in a worker.** This removes the freezes, but many of them draw pictures on a canvas and share state, so it is a large rewrite.
- **Making the present data smaller in memory.** This helps every suburb a little, but the cost still grows with each one.
- **Procedural houses in the shader**, one instance per house with a few parameters. It could be the smallest of all in memory and download. It has not been tried, and the roofs and mapped outlines vary a lot.

A better idea is welcome. The test is simple: adding a suburb must not change the start time, the memory or the speed anywhere else.

## 7. Measuring

Scripts are in `tools/perf`. Run them from the project folder, **one at a time**, and not while somebody is playing, because they share the graphics card.

| Script | What it tells |
|---|---|
| `free.py` | Real frames per second in several places, still and flying |
| `linecost.py 36 who` | Start time, memory and the biggest lists. `28` leaves the Cleveland sections out. `bare` empties them, `packs` measures the version with packs |
| `bootprof.py` | Which functions take the time of the start |
| `heapby.py` | Which functions hold the script memory |
| `limit.py` | Whether the processor or the graphics card is the limit |
| `packdiff.py`, `packmats.py` | Compare the full world with the railway-only world |
| `packsize.py` | The size of the first, simpler encoding |
| `packcmp.py on pics`, `0 pics`, `join` | The same eight places with and without packs, side by side. `fps` instead of `pics` measures speed and memory |
| `packgroups.py` | Hand-built models that are missing with packs |
| `modes.py`, `shotcmp.py` | Pictures of fixed places, to check that nothing changed |

Wait at least 45 seconds after the start before measuring speed, because nearby squares are still loading until then.

## 8. Rules of the project

- Do not push unfinished work to `main`: it is published at once as the live web page.
- The Moreton Island model in `moreton/` and the model in `port/` are copies from elsewhere. Do not edit them; changes to the island go into `tools/make_moreton.py`, which makes the copy.
- Text in the game and on the page is plain and literal.
- Raw downloaded map data stays out of the repository (see `.gitignore`).
- Small things are made only near the camera: `src/railbits.js` builds the trackside in squares of 100 m, 2.5 ms a frame, and drops them behind it. `src/doorskin.js` and the `station bits` of `src/stationbits.js` follow the same idea. Hidden objects that stay in the scene still cost time in every picture, so take them out.

## See-through train windows (0.44.0)
`src/seeglass.js`: cars within 95 m (scaled by the lens, at most 16) swap to a shell with holes for the glass, plus one dark glass mesh, seats, passengers, cab and driver. Further cars keep painted windows. `APP.interiors.glass.off = true` turns it off for measuring. Headless test: 0.3 to 1.5 ms a picture with up to 15 cars open. In the app window at 4K: 0.5 to 1.2 ms (beside a train 75 to 72 pictures a second, busy platform 55 to 52).

**0.44.0 against 0.43.0, same window (pictures a second):** track 83/78, yard 76/69, platform 84/75, inside a train 58/53, Bribie 83/72, city 68/64, street 53/48, on foot 76/66, Indooroopilly 76/70. No single cause: cars that turn smoothly take 0.5 ms more, drawing 0.5 ms.
