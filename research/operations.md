# Exhibition loop - operations reference (compiled 2026-12-12)

Tags: [C] confirmed from a named source. [S] single secondary/wiki/community source - plausible, verify.
[D] derived/inferred by me from data (method stated). [U] NOT found - do not model as fact.

Source key:
- ATSB23 = ATSB RO-2023-004 (TE43 SPAD, Valley-Bowen Hills, final Jun 2025)
- ATSB18 = ATSB RO-2018-002 (TP43 SPAD at ME45, Bowen Hills, final Apr 2021)
- QRSIP = Queensland Rail "Brisbane Metropolitan System Information Pack" Issue 3.0, Oct 2016 (older, pre-CRR)
- LD16 = Lincoln Driver "Queensland Colour Light Signalling" (MRQ convention 2016, hobby paper, but detailed)
- RS = railsigns.uk Queensland page; WP = Wikipedia; OSM = OpenStreetMap data/wiki (via Overpass, Dec 2026)
- CRRDA = crossriverrail.qld.gov.au; TL = translink.com.au; TMR = tmr.qld.gov.au

IMPORTANT: ATSB/QR run-time procedures say "caution/yellow = expect next signal at RED" (ATSB18). QR terms:
"proceed" = green; "restricted" = double yellow, yellow, flashing yellow, red.

======================================================================
## 1. SIGNALLING
======================================================================

### 1.1 Head types and lamp order (top to bottom; most restrictive always at the bottom)  [C LD16]
- 4-aspect head: YELLOW / GREEN / YELLOW / RED (4 lamps in a vertical stack). Four-aspect heads are
  "confined to the Brisbane Suburban Area" [C LD16]; ME45, CS025 etc are 4-aspect [C ATSB18/23].
  Double yellow = the top and 3rd lamps lit together (green between them dark) [D from lamp order; OSM tags it YGYR].
- 3-aspect head: GREEN / YELLOW / RED. 2-aspect: Y/R, G/R, or G/Y (approach or repeat). 1-aspect: red or yellow only. [C LD16]
- Lamps: modern LED (ME45 and ME37 were upgraded from incandescent to LED after Signal Sighting Committee; ATSB18 [C]).
  Hoods/backgrounds/post shape (round tubular post, ladder, gantry, dwarf): [U] no Queensland-specific source found.
- Sighting distance rule for such signals: 135 m minimum at curves/typical locations (QR MD-10-95; ATSB18 [C]).
- 4-aspect rule: first caution given at least 2 signals before a red (ATSB23 footnote [C]).

### 1.2 Aspect meanings (Brisbane suburban 4-aspect)
| Aspect | Name | Meaning |
|---|---|---|
| Green | Clear | Proceed; AWS gives a black visual + short beeps, no acknowledgement [C ATSB23] |
| Double yellow | Preliminary Caution | Proceed, expect next signal to show Caution (single yellow). Brisbane suburban area only [S WP; consistent with ATSB23 definition] |
| Yellow (steady) | Caution | Proceed, be prepared to stop at next signal - next signal expected RED [C ATSB18]. 75% rule: at or below 75% of track speed when passing a yellow/double yellow [C ATSB23, MD-11-72] |
| Flashing yellow | Special Caution | Proceed to next STOP signal at no more than 40 km/h; "warner route" - route ahead may be set against you or shunting nearby [C ATSB18; RS says same]. Also shown on repeater signals when the previous signal flashes [C RS] |
| Red | Stop | Stop. Approach rule "20/20": not more than 20 km/h at the AWS magnet when approaching a red [C ATSB23] |
| Flashing double yellow | - | NOT used in Queensland [C RS] |
| Flashing green | - | Only at end of Remote Control Signalling territory (not Brisbane) [C RS] |
- Start-on-yellow (SOY) rule at platforms: when departure signal is single/flashing yellow, set direction controller to neutral
  while stopped, start with minimum traction so as not to exceed 75% of road speed, max 40 km/h [C ATSB18/23].
- Platform departure signals (e.g. ME25 at Bowen Hills No.2) can show yellow while the next signal is red (ATSB18 example) [C].

