# How to model more suburbs for Brisbane Trains

For the person or model that adds suburbs. Read this first, then `PERFORMANCE.md` (the measurements behind it).

## The one rule

**A new suburb must cost nothing until the camera is near it.** It must not make the start slower, must not stay in memory, and must not add work to each frame somewhere else. The plan is to have every suburb of Brisbane in the end (689 suburbs and localities), so a little waste in each one adds up.

The target is the **Windows app (Electron) on a 4K screen**. The look must not get worse to gain speed.

## How the game is put together now

1. **Sections.** The map is built in sections (one line or a group of suburbs). Each has a short file of settings, `tools/lines/<name>.py`. From that and open map data, the tools make the ground, streets, houses, shops, parks and trees.
2. **Packs.** On the developer's PC, every section is then worked out completely and cut into squares of 800 m. Each square is saved as finished shapes. The game does not build suburbs. It loads the finished squares near the camera (within about 4 km), and removes them again when the camera leaves.
3. **What is always in memory:** the city centre, the ground heights and railway of every section, and one small picture of each section for the distance.
4. **Special places** (stadiums, hospitals, piers, whole hand-made areas such as Nudgee and Bardon) are separate modules or model files. They load when the camera comes near.

So ordinary houses and streets come from the map tools. Hand modelling is for what makes a place recognisable.

## What to deliver

Please use a **separate copy** of the project and hand over a folder. Do not change the original project while other work is going on in it, do not push to GitHub, and do not release anything. Sections are numbered one after the other, so two people cannot add sections to the same copy at the same time.

There are two kinds of delivery. Choose by suburb.

### A. A hand-made model of a suburb or a landmark (preferred)

A folder that works by itself, like your Nudgee, Bardon and Port of Brisbane models:

- the source code and data, with a small page that shows the model alone;
- a `README` with: the suburb, its real outline, where north is, where the model's zero point is (latitude and longitude), the units (metres), and the licence and source of every file;
- a list of **which map buildings and roads the model replaces**, so that they are not drawn twice;
- the numbers from the checklist at the end.

It is then joined to the game by somebody who knows the rest of the code.

### B. A map section made with the tools

Only for larger areas, and only after agreeing on the list of suburbs, because each section depends on all sections before it. Deliver `tools/lines/<name>.py`, the raw downloads in their own `data/<folder>/`, a house mix for each suburb in `src/suburbs.js`, and the names for GO TO in `src/places.js`. Stop after `python tools/make_line.py <name>` works. Do not run the long steps (`even_roads`, `bake_new`). They are run once for everything, when the work is joined.

## Position and size

- Metres. `x` = east, `y` = up, `z` = **south** (north is negative `z`).
- `x = (longitude - 153.027) * 98782.386`
- `z = -(latitude + 27.455) * 110750`
- Ground height is in metres above sea level, from the Queensland laser survey. Water in the rivers and the bay is drawn at `y = 0.25`.
- In the game, `hAt(x, z)` gives the height of the ground. Use it for everything that stands on the ground.

## Rules for speed

**Drawing**

1. **Few draw calls.** This matters more than the number of triangles. Join everything that shares a material into one mesh for each piece of land. Do not make one mesh for each house.
2. **Pieces of 300 to 800 m.** Never join a whole suburb into one mesh, because then all of it is drawn when one corner is in view. Never make hundreds of tiny meshes either.
3. **Few materials.** Put colour in the corner points (`vertexColors`) and share one material. Share pictures too, in one atlas. A house may not have a material of its own.
4. **Copies as instances.** Anything that is there more than about 20 times (trees, posts, cars, benches) is an `InstancedMesh`, split by area as in rule 2.
5. **Give every kind of small thing a limit of distance.** Set `mesh.userData.far = 400` (metres), or add the mesh's name to `FAR` in `src/tiles.js`. Examples: fences 400, bushes 380, signs 1500, whole buildings 6000.
6. **Simple shapes far away.** Trees need a full form near the camera and a plain round crown further off. Nobody sees a window frame from 800 m.
7. **Set `mesh.name`** on every mesh, and `matrixAutoUpdate = false` on everything that does not move. Set `mesh.userData.dull = true` on things that need not show in the river's mirror.
8. **Shadows only for large things.** Small things get `castShadow = false`.
9. **See-through materials are expensive.** Use `alphaTest` for leaves and fences, not `transparent`.
10. **No extra lights.** Windows and lamps glow at night through `emissive` and the shared night setting. Real lights slow down every material in the scene.

