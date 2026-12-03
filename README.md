# Plant Doctor AR: tomato early blight

A browser-based AR activity by Akshita Mahajan (U20250240). Students point a phone at a printed card showing a **real tomato leaf with early blight**, a fungal disease caused by *Alternaria solani*. The photo comes from the PlantVillage dataset. On the card, Doc, a farm robot, finds the sick leaf, compares it with dataset photos, measures the weather and the soil, and decides what to do. Students answer a question at each step before Doc acts.

**What changed on 28 Nov (version 6):** the card to print is now a photo of a real tomato field (`assets/marker.png`). Doc drives along the path between the rows, a red ring marks a plant with yellowing lower leaves, and a zoom bubble grows out of that plant showing the early blight leaf from PlantVillage in 3D. The rest of the activity is unchanged. The old leaf card is kept as `assets/leaf-card.png` / `leaf-card.mind`; version 5 is saved in `plant-doctor-backups/v5-2026-11-28/`. In simulated camera shots the field photo was found in 68 of 72 (it misses only when very small and steeply tilted).

**What changed on 16 Nov (version 5), after the professors' feedback:** one specific disease instead of a general "drooping plant"; the marker is now a diseased leaf photo from a public dataset; the readings are fixed, realistic values for an early blight outbreak instead of random numbers; and there is a screen about the crop and the disease. Version 4 (soybean field, random soil readings) is saved in `plant-doctor-backups/v4-2026-11-16/`.

## Files

Keep this folder structure exactly; the files find each other by these paths.

```
plant-doctor/
  index.html         the page: start screen, question panel, about screen, 3D scene
  config.js          the Google Sheet link (empty = answers stay on the phone)
  sw.js              saves the app on the phone so it works without internet
  lib/               A-Frame and MindAR, stored here so no internet is needed
  fonts/             Noto Sans (English, Hindi, Punjabi) and Roboto Mono
  google-sheet/      Code.gs, the free Google Apps Script that collects answers
  style.css          colours, fonts and layout of the panel
  app.js             the logic: the case and its readings, the five stages, answer checking, the summary
  make_card.py       builds the marker card and the 3D leaf from the dataset photos (Python: numpy, Pillow, scipy)
  assets/
    marker.png       the card to print: a photo of a tomato field (print A4 landscape)
    leaf-card.png    the old version 5 card (diseased leaf + dataset photos), not used now
    marker.mind      the card compiled for MindAR (tracking data)
    leaf.png, leaf-height.png   the leaf cut out of the photo, and its height map, which raise it into 3D
    leaf-gone.png    grey patch shown where the leaf was, after Doc removes it
    spots.json       where the six biggest spots are, and the share of the leaf that is spotted (14%)
    dataset/         the PlantVillage photos used (5 early blight leaves, 1 healthy leaf) and SOURCES.txt
  journey/           draw.io diagrams (from version 4)
  README.md          this file
```

There is no server, database or app store. It is free and runs on any phone with a browser.

## Run it on your laptop

The camera only works on `localhost` or an `https://` page.

1. Open a terminal in the `plant-doctor` folder.
2. Run `python -m http.server 8000`.
3. In Chrome, open `http://localhost:8000`, press **Start** and allow the camera.
4. Print `assets/marker.png` (or open it on your phone) and hold it in front of the webcam.

After any change to a file, save it and refresh the browser.

## Run it on your phone

1. Create a public GitHub repository called `plant-doctor` (or use the one you have).
2. Upload all the files, keeping the `assets` folder and its `dataset` folder (drag the whole folder onto the upload page).
3. Settings > Pages > Source: "Deploy from a branch", branch `main`, folder `/ (root)`, Save.
4. After a minute or two, open `https://<your-username>.github.io/plant-doctor/` on your phone.
5. Print `assets/marker.png` in landscape (A4) and point the phone at it. Start almost straight above the card, wait until the robot appears, then tilt for a better 3D view.

## The disease and the case