### 1.3 Special lamps, route indicators, subsidiaries
- Junction Route Indicator (JRI / feather): row of white lunar lights angled off the top of the head, 3-light or 5-light type,
  up to 7 positions (straight + up to 3 left + up to 3 right); lit with the proceed aspect; with running signals shown with a YELLOW
  (some locations step to green if next is proceed). >50% of lamps must be proved lit. [C LD16]
- Alpha-numeric / theatre-box route indicator (letters or numbers, e.g. "Up Main", "Loop"). [C LD16]; Wikipedia says some are theatre displays [S].
- Dynamic Speed Indicator (DSI): numeric box under the head, shown only with a single yellow when next signal is a diverging route
  (yellow) or warner route (flashing yellow); speeds 25, 40, 50 or 80 km/h; max entry speed at next signal. [C LD16]
  Colour of digits: LD16 and RS say WHITE, WP says yellow text - CONFLICT [U].
- Subsidiary / shunt "position light": two white lights at 45 degrees (off, lower-quadrant) or red + white pivot (on). Mirror image of British.
  2-aspect "subsidiary" is always on the same post as a main signal that can show red; 3-aspect (adds red) is standalone/leading. Shunt = to Limit of Shunt board or next stop signal at <= 25 km/h. [C LD16/RS]
- Calling-on: same 2 white lights, mounted BELOW the main head, "C" marked [S WP/RS]; used to close up to a train ahead / join 3+3 cars. LD16 (2016): few left, "mainly Brisbane such as Roma St, Mayne and Ipswich" [C].
- Siding signal ("offset yellow"): single yellow bracketed to side of main post, lit with main red [C LD16].
- Non-wired route indicator: white X lit when route is unwired - electric trains must not pass [C LD16]. (Relevant at Roma St/Mayne yard roads.)
- Repeat signal: 2-aspect G/Y, circular yellow "P" plate; plate number = main signal number + P [C LD16/RS]. Approach signal: cannot show red, miniature approach beacon.
- Guard's aspect indicator ("signal aspect indicator", SAI) at platforms: lower-quadrant semaphore ARM in white light, "off" when stop signal shows proceed [C RS]. QR committee wants them where a guard at the rear of a six-car NGR cannot see the signal [S ATSB RO-2019-009-SI-001 snippet].
- Approach beacon (fixed distant): inverted triangle, yellow/black horizontal stripes [C RS]. Likely not used in inner-city 4-aspect area [D].

### 1.4 Signal identification (plates)
- CONTROLLED signals: 2-letter location mnemonic + number: e.g. ME45, ME37, ME25, ME19 (Mayne/Bowen Hills area), BS07 (Brunswick St = Fortitude Valley N end of platform 2) [C ATSB18/23 names; meaning of BS = Brunswick St is D]. LD16: letters from the station name; number unique, 1-3 digits; a trailing P = approach/repeat. Calling-on/subsidiary may carry bracketed numbers.
- AUTOMATIC (non-controlled) signals: letters = the TRACK, number = distance along it in hundreds of metres; ODD = Down direction, EVEN = Up [C LD16]. Confirmed pair: CS025 / CS027 are Down Suburban autos; CS025 stands at 2.545 km [C ATSB23] (025 = ~2.5 km). Chainage origin is ROMA STREET 0.000 km [C QRSIP, ATSB18: ME45 at 3.877 km].
- Controlled vs automatic is NOT visible on the lineside head as far as found. UTC shows autos as a plain yellow icon; controlled aspects shown to the NCO [C ATSB23]. Auto vs controlled lineside distinction (e.g. plate colour, "A" marker): [U].
- Plate colours/shape/mount: [U] - no source found. (Do not invent; if a plate is needed, keep it plain: a rectangular plate, white/light with dark number is the best-guess convention [U].)
- Directions: Down = away from Central/Roma St (northbound out of the city); Up = toward the city (footnote ATSB23 [C]).

