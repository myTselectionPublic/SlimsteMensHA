# De slimste mens ter wereld for Home Assistant

This unofficial Dutch-language quiz supports one to six players or teams. Each player in the demo starts with 90 seconds, spends time while answering and wins seconds for correct answers. The player with the most time left wins.

![Player screen](docs/clues.png)

[Quizmaster](docs/live-host.png) · [Answers](docs/tv.png) · [Picture round](docs/picture.png) · [Scores](docs/scores.png) · [Title screen](docs/title.png)

## Install from the UI

Use Home Assistant 2026.1 or later with the frontend and Lovelace enabled. The installation was tested on Home Assistant 2026.12.2.

1. Once this version is available on GitHub, open **Marketplace → ⋮ → Custom repositories**. Add `https://github.com/myTselectionPublic/SlimsteMensHA` as an **Integration**. See the [HACS instructions](https://www.hacs.xyz/docs/faq/custom_repositories/) or click on the link below:
  - [![Open your Home Assistant instance and open the repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg?style=flat-square)](https://my.home-assistant.io/redirect/hacs_repository/?owner=myTselectionPublic&repository=SlimsteMensHA&category=integration)
3. In Marketplace, download **De slimste mens ter wereld** and restart Home Assistant. For a local ZIP install, skip HACS and copy just the included `custom_components/slimste_mens` folder into `/config/custom_components/` before restarting.
4. Go to **Settings → Devices & services → Add integration** and search for **De slimste mens ter wereld**. Confirm with **Submit**. In Dutch, use **Instellingen → Apparaten & diensten → Integratie toevoegen** and **Verzend**.
5. Refresh the browser. The sidebar now contains **Quizmaster** at `/slimste-mens-host/regie` for administrators and **De slimste mens ter wereld TV** at `/slimste-mens-tv/spel` for players. The integration registers the JavaScript module and both views automatically. No YAML edits are needed.

[View the setup dialog](docs/install.png)

The demo is copied to `/config/slimste_mens/games/quizavond` when the games folder is empty. Your editable game sets live outside the component, so updates preserve them. The supplied title image is bundled as `title.png` and served as a static asset. Player names, scores and game media come from your running game.

## Upgrade

- **From 1.1** — Keep your game folders. The previous YAML entry imports automatically. To switch entirely to UI management, remove only the old quiz activation, dashboard definitions and manual card resource after the import, then restart. The UI entry will manage the two panels and module. Copy the updated demo under a new folder name if you already have a quizavond set.
- **From 1.0** — Finish your game first. Copy your sets from `/config/tijdstrijd/games/` into `/config/slimste_mens/games/`. Remove the previous quiz YAML entries and dashboard resource, then follow the installation steps. The new storage key starts a fresh session.

## Play

- **Titelscherm** shows the opening image and pauses the clock. Use **Toon vraag** to continue.
- Click **Nieuw spel**, choose a set, and enter comma-separated names. **Start spel** clears the previous session. Selecting a name highlights the player on TV.
- **Toon vraag** puts the prompt, clues or media on TV and immediately starts the active player's countdown in timed games. Selecting another player while the question is open transfers the countdown immediately. Use **Pauze** and **Start klok** to pause and resume. The clock stops when all answers are revealed. In points mode, start the shared timer manually.
- Pick **+10 s · Bram** or the corresponding player button to reveal and score an answer. **Toon** reveals it for free. **Herstel** hides it and reverses the original award, even after a player switch. **Score aanpassen** adds or subtracts a custom amount.
- **Pas** immediately starts the clock for the eligible player with the least time left. Each player gets one chance per question unless the host manually selects a new player. At zero seconds a player cannot earn more time until a host correction.
- **Toon tussenstand** hides the question and pauses the clock. **Volgende** and **Vorige** put the scores on TV while you preview a question. Players keep their time and revealed answers between questions.
- On the last question, **Eindstand** shows the winner or tied players. Home Assistant stores the session in its own storage. A restart restores it when the set folder and the contents of `game.json` still match. A running timer continues through a restart.

### Round rules for Quiz 1–7

These sets start at 60 seconds per player. Existing installations keep their own `start_seconds` setting. The game recognizes the following round names in timed sets, including sets that skip 3-6-9. The rules follow the [Dutch description of the rounds](https://nl.wikipedia.org/wiki/De_slimste_mens#Spelronden).

| Round | Scoring and turns |
|---|---|
| 3-6-9 | Select the newcomer first. No countdown. **Goed** retains the turn. Only questions 3, 6, 9, 12 and 15 earn 10 seconds. Choose **Fout** then **Volgende** to rotate in seating order. Skipping an unmarked question keeps the player. |
| Open deur | 20 seconds per correct answer. The countdown starts when the question appears. |
| Puzzel | 30 seconds per correct connection. |
| Galerij | Each set of ten pictures stays with one player. **Pas** skips a picture without revealing its answer. A correct answer earns 15 seconds. Both actions immediately show the next picture while the clock runs. After picture ten, the next eligible player answers any remaining items from memory in any order. **Pas** now hands over to the next player. Neither screen shows pictures during recall. |
| Collectief geheugen | Each clip offers 10, 20, 30, 40 and 50 seconds in order of correct answers, across all players. Free reveals consume no bonus. |
| Finale | The two lowest positive scores enter the daily duel. Each question starts with the lower score. A correct answer takes up to 20 seconds from the opponent. At zero, use **Eindstand** to show the duel winner. |

From Open deur through Collectief geheugen, the player with the least positive time starts each round. The host selects subsequent starters and controls media playback and thinking limits. Ties default to seating order. Resolve a tie for entry with a host score correction before entering Finale. With more than three players the same two lowest scores enter the duel. A solo player can finish before Finale. Other round names use the configured reward. Points mode keeps its manual timer.

## Show the game on TV

**Cast naar TV** shows the HTTPS dashboard address for testing in a browser. Use **Kopieer link** to copy it. A browser may ask you to sign in. The Cast receiver authenticates separately.

After starting the game, select **Gastlink maken** and copy the guest link to open the player screen without a Home Assistant login. Anyone with this link can see names, scores and revealed media. It refreshes every second. The link expires after four hours. Select **Gastlink intrekken** to stop sharing sooner. Replacing the link, starting another game or restarting Home Assistant also stops access. Previously loaded media may remain available. This separate link does not change Google Cast authentication.

Set up the [Google Cast integration](https://www.home-assistant.io/integrations/cast/) and an HTTPS URL reachable by the receiver. **Cast naar TV** lists available Google Cast `media_player` entities once per Home Assistant device, skipping hidden and audio-only players. The entity ID distinguishes TVs with identical names.

Quizmaster checks the dashboard configuration before casting. It then waits up to 30 seconds for a newly connected Cast receiver to render the game. A timeout means rendering could not be confirmed. Stop any previous Cast session before retrying. Only one check runs at a time. If another Cast receiver opens the quiz during that window, it can also confirm the check.

To test the underlying Home Assistant action separately, run the following in Developer Tools.

```yaml
action: cast.show_lovelace_view
data:
  entity_id: media_player.living_room_tv
  dashboard_path: slimste-mens-tv
  view_path: spel
```

The TV uses a standard dashboard view with a full-screen custom card. If the card fails to load on Cast, check the resource URL, HTTPS certificate and any custom CORS settings against the [Cast FAQ](https://cast.home-assistant.io/faq.html). As a fallback, open the player URL and cast that browser tab or use HDMI. Double-click the stage for browser full screen. Move the pointer to the top right to find the exit button.

Use short MP4 clips encoded in H.264 for broad compatibility. The TV tries to play with sound, then retries muted if the browser blocks audio. Click the video in a browser to toggle sound. The host preview has its own controls. **Herhaal video op TV** restarts the clip. Test codecs and sound on your receiver before game night.

## Create and share a set

Duplicate [quizavond](slimste_mens/games/quizavond) under `/config/slimste_mens/games/` and rename its folder. Each immediate subfolder contains a UTF-8 `game.json` and optional local media. For example, put `map.png` under `family/media/` and this file at `family/game.json`.

```json
{
  "title": "Familiequiz",
  "start_seconds": 90,
  "rounds": [
    {
      "name": "Op reis",
      "questions": [
        {
          "prompt": "Welke twee steden zijn gemarkeerd?",
          "answers": ["Gent", "Brugge"],
          "seconds": 25,
          "points": 15,
          "media": "media/map.png"
        }
      ]
    }
  ]
}
```

| Field | Rules |
| --- | --- |
| `title`, round `name` | Up to 60 and 40 characters respectively |
| `rounds`, `questions` | 1–50 rounds, each with 1–100 questions |
| `prompt`, `answers` | Up to 220 characters, with 1–6 independently scorable answers of up to 65 characters each |
| `start_seconds` | Optional at the top level, 1–599 seconds per player. Omit or set to 0 for points mode |
| `seconds` | Per-question timer in points mode only, 1–599, default 30. The host can reset this timer or award points after it ends |
| `points` | Seconds or points awarded per answer, 1–999, default 10 |
| `clues` | Optional list of 1–12 clue tiles, up to 36 characters each. Use this in place of media |
| `groups` | Optional list with one answer number per clue, starting at 1. Matching tiles change color when that answer is revealed. See question 6 of the sample set |
| `media` | Optional relative path to a local image or video, e.g. `media/clip.avi` |

Extensions are case-insensitive. Match the filename exactly, including capitalization.

- **Images** — JPG, JPEG, PNG, WebP, GIF, BMP, AVIF and APNG.
- **Videos** — MP4, M4V, WebM, FLV, AVI, MOV, MKV, WMV, MPG, MPEG, 3GP, TS and M2TS.

The host browser and TV each try the original file first. If the device supports the container and codecs, no conversion or FFmpeg installation is needed. If the player reports an unsupported source or decoding failure, it retries once with a converted MP4. An autoplay restriction alone does not trigger conversion.

For this optional fallback, Home Assistant needs `ffmpeg` on its PATH with libx264 and AAC encoding support. The first conversion can take time, so test on the TV before starting a timed round. The original stays untouched. Converted clips are reused from `/config/slimste_mens/video_cache/` until the source size or modification time changes. You can clear the cache between games to reclaim space. If conversion fails, check the Home Assistant log or supply an H.264 MP4 with AAC audio.

Use forward slashes and simple filenames with letters, digits, spaces, dots, underscores or hyphens. Keep sets outside `www`. The server sends only revealed answers to player subscriptions and provides temporary signed links for media. Anyone with administrator rights can open the host interface.

Zip just the set folder to share it. The recipient extracts it under `slimste_mens/games`, keeping exactly one folder level before `game.json`. Choose **Nieuw spel → Spelsets opnieuw inlezen**, then reopen **Nieuw spel** to pick the new set. The scan lists invalid sets on the host screen and keeps the current game running. Start a new game to use edited questions.

## Verification

Run the following commands from the repository root with Python 3.12+, Node.js and Edge. The Python tests use the real pack loader, game logic and adapter with Home Assistant interfaces stubbed. The browser test uses a mock Home Assistant connection, renders the two actual cards and checks the demo media. Set `BROWSER` to another installed Playwright Chromium channel if needed.

```sh
python -m pip install aiohttp PyYAML
python -m unittest discover -s tests -v
npm install --no-save --package-lock=false playwright-core
node tests/cards.cjs
```

For a live check, open both dashboards, reveal a single answer, change players, undo the award, and verify that the two scores match. Cast the TV dashboard and try questions 3 and 4 for the sample image and video. Restart Home Assistant with an unchanged set to check session restoration.
