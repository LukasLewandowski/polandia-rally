# Interface

`src/ui/`: loading screen, menu, entry form, settings, instruments, pause, time card, best times, the search for an opponent, the pages of the [race for two](race.md), error pages, the page for phones and the display on the steering wheel. DOM + CSS on top of the canvas, no framework, nothing from the network except the table of the world ([scores.md](scores.md)) and the number of people online ([below](#how-many-are-online)); what the race for two needs comes from the game. 330 kB of source including the typeface, plus `public/assets/ui/still.avif` (95 kB).

## Use

```ts
import { UI, DashDisplay, loadSettings } from './ui';
const ui = new UI(document.body, loadSettings(), { start, restart, resume, menu, replay, settings, fullscreen }, { test });   // test: nobody plays, see below
ui.board = () => fingerprint(track);           // which table of the world belongs to this physics, asked for when it is needed
ui.setTrack(x, y, z, length);                  // centre line of the stage in metres, any number of samples: all maps are drawn from it
ui.loading(.4, 'Forest', '48 of 190 MB');      // the third argument is optional
ui.ready();                                    // the loading screen goes away with the next update()
// every frame
game.input.enabled = !ui.modal; ui.update(game.hud, game.playRate);
if (dash.draw(car, hud)) upload(dash.canvas);
```

* `ui.front()` instead of waiting for `ui.ready()`: the menu before anything is loaded, on the picture of the loading screen. All its pages work; the best time comes from the browser's storage, the number of the table from `src/net/boards.ts`. When somebody starts, `start()` is called as always, and the app answers with `ui.depart()`: the pages go, the loading screen shows its progress.
* The pages follow `hud.phase`. `ui.modal` = a page is open: the interface reads keyboard, mouse and gamepad itself, keeps the keys away from the game, and also the release of a key that closed a page.
* After the finish the instruments stand still for 1.6 s, as long as the game shows the car from inside; then the time card comes. Back from the replay it comes at once.
* The second argument of `update()` only names the speed of the replay (`4×`, `Slow motion`, `Held`).
* `ui.video` ([app.md](app.md#the-video-of-a-replay)): with it the time card of a solo drive has the entry *Save video*. While `video.on` the line of the replay stays and offers only the camera and the end; `video.note` stands beside the entry afterwards.
* `F` (full screen) and `H` (instruments) are handled here, in every phase.
* `ui.setSettings(s)`: settings that were changed somewhere else. The interface stores its own changes (`localStorage`: `trollvei84.settings`, `trollvei84.times`, `trollvei84.driver`, `trollvei84.world`) and reports them through `settings(s)`. Graphics and sharpness are stored only after somebody has chosen them; until then they follow from the measurement at the start.
* `ui.unsupported(reason)`, `ui.deviceLost(reason)`, `ui.fatal(title, text)` end everything with a page. `ui.slowGpu(name)`: menu and pause say how to give the browser the faster graphics card.
* `hud: false` hides all instruments, also the start clock; the time at the finish and the time card still come.
* Runs of the computer (`result.driver`) get into no list. With `test: true`, or in a browser that is steered by a program, there is no entry form and nothing is sent.
* Penalties are explained when `hud.penalties` grows: "Back on the road" when the car stands, "Corner cut" below the clock when it drives on.
* `result.time` contains the penalties, `hud.time` and `splits[].time` do not.

## Language

The interface is English, or Polish for whoever chooses it. Both texts stand in the code where they are shown, English first: `tr('Settings', 'Ustawienia')` (`src/content/lang.ts`). There is no other table of translations.

* **The choice**: a button in the menu names the other language (`language.ts`); it is on the page for phones and on the one for browsers without WebGPU, too. It is kept as `rally-one.lang` in `localStorage`, and the page loads again, because `tr()` may stand in constants that are made only once. `?lang=pl` or `?lang=en` counts like the button. The language of the browser is not asked.
* **Numbers**: in Polish distances have a comma (`distance()` in `format.ts`); times keep their point in both: 0:58.80. Dates and large numbers follow `LOCALE`.
* **Names of the stages** are the same in both languages.

* **Pace notes** are put together in `paceNotes()` (`src/game/stage.ts`): "5 right long into 5 left", in Polish "5 prawy długi w lewy 5". `hud.ts` cuts the text at " into " or " w ": above "Right long", below "into 5 left". A corner is graded by its tightest radius, 1 to 6. Only one that is a 1 and turns the road by at least 135° is called a hairpin (`isHairpin()`, the map on the loading screen uses it too), `test/notes.test.ts` counts them on every stage. Words: hairpin / nawrót, long / długi, tightens / zacieśnia, opens / puszcza, over crest / przez szczyt, jump / hopa.
* **Display on the steering wheel** (`dash.ts`): its letters are A to Z only, so its Polish words have no Polish letters: OLEJ, OBROTY, TURBO, CZAS, PUNKT, REKORD.
* **Only English**: the parts for races online, which are switched off and have files of their own: `race.ts`, `seek.ts`, `contact.ts`, `voice.ts`, `voice_rows.ts`. Messages for developers in the console and `?stats=1` are English, too.
* `test/ui_keys.ts` and `tools/drive.mjs` look for the English words: whoever changes a text changes them there. The part `language` of `ui_keys.ts` tests the choice.

## Stage and car

The row *Stage and car* stands under *Start stage* and under *Drive again* after the finish. Its page has the stages above the cars, a card for each entry of `STAGES` and `CARS`; the yellow sign is what is chosen, the yellow frame says where the keys are. Up and down change between stages and cars, left and right choose, line after line, and stop at the ends, Enter drives, Esc changes nothing. Down does not go to the next line of stages: on the way to the cars it would choose another stage.

* `gridFor()` in `pickpage.ts` lays the cards in lines, up to five beside each other. Nine stages and four cars fit on a screen of 16 : 9, the height of the pictures gives way (`--low`, `--high` in `ui.css`). What does not fit rolls down, never to the side; then the pictures are higher again (`.rolls`). `.snug`, `.slim` and `.thin` make the text of narrow cards fit.
* The same choice starts at once. Another one calls `choose(stage, car)`, and the app loads another page with `go=1`.
* The line of the road comes from `public/assets/ui/roads.json`, because `track.pack` of a stage is too large for a card. `node tools/roads.ts` writes it; `npm run stages` does that by itself.
* A picture that is missing leaves the colours and the number of the car, or the road of the stage on a dark ground.

## Best times

*Best times* in the menu opens one sheet for everything (`overview.ts`): a line for each stage, a column for each car, in every field the time and the name of the fastest driver. The frame is around the quickest car of a stage, yellow is an own run. At the foot stand the first three of the chosen field, how many drivers it has, and the best time of this computer. Arrow keys choose, Enter or a click opens the whole table of that stage with that car (`times.ts`), with its tabs *World* and *This computer*. Esc leads back to the same field.

* After the finish *Best times* opens the table of the stage that was just driven.
* Without a table of the world (`WORLD`) there is no overview, only the list of this computer.
* In an upright window the name of the stage stands above its four times.

## Championship

All stages in the order of `STAGES`, in one car, each of them once. The rules are in `src/game/cup.ts` (no page, `test/cup.test.ts`), the pages in `ui.ts`, the paper in `cupsheet.ts`.

* **Kept** in `localStorage` as `rally-one.cup`: car, order of the stages, a time for each one that is over, and `begun` while one is driven. The order is written down at the beginning, so a stage that is added to the game later does not get into a championship that is on. `rally-one.cup.best` holds the best total of every car over the same list of stages: a stage more in the game begins a new one, because a longer total could never beat the old one.
* **A stage begins with the start clock** and ends at the finish or on the way back to the menu. Left is `MISSED`, 5:00, and nobody who arrives gets more. A page that is loaded again finds `begun` and counts the stage as left (`kept()`), so nothing can be driven twice and a crash does not end the championship.
* **No restart**: the pause has no entry for it, and `Game.once` switches off the key. *Leave stage* asks first.
* **After the finish** the list has *Next stage* and *Championship* instead of *Drive again* and *Stage and car*. The time also counts for the best times of the stage.
* The next stage is another page: `choose(stage, car, true)` loads it with `go=1&cup=1`.
* `test/ui.html?screen=cup&cup=varg-r4:61.4,x,!`: a time, `x` = not finished, `!` = begun.

## The race for two

*Race online* in the menu asks: a random opponent or a friend? The entry is only there when the server has rooms.

`new UI(…, { seek, race, voice })`: `seek` looks for an opponent (`Seeker` in `src/net/seek.ts`), in the game for one and on the page of a race. `race` makes the interface of a race page; `RaceDesk` (`race.ts`) is all that it knows of the race: who is there, his name, how far he has loaded, times, and what can be asked for (`ready`, `touch`, `decline`, `lobby`, `next`, `fresh`, `back`, `leave`). `voice` is the [voice chat](#voice-chat). `on.friend(contact)` opens a new room.

| Page | |
| --- | --- |
| *Race online* | two road signs with the start numbers of those who will drive, 5 and ? or 5 and 17, and the switches for [contact](#contact) and [voice chat](#voice-chat) |
| search | the loading screen, but the picture of the menu stands behind it. Everybody who drives right now is a light on the big map, the others wait in line in front of the start, and headlights run along the road and look at one after the other (`lights.ts`). *Drive while you wait* takes the search along: one line at the instruments, an entry in menu and pause |
| found | the light stops, he gets his number and drives to the start, his name is written in at the right. Whoever looks at the page has said yes with that. In the middle of a drive the game stands still and asks: *Race now* or *Not now*, with a line that runs out; the page then says what became of it when nobody answers |
| loading | the map has a lane for each of the two, with their numbers. While nobody else is there: *Copy link* (`Enter`). A page without a room (`?race=any`) looks for an opponent in the same picture |
| room | what has to be done now stands big above the list, and who still has to do something: *Send the link*, *Ready?*, *Your turn*, *You are ready*, *Here we go*. On paper the start list: numbers, names, *Ready* as a stamp, contact, ping, the code of the room. The cursor stands on *Copy link* while one is alone, then on *Ready* |
| strangers | *Starts in 8*, with a line that runs out. Nobody has to press anything; *Wait* stops it, then both have to be ready. *Next opponent* goes on with the search, on the same page |
| no place | a page of its own with red and white tape: *This room is full*, who is in there, the own place in the line, and what else can be done. *You were away* when the place was given to somebody else because nobody looked at the page |
| drive | below the clock: the gap, who is ahead, his penalties, and a line when something is wrong with the connection. On the map he is the light dot |
| `Esc` | *Still racing*: the race does not wait, so the instruments stay and the list is short |
| result | both time cards on one sheet; while he still drives his column fills in split by split. In front of it *Race again?* with both answers. When both have said yes it starts; in the moment before the countdown list, keys and mouse are off, here and in the room, and only *Here we go* and the two stamps stay (`begun` in `race.ts`). When he does not want to, or leaves, the page says so and offers the link or the next opponent; whoever comes in through the link asks for a race on the same sheet |

Own things are yellow, his are the colour of paper: lane, dot, disc with the number. A name of 16 wide letters is set smaller until it fits (`fitted()` in `race.ts`), it is never cut off. When both have the same name, the texts call him by his number (`apart()`).

* `ui.bell()`: two notes for somebody who may be looking somewhere else: an opponent was found, he has come, he wants to race again, he has changed the contact or the voice chat. It belongs to the interface (`bell.ts`), because the sound of the game may not be loaded yet. A hidden tab gets no pictures and so no `update()`: there `app.ts` calls it and writes into the title of the tab.
* Between two messages of the server the lights go on at a usual pace (`Pace` in `lights.ts`), so that nobody jumps. The map with its lights moves over from the loading screen to the page of the search and back without being drawn anew.

### Contact

Whether the two cars can touch each other is chosen before the race, by both, and stays the same until the finish: *Auto* (on when the connection is good enough), *On* or *Off*. The switch stands on the page *Race online* and in the room (`Switch` in `widgets.ts`: arrow keys, `Enter`, mouse, gamepad); the last choice is kept on this computer (`contact.ts`, `trollvei84.contact`).

* The start list shows in a drawing and two words what it comes to, who has chosen it, and the ping. *On* with a slow connection is allowed, but it is said that hits will feel late.
* A change by the other one gets a stroke of the marker and the bell. When it comes to something else than before, nobody is ready any more, and the page says why.
* At the start clock and for the first four seconds it stands once more beside his name. After that nothing is said about it; a race without contact keeps the small drawing until the finish.

### Voice chat

*Off*, *On*, or *Hold T*: only while a key is held. The two hear each other when both have switched it on. What is sent, and when the browser asks for the microphone, is decided in `src/net/voice.ts`; the interface shows it and hands on what is chosen (`VoiceDesk`). Without `voice` there is no switch, no key and no row in the settings.

* The switch (`VoiceEntry` in `voice.ts`) stands below *Contact* on the page *Race online* and in the room, in *Still racing* and in the list after the race.
* On the start list and on *Race again?* two helmets and two or three short lines say how things stand and what to do, also when the browser has refused the microphone or there is none (`VoiceField`). The place stays empty as long as nobody has switched it on. When the other one does, it gets a stroke of the marker and the bell.
* During the race a microphone and, while he speaks, a loudspeaker stand behind his name (`VoiceSign`). The keys stand below them at the start and whenever something has changed.
* `M` mutes yourself, `N` the other one; on a gamepad the cross up and down, and the right stick pressed to talk. The app makes the `VoiceWatch` for that on the page of a race. It also puts a sign into the corner whenever the microphone is open and none of the other signs can be seen, for example over the settings.
* `voice_rows.ts`: the rows of the settings, with the key for talking, the microphone and the loudness of the other driver.

## How many are online

Menu, pause and *Race online* say under the title, in low windows in the corner, how many have the game open right now, and how many of them are looking for a race. The entry *Race online* says it, too; the time card gets that entry while somebody is looking. `src/net/online.ts` tells the server every 30 s that this page can still be seen and gets the number back; a page that is hidden or closed says goodbye, and after 75 s without a sign the server forgets it. What is sent is a random number of this one visit and, during a drive, how far along the stage the car is, for the map of the search; nothing else. `tools/online.ts` counts, in memory: in `npm run dev`, `npm run preview` and `tools/serve.ts`, not at Cloudflare Pages. Without an answer there is no line, and after a 404 nobody asks again. Tests and browsers that are steered by a program are not counted. Test: `node test/online.test.ts`.

## The first start, and phones

* The first "Start" opens the entry form: a name for the time card (2 to 16 Latin letters or figures, an empty field takes "Kierowca 4821") and the step that the author asks for, a link to the own page on X. Nothing is checked: whoever comes back, or waits six seconds, is entered. It is never shown again; the name can be changed under *Kierowca*.
* `author.ts` holds the name of the original's author, the links to the original game and its repository, and what the hidden step needs. `ask: false` leaves only the name in the form. No script and no picture comes from X.
* No page links to a profile of the author of the original. *Credits* names the original, RallyBench by Matthew Abides, with links to the game and to its repository; the licence of the assets (CC BY 4.0) asks for that, so it has to stay.
* In the menu *Credits* is a small word (beside it *Your data*: what is stored and how to remove it) in the row of the key hints, in the lower right corner (`support.ts`) stand who made this version, with a link to their profile, one line about the original with a link to it, and *Buy me a coffee* as a button of paper, and full screen is a sign in the upper one, with its key and the words *Full screen* or *Exit full screen* (not in an upright window), so that the list keeps what one drives with. With keys the way goes from the last entry down to the credits, to *Your data*, to the other language, through the three links of the corner, to the sign, and back to the first entry.
* Beside the name of the stage the Polish flag waves on its pole (`flag.ts`): 18 strips that the style sheet moves up and down one after the other. It stands still for whoever has asked the system for less motion.
* On the form all letters go into the name, none reaches the game. A gamepad turns a wheel of letters: up and down, A next, X delete, B done.
* `index.html` asks `device.ts` first: phones and tablets get `handheld.ts` (30 kB with the letters, 97 kB for the picture) and nothing of the game. Laptops with a touch screen, Chromebooks and Macs get the game; `?pc=1` does it everywhere. Whoever opens the link of a friend on the phone reads that it is an invitation, and the link that the page hands on still leads into the room. Browsers without `navigator.gpu` get `nogpu.ts`: the interface with the page of `ui.unsupported()`, without the game, whose modules cannot even be loaded there.

## Files

| File | Content |
| --- | --- |
| `ui.ts` | class `UI`: pages, keyboard, gamepad, scale |
| `entry.ts`, `letters.ts`, `driver.ts`, `author.ts` | entry form, the name field, what is stored about the driver, who made it |
| `overview.ts`, `times.ts` | best times: all stages with all cars on one sheet; one of them, the world and this computer |
| `race.ts` | race for two: the other one on the loading screen, start list, line under the clock, result, *Race again?* |
| `seek.ts`, `lights.ts`, `roadmap.ts` | the page of the search, the people and the headlights on the map, the big map itself (also on the loading screen) |
| `cupsheet.ts` | the paper of the championship |
| `pick.ts`, `pickpage.ts` | the choice of stage and car: its logic without a page (what is chosen, best times, power and weight out of the physics), and the page |
| `contact.ts`, `bell.ts` | the choice of contact, the sound of the interface |
| `voice.ts`, `voice_rows.ts`, `voice.css` | voice chat: switch, what the paper says, signs, keys; its settings |
| `handheld.ts`, `handheld.css`, `device.ts` | the page for phones and tablets, and who gets it |
| `nogpu.ts` | the page for browsers without WebGPU. On Linux it names the graphics cards for which Chrome switches WebGPU on by itself, and the two addresses for all others |
| `pages.ts`, `widgets.ts` | the pages; lists, rows of settings, key caps |
| `hud.ts`, `digits.ts`, `clock.ts` | instruments, rolling figures, start clock |
| `map.ts` | drawing of the stage, finds the corners in the centre line; start, finish and splits come from `src/game/stage.ts` |
| `paper.ts`, `drawings.ts` | paper of the time card, arrows and signs |
| `dash.ts`, `dashfont.ts` | display on the steering wheel |
| `settings.ts`, `results.ts` | what is stored, valid ranges |
| `ui.css`, `typeface.css` | all styles; the letters |
| `build/` | scripts that made the letters and the still (below) |

## Design

* Four materials, each with one meaning: bare type on the picture (instruments, menu), a yellow direction sign (what is chosen), an engraved dark plate (settings, controls, credits), printed paper (times). Red and white tape means that something is wrong. Nothing else has a frame.
* The picture stays free: instruments sit in the corners and along the upper edge, where the cockpit has its roof. The pace note waits until the start clock is gone. Texts on the picture have a tight dark shadow instead of a box, checked on the brightest frames of the film.
* `1rem` = 100 px of a layout of 1920 x 1080, in steps of 1/24, so that lines and figures stay sharp in the usual windows. A window is never less than 18rem wide: below 900 px, half of a laptop's screen for example, everything gets smaller instead of lying on something else. Classes for other shapes: `low` (a small laptop with the bars of its browser) and `short` (lower still), `slim` and `tight` (less wide), `narrow` (upright like a phone: paper above, list below).
* The hints name keys or gamepad buttons, whichever was used last (`data-input` on `.ui`). There are no touch controls.
* `prefers-reduced-motion` switches the animations of the pages off.

## Speed

`update()` writes only what has changed: figures are strips that are moved with `transform`, texts are text nodes. Mean 0.003 ms, at most 0.4 ms. During a drive the browser needs about 0.05 ms per frame for style and layout. The page of the search draws the people and the headlights anew in every picture, on a canvas above the still map: 0.4 ms.

## Dash display

A canvas of 1024 x 518 = the visible opening of the bezel, 88 x 44.5 mm. The renderer uses it as emission: sRGB to linear, times `DASH_EMISSION` (1.3, film units). Positions, sizes, colours and characters come from the film's `steering_wheel.py`; laid over a render of the wheel they coincide.

* While driving it shows what the film shows: gear, water and oil temperature. At the start line the two fields show revs and boost, after a split and at the finish time and difference.
* The car has no thermometers: the temperatures follow load and speed with some delay around the 89 and 103 °C of the film.
* The film has no rev bar, speed or oil pressure on this screen, so neither has the game. Revs are shown by the ten lamps above it, which are part of the car model: `ledColor(i)` and `ledsOn(rpm)` give the film's values.
* `draw()` returns true at most 30 times a second, while driving only when the gear or a temperature changes.

## How the assets are made

```
export FILM_DIR=... BUILD_DIR=...              # film project, folder for intermediate files; needs numpy and pillow with AVIF
blender -b --factory-startup --python src/ui/build/dash_outlines.py                          # characters and layout of the display -> BUILD_DIR/ui/dash_outlines.json
python src/ui/build/dash_font.py $BUILD_DIR/ui/dash_outlines.json src/ui/dashfont.ts
uvx --from "fonttools[woff]" python src/ui/build/letters.py FOLDER src/ui/typeface.css        # cuts the two typefaces down and embeds them; the head of the file says which files FOLDER holds
python src/ui/build/still.py FRAME.png public/assets/ui/still.avif 50                        # 1920 x 1080; now `tools/look.mjs places` with s=900 views=out:165:15:8 drive=1 on Trollvei, the WILK from above
```

* The family "Rally" is two typefaces from Poland: weight 700 is **Tektur** (titles, menu, signs, figures; 90 % wide, so that every entry stays on one line), weight 500 is **Lato** (everything that is read). So the weight in the style sheet chooses the letters. All figures are equally wide, so a clock does not tremble. They have the Latin letters with the accents of Europe; anything else comes from the fonts of the computer. The start numbers and names on the cars are written with them too (`src/render/paint.ts`).
* `typeface.py`, `glyphs.py` and `outline.py` draw "Trollvei", the letters of the original. The game does not use them any more; they stay for the next merge.
* The characters of the dash are outlines of Blender's built-in font (`Bfont Regular`), which the film's scene uses. Blender's list of third-party licences does not name this font separately.

## Test

* `test/ui.html?screen=menu` shows every page with invented data, without the game; the parameters are listed in the file. `&bg=` puts any picture behind it. It keeps its data in the session storage, away from the best times of the game.
* `node test/ui_keys.ts [folder for pictures]` goes through all pages with the keyboard only, then with a pretended gamepad and with the mouse, and checks 470 steps, entry form, best times, the search and the pages of the race among them, in half a minute; `only=sizes` looks in windows of a dozen shapes whether anything lies on something else, loading screen and search included; `only=begins` watches every picture between the second yes and the countdown (`only=menu,race`: only these parts, `base=http://localhost:5212`: another dev server). Both need the dev server.
* `node test/pick.test.ts`: the choice of stage and car, without a browser. `node tools/drive.mjs choice next` makes it in the game: with keys, gamepad and mouse up to a car at the start of another stage, and from the finish to the next one.
* `node test/scores.test.ts`: the leaderboard, without a browser.