**Early blight of tomato** is caused by the fungus *Alternaria solani*. It starts on old leaves near the ground as dark brown spots with rings like a target, often with a yellow edge. Spores spread by rain splash and wind, and grow when leaves stay wet for hours in warm (about 24 to 29°C), humid weather. The same fungus attacks potato. Farmers control it by removing spotted lower leaves, keeping leaves dry (water at the base, in the morning), mulching, crop rotation and, on expert advice, fungicide sprays. It is one of the most common tomato diseases in India.

Every run uses the same case (`CASE` at the top of `app.js`), chosen to fit an early blight outbreak:

| Reading | Value | What it tells the student |
| --- | --- | --- |
| Soil moisture | 42% | Fine (dry would be below 35%), so it is not thirst |
| Soil pH | 6.5 | Good for tomato (6.0 to 7.0), so the soil is not the cause |
| Air temperature | 27°C | Warm, in early blight's favourite range |
| Air humidity | 92% | High |
| Leaves wet last night | 10 hours | Long enough for spores to grow |
| Camera match | early blight 91%, Septoria leaf spot 6%, healthy 3% | A strong clue to check, not a final answer |
| Spotted area of the leaf | 14% | Measured from the photo by `make_card.py` |

**Be honest about the camera match:** in this version the 91% is set in advance to show the idea. Nothing is classified on the phone yet. Training a real model on the PlantVillage photos (for example a small TensorFlow.js network that runs offline in the browser) is planned for next semester. The About screen says this to teachers too.

## The marker card

