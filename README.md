# Ashfall County

![Ashfall County](docs/preview-title.jpg)

**Three stories. Three nights. Every choice is remembered.**

A folk-horror anthology for the browser, built as a static React + TypeScript app and ready for Vercel. Three complete stories, twelve endings, timed monster chases, hidden jumpscares, a foldable “brief” reading mode, and a journal that carries every choice to the end.

---

## The stories

| | Story | The night |
| --- | --- | --- |
| **I** | **The Bell of Ashfall** | Your sister has rung a drowned town’s bell alone for seven years. Tonight it rings thirteen times, and something under the reservoir is done waiting. Four places, six endings. |
| **II** | **The Salt Wife** | You return to Bellwether Point to bury your father and find your sister’s coat on the beach. At low tide, the sea returns the faces it has taken. Three places, three endings. |
| **III** | **The Hush** | A blizzard strands you at Relay 9, a radio station above the tree line. At 2:13, the dead frequency begins broadcasting your thoughts back to you — and something in the snow answers. Three places, three endings. |

The main menu lets you pick a story, see its progress, and continue any night in progress. Each story keeps its own save and its own ending gallery.

---

## The Hollow (new real-time mode)

*Something beneath the world remembers you.* Open it from the **Enter The Hollow** card on the title screen.

A real-time cosmic survival horror game. You wake in a facility beneath Ashen Vale in 1927 with a fragment of a symbol carved into your skin. Restore power and escape to the surface. Then light the Hearth, build a settlement and hold it through the night. Finally, silence the Bellman in the chapel and take his soul.

### The goal

Recover the four **Splinters of the Bell** from the Bellman (chapel), the Listener (Relay 9, in the snow to the north-west), the Harvestman (orchard, north-east) and the Salt Wife (Bellwether marsh, south). Carry them to the chapel bell and ring the **Thirteenth Toll**. Then hold out for three minutes and choose an ending. **Rules** on the title screen explains it all.

### New in this update (v5)

**Enhanced graphics (WebGL, on by default; Pause → Graphics switches back to Classic).** A presentation-only layer (`render/glpost.ts`, `render/hdlayer.ts`) sits on top of the existing Canvas2D renderer. Simulation, physics, hitboxes and save formats are untouched.
- **Painterly HD ground.** The GPU paints the ground from eight AI-generated textures (grass, dirt, mud, snow, asylum tile, planks, cobbles, water). Neighbouring tile types blend into each other with noise, and water is animated.
- **Dynamic lighting with shadows.** Point lights and torch cones are ray-marched through a tile occlusion texture, so walls, trees, closed doors and your own walls cast real shadows. Fires flicker, flares glow red, monster eyes light their surroundings, and Vanguard supporters get a tinted torch. Surfaces get relief from luminance-derived normal shading.
- **Post-processing.** Drifting volumetric fog that picks up the light passing through it. Rain on rainy days, with wet glints and ripples on water. Bloom haze, a cold-shadow/warm-highlight grade, chromatic aberration at low sanity, a vignette that tightens with low sanity, jumpscares and hiding, and film grain.
- **Camera.** Smooth follow plus a "trauma" shake that uses squared falloff and smooth noise instead of random jitter.
- **Performance.** Lighting is computed into a one-third-resolution buffer and upscaled. A frame governor lowers that resolution, and then the number of shadow steps, if frames run long. Particles are pooled, and the ground is cached offscreen. If WebGL isn't available, the game falls back to the classic renderer.
- **Not upgraded:** character, monster and prop sprites are still the procedural pixel art. AI image models can't produce consistent multi-frame animation sheets, so they now get the new lighting instead of new art.

**Event-driven auto-save** (`net/autosave.ts`). Progress triggers a save about 2.5 s later, with bursts merged into one: a guide chapter, a monster beaten or driven off, medicine or a pack crafted, a structure built, an achievement, a chapter, a supporter kit. A fallback save runs every 45 s. Each save writes the local save first. If the API is configured, it then writes `player:{userId}:profile`, `player:{userId}:inventory` and `game:solo-{userId}:world` to Upstash with versioned compare-and-set writes; online rooms keep using the relay's `game:{room}:world`. A small HUD tag shows *Saving / Saved / Saved locally*. **Continue** picks whichever is newer, the local save or the cloud save, so progress survives a refresh, a cleared browser or a new device.