### 1.5 Train protection a driver sees
- AWS everywhere on Citytrain [C ATSB23, QRSIP]. Trackside: a magnet fixed BETWEEN the rails, ~79.5-80 m before each signal [C ATSB18/23];
  permanent magnet + electromagnet (energised = clear) [C ATSB18 fn14]. In-cab: black = clear; yellow/black "sunflower" with continuous buzzer = caution OR stop (same alarm); acknowledge within 3 s or penalty brake [C ATSB23]. Fleet volume change completed (restricted louder) [C].
- AWS reminder board (blue, "check" + sunflower + "AWS") at stations where next signal not visible from platform [C RS]. AWS applies / does not apply / check AWS signs exist [C OSM wiki].
- ATP (with ATC) only north of Caboolture and Ipswich-Rosewood (QRSIP 2016) - NOT inner city [C].
- ETCS Level 2 - inner city status in late 2026 [C]:
  - NOT in service in the Roma St / Central / Valley / Bowen Hills / Exhibition area. TMR (28 Apr 2025, quoted in ATSB23): Bowen Hills "in sector 2 (Shorncliffe, Airport, Doomben, Springfield, Rosewood lines) and sector 3 (Ferny Grove, Cleveland)" - sector 1 is the coast-to-coast Gold Coast-Sunshine Coast corridor, target ~2032.
  - Cross River Rail tunnels are the first ETCS deployment. Shorncliffe Pilot (Nudgee-Shorncliffe): CRRDA page for Dec 2026-Jan 2027 still says "testing and training... not in service" (trains moving between Bindha and Shorncliffe, railbus R348 on selected evenings 30 Nov-17 Dec). Some secondary sites claim revenue service from Sept 2026 - unsupported by CRRDA; treat as [U].
  - Beenleigh-Varsity Lakes ETCS expected "end of 2026" (TMR via ATSB23) [S].
  - ETCS lineside look: ETCS markers/stop markers are arrow boards left/right/overhead [S OSM wiki]; lineside signals are to be removed progressively where ETCS is live [C ATSB18]. So in 2026 the loop is conventional signals + AWS magnets, no balises that a driver would call out [D].
  - Train-number prefix "X" = ETCS L2-equipped revenue, "W" test [S syspoe/QRIG].

======================================================================
## 2. LINESIDE SIGNS
======================================================================
- Speed boards: circular, yellow background, black figures in km/h [C RS]. Diverging-route sign has a black triangle pointing in the direction of divergence [C RS]. Tilt train sign rectangular with "T" [C RS]. Differential speeds (e.g. different EMU/freight): [U]. Seen in ATSB18 at Bowen Hills north end: 25 km/h board, 30 km/h board on the sweeping right curve, 60 km/h board before the AWS magnet [C].
- Stopping marks: platform stopping mark boards with car-count symbol (3, 5, 6, or ALL) [S OSM wiki - community scheme]. A stopping mark exists at Bowen Hills No.2 (QR moved it for better view of ME25) [C ATSB18]. Exact board appearance [U].
- Limit of Shunt board, Stop board, Clearance Point, Block Limit, Tonnage sign, Trailable points sign exist in QR [C OSM wiki list]. Appearance [U].
- Whistle board: elongated black "W" on a white trapezium [C RS].
- Signal count-down marker (I/II/III = 100/200/300 m): appears in the OSM list but is a German tag [U for QR].
- Kilometre posts: distances "through distance" measured from Roma Street 0.000 km [C QRSIP]; Central is 1.3 km to Fortitude Valley [C WP route map]. Post style [U].
- Overhead neutral section signs (QR): [U] no source found. (Inner city loop does not need one within the tunnels as far as known [U].)
- Station signs (TransLink standard, QR/TL manual): station entry sign panel orange (Arlon Orange 44) with white TransLink logo and white station name in Helvetica Neue 76 Bold Italic; platform/direction signs panel painted Resene "Trinidad" orange, white text in Helvetica Neue 65 Medium, platform number cap height 165 mm; secondary signs grey "Jon"; accessible = blue (Pantone 2945), regulatory = red/yellow [C Qld "Rail Stations Signage Manual" PDF]. QR logo red Pantone 1797C.

