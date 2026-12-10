# Tuatara Adventure School

A bushcraft school for young explorers: three trails of nine lessons, hands-on field trips,
skills checks, badges and a hut book. It works just like Kea Flight School and shares its family
login.

**Open it:** https://app.bravozulu.co.nz/tuatara/

## What it teaches

The lessons follow the chapters of the NZ Mountain Safety Council **Bushcraft Manual** (2020),
alongside the Land Safety Code. Real bushcraft is learned outdoors, with a grown-up, a tramping
club or an outdoor course; the app says so in its footer.

| Trail 1 · Day walks | Trail 2 · Overnight tramps | Trail 3 · Backcountry |
| --- | --- | --- |
| PLAN Plan your trip | HUTS Huts and tracks | RISK Managing risk |
| PACK The day pack | LOAD Packing a pack | CAMP Shelter and camp |
| LAYER Dress for the bush | CHILL Cold and wet | TOPS Above the bushline |
| FUEL Food and water | BILLY Camp cooking and water | TRACE Leave No Trace |
| SKY Weather watch | FRONT Forecasts and fronts | ARCH Mountain weather |
| MAP Reading a map | HILLS Contour lines | GRID Grid references |
| NORTH Compass points | BEAR Taking a bearing | TRUE Declination and tricks |
| RIVER River safety | FORD Reading a river | CROSS Crossing together |
| LOST If you get lost | HELP Calling for help | RESCUE Search and rescue |

Each lesson has a briefing (cards read aloud on request), a field trip (sorting, picture rounds,
tap-the-map, compass rose, a working compass dial, grid squares, river and campsite picking) and
a five-question skills check. Passing a skills check stamps a badge, adds 2 km to the hut book
and grows a spine on the trail's crest. Trail 2 opens when Trail 1 is done (or a grown-up opens
it early), and Trail 3 after Trail 2.

## How it works

- The whole app is `tuatara/index.html`. It is built from Kea Flight School's app shell (top bar,
  explorer card, progress, voices, sheets, sign-in), with its own lessons, art and activities.
- Progress is saved to the same Firebase project as Kea (`config.js`), in each family's
  `explorers` collection (Kea uses `pilots`). `firestore.rules` gives each family login access to
  its own explorers only. Deleting the family's login from either school deletes both.
- `cloud.js` is Kea's Firebase connector with Tuatara wording and its own local storage keys.
- `sw.js` keeps the app on the device so it opens without the internet.

## Before it goes live

Publish the updated `firestore.rules` (Firebase console → Firestore → Rules) so the new
`explorers` collection can be read and written. Until then the app keeps progress on the device
and says it can't reach the cloud.