`marker.png` and `marker.mind` are a pair. If you change the picture, you must recompile the `.mind` file (MindAR's online compiler: https://hiukim.github.io/mind-ar-js-doc/tools/compile), or the card will never be found.

The card is a real leaf photo from the **PlantVillage dataset** (Mohanty, Hughes and Salathé, 2016; 54,306 leaf photos, of which 1,000 are tomato early blight). The file names are in `assets/dataset/SOURCES.txt`. Above the leaf is the title; below it, four more early blight photos from the same dataset, which also give the camera more detail to lock on to. To change the leaf, put another photo in `assets/dataset/`, change the file names in `make_card.py`, run `python make_card.py`, recompile `marker.mind`, and copy the new spot positions from `assets/spots.json` into `SPOTS` in `app.js`.

In simulated camera shots (4 sizes, 3 tilts, clean, blurred and with glare, 2 rotations) the new card was found in 69 of 72, against 68 of 72 for the soybean photo it replaces.

For reliable tracking:
- **Print it** on matte paper, A4 is best. A laptop or phone screen works, but glare makes it much harder.
- **Fill about half the screen** with the card, about 25 to 40 cm away. The whole card must be in view.
- **Tilt no more than about 45 degrees.**
- **Good, even light**, no shadow of the phone across the card. Hold still for 2 seconds.
- Keep the card in the **top half of the screen**: the question panel covers the bottom.

## What happens in 3D

The leaf photo is cut out and raised off the card (`#leaf` with `leaf-height.png`), so it curls up and the dead spots sink in. Doc drives up the right edge of the card and turns to face the leaf.

1. Red rings pulse on the six biggest spots.
2. A blue scan beam comes out of Doc's camera, and a label shows "EARLY BLIGHT 91%".
3. Doc pushes its probe into the soil; the label shows the weather readings.
4. After the right answer, Doc lifts the leaf into a bag; a grey patch is left where it was, and a red flag goes up for the farmer.

**Coordinates on the card:** `x` runs left to right, `y` runs up the card, `z` comes out of the card towards you. The field photo is 1 unit wide and 0.564 units tall, with (0, 0) at its centre. The sick plant is at `SICK_AT`, the robot's path is `ROBOT_START` to `ROBOT_STOP`, and the zoom bubble floats at `ZOOM_AT` (all in `app.js`). Inside the bubble (`#zoom`), the old leaf-card units still apply: the leaf is the 0.9 x 0.9 square centred at (0, 0.027).

## How the code is organised

| File | Part | What it does |
| --- | --- | --- |
| `index.html` | `#intro` | Start screen, with links to the About screen and teacher results |
| `index.html` | `#topbar`, `#panel` | Progress dots, question panel, camera match bars (`#match`), sensor tiles (`#readings`) |
| `index.html` | `#about` | Tomato and early blight: healthy and sick leaf photos, five short sections, teacher note |
| `index.html` | `<a-entity id="target">` | The 3D objects on the card: raised leaf, spot rings, robot with scan beam, label, bag, flag |
| `app.js` | `CASE`, `SPOTS` | The fixed readings and the spot positions |
| `app.js` | `TEXT` | Every word students see, in English (`en`), Hindi (`hi`) and Punjabi (`pa`), including the About screen (`about`) |
| `app.js` | `MISTAKES` | The misunderstanding behind each wrong option |
| `app.js` | `stages` | The five stages: the correct answer and what moves in 3D (`enter`, and `onRight` for stage 4) |
| `app.js` | `render()` | Shows a stage and checks answers; every answer is saved (see Google Sheet) |
| `app.js` | `showFinale()` | The summary: outcome, first-try score, what the student did, hints to rethink, Doc's advice for the farmer |
| `style.css` | | Look of everything outside the 3D scene |

## The five stages

Each question is at Bloom's analyse or evaluate level.

1. **Notice** (analyse): Doc finds an old lower leaf with ring-shaped spots and a yellow edge; the new top leaves are green. *What does this tell me?* (A disease, so check more; not thirst, not dirt.)
2. **Compare with photos** (evaluate): Doc's camera compares the leaf with PlantVillage photos: early blight 91%. *What should I do with this?* (Check a second clue: rings, on old lower leaves; not trust it blindly and spray everything, not throw it away.)
3. **Measure** (analyse): soil moisture 42%, pH 6.5, 27°C, 92% humidity, leaves wet 10 hours. *Which readings explain why the fungus is spreading?* (Warm, humid air and wet leaves; not pH, not soil water.)
4. **Decide and act** (evaluate): *What should I do now?* (Remove the spotted leaf, bag it, flag the plant for the farmer; not spray water on the leaves, not pull out the whole field, not wait.) Doc then does it in 3D.
5. **Apply it elsewhere** (evaluate): *A potato field next door shows the same spots after a week of rain.* (Flag it: the same fungus attacks potato and rain spreads it; not "a different crop can't get it", not water them.)

The summary then lists Doc's advice for the farmer: remove spotted lower leaves, water at the base in the morning, ask the Krishi Vigyan Kendra (KVK) about a spray, and don't plant tomato or potato in the same field next season. **Play again** starts a new run of the same case.

## What I tested

In a headless Chrome with a simulated camera showing the card: the card was found, the leaf, rings, robot, beam, label, bag and flag appeared in the right places, all five stages and the summary worked in English, Hindi and Punjabi, the About screen opened from the start screen and the summary, and answers were saved with the new mistake codes. Screenshots are in `plant-doctor-previews/early-blight/`. Tracking on a real phone, with a printed card in real light, still needs your test.

## Doc, the robot

The robot is called **Doc** (डॉक in Hindi). Doc asks each question in a speech bubble, in its own voice ("What should I do?"). Doc's face in the panel matches the 3D robot. It smiles and the 3D robot hops when an answer is right, and it looks puzzled when an answer is wrong. The face is drawn in `DOC_SVG` in `app.js`.

Sounds play when Doc finds the card, drives, reads the sensors, picks the leaf and flags the plant, and when an answer is right or wrong. They are made in the browser (Web Audio), so there are no sound files. The speaker button in the top bar turns sound off, and the phone remembers the choice. Change a sound in `sfx` in `app.js`.

## Languages and voice

The switch is **English | हिंदी | ਪੰਜਾਬੀ** on the start screen and **EN | हि | ਪੰ** in the top bar. All words are in `TEXT` in `app.js` (`en`, `hi`, `pa`). Early blight is अगेती झुलसा in Hindi and ਅਗੇਤਾ ਝੁਲਸ ਰੋਗ in Punjabi. The Hindi and Punjabi for the new disease story were drafted on 16 Nov and **still need a native speaker to check them** with a Class 6 to 8 student in mind.

**Doc reads aloud** each step, question and hint, using the phone's own text-to-speech (free, no sound files). The person-with-sound-waves button in the top bar turns it off; tapping Doc's speech bubble repeats the question. Most Android phones with Google's speech engine have English (India) and Hindi voices; Punjabi depends on the phone. If a phone has no voice for the chosen language, the button shows as off and a short note says so.

## Wrong answers and what they tell us

Every wrong option is tagged with the misunderstanding it shows (`MISTAKES` in `app.js`), for example "Thinks leaf spots mean the plant is thirsty", "Trusts the computer's match without checking" or "Thinks a disease can only attack one crop". A wrong answer gets a **hint aimed at that idea** (in `hints` in `TEXT`) instead of a general "try again", and the summary lists those hints under "Something to think about". The code `spots-thirst` appears in questions 1, 3 and 5, so you can see whether a student carries the "it just needs water" idea into new situations.

## In your own words, before and after (open question)

Right after Start, before Doc appears, the student is asked: "Before you meet Doc: how do you think a farm robot could tell that a tomato plant is sick, and what should it do?" After question 5 they are asked: "Explain to a friend: how did Doc find out what was wrong with the tomato leaf, and what did it do?" There is no right answer. They can type, press **Speak** (the mic button; needs internet and Chrome on Android, otherwise it is hidden and the keyboard's own mic still works), or press Skip. The "before" question comes only on the first run after Start; "Play again" goes straight to Doc.

Saved as question 0 (before) and 6 (after), attempt 0, with the words in the `text` column, so they never count in the first-try score. The Results screen and the Sheet's Summary tab show each student's before and after answers side by side, ready to score 0 to 2 by hand.

## Works without internet

Everything the app needs is in the folder: A-Frame and MindAR in `lib/`, the fonts in `fonts/`. The label above the robot is drawn on a canvas, so it needs no internet font either. `sw.js` (a service worker) saves all files on the phone on the first visit with internet; the start screen then says "Saved on this phone: works without internet now". After that the page opens and runs with no signal, and answers wait on the phone until the internet is back. Open the link once on each phone while you still have Wi-Fi. If you change files and want phones to update at once, change `VERSION` in `sw.js`.

## Collect answers in a Google Sheet (free, about 10 minutes)

Every answer is saved on the phone. **Results on this phone (for teachers)** on the start screen shows, for each question, how many got it right first try and the most common misunderstandings, and can download everything as a CSV. To collect answers from all phones in one place:

1. Make a new Google Sheet. Extensions > Apps Script. Delete what is there and paste `google-sheet/Code.gs`. Save.
2. In the toolbar pick the function `setup` and press Run. Allow the permissions. This makes an **Answers** tab and a **Summary** tab.
3. Deploy > New deployment > type **Web app**. Execute as: **Me**. Who has access: **Anyone**. Deploy and copy the URL (ends in `/exec`).
4. Paste that URL into `config.js` and upload `config.js` to GitHub with the other files.

Each row is one answer: question, attempt number, the option picked, right or wrong, the mistake code, seconds taken, readings and language. No names are collected. If the phone is offline, answers wait and are sent when the internet comes back. To label a class, add a code to the link: `https://<you>.github.io/plant-doctor/?class=GSSS-Mohali-7B`.

The Sheet's columns are unchanged, so an existing Sheet keeps working. The `soil` column now holds the case name (`early-blight`); `moisture` and `ph` are always 42 and 6.5.

## This week's tasks (about 2 hours)

| # | Task | Time |
| --- | --- | --- |
| 1 | Upload the whole `plant-doctor` folder to your GitHub repository (replace everything; the old soybean files in `assets/` are no longer used and can be deleted there). Wait a minute and open the page on your phone | 20 min |
| 2 | Print `assets/marker.png` on A4 in colour, matte paper if you can | 10 min |
| 3 | Play through all five stages once in English and once in Hindi. Check that the rings sit on the spots and that the leaf goes into the bag | 30 min |
| 4 | Take your own phone screenshots of each stage for the poster (the simulated ones are in `plant-doctor-previews/early-blight/`) | 20 min |
| 5 | Ask a Hindi or Punjabi speaker to read the new words, especially the About screen | 30 min |
| 6 | Send me anything that looks wrong | 10 min |

## If the 3D leaf floats above the card

A-Frame lifts a displaced surface by half a unit unless told not to, which hides the robot under the leaf. Keep `displacementBias: 0` in the `#leaf` material in `index.html`.
