# Storyboard First: making a BioPic with almost no effort

Status: step 1 built in release 2.6.0 (2026-12-02); steps 2–6 not started. Written 2026-12-02.

What 2.6.0 has:
- **Screens:** the quick steps What it's for, Photos, Mood & theme, Storyboard and One-pager, with the old eight steps under "Advanced".
- **Mood board:** 48 curated Met public-domain tiles in `public/moodboard/`, picked by eye from 64 looks (`lib/moodboard.js`).
- **Theme:** chosen from the hearts and words, applied to tone, length, archival and art, plus a color grade in the render.
- **Storyboard:** questions can be answered, skipped or reopened in any order. "Make the film" picks a narrator, writes the script and renders it.
- **One-pager:** editable in place, prints as Letter, with a QR code once the film is public.
- **AI:** `claude-sonnet-5-5`.

Pulled forward from step 2: answering questions. Not in 2.6.0: reordering or removing scenes, "talking to the board", quick preview, the learning log, guest links.

## The problem

Making a film today means eight steps in a fixed order: The person, Photos & documents, Timeline & places,
AI interview, History overlay, Style/length/voice, Script & media, Render. Nothing is seen until the end.
People stall on one step (they can't remember a date, or don't know what tone they want) and give up.

Many people also have a feeling in mind ("warm, like an old Hollywood movie", "a garden party", "a proud
salute") but can't put it into words. A good wedding planner solves that by showing pictures and watching
what you react to. BioPic should work the same way.

## The idea in one line

Drop in photos, tap a few pictures you like, and see a storyboard of the whole film in about a minute.
Then fill whatever gaps you want, in any order, or none, and render.

## Principles

1. **Show, don't ask.** Every question is a picture to tap or a short choice, never a blank form.
2. **Draft first, refine later.** The AI fills in everything it can and makes a sensible guess for the rest.
   The person corrects; they never start from empty.
3. **Nothing blocks.** Every gap has a default. "Render" is always available; gaps only make the film better.
4. **Any order.** The storyboard is a board, not a wizard. Work on any scene, any gap, come back later.
5. **Say what was guessed.** Guesses are marked ("we guessed this is a retirement, change?") so a wrong guess
   is one tap to fix, not a surprise in the finished film.
6. **Learn from corrections.** Every correction is recorded, so the guesses improve over time.

## The new flow

### 1. Start: "What's the film for?" (one screen, optional)

Large picture tiles: Life story · Milestone birthday · Retirement · Wedding or anniversary · Memorial ·
Just for fun · "Not sure, look at my photos". Skipping is fine; the photos will suggest one.

### 2. Photos (the only real input)

Pick 10–200 photos (and optional documents: an old letter, a program, a résumé). The upload already reads
dates and places (lib/photos.js) and the AI already describes each photo (ai.analyzePhoto: who, life stage,
estimated years, clues). Photos keep uploading in the background while the person moves on.

### 3. Mood board: "Tap what feels right"

The "wedding planner" step, for people who can't describe the theme.

- A grid of 12–16 example pictures, each showing a different look and feeling. Tap the ones you like
  (hearts), skip the rest. Examples:
  - golden-age Hollywood glamour
  - rustic garden
  - seaside summer
  - formal military honor
  - 1970s family snapshots
  - elegant black and white
  - bright party
  - quiet countryside
  - travel-poster adventure
  - jazz-age city
- The pictures are public-domain art and photographs from the sources BioPic already uses (the Met,
  Wikimedia Commons, Internet Archive, NASA in lib/media.js), so they are free to show and can even appear in
  the film.
- The set adapts: it is weighted by the occasion and by what the person's own photos look like (a set of
  1960s photos gets more period looks).