**Upgradeable inventory.** Craft these at a workbench, then use them:

| Pack | Cost | Pack slots | Hotbar | Carry weight |
| --- | --- | --- | --- | --- |
| Torn Satchel | 2 leather, 3 cloth, 1 rope | +4 | 7 | +8 |
| Reinforced Backpack | 4 leather, 4 cloth, 2 rope, 3 scrap | +8 | 8 | +16 |
| Expedition Rig | 6 leather, 4 rope, 6 scrap, 2 parts | +12 | 9 | +24 |

Each pack needs the one before it, and the tier is kept on your profile for every future run. Strays and rats drop Rough Hide. Rope is made from cloth or herbs. Hotkeys 7–9 work once you have the slots.

**Supporter packs (optional; pay by card or Cash App Pay through Stripe Checkout).**

| | $5 Survivor's Gratitude | $10 Vanguard / Founder's Arsenal |
| --- | --- | --- |
| Cosmetic | Weathered Duster outfit, amber torch tint | the same, plus a moonlight torch, founder aura (embers), salute emote (**T**) and ★ badge |
| Every run | +15 max health, +2 pack slots | +30 max health, +4 pack slots |
| Once per world | reinforced club, 3 clean waters, 2 salves, 2 flares | Founder's Tactical Hatchet, 5 waters, 2 medkits, 2 poultices, 2 flares, 2 rattles, wood, stone and scrap |
| Weapon | — | **Founder's Tactical Hatchet** and its blueprint. Machete-class damage (not stronger) with better durability; fells trees like an axe; ember trail and its own sound |

Buying the $10 pack after the $5 one costs $5. How purchases stay safe:

- The server sets the price, and only Stripe's **signed webhook** grants a pack. The signature is checked with HMAC-SHA256 within 5 minutes, replays are ignored by event id, and an underpaid amount is rejected.
- Entitlements are stored at `player:{userId}:entitlements` in Upstash.
- The game gets a short-lived, server-signed pass. Whoever runs the world (you in solo, the host online) checks it with `/api/verify` before applying perks, so a client can't claim perks it doesn't have.
- Kits are recorded once per account per world (`SET NX`) and handed over as a single-use signed grant that the host redeems, so reconnecting can't duplicate them.

Accounts are anonymous. Each browser gets an account key, which can be copied to another device under *Account & other devices* to carry purchases and cloud saves over.

**Server API** (`/api`, Vercel functions; `npm run dev` serves them too through a Vite middleware):

| Endpoint | Purpose |
| --- | --- |
| `POST /api/account` | create an anonymous account |
| `GET /api/account` | entitlements and a signed pass |
| `POST /api/checkout` | Stripe Checkout session with `payment_method_types` card + cashapp |
| `POST /api/stripe-webhook` | grants packs |
| `POST /api/kit` | claim a world's kit |
| `POST /api/verify` | check a pass or redeem a kit grant |
| `GET` / `PUT /api/save` | versioned profile, inventory and solo world |

Writes are rate-limited. Configure it all with `.env.example`.