**Detail: where to spend it**

- About 1,500 triangles for an ordinary house, 20,000 for a landmark, and 100,000 to 150,000 for a whole suburb's special places. These are guides, not limits: ask if a place needs more.
- Bricks, tiles, weatherboards and corrugated iron are drawn in a shared texture or shader, not as shapes.
- Put real shape into what you see from a train, from the street and from above: roof forms, verandahs, shopfronts, towers, bridges, the shoreline.

**Loading**

11. **Load only when near.** Nothing of the suburb is fetched or built at the start of the game. Begin at about 2 to 4 km, and remove it, with `dispose()` for shapes and pictures, at about 1 km further out.
12. **Never stop the picture.** Build in small steps of a few milliseconds per frame, or prepare the shapes beforehand and only load them. One long step of 50 ms is seen as a jerk.
13. **Finished shapes, not recipes.** Save positions, colours and indices as binary files (16-bit positions, 8-bit normals and colours). Do not ship large JSON.
14. **No painting with canvas `filter` or blur** while the game runs. It once made the graphics card hang.
15. **No large lists of small objects.** Script objects have a hard limit of about 3.8 GB in one page. Use `Float32Array`, `Int16Array` and so on. Empty the lists that were only needed for building.

**Every frame**

16. Nothing may loop through all houses, trees or people of the map in each frame. Look things up by square, or check the distance to the whole area a few times a second.
17. Moving things (boats, people, animals) stop completely when the camera is more than about 1 km away.
18. People use the game's shared figures (`folk.add(...)` in `src/people.js`), so that one more person costs almost nothing. Do not bring another kind of figure.

**Files**

19. Aim for at most about 1 MB for each square kilometre of town. The web address that the updater uses has a limit of about 1 GB for the whole game.
20. Making the same thing twice must give the same file. Use a random number with a fixed seed, never `Math.random()`. Otherwise every update becomes a large download for the player.

## Rules for the content

- Open data only: OpenStreetMap, Overture Maps, Queensland Government and council open data. Keep the licence and name the source.
- Street View, Google pictures and news photos are for **looking only**. Do not save them, trace them or use them as textures.
- Real suburbs look different from each other. Find out first: which years the houses come from, brick or timber or fibro, tin or tile roofs, high on stumps or low, what the shopping street looks like, which trees grow there.
- Text in the game is plain and literal.
- No names of private people, no home addresses, and no private photos.
- Do not edit `port/`, `moreton/`, `coottha/`, `bardon/`, `nudgee/`, `churches/` or `redair/`. They are finished copies.

## Checklist before handing over

Measure in a real window at 3840x2160 with the frame rate limit off, not in headless Chrome. Write the numbers in the `README`.

| Check | Aim |
|---|---|
| Extra draw calls with the whole suburb in view | under 150 |
| Triangles in view from 500 m up | under 1.5 million |
| Materials | under 25 |
| Longest single step while loading | under 12 ms |
| Memory given back after leaving (`renderer.info.memory`) | the same as before |
| Size of the files | see rule 19 |
| Night, rain, street level and view from above looked at | yes |
| Nothing stands in a street, on the railway or in the water | yes |
| No errors in the console | yes |

## What is published (0.46.0)

The files of `data/lines` are only read by the tools, never by the game, so they are no longer in the repository (it must stay under 1 GB for GitHub Pages; 0.45.0 was 1,191 MB, 0.46.0 is 940 MB). `tools/pack_lines.py` makes them from `data/linesrc`. Check the size before every release:

    git ls-files -z | xargs -0 stat -c %s | awk '{s+=$1}END{print s/1e6}'

The forest between Boondall and the Gateway Motorway comes from `tools/make_boondall.py` (`woods/boondall.png`), and so does the land between the Kedron Brook Floodway and the airport.

The Gold Coast outside the railway suburbs (`goldcoast/`, shown by `src/coastcity.js`) leaves out every house that lies inside a built suburb (`inMap`). After a new suburb is built there, run `python tools/make_gcwoods.py` again, so that its trees leave the new suburb free too.