- A second short round refines it ("more like these?") if the first taps are mixed.
- People can also add their own inspiration picture (a screenshot of an invitation, a favorite movie poster).
- From the hearts, the AI writes a **theme**:
  - Visual: color grade (warm, sepia, black and white, bright), title-card style, transitions, how much
    archival footage and art to use.
  - Sound: music mood and the public-domain pieces to search for, narrator voice and pace.
  - Words: tone of the narration (extends today's serious / humorous / teachable).
  - A one-line description shown back to the person: *"Warm and nostalgic, like a 1950s Hollywood picture,
    with big-band music and a gentle, proud narrator."* They can accept it, tap again, or type a correction
    in their own words ("less sad", "more jazz").

### 4. Storyboard (the home screen of every film)

About a minute after the photos are in, the AI produces a storyboard. It reuses writeScript's scenes and
visuals, written in a quick draft mode.

- **The board:** one card per scene, in film order. Each card shows its thumbnail(s), a one-line summary,
  the year and place, and a status:
  - **Ready:** has pictures and story.
  - **Guessed:** the AI filled it from photos alone. A small "check this" tag.
  - **Missing piece:** a gap the AI noticed. Shown as a dashed card with a single plain question, e.g.:
    - "We see school photos, then a wedding. Anything between? (college, the Army, a first job)"
    - "Who is the woman in 30 of these photos?"
    - "There are no photos after 2010. Add a few, or end the film at 2010?"
    - "We don't know where he was born. Type a town, or skip."
- **Filling a gap**, each in its own way, all optional:
  - Add photos straight onto that card.
  - Tap an answer, or type or say a few words (voice input on iPhone).
  - "Use a public-domain picture" for moments with no photo (a 1960s college campus, a ship at sea).
  - "Skip": the scene stays general or is cut, the AI's choice, and says which.
- **Rearranging:** drag cards to reorder, swipe to remove, "+" to add a scene from a few words.
- **Talking to the board:** a single box for whole-film changes: "shorter", "more about her teaching
  years", "funnier", "end with the grandchildren". Same pattern as the Travel Book planner's revise.
- **Readiness meter:** "Your film is ready to render · 3 optional gaps would make it richer". The Render
  button is always live.
- **Others can help:** collaborators (release 2.5.0) see the same board and can fill gaps; their additions
  are marked with their name. Later, guests without accounts get a link that shows only the gaps
  ("Add a photo or a memory of Mom").

### 5. Preview, then render

- **Quick preview:** low resolution, the narrator's voice for the first scenes only, about a minute to make.
  The person sees the theme working before spending a full render.
- **Full render:** as today (lib/produce.js renderFilm), with the theme's color grade, cards and music.

### Advanced mode

Today's eight steps stay, under "Advanced" on the storyboard: full interview, timeline editor, voice casting,
script editor, per-scene media picker. Nothing existing is removed; the storyboard is a new front door.

## Occasions

The occasion (chosen or guessed) sets the defaults the theme starts from.

| Occasion | Narration | Length | Defaults |
|---|---|---|---|
| Life story | documentary, as today | any | history overlay on |
| Milestone birthday | warm, affectionate, a little funny | 3–5 min | "Happy 60th" opening card, upbeat music, little history |
| Retirement | career story, proud | 3–5 min | colleague tributes, workplace eras |
| Wedding or anniversary | two lives that meet | 4–6 min | both families, "how they met" |
| Memorial | gentle, respectful | 5–10 min | dates card, closing dedication, printable obituary text |
| Just for fun | playful | 2–3 min | the humorous tone |

**Memorials need special care.** The person is grieving: questions are fewer and softer, nothing is pushed,
and every gap can be skipped without a reason. The obituary text is a draft for them to edit, never
published by BioPic.

## The learning loop

No custom model at first. Claude with the right inputs (photos, their dates and places, the hearts on the mood
board) does the "mind reading". What we add from day one is the record that makes it better.

- **Log every guess and correction:** occasion guessed vs chosen, theme accepted vs changed, mood-board
  hearts, gaps filled vs skipped, scenes removed or reordered, script lines rewritten, previews made,
  films finished vs abandoned (and at which point). Kept per account, with no photos in the log.
- **Use it now:**
  - Per account: remember preferences ("likes short films, warm voice") for the next film.
  - Across accounts: the admin panel shows where people stop and which guesses are corrected most;
    we fix the prompts and defaults for those.
  - Good finished films (with the owner's permission) become examples in the prompts.
- **Later, when there are thousands of films:** consider small trained models only where the data shows a
  clear win, most likely a photo picker that chooses the best 40 of 500 photos (could run on the iPhone),
  or a fast occasion and theme classifier. Decide then, with numbers.

## What changes where

**Server (lib/ai.js, server.js):**
- `guessOccasion`: from photo descriptions, dates and any words given.
- `moodBoard`: chooses the example pictures (curated starter set plus live public-domain search),
  then `themeFromHearts` turns taps into a theme.
- `draftStoryboard`: writeScript in draft mode, plus `gaps[]` with a question, the kind of answer
  (photos, a choice, a few words) and the default if skipped.
- `fillGap` and `reviseBoard`: regenerate only the affected scenes.
- Quick-preview render mode in produce.js.
- An `events` log and per-account preferences.
- Data: `p.occasion`, `p.theme`, `p.storyboard` (scenes with status), `p.gaps`. These extend the existing
  project; old projects open in Advanced mode.

**Web (public/assets/app.js):** new Start, Mood board and Storyboard screens. Storyboard becomes the
project's home; the existing steps move under Advanced.

**iPhone app:** nothing needs a new build for steps 1–5; the app shows the web pages. Two later native
extras would need a build and review:
- Suggest photos from the library automatically, the way Travel Book's Trips tab finds trips.
- Voice answers to gaps.

## Build order

1. **Occasion and theme:** occasions, the mood board, the theme, draft storyboard from photos only
   (read-only board), and the printable one-pager. Server and web only.
2. **The editable board:** gaps, filling in any order, reorder and remove, talking to the board,
   readiness meter.
3. **Quick preview.**
4. **Learning loop:** events log, per-account preferences, admin view of drop-off and corrections.
5. **Guests:** link for people without accounts to fill gaps and add memories.
6. **iPhone extras:** photo suggestions and voice answers (needs a new build and App Review).

## Printable one-pager (every occasion)

A one-page handout made from the storyboard and theme, in the film's look: a cover photo, name and dates,
a short story in the narration's voice, 4–6 photos along the life, and a line or QR code to watch the film.
- Memorial: an obituary or program for the service.
- Birthday, retirement, wedding: a keepsake or program to hand out at the event.
- For people who aren't online: print and mail it.

It's a print-ready page (Letter and A4, PDF through the browser's print), editable before printing.

## Decisions (owner, 2026-12-02)

- **Mood board:** curated set for now (live search later).
- **Free plan:** grow first, monetize later. Storyboard drafts, theme and quick previews are free and don't
  count against the monthly films; full renders count as today.
- **Model:** move ai.js to `claude-sonnet-5-5`.
- **Printable one-pager:** yes, for every occasion (above), in step 1.
- **First:** a clickable mockup of the new screens, then build step 1.