**Going live with payments:** create a Stripe account, enable **Cash App Pay** under Payment methods (US, USD), and set `STRIPE_SECRET_KEY`. Add a webhook endpoint at `https://YOUR-SITE/api/stripe-webhook` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`, then set `STRIPE_WEBHOOK_SECRET`. Also set the Upstash variables and `HOLLOW_AUTH_SECRET`. Test with `sk_test_…` keys and Stripe's test card first.

### v4 update

- **Controls that respond.** Melee swings the moment you click (keep holding for a heavy blow). A click made during recovery is buffered and fires as soon as the weapon is ready. Being out of stamina makes a swing slower instead of cancelling it. Interact presses are buffered too. Interaction reach is larger, and whatever is under the crosshair takes priority. Search and gather times are about half what they were.
- **An accurate crosshair.** The game draws its own crosshair instead of the system cursor. Shots and throws travel along a line at chest height that passes through its centre, and hit tests use the same line, so the old offset aim is gone. The crosshair turns red over an enemy and gold over something you can use. Its gap widens with weapon spread and movement. Hits flash a hit marker, and melee shows an arc.
- **Throwables framework** (`sim/throwables.ts`). Thrown items show an arc preview with the landing area. **Throwing Stones** clatter where they land, and monsters investigate that spot, not you. A **Tin Rattle** chimes for nine seconds and pulls hunters away. A **Road Flare** burns red light for 22 seconds: most monsters back off and spectres burn. Molotovs and salt bombs work as before.
- **Harvesting and water.** Melee chops living trees. A tree takes five hits (an axe is twice as fast), drops wood as you chop, and stays felled; felled trees are saved and synced. Melee also breaks stone, scrap and bones. A new **thirst** meter (H2O) is added. Fill empty bottles at ponds, the marsh or the three wells, then boil the water at any fire or run it through a **Water Purifier** (three at once). Dirty water can make you sick. A **Rain Collector** fills with clean water by itself, faster in a storm. New medicine: Herb Poultice, Vigor Tonic and Yarrow Tea.
- **Smarter monsters** (`sim/brain.ts`). A utility-AI layer runs on top of the state machine. Each archetype scores tactics four times a second: **press**, **stalk** (waits at the edge of your light and closes in when you look away; the Whisper Child freezes while watched), **flank** (pack animals circle to your side), **sabotage** (Ashen Stalkers break walls, gates and lights between you and them) and **retreat** (badly hurt monsters back off, then return). Monsters go after stones and rattles. Some mimic a friend's voice from the dark.
- **Voices.** Every monster type has its own voice profile, played through a Web Audio formant synthesiser: idle mutters, alert snarls, stalking whispers, hurt roars, death cries and mimicry. Sound is positioned and muffled by walls. The narrator and the Ghost Girl use recorded TTS lines (`public/assets/voice`); if a clip is missing, the browser's speech voice reads the line.
- **Jumpscares are rarer and earned.** There is a global cooldown and a per-player cooldown. Tension builds in the dark, when you are alone, at low sanity, and when something unseen is near; it drains in light, in company and in a fight. A scare can only fire above a tension threshold, and then only by chance. Each scare comes with a layered scream sting and a camera and HUD shake. In a test with tension held at maximum, two scares fired in five minutes.
- **Field Survival Guide** (press **V** once found). It lies next to where you wake. It has six chapters (fighting, water, medicine, building, throwables, monsters), a **bestiary** with a painted plate for every creature, and a **secrets** tab. The first time you meet a creature, an introduction card shows its plate and a survival tip.
- **Easter eggs.** Six secrets are hidden around the map: a loose floorboard, a wax-cylinder tape, a doll, a carving, a ringing payphone, and a mirror hiding a cupboard someone lived in.
- **The Ghost Girl.** A harmless spectre turns up every few minutes, more often as the story goes on. She roasts whichever player is making the most mistakes (wild swings, dying a lot, running at low health with the torch off, drinking pond water, carrying too much, building a lonely-wall eyesore), then dissolves into static. Walk into her and she leaves.
- **Online rooms persist (Upstash Redis).** See *Online co-op* below.

Plates for the bestiary, the Ghost Girl and the guide were generated with FLUX (`bfl/flux-2-pro`) through the `ai` CLI. Voice lines were generated with `ai audio speak`.

### Co-op (1–4 players)

- **Same screen:** Player 1 uses keyboard and mouse. Players 2–4 each plug in a gamepad and press **A** in *Co-op → Same screen*. The camera frames everyone.
- **Online:** deploy the small relay with the included Render blueprint (see below), or run `npm run relay` on any machine everyone can reach. The host opens *Co-op → Online → Host*, shares the four-letter code, and friends join with it. The host's browser runs the authoritative world and keeps simulating in a background tab. Clients send inputs and actions at 30 Hz and receive snapshots at 20 Hz. Vercel serves the game and API, but the relay is a separate long-lived WebSocket process.
- **Persistence:** copy `.env.example` to `.env` and set `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`. The relay (`server/store.mjs`) then saves each room under namespaced keys:

  | Key | Contents | TTL |
  | --- | --- | --- |
  | `game:{room}:world` | persistent world: structures, depleted nodes, felled trees, lore, bestiary, inventories | 7 days |
  | `game:{room}:ver` | world version for compare-and-set writes | 7 days |
  | `game:{room}:players` | per-player summary for reconnects | 7 days |
  | `game:{room}:meta` | host key, created time | 7 days |
  | `game:{room}:live` | ephemeral positions, aim, monsters | 30 s |
  | `game:{room}:host` | lease naming the one authoritative host | 20 s, renewed |

  World writes are atomic compare-and-set (Lua), so a stale or duplicate host can't overwrite newer progress. A lease stops two browsers from hosting the same room at once. Contested actions such as two players grabbing one item are already resolved by the host's single simulation tick. Close the tab and the room survives: use *Resume as host* with the same code, and friends rejoin with it. Players who join mid-session are hydrated from a full snapshot. Without Redis configured, everything still works and rooms simply end when the host leaves.

### Also in the game (v3)

Places to hide (lockers, wardrobes, closets). Base building with floors, décor, comfort and three Hearth levels. Weapon, ammo and medicine crafting. Scrip currency, vendors with buy/sell/barter, and Monopoly-style properties with rent, colour sets and upgrades. A notice board with quests. A skill tree. Survivors you rescue gather wood, scrap, stone and herbs, or stand guard. A random event director whose events grow nastier as the story advances. A sleek stats panel (K) and settlement panel (G).

### Earlier update (v2)

- **The game now opens on The Hollow.** The title screen tells the story over painted key art. Ashfall County is one click away.
- **Third-person 3/4 view.** A closer camera, walls and doors with real height that hide you when you stand behind them, and detailed animated characters about 1.6 tiles tall.
- **Four survivor presets** (Tomas, Eleanor, Agnes, Wyatt), each with a painted portrait, a backstory, a perk and starting gear. Customisation adds facial hair, glasses, a scarf, more hairstyles, a nurse cape and an army greatcoat.
- **Starter kit:** a service pistol, 24 rounds, two medkits, bandages and food.
- **Difficulty:** Story, Survivor or Nightmare. Survivor is the default and is now much gentler.
- **Survival:** hunger, warmth and bleeding. Cook raw meat at fires. Health regenerates when you're calm and fed.
- **Story:** a painted intro, radio transmissions, an inner monologue, whispers from the Witness, and new expedition logs and letters.
- **Horror:** five scripted jumpscares with painted monster plates (they respect the Jumpscares setting); doors that slam; facility blackouts; still figures at the edge of sight; eyes in the night woods; monster eyes that glow through the dark; fresh blood that appears.
- **Set dressing:** about 190 decor pieces and more than 120 floor marks, including blood pools, drag trails, handprints, writing, the hanged, effigies, lampposts and wrecks. Hanging lamps flicker once the power is back.
- **Quieter UI:** thin meters, one-line toasts, a small achievement banner, story captions, and a controls overlay on **H**.

Painted art (key art, intro plates, portraits, jumpscare plates, chapter art) was generated with AI image models (FLUX, Seedream) via the Vercel AI Gateway and is stored in `public/assets/hollow/`. In-game sprites are still generated in code.

### Status

| | What |
| --- | --- |
| **Working** | Chapter I start to finish (10 objectives) · single-player · top-down 2D with procedurally generated, animated pixel-art sprites (19 player animation states, 7 enemy types) · melee (light/heavy/block), firearms with reloading, thrown weapons, durability · enemy AI that sees, hears, investigates, hunts, searches, ambushes, retreats and lays siege, with A* pathfinding that breaks through your walls when blocked · Sanity tiers with hallucinations, audio phantoms, delirium and recoverable possession · day/dusk/night with night waves against the Hearth · gathering, 17 recipes, 7 research projects, 18 buildable structures (walls, gate, traps, turrets, lights, ward, stations, chest, bed, alarm) · 2 ancient souls (Void Step, Resonance) · 6 skill trees · 26 achievements, 13 lore documents, bestiary, map · character customisation with achievement unlocks · spatial synthesised audio with occlusion and reverb · gamepad input · local save/load |
| **Placeholder** | All art is procedural pixel art generated in code. Each sheet follows a data layout, so you can swap in a PNG with `registerSheetUrl` and no gameplay changes. Music reuses the Ashfall County score. |
| **Not yet built** | Chapters III–VI, the other biomes and the remaining entities and souls. Same-screen gamepad co-op has not been tested with real gamepads. |

The simulation (`src/hollow/sim`) has no DOM access and takes `PlayerCommand`s plus validated actions, so an authoritative server could run the same code. Content (items, weapons, enemies, structures, recipes, lore, achievements, quests, animation layouts) lives in `src/hollow/content`.

**Controls:** 1–9 hotbar (7–9 with pack upgrades) · T salute (Vanguard) · WASD move · Shift run · C crouch · Space dodge · LMB attack on press (keep holding for heavy; throwables show an arc) · RMB aim/block · R reload · F torch · Q soul ability · E interact with what the crosshair is on (hold for some) · 1–6 hotbar · Tab inventory/crafting · B build (X demolish) · V survival guide & bestiary · K stats · G settlement · J journal · H help · Esc pause.

Saves: `localStorage["hollow.save.v3"]`, profile `hollow.profile.v1`, look `hollow.appearance.v1`.

### New in this version

- **Two new stories** alongside the original: *The Salt Wife* and *The Hush*.
- **Monster chases.** Timed, keyboard-friendly run sequences with a closing monster, a draining timer, and consequences for getting caught.
- **Hidden jumpscares.** Six scenes carry one-time scares that can be switched off in Settings. Jumpscares use a sudden flash and a sharp stinger.
- **Less required reading.** Prose defaults to **Brief**, showing the opening of each scene. Use **Read the rest of the scene** to unfold the full passage; switch to **Full** in Settings if you want everything by default.
- **Reduced motion now softens chases** with more time and an extra close call.

![A chase in The Salt Wife](docs/preview-chase.jpg)

---

## Play

```bash
npm install
npm run dev
```

Open the printed local URL. Headphones recommended.

Production build:

```bash
npm run build
npm run preview
```

The game also runs with pnpm:

```bash
pnpm install
pnpm dev
```

---

## Deploy to Vercel

The repository includes [`vercel.json`](./vercel.json), so the defaults are configured.

### Option A — Vercel dashboard

1. Push this folder to a Git repository.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Vercel detects **Vite** automatically. Confirm:
   - **Build command:** `npm run build`
   - **Output directory:** `dist`
   - **Node.js:** 20 or newer
4. Deploy. No environment variables are required for the single-player stories. Cloud saves, supporter packs, and online co-op need the Upstash and relay values described below.

### Option B — Vercel CLI

```bash
npm i -g vercel
vercel
```

For production:

```bash
vercel --prod
```

## Deploy the co-op relay (Render)

Online co-op needs a long-lived WebSocket process. Vercel runs the game and the `/api` functions; this relay is a separate long-lived WebSocket process. The repository includes [`render.yaml`](./render.yaml), so Render can create the relay for you.

1. Create a free Redis database at [Upstash](https://console.upstash.com/redis) and copy its **REST URL** and **REST token**.
2. In [Render](https://render.com), choose **New → Blueprint**, connect this repository, and apply the `ashfall-relay` service.
3. When Render asks for environment variables, set:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
4. Wait for the service to deploy. Its health endpoint is `https://YOUR-RELAY.onrender.com/health`; it should return `{ "ok": true, "redis": true, ... }`.
5. In Vercel, add `VITE_RELAY_URL=wss://YOUR-RELAY.onrender.com` and redeploy the game. Alternatively, paste the `wss://` address into **Co-op → Online → Relay** each time.

