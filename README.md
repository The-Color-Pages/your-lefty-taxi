# Lefty Taxi

Kit is waving outside the record shop, the meter is running and the cab only turns left. Hold the trigger to go straight, let go to take the next left, and work out the fastest left-only way across a big, tangled city before the shift runs out.

![The Lefty Taxi cartridge cover](media/title.png)

![Flooring it off the broken end of the Skyway and landing across the river](media/skyway-jump.gif)

## Play

**[Play in your browser](https://gastevens.github.io/your-lefty-taxi/)** · [Game Boy Color and ModRetro Chromatic ROM (.gbc)](build/Lefty-Taxi.gbc?raw=true) · [Analogue Pocket build (.pocket)](build/Lefty-Taxi.pocket?raw=true)

This is a pre-release. Found something odd? [Report a bug](https://github.com/gastevens/your-lefty-taxi/issues).

| Action | Handheld | Browser |
| --- | --- | --- |
| Clock in, pause or resume | Start | Enter |
| Garage: change a letter, car, color or dial | D-pad | Arrow keys |
| Garage: confirm or go back a step | A / B | Z / X |
| Receipt: back to the garage | B | X |
| Paused: call the hand to lift a stuck cab back to the main road | A | Z |
| Accelerate and drive straight | Hold A | Hold Z |
| Ease off and take the next available left | Release A | Release Z |
| Swing onto an orange arc to the right | Tap or hold B | Tap or hold X |
| Pull out into the other lane to overtake | Hold the D-pad (any direction) | Hold an arrow key |
| Toggle the music and effects | Select | P |

Before each run you sign in at the garage. Enter three initials, pick one of the three Lefty RX models, pick one of its three factory colors and give its screwdriver dial up to three clicks either way. The garage remembers your choice, and the receipt signs the best fare with the initials of the driver who set it.

![Picking the Proto-Type in the garage](media/garage.png)

Tap the throttle a few times as you pull away, then hold it once the tires catch. Flooring it from a stop spins the rear tires. For a tight left, lift before the junction. To drift, carry speed in, lift late and get back on the throttle.

Each stop is marked by a stack of three glowing rings. Drive into the rings where the rider is waving to pick them up, then into the rings at their destination to collect the fare. An arrow circles the cab and points at the next stop: the rider until they are aboard, then the drop-off. The arrow and the rings share one color that runs from green through yellow to red as time runs out. On the way to a rider it follows the shift clock (green above 40 seconds, red at 10). Once the rider is aboard it follows their tip, which counts down from the moment they get in, and the arrow throbs when the tip is nearly gone. Inside the rings, letting go of the trigger brakes instead of turning, so the cab rolls into the stop even at a junction. The camera runs ahead of the cab as it picks up speed, up to 48 pixels flat out, so the next junction comes into view in time to choose, and it glides back over the cab when you slow for a left. The tail lamps glow whenever you are off the throttle. Every shift starts with 99 seconds. Each delivery adds time, and long left-only routes pay more. At a dead end or a pier, release the trigger to turn around.

**Minimap.** The right-hand end of the dashboard is a live map of the 512×512 pixels of city around the cab, north up, one dot for every road square. Roads are grey and water is slate. The cream arrowhead in the middle is your cab, pointing the way you are driving, and the blinking cream ring is the next stop. While the stop is off the map, a blinking pip on the map's frame shows which side it is on. Use it to see the streets beyond the screen and plan a left-only way round to the stop.

![The minimap in the dashboard](media/minimap.png)

**Stuck? Call the hand.** If you get yourself wedged somewhere, press Start and then A. A giant hand reaches down out of the sky, picks the cab up and carries it off, then sets it down on the main road (the boulevard every shift starts on), at the junction nearest where you were, facing east. The clock stops while the hand is out, and your rider, fare and money stay as they were.

![The hand lifting a stuck cab back to the main road](media/hand-reset.gif)

**Overtaking.** Vans and buses potter along at half your top speed or less. Hold the D-pad, any direction, and the cab pulls out across the centre line into the oncoming lane; let go and it tucks back into the right-hand lane. You can't hit the car you are passing, but anything coming the other way can hit you head-on, so pull out where you can see the road ahead. The cab stays in its lane on the orange arcs.

![Overtaking a slow van](media/overtake.gif)

**Top five fares.** The cartridge keeps the five best shifts, each signed with the driver's initials and car. The receipt turns over every few seconds between the meter and the table, with this shift's line in gold, and a shift that makes the table says so at the top of the receipt (NO.2 TOP FARE).

![The top five fares on the receipt](media/top-fares.png)

## Secret cars

The garage hides cars that break the left-only rule, and a sticker sheet. A locked car never appears in the car list.

- **Righty Cruiser**: a long, finned convertible cab in yellow, cherry or mint, with a checker band down each side. It drives like the others, but it can also turn right: hold B, or tap it just before a junction, to take the next right. Its screwdriver dial sets the suspension, from soft (big slides) to firm (twitchy). To unlock it, earn $1,000 in one shift, or tap Right three times on the title screen. The unlock is saved on the cartridge.

![The Righty Cruiser in the garage](media/garage-righty.png)

![Taking a right in the Righty Cruiser](media/righty-turn.gif)

- **Lefty RX Comet**: a long, low, open-cockpit racer in white with a red nose cone (or midnight with gold, or red with white), drawn in the spirit of 1960s cartoon race cars. Out on a straight, let go of A and press it again within about a sixth of a second: the Comet leaps into the air, and halfway up its tail rocket fires a boost that carries it on faster than its usual top speed for a moment after landing. While it is in the air, vans, buses, cones and oil pass harmlessly underneath. A hop only fires at speed, with room to land before the next corner, and a release that takes you round a left never counts, so letting go to turn and pressing again to pull away works as it always has. After each hop the rocket needs a moment to refuel. Its screwdriver dial sets the rocket, from HOP (short, low hops that refuel fast) to FLY (long, high flights that take longer to refuel). To unlock it, land 5 jumps (the Skyway spur or the river jump) in one shift, or tap Up three times on the title screen.

![The Comet in the garage](media/garage-comet.png)

![A rocket hop over a van](media/rocket-hop.gif)

- **Lefty RX sticker sheet**: the box-art decals for the plain Lefty RX, a racing stripe nose to tail and a race number on each door: blue on red no. 75, yellow on blue no. 65, white on gold no. 58. Once you have it, the RX's color list in the garage runs on through the three colors again wearing the stickers, and the stripe shows on the car from above. To win it, finish 10 rides in one shift, or tap Left three times on the title screen.

![The Lefty RX wearing its sticker sheet](media/garage-stickers.png)

## The city

The city is 1024×1024 pixels, sixteen times the old port district, and the screen scrolls through it in every direction. Sixteen stops are spread across seven districts: RECORDS, DINER, PIER, CINEMA, GARDEN, STATION, LOOKOUT, STADIUM, FERRY, MUSEUM, CHAPEL, ELM ST, TRAIL, PARK, SCHOOL and OAK AVE. [Full city map](media/city.png)

- **Downtown** is a broken grid with T-junctions and a straight run under the Skyway through the market.
- **The Skyway** is an elevated ring road above downtown and the park. Ramps on both sides let you get on and off whichever way round you are going. Streets run underneath it, and the deck hides the cab while you are below.
- **The broken Skyway** is an unfinished spur that stops in mid-air over the river bend. Hit it flat out and you fly across to the far bank.
- **The river jump** on the east side is a gap in the road between two lips. You need speed to clear it. Arrive too slow and the cab stops at the edge.
- **The corkscrew** in the docks climbs a ramp, loops back over its own road and comes down again.
- **The Heights** is a hill district of switchbacks climbing terrace by terrace to the lookout, with an express road straight up the middle. Houses line every terrace street, behind front yards, and stone retaining walls hold each terrace above the one below. The CHAPEL and ELM ST are on the way up, and the TRAIL starts in the woods on the summit above the sea. The whole district stands on a cliff above downtown.
- **Parkside** is the old park, now a neighbourhood: a square park with a fountain (PARK), the SCHOOL and its playing field, and OAK AVE, among streets of houses. The hairpins, cut-throughs and the road under the Skyway are still there.
- **The docks** have piers that dead-end at the sea and a rail line you cross at level crossings.

**Orange arcs.** The cab never turns right on a plain corner. Every right-hand bend in the city is a wide, sweeping arc with orange barriers, and the kerbs and centre line turn orange as you approach one. Where the road only goes one way, the cab follows the arc by itself, whichever way you are going. Where an arc peels off a road that also carries on straight, it is a turnoff: hold A to drive past it, or tap B just before it to swing right onto it. Four turnoffs give shortcuts in the park, the hills and the docks. Driven the other way, a turnoff is an ordinary left.

![Swinging onto an orange turnoff with B](media/arc-turnoff.gif)

![Following an orange hairpin](media/arc-hairpin.gif)

The cab keeps to the right-hand lane, like the traffic, unless you hold the D-pad to overtake. Cones and oil slicks spill across both lanes: lift off before you reach them to pick your way past. Clip cones and you lose speed. Oil cuts your grip and your throttle for a moment. Four vans and buses work loops around the city, and when one falls far behind it reappears just ahead of you.

**Hills.** Uphill the engine pulls half as hard and runs out of breath short of its top speed, so the cab slows on every climb. Downhill gravity lets it run a little faster than flat out, and off the throttle it keeps rolling. Climbing roads are striped and shaded to match the banks beside them: slopes that face the sun are pale, the others dark. Where a road rises over a hump, the pale band across it is a crest. Take one at speed and the cab leaves the ground for a moment (AIR TIME, +$2), its shadow on the road below, while traffic and cones pass underneath.

![Climbing the Heights](media/heights-climb.gif)

![Air time over a crest](media/crest-hop.gif)

**One-way streets.** A street that would carry you to a junction you could only leave by turning right is one-way, the other way. White arrows on the road show which way it runs, and a white bar closes the end you may not drive in from. Hold A at that end and the cab stops with NO ENTRY; lift to turn round. Lift at a junction where the left is a one-way street coming at you and the cab carries straight on (ONE WAY STREET). The Righty Cruiser can take rights, so it may drive the one-way streets either way. Today that is the road from the FERRY down through the docks to the harbour front, which runs north only.

![Driving past the closed end of the one-way street](media/one-way.gif)

Every junction in the city is checked so that every stop can be reached from every street using only lefts, straights, orange arcs and dead-end U-turns.

![The corkscrew in the docks](media/corkscrew.gif)

![The river jump on the east side](media/river-jump.gif)

## Soundtrack

Four original chiptunes in the spirit of a 90s punk, pop-punk and ska festival bill: fast downstroke power chords, offbeat ska upstrokes, a horn-line lead and driving drums. Every melody and progression was written for this game.

| Song | Plays on | Style | Preview |
| --- | --- | --- | --- |
| Clock In | Cover, garage, dispatch | Ska verse, punk chorus, D major, 160 BPM | [listen](media/music/lefty_clock_in.mp3) |
| Left Lane Riot | Odd shifts | Fast punk with a double-time ska breakdown, E minor, 192 BPM | [listen](media/music/lefty_left_lane_riot.mp3) |
| Meter Running | Even shifts | 2-tone ska verse, skate-punk chorus, G major, 160 BPM | [listen](media/music/lefty_meter_running.mp3) |
| Last Fare | Receipt | Laid-back ska with a short closing-time sting, F major, 137 BPM | [listen](media/music/lefty_last_fare.mp3) |

[A 90-second clip of the cover, garage and a shift with the sound effects](media/music/gameplay_with_sfx.mp3).


## The cars

The 1972 Nintendo Lefty RX toys, designed by Gunpei Yokoi, drove straight with the trigger held and turned left when the driver released it. The game brings that one-button steering to city intersections. You can drive any of the three models, each in the three colors it was sold in:

| Model | Colors | Look |
| --- | --- | --- |
| Lefty RX | Red, metallic blue, gold | The plain closed-roof coupe, as the toys came (the box-art stripes and numbers were decals) |
| Lefty RX GT Sport | Red no. 65, white no. 75, blue no. 58 | The coupe with a tall rear spoiler, a stripe and race numbers |
| Lefty RX Proto-Type | Red no. 65, blue no. 58, white no. 15 | An open racer with a driver, a bare engine and a high wing |

Seen from above, each car is 12 by 6 pixels and fills the right-hand lane. It is drawn in two sprite layers: the livery (body, stripe, tyres) and a shared glass layer for the tinted windows, headlamps, tail lamps and the Proto-Type driver's helmet. All three share one collision shape; the screwdriver dial below is what sets them apart. The pixel art is original. [Overhead views of all nine liveries](media/overhead-cars.png) · [All nine liveries](media/garage-cars.png) · [In-game frames](media/cab-models.png) · [The GT Sport and Proto-Type sets](https://blog.beforemario.com/2011/12/nintendo-lefty-rx-gt-sport-and-proto.html) · [Photographs of the original red coupe](https://famicomblog.blogspot.com/2013/10/yahoo-red-lefty-rx.html) · [Lefty RX controls and history](https://www.nintendolife.com/news/2020/09/mario_kart_live_isnt_nintendos_first_try_at_remote_control_cars)

### Screwdriver tuning

The toys came with a small screwdriver for trimming the steering so the car ran straight with the trigger held. In the garage each model has one such dial, three clicks either way from the factory setting, and each end has a cost:

| Model | Dial | Turned left | Turned right |
| --- | --- | --- | --- |
| Lefty RX | Turn window | EASY: a quick lift just before a junction still counts as a left, so lifting to dodge near a junction can turn you | TIGHT: only a release at the junction turns, as before |
| GT Sport | Gearing | QUICK: strong pull and grip, lower top speed | FAST: higher top speed, but it spins its wheels and pulls slowly at the top end |
| Proto-Type | Steering | STEADY: holds its line on the straights, slides wide out of lefts | SHARP: crisp lefts, but it weaves on the straights and the weave scrubs speed |

The dial is saved with your car.

## License

Lefty Taxi is free to play, share and remix for noncommercial use: the code uses PolyForm Noncommercial 1.0.0 and the art and music use CC BY-NC 4.0. See [LICENSE](LICENSE). GB Studio and the other upstream parts keep their own licenses, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