======================================================================
## 3. TRACK LAYOUT
======================================================================
### 3.1 Main corridor Roma St - Central - Valley - Bowen Hills [C QRSIP unless noted]
- Four tracks: Up/Down SUBURBAN and Up/Down MAINS (names confirmed in ATSB18/23: "down suburban line", "down main line", "up main line", "up suburban line"). Suburbans signalled UNI-directional; Mains BI-directional. No passing loops.
- Through three tunnels at Central; Central -> Brunswick St (Fortitude Valley, 5.8 m elevation) via three tunnels; then Bowen Hills; joins western bypass (Exhibition line) at Mayne; four tracks continue north to Eagle Jct. OSM geometry shows the tunnel section ends just south of Bowen Hills station (~-27.4474, 153.0378) and Valley station is at layer -2 (deeper) [D].
- Roma St 18 m, Central 13 m, Valley 5.8 m, Bowen Hills 8 m elevation [C QRSIP].
- Quadruplication (1996): Central P5/6, Valley P3/4, Bowen Hills P3/4 opened 11 Jun 1996 [C WP]. Central's two-track tunnels limit ~25 trains/hour each direction; project target 45 tph [C IRSE paper].
- Platform counts: Roma St 10 (4 side, 3 island) all surface [WP]; Central 6 on 3 islands; Fortitude Valley 4 on 2 islands (underground, under Valley Metro); Bowen Hills 4 on 2 islands (surface, adjacent Mayne yard); Exhibition 1 island platform (2 faces) [C WP].
- Platform lengths (2016) Roma St P2 370 m, P3 370 m, P7 190 m, P10 550 m + run-round 550 m; Central P2 and P3 340 m [C QRSIP]. Valley/Bowen Hills lengths [U].
- Exhibition platform: 165 m island, provision for 9-car [C CRRDA].

### 3.2 Which trains use which platform [S WP unless noted - allocations flex, esp. 2026]
- Fortitude Valley: P1 = suburban line toward Roma St (Airport, Doomben, Ferny Grove, Shorncliffe); P2 = suburban outbound (Domestic Airport, Doomben, Ferny Grove, Shorncliffe); P3 = Mains toward Roma St (Caboolture, Redcliffe Peninsula, Sunshine Coast); P4 = Mains outbound. ATSB23 [C]: TE43 (Ferny Grove train) used Valley P2 on the Down Suburban line.
- Bowen Hills: P1/P2 suburban up/down (ATSB18 [C]: TP43 crew change at No.2 platform; departure signal ME25 at its north end; next signal ME45 390 m beyond, hidden by a sweeping right curve and a road overpass; ME37 on the Down Main is "two tracks left of the up suburban line"; a crossover joins Down Main to Up Main). P3/P4 Mains.
- Central: P5 = Mains to Roma St; P6 = Mains outbound (Caboolture/Peninsula/Sunshine Coast). P1-P4 = suburban; TL stop pages (Dec 2026, undated weekday snapshot) show P1 = T3/T5/T6 toward Boggo Road, P2 = T1/T4/T2 (mixed), P3 = T2/T6/T5, P4 = T3/T4/T1 - allocation is NOT clean by direction, treat the wiki split as [U] for P1-P4. Lift works on P5/6 from 27 Apr 2026 to late 2026 [C TL].
- Roma St (WP table): P1-2 Northern Busway (bus), P3 NSW TrainLink Sydney, P4-P9 City network, P10 long-distance (Spirit of Qld, Outback, Tilt, Westlander). Dual gauge since 21 Jun 1986 (standard gauge NSW track runs in to Roma St) [C WP]. Platforms 11-12 are new underground CRR platforms under construction [C WP/CRRDA].