Render's free Web Service sleeps after inactivity, so the first connection after a quiet period can take 30–60 seconds. Upgrade the instance if that delay matters. The relay still works without Redis, and it now falls back to an in-memory room if a configured Redis starts failing, so a broken Redis cannot block the room code. In that case rooms will not survive the host disconnecting; the Co-op screen will show **Relay only** instead of **Redis**, and `/health` includes `redisError` so you can see why.

### Notes

- All images, fonts, music, and sound effects are static files under `public/assets/`; there are no external API calls or remote font requests.
- Progress is stored per story in `localStorage` under `ashfall.save.v3.<story>`, along with settings and witnessed endings.
- First load is roughly 25 MB of audio and painted art. Browsers cache it after that.

---

## What is in the night

- **Three stories, twelve endings** (six, three, and three).
- **Four choreographed chase sequences** across the anthology, each with three timed decisions, a closing monster, and a caught branch.
- **Six hidden jumpscares**, including one-time scares in the ward, the choiryard, the orchard farmhouse, the drowned chapel, the keeper’s house, and Relay 9.
- **A choice ledger.** Saved children, stolen keys, confessions, burned orchards, promises, names, and lore persist in flags and in the visible journal.
- **Three resources:** Resolve, Clarity, and Mark. The main story also has four splinters of the bell to find.
- **A full journal** with story-specific lore, people, inventory, and every remembered choice.
- **Original score:** 18 synthesised music tracks and 13 sound effects. No samples, no licensed music.
- **Painted art:** 27 procedural backgrounds, covers, and monster plates, finished with fog, bloom, grain, and colour grading.
- **Accessibility:** keyboard play, visible focus, screen-reader labels, three text sizes, brief/full prose, reduced motion, jumpscare toggle, high contrast, independent volume controls, and mute.

