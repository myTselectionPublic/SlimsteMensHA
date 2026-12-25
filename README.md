# De slimste mens ter wereld for Home Assistant

This unofficial Dutch-language quiz supports one to six players or teams. Each player in the demo starts with 90 seconds, spends time while answering and wins seconds for correct answers. The player with the most time left wins.

![Player screen](docs/clues.png)

[Quizmaster](docs/live-host.png) · [Answers](docs/tv.png) · [Picture round](docs/picture.png) · [Scores](docs/scores.png) · [Title screen](docs/title.png)

## Install from the UI

Use Home Assistant 2026.1 or later with the frontend and Lovelace enabled. The installation was tested on Home Assistant 2026.12.2.

1. Once this version is available on GitHub, open **HACS → ⋮ → Custom repositories**. Add `https://github.com/myTselectionPublic/SlimsteMensHA` as an **Integration**. See the [HACS instructions](https://www.hacs.xyz/docs/faq/custom_repositories/).
2. In HACS, download **De slimste mens ter wereld** and restart Home Assistant. For a local ZIP install, skip HACS and copy just the included `custom_components/slimste_mens` folder into `/config/custom_components/` before restarting.
3. Go to **Settings → Devices & services → Add integration** and search for **De slimste mens ter wereld**. Confirm with **Submit**. In Dutch, use **Instellingen → Apparaten & diensten → Integratie toevoegen** and **Verzend**.
4. Refresh the browser. The sidebar now contains **Quizmaster** at `/slimste-mens-host/regie` for administrators and **De slimste mens ter wereld TV** at `/slimste-mens-tv/spel` for players. The integration registers the JavaScript module and both views automatically. No YAML edits are needed.

[View the setup dialog](docs/install.png)

The demo is copied to `/config/slimste_mens/games/quizavond` when the games folder is empty. Your editable game sets live outside the component, so updates preserve them. The supplied title image is bundled as `title.png` and served as a static asset. Player names, scores and game media come from your running game.

## Upgrade

- **From 1.1** — Keep your game folders. The previous YAML entry imports automatically. To switch entirely to UI management, remove only the old quiz activation, dashboard definitions and manual card resource after the import, then restart. The UI entry will manage the two panels and module. Copy the updated demo under a new folder name if you already have a quizavond set.
- **From 1.0** — Finish your game first. Copy your sets from `/config/tijdstrijd/games/` into `/config/slimste_mens/games/`. Remove the previous quiz YAML entries and dashboard resource, then follow the installation steps. The new storage key starts a fresh session.

## Play

- **Titelscherm** shows the opening image and pauses the clock. Use **Toon vraag** to continue.
- Click **Nieuw spel**, choose a set, and enter comma-separated names. **Start spel** clears the previous session. Selecting a name highlights the player on TV.
- **Toon vraag** puts the prompt, clues or media on TV. Use **Start klok** once the player can answer. Only the active player spends time. The clock stops when all answers are revealed.
- Pick **+10 s · Bram** or the corresponding player button to reveal and score an answer. **Toon** reveals it for free. **Herstel** hides it and reverses the original award, even after a player switch. **Score aanpassen** adds or subtracts a custom amount.
- **Pas** pauses the clock and gives the next turn to the eligible player with the least time left. Each player gets one chance per question unless the host manually selects a new player. At zero seconds a player cannot earn more time until a host correction.
- **Toon tussenstand** hides the question and pauses the clock. **Volgende** and **Vorige** put the scores on TV while you preview a question. Players keep their time and revealed answers between questions.
- On the last question, **Eindstand** shows the winner or tied players. Home Assistant stores the session in its own storage. A restart restores it when the set folder and the contents of `game.json` still match. A running timer continues through a restart.

## Show the game on TV

Set up the [Google Cast integration](https://www.home-assistant.io/integrations/cast/) and a working HTTPS URL reachable by the receiver. In **Cast naar TV**, select a Cast-capable TV or Chromecast. The list includes other media players, which cannot run this action. The button invokes the following Home Assistant action.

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
| `media` | Optional relative path to one PNG, JPG, JPEG, WebP, GIF, MP4 or WebM file |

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