### 3.3 Exhibition line (= "North Coast Line" route; Ekka loop line) [C QRSIP unless noted]
- TWO tracks (double track throughout [C railtram.com.au]). Carries freight and long-distance passenger trains, bypassing the CBD to the west via Normanby; rejoins commuter network at Mayne. 3.4 km [C WP]. Line name in OSM: "North Coast Line Up/Down".
- Leaves the Roma St-Rosewood Mains WEST of Roma St (OSM fork "Main Line - North Coast Line Fork", 25 km/h, near lon 153.0154-153.0161) [D OSM], heads north via Normanby (closed station, now busway), a stretch tagged layer -1 near Countess St (~-27.460, 153.015, probably an underpass) [D/U], Exhibition (elevated island platform, bridge over Bowen Bridge Rd area ~-27.4497, 153.0315 layer 1) [D OSM], then to Mayne and the 4-track main near -27.436, 153.040 [D].
- Direction of running: Australian left-hand; "Down" = away from Roma St. Ekka loop is described as bi-directional [S WP adjacent-stations note]. Old Ekka loop pattern in TL 2025 listing: Roma St -> Central -> Valley -> Exhibition -> Roma St (see 5.3).
- Line speed: QR max 80 km/h Roma St-Northgate on both routes; 100 km/h Mayne-Northgate for EMUs [C QRSIP]. OSM (mapper-derived, not authoritative): Exhibition line 50 km/h (15-25 at Roma fork, 70 at Mayne end); Suburban tracks 25-40 through Central tunnels, 60-80 Central-Valley, 60 Valley-Bowen Hills [D]. ATSB23 [C]: mainline speed 60 km/h on the Down Suburban approaching CS025.
- Freight in Inner Metropolitan Area limited to 60 km/h (anti-SPAD) [C QRSIP].
- Gradients [C QRSIP]: steepest Up (southbound) = 1 in 47 (at Exhibition); steepest Down = 1 in 70 (Northgate). Min curve radius 175 m. Per-section gradients [U].
- Mayne: Mayne yard / depot straddles the 4-track main north of Bowen Hills; QR Rail Management Centre (RMC/NCOs) is at Mayne [C ATSB]; flyover over Mayne for the Doomben/Pinkenba line [C QRSIP]. Exhibition-Mayne trip is ~8 min to Roma St [C railtram]. Yard roads are numbered "xx Road" in OSM (28 Road ... 40 Road) [S OSM].
- 25 km/h crossover speeds seen in OSM inner city [D].

======================================================================
## 4. LATE-2026 STATUS
======================================================================
- Exhibition station: REBUILT and complete; reopened 3 Jun 2025 (first event: Caravan & Camping Supershow 4-8 Jun 2025); handed to QR/TransLink (CRRDA May 2026). Opens ONLY for major Showgrounds events (Ekka 8-16 Aug 2026 had 50c fares); year-round service only when CRR tunnels open, now stated as ~2029 (CRRDA). "Some construction works continuing in the rail corridor" [C CRRDA/WP/Qld govt statement 3 Jun 2025]. Parliament Q&A: 111,335 tap-ons Jun 2025-Mar 2026 [S].
- CRR tunnel portal: in the Exhibition/Normanby corridor, south of Exhibition station, between Exhibition and the underground Roma St platforms; the above-ground line continues north to Albion/Mayne [C CRRDA/WP].
- Roma Street: new underground station still under construction in Dec 2026 (finishing, systems testing, smoke/ventilation tests, concrete removal, services building commissioning to end 2026); new Northern Busway platform 1 open. 2023: parts of the Exhibition line were realigned for CRR (Rail Express 5 Apr 2023) [C WP]. Surface Roma St has platforms 1-10 unchanged for the loop; the 2025-26 notice mentions no Exhibition-line closure [U for any specific 2026 closure].
- Track closures found for 2026 in the SEQ network were on Beenleigh/Gold Coast (19 Sep-11 Oct 2026) and Shorncliffe nights (30 Nov-17 Dec) - none on the loop found [C TMR/CRRDA].
- Service level: QR industrial action reduced timetable from 5 May 2026 (~80% of services, Saturday-like; peaks every 15 min on Ferny Grove/Caboolture/Ipswich/Redcliffe/Springfield/Cleveland/Gold Coast, 30 min off-peak; Shorncliffe/Beenleigh 30 min) [C QR 1 May 2026]; in-principle deals 18 Sep 2026; 91% restored 12 Oct; full timetable target end Nov 2026 [S deeparrival.com, low-reliability]. So "normal" Dec 2026 = near-full timetable; I did not confirm that the full timetable returned [U].
- TransLink began rolling out train line numbers T1-T6 on 10 Aug 2026 (destination shows number) [C TL]. Live TL stop pages show: T1 Caboolture / Nambour / Gympie North / Ipswich-Rosewood; T2 Kippa-Ring / Springfield Central; T3 Doomben; T4 Shorncliffe / Cleveland; T5 Brisbane Airport (Domestic) / Varsity Lakes; T6 Beenleigh / Ferny Grove [C for the T-number+destination pairs seen on TL; WP]. Exhibition line is "EX". Colours per line [U].
- Trains on the Exhibition line, NORMAL service [C railtram/WP/QRSIP]: empty stock Roma St-Mayne depot (none stop at Exhibition); freight (none stop); some long-distance passenger trains (Spirit/Tilt/Westlander etc) running Roma St-Mayne; Ekka/special passenger loop trains. Exact frequency of the empties/freight [U]. The Bundaberg Tilt Train Q994 (Ekka 2026) (Bundaberg) stops at Exhibition on selected Ekka days [C QR/Ekka]. Steam train from Roma St on People's Day (12 Aug 2026), no Exhibition boarding [S].
- Ordinary passengers use the Central tunnels (Mains and Suburbans) - ~all of the City network goes via Central.