### Controls

| Action | Control |
| --- | --- |
| Read / choose | Mouse, touch, or Tab + Enter |
| Answer a chase | Click or press `1`, `2`, `3` |
| Pause menu | `Esc` |
| Journal | `J` |
| Sound & text settings | `S` |
| Mute / unmute | `M`, speaker icon, or title bar |

There is no timer outside the chase scenes. You can stop and return at any scene.

---

## Content guidance

This is slow folk horror with sudden scares. It contains drowning and the deaths of children, grief, guilt, psychological distress, medical and body-horror imagery, self-sacrifice, and suicidal ideation. It also contains **jumpscares** — sudden flashes, loud stingers, and monster faces — and **timed chase sequences**.

Jumpscares can be disabled at any time in **Settings**. Reduced motion gives chases more time. There is no flashing outside the jumpscares. The full guidance is shown before a new game.

---

## Project structure

```text
.
├── index.html
├── package.json
├── vercel.json
├── public/
│   ├── favicon.svg
│   └── assets/
│       ├── audio/          # 31 generated MP3s
│       ├── fonts/          # bundled WOFF2 (OFL)
│       └── img/            # 27 painted plates
├── scripts/
│   ├── generate_art.py     # procedural art, monsters, covers
│   └── generate_audio.py   # soundtrack, chases, stingers
└── src/
    ├── App.tsx
    ├── audio/AudioEngine.ts
    ├── components/         # chase, jumpscare, journal, screens
    ├── game/
    │   ├── engine.ts       # state, stories, saves, chases
    │   ├── lore.ts         # story-specific journal entries
    │   ├── stories.ts      # anthology metadata
    │   ├── types.ts
    │   └── scenes/         # bell, salt, hush, endings
    └── styles.css
```