======================================================================
## 5. TIMETABLE PATTERN, RUN NUMBERS, DESTINATION TEXT
======================================================================
### 5.1 Frequencies
- QR: normal weekday peak inner-city "every six to 10 minutes" (QR 1 May 2026, quoting customers' normal expectation) [C]. Per-line: peak ~15 min, off-peak 15-30 min is typical for the individual branch (reduced timetable list in §4); full-timetable off-peak per line [U, not extracted].
- Ekka loop 2026: "approx. every 20 minutes (or better)"; last departure from Exhibition 11:27pm; QR said ~10-15 min on weekends and weekday peaks, ~15 min on the Ekka public holiday [S TL snippet/QR]. Loop stations Roma St, Central, Fortitude Valley [C TL/Ekka].

### 5.2 Run and dwell times
- Roma St-Central ~3 min, Central-Valley ~2 min [D 2020 Ferny Grove timetable PDF, Central arr 5:45 -> Valley 5:47]. Valley-Bowen Hills ~3-5 min [D, same PDF; alignment ambiguous].
- Actual TE43 data (ATSB23): left Valley P2 at 09:43:31, 50 km/h reached by 09:43:47, signal CS025 passed 09:44:04 [C].
- Dwell: scheduled usually ~30 s inner stations [U]. ATSB18: TP43 arrived Bowen Hills 10:36:42 and guard gave right-away 10:37:04 (crew change) [C].
- Mayne Jn-Roma St via Exhibition line: ~8 min typical [C railtram].

### 5.3 Ekka loop pattern
- TransLink 2025 Ekka loop listing (search-engine summary only, not verified): Roma St P9 -> Central P6 -> Fortitude Valley P4 -> Exhibition -> back to Roma St [S/U]. This matches an outbound-Mains running pattern then Mayne -> Exhibition line -> Roma St [D]. Direct Ekka specials may also run Roma St-Exhibition without the CBD.
- Train number second letters for the Exhibition: N = "Exhibition via Brisbane Central", X = "Exhibition Direct", Z = "Exhibition"; special code xFXn = Exhibition circular (e.g. 1FX5) [S qrig/syspoe].

### 5.4 Train / run number format (4 characters)  [S qrig.org Train Numbering Guide (c.2010) + syspoe wiki; ATSB examples C]
- Char 1 = type (SEQ electric): 1 = 6-car SMU rev, J = 3-car SMU, T = 6-car IMU rev, U = 3-car IMU, 2 = empty SMU/IMU cars, D = NGR revenue, E = NGR non-revenue, X = ETCS L2-equipped (2026), 0 = diesel work train, G/H = electric light engine / departmental, Q = tilt (electric), K = standard gauge.
- Char 2 = destination/line: 1 Caboolture, 7 Beenleigh, 8 Cleveland, 6 Rosewood, 5 Ipswich, A Shorncliffe, B Doomben, E Ferny Grove, G Varsity Lakes, K Springfield Central, Y Kippa-Ring, L Nambour, P Domestic Airport, S Boggo Rd, R Roma St, 9 Roma St (turnback), M Bowen Hills/shed, 0 Mayne/Bowen Hills area, N/X/Z Exhibition.
- Char 3 = 0-9 normal; P school train, T/U/V AM express, X/Y/Z PM express, M/N short-finish, special: xDYn via South Bank to Darra, xxTn special event.
- Char 4 = digit; ODD = Down (outbound), EVEN = Up (inbound) by where the run ENDS; Coal/BSA suburban numbers run from xxx1/xxx2 each midnight.
- ATSB examples (C): TE43 (6-car IMU, Ferny Grove line, Coopers Plains-Ferny Grove), EM03 (NGR empty, via Mayne), TP43 (6-car IMU, Airport line), 1A21 (6-car SMU, Shorncliffe line), TR50 (6-car IMU, Roma St). Real feed examples: D027, J652, 1RC6.
- Long-distance/freight carry a service number + business suffix (Q301/301T) [S].

### 5.5 Destination display text on NGR / IMU160 / SMU260
- [U] No source on the actual LED destination blind style, colours, or wording found. Hints: TransLink writes "T6 Ferny Grove", "T4 Shorncliffe", "T1 Nambour / Gympie North" etc. [C TL stop pages]; since Aug 2026 the line number is put at the start of the destination on passenger info [C TL].
- NGR cannot run the Ferny Grove line (platform gap/short platforms Newmarket, Keperra) per a 2024 Qld Parliament answer [S search summary]. NGR is the "D"-prefix 6-car fleet; ICE/IMU/SMU as above. Fleet lengths: 6-car ~145 m [C ATSB23].
- NOTE: IMU160/SMU260 unit numbering not verified [U]; units run as 3-car sets, usually coupled to 6-car. Which fleet is used on which line: [U]. TE43 example: IMU181 + SMU295 coupled (mixed) [C ATSB23].

======================================================================
## 6. OVERHEAD WIRING
======================================================================
- 25 kV 50 Hz AC, 1067 mm gauge; 25 kV 50 Hz AC overhead is the SEQ standard [C WP infobox]; Exhibition line electrification year 1982 per WP infobox [S].
- Contact wire height: 4200 mm to 5850 mm above rail; auto-tensioned; pantograph uplift 80 N +/- 10 N [C QRSIP]. Typical in-tunnel wire near the low end [D].
- Distribution: booster-transformer system (Rosewood, Caboolture, Beenleigh) and autotransformer system beyond; autotransformer areas carry a 25 kV feeder wire on the mast back [C QRSIP]. Inner city is the booster-transformer area [D].
- Mast/portal style in the inner city, wire types in the existing tunnels (rigid bar vs catenary), tunnel clearances: [U]. ATSB18 confirms OLE masts and overpass pillars partly obscure ME45 north of Bowen Hills [C]. CRR tunnels use rigid overhead conductor bars (4.5 km section energised, Rail Express - secondary [S]).

======================================================================
## 7. WHAT I COULD NOT CONFIRM (do not model as fact)
======================================================================
1. Signal plate colour/shape/mounting; lineside marker of auto vs controlled; signal post/hood styles.
2. Colour of DSI digits (sources conflict), exact DSI/route indicator look at Brisbane inner-city signals.
3. Appearance of stopping marks, limit of shunt, km posts, neutral section signs, whistle board in the tunnels.
4. Per-face platform allocation at Central P1-P4 and which side of each island is which track (only Valley P2 / Bowen Hills P2 = Down Suburban confirmed). Cross-section order of the four tracks (only "ME37 Down Main is two tracks left of Up Suburban" known).
5. Gradients per section, exact line speeds per section (OSM-derived only).
6. Where exactly the Exhibition line connects at Roma Street and any tunnel on it (OSM suggests a fork west of Roma St and an underpass).
7. Full-timetable frequencies per line, exact dwell times, whether a full timetable resumed after the 2026 industrial action.
8. IMU160/SMU260/NGR destination display text, colours.
9. Any 2026 closure of the Exhibition line itself.
10. ETCS revenue service on the Shorncliffe pilot (CRRDA says testing/training in Dec 2026).