### Data-driven scenes

Each story lives in `src/game/scenes/`. Scenes declare prose, conditional lines, entry effects, one-time jumpscares, and choices. Chases declare timed rounds, a correct route per round, escape and caught scenes, and consequences. The scene graph is validated at dev startup: broken links, unknown lore/items, unreachable scenes, cross-story links, and malformed chases are reported in the console.

### Save data

- Progress: `localStorage["ashfall.save.v3.bell"]`, `.salt`, `.hush`
- Settings: `localStorage["ashfall.settings.v1"]`
- Witnessed endings: `localStorage["ashfall.endings.v2"]`

Clearing site data resets everything. Finishing an ending clears that story’s active save but adds it to the ending gallery.

---

## Regenerating the assets (optional)

The shipped `public/assets/` files are final. Regeneration is only needed if you change the art or sound.

**Art** requires Python 3.10+ with NumPy and Pillow:

```bash
python3 -m pip install numpy pillow
python3 scripts/generate_art.py all     # or: salt / hush / monsters / ...
```

**Audio** requires `ffmpeg-static` so the generator can write MP3s:

```bash
npm i -D ffmpeg-static
python3 scripts/generate_audio.py all   # or a specific track / sfx name
```

Generation is deterministic. Music tracks are seamless loops except ending themes, which play once.

---

## Credits

- Writing, design, code, procedural art, and score made for this project.
- Typefaces: **Cormorant Garamond** and **IBM Plex Mono**, licensed under the SIL Open Font License and bundled locally.
- Built with React, TypeScript, and Vite. Audio uses the Web Audio API and HTML media elements.
- No third-party music, photography, or image textures are used.

Ashfall County is not a real place. If the bell stays with you after you close the tab, that is the point.
