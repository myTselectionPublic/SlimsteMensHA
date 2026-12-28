# De slimste mens ter wereld for Home Assistant

**Nederlands** · [English](#english) · [Français](#français)

## Nederlands

Speel **De slimste mens ter wereld** met één tot zes spelers of teams via Home Assistant. De quizmaster bedient het spel op een eigen scherm. Op de tv zien de spelers de vragen, de tussenstand en de antwoorden die de quizmaster onthult.

Bij **Nieuw spel** staat elke quiz één keer in de lijst. Kies eerst de **Spelset** en daarna de **Speltaal**. Je ziet alleen de beschikbare talen. De keuze geldt voor de vragen, antwoorden en beide schermen, ook via Cast, en blijft bewaard bij een herstart.

Deze onofficiële Nederlandstalige quiz bevat de demo **Quizavond** voor drie spelers. Iedereen begint met 60 seconden. De demo telt 15 openingsvragen, drie filmpjes voor Open deur, drie puzzels, drie reeksen van tien foto’s, drie filmpjes voor Collectief geheugen en tien finalevragen.

![Puzzel op tv met twee onthulde sportverbanden](docs/clues.png)

| Quizmaster | 3-6-9 |
| --- | --- |
| [![Quizmaster](docs/live-host.png)](docs/live-host.png) | [![3-6-9](docs/opening.png)](docs/opening.png) |

[Titelscherm](docs/title.png) · [Galerij](docs/picture.png) · [Collectief geheugen](docs/tv.png) · [Tussenstand](docs/scores.png) · [Finale](docs/final.png)

### Installatie

Gebruik Home Assistant 2026.1 of nieuwer met de frontend en Lovelace ingeschakeld. De installatie is getest met Home Assistant 2026.12.2.

1. **Via Marketplace** — Zodra deze versie op GitHub staat, open je **Marketplace → ⋮ → Aangepaste repositories**. Voeg `https://github.com/myTselectionPublic/SlimsteMensHA` toe als **Integratie** en download **De slimste mens ter wereld**. Zie ook de [HACS-handleiding](https://www.hacs.xyz/docs/faq/custom_repositories/).
  - [![Open Home Assistant en open laadt deze repository in Home Assistant Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg?style=flat-square)](https://my.home-assistant.io/redirect/hacs_repository/?owner=myTselectionPublic&repository=SlimsteMensHA&category=integration)
   **Via een lokaal ZIP-bestand** — Sla HACS over en kopieer alleen de map `custom_components/slimste_mens` uit het archief naar `/config/custom_components/`.
2. Herstart Home Assistant.
3. Ga naar **Instellingen → Apparaten & diensten → Integratie toevoegen**. Zoek **De slimste mens ter wereld** en kies **Verzend**.
4. Vernieuw de browser. De integratie registreert de JavaScript-module en beide dashboards automatisch. Je hoeft geen YAML aan te passen.

Alleen **Smartest Quizmaster** staat standaard in de zijbalk. Open **Smartest TV Quiz** via **Cast naar TV → Open TV** of via het adres hieronder.

| Dashboard | Voor wie | Adres |
| --- | --- | --- |
| Smartest Quizmaster | Beheerders | `/slimste-mens-host/regie` |
| Smartest TV Quiz | Spelers | `/slimste-mens-tv/spel` |

[Nieuw spel · spelset, taal en spelers kiezen](docs/new-game.png)

Als de map met spelsets leeg is, kopieert de integratie de demo naar `/config/slimste_mens/games/quizavond`. Je spelsets staan buiten de integratiemap en blijven bij updates behouden. De integratie levert het titelscherm als `title.png`. Namen, scores en media komen uit het actieve spel.


### Een spel leiden

Kies in **Nieuw spel** een spelset en taal. Open **Alle vragen bekijken** om per ronde de vragen zonder antwoorden te lezen. Alleen de quizmaster ziet dit overzicht. Het lopende spel gaat gewoon door.

1. Open **Smartest Quizmaster → Nieuw spel**, kies een spelset en scheid de namen van de spelers of teams met komma’s. **Start spel** vervangt de vorige sessie. De tv toont het titelscherm tot je de eerste speler kiest. Daarna verschijnt het rondeoverzicht.
2. Bij **3-6-9** zie je alle vijftien vragen met de bonusvragen 3, 6, 9, 12 en 15 in goud. Een witte ring markeert de huidige vraag, ook op de tussenstand. Met **Toon vraag** zet je de vraag, aanwijzingen of media op de tv. Bij een spel op tijd begint de klok van de actieve speler te lopen, behalve bij 3-6-9 en tijdens de videofragmenten die hieronder staan beschreven. In de puntenmodus start je de gedeelde klok zelf.
3. Klik op bijvoorbeeld **+10 s · Bram** om een antwoord te onthullen en de beloning toe te kennen. **Toon** onthult het antwoord zonder beloning. **Herstel** verbergt het opnieuw en draait de oorspronkelijke beloning terug, ook na een spelerswissel. Met **Score aanpassen** tel je tijd of punten op of trek je die af.
4. Met **Pauze** en **Start klok** onderbreek en hervat je de klok. Kies je een andere speler terwijl de vraag openstaat, dan gaat de beurt meteen over. Als alle antwoorden zichtbaar zijn, stopt de klok.
5. Met **Pas** gaat de beurt naar de speler met de minste resterende tijd die nog aan de beurt mag komen. Iedereen krijgt één kans per vraag, tenzij je zelf een speler kiest. Wie op nul staat, kan pas na een scorecorrectie weer tijd verdienen.
6. **Toon tussenstand** toont de rondenaam en de scores en pauzeert de klok. Bij elke nieuwe ronde verschijnt het rondeoverzicht. Kies **Toon vraag** om te beginnen. Alleen de eerste vijftien vragen hebben een vraagnummer.
7. Kies bij de laatste vraag **Eindstand** om de winnaar of de gedeelde eerste plaats te tonen.

Home Assistant bewaart de sessie. Na een herstart gaat het spel verder als de mapnaam en de inhoud van `game.json` gelijk zijn gebleven. Een lopende klok telt tijdens de herstart door.

#### Spelregels voor Quizavond en Quiz 1–7

Bewaar `game.json`, `game.en.json` en `game.fr.json` in dezelfde quizmap naast de gedeelde map `media`. Vermeld de taal van `game.json` met `"language": "nl"`, `"en"` of `"fr"`. Kies na het toevoegen van bestanden **Spelsets opnieuw inlezen**.

Iedere speler begint met 60 seconden. Bestaande spelsets behouden hun eigen `start_seconds`. Bij een spel op tijd herkent de quiz onderstaande rondenamen, ook als je 3-6-9 overslaat. De regels volgen de [beschrijving van de spelronden](https://nl.wikipedia.org/wiki/De_slimste_mens#Spelronden).

| Ronde | Beurten en beloning |
| --- | --- |
| 3-6-9 | Selecteer eerst de nieuwkomer. De klok loopt niet. Lees de vraag voor en gebruik **Fout**, **Goed** of **+10 s** terwijl de tv het rondeoverzicht of de tussenstand toont. Vraag en antwoord blijven verborgen. Kies **Toon vraag** om bijvoorbeeld een foto te tonen. Met **Fout** krijgt de volgende speler in zitvolgorde dezelfde vraag. Wie juist antwoordt, blijft aan de beurt. Alleen vraag 3, 6, 9, 12 en 15 leveren 10 seconden op. |
| Open deur | Elk juist antwoord levert 20 seconden op. Bij een videovraag start de klok van de eerste speler na het filmpje. |
| Puzzel | Elk juist verband levert 30 seconden op. |
| Galerij | Eén speler krijgt tien foto’s. Een juist antwoord levert 15 seconden op. Met **Pas** sla je de foto over zonder het antwoord te tonen. In beide gevallen verschijnt meteen de volgende foto en loopt de klok door. Na foto tien beantwoordt de volgende speler de overgebleven vragen uit het hoofd, in willekeurige volgorde. Beide schermen verbergen de foto’s. **Pas** geeft nu de beurt door. |
| Collectief geheugen | De klok start na het filmpje. De juiste antwoorden leveren per filmpje achtereenvolgens 10, 20, 30, 40 en 50 seconden op, ongeacht wie antwoordt. Een antwoord onthullen met **Toon** verbruikt geen bonus. |
| Finale | Kies **Laatste twee** (standaard), **Eerste twee** of zelf een duo met resterende speeltijd. Na de start tonen de tv en het quizmasterscherm alleen de twee finalisten en hun resterende tijd. Zodra een van beiden op nul staat, verschijnt de winnaar automatisch. Met **Toon laatste vraag en antwoorden** bekijk je alle oplossingen op beide schermen. **Terug naar winnaar** sluit dit overzicht. **Start finale** legt de keuze vast. Wie de minste tijd heeft, begint elke vraag. Een juist antwoord kost de tegenstander maximaal 20 seconden. |

De titel van de fotoreeks blijft verborgen terwijl de spelers antwoorden uit het geheugen geven. Na foto tien kun je met **Bekijk oplossingen** de reeks beëindigen, ook als er nog antwoorden ontbreken. De klok stopt en je kunt alle tien foto's met hun antwoord bekijken. Met **Sluit oplossingen** keer je terug naar de tussenstand.

Beelden en filmpjes vullen de beschikbare ruimte op het spelersscherm. Onderaan blijven de namen en scores zichtbaar. De speler die aan de beurt is, krijgt een gele achtergrond en een pijltje. Bij een foto staat de vraag onder het beeld. Bij een filmpje tonen **Resterend** en **Videoduur** de resterende en totale afspeeltijd.

Bij elke videovraag verschijnen de vraag en de antwoordvakken op het spelersscherm zodra het filmpje is afgelopen. Bij **Herhaal video op TV** verdwijnen ze opnieuw tot het einde van het filmpje. De quizmaster ziet de vraag vooraf.

Bij **Video op TV** ziet de quizmaster de resterende afspeeltijd van de tv. Het filmpje op het quizmasterscherm volgt de afspeelpositie van de tv en blijft gedempt. **Pauzeren** en **Hervatten** werken op beide schermen. **Overslaan** stopt het filmpje en toont meteen de huidige vraag. De spelersklok heeft een eigen bediening.

Klik op de voortgangsbalk of sleep de schuifknop om terug of vooruit te spoelen. Bij het loslaten springen beide schermen naar de gekozen positie. Een gepauzeerde video blijft gepauzeerd.

Met **Volume** stel je het afspeelvolume op de spelersschermen in van 0 tot 100%. **Dempen** en **Geluid aan** behouden het gekozen volume. De instellingen gelden voor de rest van het spel. Het toestelvolume blijft ongewijzigd. Als de browser geluid blokkeert, klik dan op het filmpje op het spelersscherm.

Bij **Wacht op video** wacht het spel tot het filmpje op een tv of Cast-ontvanger is afgelopen. Het eerste spelersscherm dat klaar is, start de klok. Het voorbeeld bij de quizmaster heeft geen invloed. Lukt het afspelen niet, verhelp dan het probleem en kies **Herhaal video op TV**. Met **Pas** of een handmatige spelerswissel start de klok van de volgende speler meteen, ook tijdens het filmpje.

Van Open deur tot en met Collectief geheugen begint de speler met de minste tijd boven nul aan elke ronde. Daarna kiest de quizmaster wie begint en bewaakt die de afspeel- en bedenktijd. Bij gelijke scores geldt de zitvolgorde. Je kunt zelf de finalisten kiezen zonder scores te wijzigen. Speel je alleen, dan kun je vóór de finale stoppen. Andere rondenamen gebruiken de ingestelde beloning. In de puntenmodus bedien je de klok handmatig.

Een goed antwoord klinkt als een korte, stijgende toon. Bij **Fout** in 3-6-9 hoor je een lage zoemer. Het geluid speelt op het spelersscherm of, als dat niet verbonden is, bij de quizmaster. Klik één keer op het spelersscherm als de browser geluid blokkeert.

### Kleurenlampen

Open [**Lampen**](docs/lights.png) in Smartest Quizmaster. Vink één of meer kleurenlampen aan en kies **Pas toe**. De geselecteerde lampen gaan aan. De kleur naast elke naam geeft aan wie aan de beurt is. Tijdens een filmpje dimmen de lampen. Een goed antwoord kleurt de kamer kort groen. In de laatste vijf seconden wordt het licht oranje, bij het verstrijken van de tijd rood en voor de winnaar goud.

De lampen blijven ook bij een nieuw spel geselecteerd. Kies **Lampen herstellen** om de oorspronkelijke instellingen terug te zetten, of vink één lamp uit en kies **Pas toe**. Bij het herladen van de integratie of een normale afsluiting van Home Assistant probeert de quiz de lampen te herstellen. Na een herstart is de selectie leeg.

### Het spel op tv tonen

Stel [Google Cast](https://www.home-assistant.io/integrations/cast/) in en zorg dat de tv het HTTPS-adres van Home Assistant kan bereiken. Open **Smartest Quizmaster → Cast naar TV**, selecteer je scherm en gebruik ▶ om te starten of ■ om te stoppen. **Open TV** opent Smartest TV Quiz in een nieuw tabblad. Bij sommige apparaten sluit de uitknop alleen de Cast-app. De browser onthoudt je laatste keuze. Quizmaster wacht maximaal 30 seconden op bevestiging dat het spel geladen is.

**Zwart scherm of ontbrekende aangepaste kaarten?** Ga in Home Assistant 2026.8 of nieuwer naar **Instellingen → Systeem → Netwerk → HTTP-server**. Voeg `https://cast.home-assistant.io` toe aan de toegestane CORS-origins als het adres ontbreekt. Laat bestaande vermeldingen staan. Sla op, bevestig de instellingen na de herstart en start een nieuwe Cast-sessie. Zie de [Cast-FAQ over aangepaste kaarten en CORS](https://cast.home-assistant.io/faq.html#:~:text=Why%20do%20some%20custom%20cards%20not%20work) en de [HTTP-serverinstellingen](https://www.home-assistant.io/integrations/http/).

Wil je de Cast-actie apart testen? Vervang `media_player.living_room_tv` door de entiteits-ID van je tv en voer deze actie uit via **Ontwikkelaarshulpmiddelen → Acties**.

```yaml
action: cast.show_lovelace_view
data:
  entity_id: media_player.living_room_tv
  dashboard_path: slimste-mens-tv
  view_path: spel
```

Het tv-dashboard gebruikt een aangepaste kaart die het hele scherm vult. Controleer bij laadproblemen ook het adres van de kaartmodule en het HTTPS-certificaat. Meer uitleg vind je in de [Cast-FAQ](https://cast.home-assistant.io/faq.html). Je kunt het spelersscherm ook in een browser openen en het tabblad casten of een HDMI-kabel gebruiken. Dubbelklik op het spel voor volledig scherm. Tik rechtsboven op het kleine pictogram om de navigatie van Home Assistant te tonen. Tik opnieuw voor volledig scherm. Bij Google Cast blijft het pictogram verborgen.

Gebruik bij voorkeur korte MP4-fragmenten met H.264. De tv probeert eerst met geluid af te spelen en daarna zonder geluid als de browser dit blokkeert. Klik op de video op het spelersscherm om het geluid aan of uit te zetten. Vóór de vraag kan de quizmaster het filmpje zonder geluid bekijken. Test beeld en geluid op de ontvanger vóór de quiz.

Na afloop of na overslaan start **Herhaal video op TV** het filmpje opnieuw op beide schermen. Dat kan ook vanuit de tussenstand zolang dezelfde vraag geselecteerd is. Een lopende klok pauzeert automatisch en loopt verder zodra het filmpje eindigt of je het overslaat. Een gepauzeerde klok blijft gepauzeerd.

### Een spelset maken en delen

Kies **Nieuw spel → Nieuwe spelset maken**. Kies per ronde een **Rondetype** en pas het aantal vragen aan. De spelset Quizavond bepaalt de standaardwaarden. Voor Galerij voeg je foto’s toe in reeksen van tien. Bij Puzzel vul je per antwoord vier aanwijzingen in. Het spel mengt ze bij het opslaan. Kies **Vrije ronde** voor een eigen naam en één tot zes antwoorden per vraag, één per regel. Kies 0 startseconden voor punten of een positieve waarde voor een spelersklok. **Spelset opslaan** maakt een nieuwe map en selecteert de set. De huidige sessie loopt door tot je **Start spel** kiest. De uploadlimiet is 512 MB per spel en kan op je server lager liggen.

#### Handmatig via bestanden

Kopieer [quizavond](slimste_mens/games/quizavond) naar een nieuwe map onder `/config/slimste_mens/games/`. Elke spelmap bevat een UTF-8-bestand `game.json` en eventueel lokale media. Zet voor dit voorbeeld de afbeelding in `family/media/map.png` en de volgende tekst in `family/game.json`.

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

| Veld | Regels |
| --- | --- |
| `title`, `name` van de ronde | Maximaal 60 tekens voor de titel en 40 voor de rondenaam |
| `rounds`, `questions` | 1–50 rondes met elk 1–100 vragen |
| `prompt`, `answers` | Vraag van maximaal 220 tekens met 1–6 afzonderlijk te beoordelen antwoorden van elk maximaal 65 tekens |
| `start_seconds` | Optioneel op het hoogste niveau. Kies 1–599 seconden per speler. Laat het veld weg of gebruik 0 voor de puntenmodus. |
| `seconds` | Alleen in de puntenmodus. Per vraag 1–599 seconden, standaard 30. De quizmaster kan de klok opnieuw starten of na afloop punten geven. |
| `points` | 1–999 seconden of punten per antwoord, standaard 10 |
| `clues` | Optioneel 1–12 aanwijzingen van elk maximaal 36 tekens, in plaats van media |
| `groups` | Optioneel één antwoordnummer per aanwijzing, vanaf 1. Bij het onthullen van een antwoord veranderen de bijbehorende tegels van kleur. Zie de eerste puzzel in Quizavond, vraag 19. |
| `media` | Optioneel relatief pad naar een lokale afbeelding of video, bijvoorbeeld `media/clip.avi` |

De integratie herkent extensies in hoofdletters en kleine letters. Neem in het pad de bestandsnaam exact over, inclusief hoofdletters.

- **Afbeeldingen** — JPG, JPEG, PNG, WebP, GIF, BMP, AVIF en APNG.
- **Video’s** — MP4, M4V, WebM, FLV, AVI, MOV, MKV, WMV, MPG, MPEG, 3GP, TS en M2TS.

De browser van de quizmaster en de tv proberen elk eerst het originele bestand. Ondersteunt het apparaat het bestandsformaat en de codecs, dan heb je geen FFmpeg nodig. Bij een niet-ondersteund formaat of een decodeerfout probeert de speler het één keer opnieuw met een geconverteerde MP4. Als alleen automatisch afspelen geblokkeerd is, volgt er geen conversie.

Voor conversie moet Home Assistant `ffmpeg` via `PATH` kunnen vinden, met ondersteuning voor libx264 en AAC. De eerste conversie kan even duren. Test daarom op de tv voordat je een ronde op tijd begint. De originele bestanden blijven intact. Home Assistant hergebruikt de bestanden in `/config/slimste_mens/video_cache/` totdat de grootte of wijzigingsdatum van de bron verandert. Je kunt de cache tussen spellen leegmaken. Mislukt de conversie, controleer dan het Home Assistant-logboek of gebruik een MP4 met H.264 en AAC.

Gebruik schuine strepen (`/`) in paden en beperk bestandsnamen tot letters, cijfers, spaties, punten, liggende streepjes en onderstrepingstekens. Bewaar spelsets buiten `www`. Spelers ontvangen alleen onthulde antwoorden en tijdelijke ondertekende medialinks. Beheerders hebben toegang tot Quizmaster.

Wil je een spelset delen? Maak een ZIP-bestand van alleen de spelmap. De ontvanger pakt die uit onder `slimste_mens/games`, met precies één mapniveau vóór `game.json`. Kies **Nieuw spel → Spelsets opnieuw inlezen** en open **Nieuw spel** opnieuw om de set te selecteren. Quizmaster meldt ongeldige sets en laat het huidige spel doorlopen. Start een nieuw spel om gewijzigde vragen te gebruiken.

### Testen

Voer deze opdrachten uit in de hoofdmap van het project met Python 3.12 of nieuwer, Node.js en Edge. De Python-tests gebruiken de echte inleescode, spellogica en integratiecode met nagebootste Home Assistant-interfaces. De browsertest gebruikt een gesimuleerde verbinding, toont beide kaarten en controleert de demomedia. Met `BROWSER` kies je eventueel een ander geïnstalleerd Chromium-kanaal van Playwright.

```sh
python -m pip install aiohttp PyYAML
python -m unittest discover -s tests -v
npm install --no-save --package-lock=false playwright-core
node tests/cards.cjs
```

Open voor een praktijktest beide dashboards. Ken een antwoord toe, wissel van speler en kies **Herstel**. Controleer of de scores op beide schermen overeenkomen. Cast het tv-dashboard en test in Quizavond het filmpje bij vraag 16 en de foto bij vraag 22. Herstart Home Assistant zonder de spelset te wijzigen en controleer of de sessie wordt hersteld.

[Terug naar Nederlands](#nederlands) · [English](#english)

---

## English

Play **The Smartest Person in the World** with one to six players or teams via Home Assistant. The quizmaster controls the game from a separate screen. On the TV, the players can see the questions, the current scores, and the answers as they are revealed by the quizmaster.

**The smartest in the world** for Home Assistant supports one to six players or teams. The quiz is based on a very popuplar quiz shown on Belgian television: 'De Slimiste Mens ter Wereld' (The smartest person in the world) The Quiz night demo is designed for three players, each starting with 60 seconds. It includes 15 opening questions, three Open deur clips, three puzzles, three galleries of ten pictures, three Collectief geheugen clips and ten questions for the final duel.

![TV puzzle with two sports revealed](docs/clues-en.png)

| Quizmaster | 3-6-9 |
| --- | --- |
| [![Quizmaster](docs/live-host-en.png)](docs/live-host-en.png) | [![3-6-9](docs/opening-en.png)](docs/opening-en.png) |

[Title screen](docs/title-en.png) · [Gallery](docs/picture-en.png) · [Collective memory](docs/tv-en.png) · [Scores](docs/scores-en.png) · [Final](docs/final-en.png)

In **New game**, each quiz appears once. Choose the **Question set**, then select a **Game language** from the translations available for that quiz. The choice applies to questions, answers and both screens, including Cast, and survives a restart. New sets created in the editor inherit the creator’s profile language.

### Install from the UI

Use Home Assistant 2026.1 or later with the frontend and Lovelace enabled. The installation was tested on Home Assistant 2026.12.2.

1. Once this version is available on GitHub, open **Marketplace → ⋮ → Custom repositories**. Add `https://github.com/myTselectionPublic/SlimsteMensHA` as an **Integration**. See the [HACS instructions](https://www.hacs.xyz/docs/faq/custom_repositories/) or click on the link below:
  - [![Open your Home Assistant instance and open the repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg?style=flat-square)](https://my.home-assistant.io/redirect/hacs_repository/?owner=myTselectionPublic&repository=SlimsteMensHA&category=integration)
3. In Marketplace, download **The smartest in the world** and restart Home Assistant. For a local ZIP install, skip HACS and copy just the included `custom_components/slimste_mens` folder into `/config/custom_components/` before restarting.
3. Go to **Settings → Devices & services → Add integration** and search for **The smartest in the world**. Confirm with **Submit**. In Dutch, use **Instellingen → Apparaten & diensten → Integratie toevoegen** and **Verzend**.
5. Refresh the browser. Administrators can open **Smartest Quizmaster** from the sidebar at `/slimste-mens-host/regie`. **Smartest TV Quiz** is hidden from the sidebar by default. Open it via **Cast to TV → Open TV** or go to `/slimste-mens-tv/spel`. The integration registers the JavaScript module and both views automatically. No YAML edits are needed.

[New game · choose a quiz set, language and players](docs/new-game-en.png)

At startup the integration installs or updates `/config/slimste_mens/games/quizavond`, even alongside other games. It replaces only a verified, unmodified demo. Changing questions or media, adding files or removing a file preserves your copy. In that case **New game** lists the current bundled version separately as **Quiz night (demo)**. Other game folders are never updated. If you delete the demo folder, the next startup recreates it.

### Play

In **New game**, choose a quiz and language. Open **Preview all questions** to read the questions by round without answers. Only the quizmaster sees the preview. The current game continues uninterrupted.

- The TV stays on the title screen until you select the first player. Throughout **3-6-9**, both screens show questions 1 through 15 with bonus questions 3, 6, 9, 12 and 15 in gold. A white ring marks the current question, including on the standings screen.
- Click **New game**, choose a set, and enter comma-separated names. **Start game** clears the previous session.
- **Show question** puts the prompt, clues or media on TV and starts the active player's countdown in timed games, except during 3-6-9 and the video introductions described below. Selecting another player while the question is open transfers the countdown immediately. Use **Pause** and **Start timer** to pause and resume. The clock stops when all answers are revealed. In points mode, start the shared timer manually.
- Pick **+10 s · Bram** or the corresponding player button to reveal and score an answer. **Reveal** reveals it for free. **Undo** hides it and reverses the original award, even after a player switch. **Adjust score** adds or subtracts a custom amount.
- **Pass** immediately starts the clock for the eligible player with the least time left. Each player gets one chance per question unless the host manually selects a new player. At zero seconds a player cannot earn more time until a host correction.
- **Show scores** shows the round name and scores and pauses the clock. Entering a new round shows the round overview. Choose **Show question** to begin. Only the first 15 questions have a question number.
- On the last question, **Final scores** shows the winner or tied players. Home Assistant stores the session in its own storage. A restart restores it when the set folder and the contents of `game.json` still match. A running timer continues through a restart.

#### Round rules for Quiz night and Quiz 1–7

Keep `game.json`, `game.en.json` and `game.fr.json` together in each quiz folder alongside the shared `media` folder. Mark the language of `game.json` with `"language": "nl"`, `"en"` or `"fr"`. Choose **Reload question sets** after adding files. Each translation keeps its own saved game identifier. Quiz 1–7 share the original audio and images across languages.

These sets start at 60 seconds per player. Existing installations keep their own `start_seconds` setting. The game recognizes the following round names in timed sets, including sets that skip 3-6-9. All three languages work regardless of the interface language. The rules follow the [Dutch description of the rounds](https://nl.wikipedia.org/wiki/De_slimste_mens#Spelronden).

| Round | Scoring and turns |
|---|---|
| 3-6-9 | Select the newcomer first. No countdown. Read the question aloud and use **Wrong**, **Correct** or **+10 s** while the TV shows the round overview or scores. The question and answer stay hidden. Use **Show question** to display a picture or prompt. **Wrong** passes the same question to the next player in seating order. A correct answer retains the turn. Only questions 3, 6, 9, 12 and 15 earn 10 seconds. |
| Open door / Open deur / Porte ouverte | 20 seconds per correct answer. For video questions the first player’s clock starts when playback ends. |
| Puzzle / Puzzel | 30 seconds per correct connection. |
| Gallery / Galerij / Galerie | Each set of ten pictures stays with one player. **Pass** skips a picture without revealing its answer. A correct answer earns 15 seconds. Both actions immediately show the next picture while the clock runs. After picture ten, the next eligible player answers any remaining items from memory in any order. **Pass** now hands over to the next player. Neither screen shows pictures during recall. |
| Collective memory / Collectief geheugen / Mémoire collective | The first player’s clock starts when the clip ends. Each clip offers 10, 20, 30, 40 and 50 seconds in order of correct answers, across all players. Free reveals consume no bonus. |
| Final / Finale | Choose **Bottom two** (lowest two, default), **Top two** (highest two), or a specific pair with time remaining. Once the finale starts, the TV and quizmaster screen show only the two finalists and their remaining time. Both automatically announce the winner when either reaches zero. Use **Show last question and answers** to review all answers on both screens, then **Back to winner** to return to the result. **Start final** locks the pair. The lower score starts each question. A correct answer takes up to 20 seconds from the opponent. |

The picture set title stays hidden during recall. After picture ten, choose **Show solutions** to end the set, even if some answers are missing. The clock stops and you can review all ten pictures with their answers. **Close answers** returns to the standings.

**Video on TV** shows the remaining playback time reported by the TV. The quizmaster video follows the TV's playback position and stays muted. **Pause** and **Resume** pause and resume both screens. **Skip** ends playback and reveals the current question.

After a clip ends or is skipped, choose **Replay video on TV** to restart it on both screens. You can also replay it from the scoreboard while the same question is selected. A running timer pauses automatically and resumes when the replay ends or you skip it. A paused timer stays paused.

Click or drag the progress bar to rewind or fast-forward. Both screens jump to the selected position on release. A paused video stays paused.

**Volume** adjusts video playback on the player screens from 0 to 100%. **Mute** and **Unmute** mute and unmute without changing the selected level. These settings carry over to later clips in the same game. Device volume stays unchanged. If a browser blocks sound, click the video on the player screen.

In Open deur and Collectief geheugen, **Waiting for video** means the game is waiting for playback to finish on a TV or Cast receiver. The first screen to finish starts the clock. Host previews have no effect. If playback fails, fix the video and use **Replay video on TV**. **Pass** or selecting a different player immediately starts that player’s clock, even during playback. Questions without a video start immediately.

From Open deur through Collectief geheugen, the player with the least positive time starts each round. The host selects subsequent starters and controls media playback and thinking limits. Ties default to seating order. You can select finalists without changing scores. A solo player can finish before Finale. Other round names use the configured reward. Points mode keeps its manual timer.

A correct answer plays a short rising chime. **Wrong** in 3-6-9 plays a low buzz. The sound plays on the player screen or, when no player screen is connected, on the quizmaster’s device. Click the player screen once if the browser blocks audio.

### Color lights

Open [**Lights**](docs/lights-en.png) in Smartest Quizmaster, select one or more color lights and choose **Apply**. The selected lights turn on. The color beside each name shows whose turn it is. Lights dim for videos, turn briefly green for correct answers, glow amber for the last five seconds and turn red when time runs out. The winner gets gold.

The selection stays active across games. Choose **Restore lights** to return all selected lights to their original settings, or uncheck one light and click **Apply** to restore just that light. The quiz also attempts to restore lights when the integration unloads or Home Assistant shuts down normally. After a restart, no lights are selected.

### Show the game on TV

Set up [Google Cast](https://www.home-assistant.io/integrations/cast/) and an HTTPS address reachable by the TV. In **Smartest Quizmaster → Cast to TV**, select your screen. Use ▶ to start casting and ■ to stop. **Open TV** opens Smartest TV Quiz in another tab. The power controls use a compatible TV entity on the same device when available. With Cast alone, turning off may only close the receiver app. The browser remembers your last selection. Quizmaster waits up to 30 seconds for the TV to confirm that the game loaded.

**Black screen or missing custom cards?** In Home Assistant 2026.8 and later, open **Settings → System → Network → HTTP server → CORS allowed origins**. Keep existing entries and add `https://cast.home-assistant.io` if missing. Save, confirm the settings after the restart and start a fresh Cast session. See the [Home Assistant Cast FAQ on custom cards and CORS](https://cast.home-assistant.io/faq.html#:~:text=Why%20do%20some%20custom%20cards%20not%20work) and [HTTP server settings](https://www.home-assistant.io/integrations/http/).

To test the underlying Home Assistant action separately, replace `media_player.living_room_tv` with your TV’s entity ID and run this in **Developer Tools → Actions**.

```yaml
action: cast.show_lovelace_view
data:
  entity_id: media_player.living_room_tv
  dashboard_path: slimste-mens-tv
  view_path: spel
```

The TV uses a standard dashboard view with a full-screen custom card. If the card fails to load on Cast, check the resource URL, HTTPS certificate and any custom CORS settings against the [Cast FAQ](https://cast.home-assistant.io/faq.html). As a fallback, open the player URL and cast that browser tab or use HDMI. Double-click the stage for browser full screen. Tap the small icon in the top-right corner to reveal Home Assistant navigation. Tap again to restore full screen. Google Cast hides this icon.

Use short MP4 clips encoded in H.264 for broad compatibility. The TV tries to play with sound, then retries muted if the browser blocks audio. Click the video on the player screen to toggle sound. The host can preview the clip silently before showing the question. **Replay video on TV** restarts the clip on both screens. Test codecs and sound on your receiver before game night.

### Create and share a set

Choose **New game → Create a game set**. Select a **Round type** for each round and adjust the question count. Defaults follow Quizavond. Gallery uses sets of ten photos. For Puzzle, enter four clues per answer. The editor shuffles them when saving. Choose **Custom round** for your own name and one to six answers per question, one per line. Set starting seconds to zero for points or use a positive value for player clocks. **Save game set** creates a new folder and selects the set. The current session continues until you start the new game. Media uploads are limited to 512 MB per game and your server may impose a lower limit.

#### Manual file setup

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
| `groups` | Optional list with one answer number per clue, starting at 1. Matching tiles change color when that answer is revealed. See the first puzzle in Quizavond, question 19 |
| `media` | Optional relative path to a local image or video, e.g. `media/clip.avi` |

Extensions are case-insensitive. Match the filename exactly, including capitalization.

- **Images** — JPG, JPEG, PNG, WebP, GIF, BMP, AVIF and APNG.
- **Videos** — MP4, M4V, WebM, FLV, AVI, MOV, MKV, WMV, MPG, MPEG, 3GP, TS and M2TS.

The host browser and TV each try the original file first. If the device supports the container and codecs, no conversion or FFmpeg installation is needed. If the player reports an unsupported source or decoding failure, it retries once with a converted MP4. An autoplay restriction alone does not trigger conversion.

For this optional fallback, Home Assistant needs `ffmpeg` on its PATH with libx264 and AAC encoding support. The first conversion can take time, so test on the TV before starting a timed round. The original stays untouched. Converted clips are reused from `/config/slimste_mens/video_cache/` until the source size or modification time changes. You can clear the cache between games to reclaim space. If conversion fails, check the Home Assistant log or supply an H.264 MP4 with AAC audio.

Use forward slashes and simple filenames with letters, digits, spaces, dots, underscores or hyphens. Keep sets outside `www`. The server sends only revealed answers to player subscriptions and provides temporary signed links for media. Anyone with administrator rights can open the host interface.

Zip just the set folder to share it. The recipient extracts it under `slimste_mens/games`, keeping exactly one folder level before `game.json`. Choose **Nieuw spel → Spelsets opnieuw inlezen**, then reopen **New game** to pick the new set. The scan lists invalid sets on the host screen and keeps the current game running. Start a new game to use edited questions.

### Verification

Run the following commands from the repository root with Python 3.12+, Node.js and Edge. The Python tests use the real pack loader, game logic and adapter with Home Assistant interfaces stubbed. The browser test uses a mock Home Assistant connection, renders the two actual cards and checks the demo media. Set `BROWSER` to another installed Playwright Chromium channel if needed.

```sh
python -m pip install aiohttp PyYAML
python -m unittest discover -s tests -v
npm install --no-save --package-lock=false playwright-core
node tests/cards.cjs
```

For a live check, open both dashboards, reveal a single answer, change players, undo the award, and verify that the two scores match. Cast the TV dashboard and try question 16 for a video and question 22 for a photo in Quizavond. Restart Home Assistant with an unchanged set to check session restoration.

[Back to English](#english) · [Nederlands](#nederlands)

## Français

Jouez à **La Personne la Plus Intelligente du Monde** de un à six joueurs ou équipes via Home Assistant. Le maître du jeu contrôle la partie sur son propre écran. Sur le téléviseur, les joueurs voient les questions, le score actuel et les réponses révélées par le maître du jeu.

![Puzzle sur la télévision avec deux sports révélés](docs/clues-fr.png)

| Écran de l’animateur | 3-6-9 |
| --- | --- |
| [![Écran de l’animateur](docs/live-host-fr.png)](docs/live-host-fr.png) | [![3-6-9](docs/opening-fr.png)](docs/opening-fr.png) |

[Écran titre](docs/title-fr.png) · [Galerie](docs/picture-fr.png) · [Mémoire collective](docs/tv-fr.png) · [Scores](docs/scores-fr.png) · [Finale](docs/final-fr.png)

[Nouvelle partie · choisir le quiz, la langue et les joueurs](docs/new-game-fr.png)

Dans **Nouvelle partie**, choisissez le quiz et la langue. Ouvrez **Voir toutes les questions** pour lire les questions par manche, sans les réponses. Seul le maître du jeu voit cet aperçu. La partie en cours continue.

Par défaut, seul **Smartest Quizmaster** apparaît dans la barre latérale pour les administrateurs. Ouvrez **Smartest TV Quiz** via **Caster sur la TV → Ouvrir la TV** ou à l’adresse `/slimste-mens-tv/spel`.

Une bonne réponse déclenche un bref son ascendant. **Faux** en 3-6-9 déclenche un son grave. Le son est joué sur l’écran des joueurs ou, si aucun écran n’est connecté, sur l’appareil de l’animateur. Cliquez une fois sur l’écran des joueurs si le navigateur bloque le son.

Dans Smartest Quizmaster, ouvrez [**Éclairage**](docs/lights-fr.png), cochez une ou plusieurs lampes couleur et cliquez sur **Appliquer**. Les lampes s’allument et prennent la couleur du joueur actif. Elles diminuent d’intensité pendant les vidéos, passent brièvement au vert pour une bonne réponse, puis à l’orange pendant les cinq dernières secondes et au rouge quand le temps est écoulé. La victoire se fête en lumière dorée.

La sélection reste active entre les parties. Choisissez **Rétablir l’éclairage** pour restaurer les réglages initiaux, ou décochez une lampe et cliquez sur **Appliquer**. Le quiz tente aussi de rétablir l’éclairage lors du déchargement de l’intégration ou d’un arrêt normal de Home Assistant. La sélection est vide après un redémarrage.

Pendant la manche **3-6-9**, vous pouvez lire la question à voix haute et utiliser **Faux**, **Correct** ou **+10 s** sans afficher la question ni la réponse. Utilisez **Afficher la question** pour montrer une photo ou le texte de la question.

Dans **Nouvelle partie → Créer un jeu**, choisissez le **Type de manche** et ajustez le nombre de questions. Les valeurs par défaut suivent Quizavond. Pour la Galerie, ajoutez des séries de dix photos. Pour le Puzzle, saisissez quatre indices par réponse. Le jeu les mélange à l’enregistrement. Avec **Manche libre**, choisissez un nom et saisissez une à six réponses par question, une par ligne. Indiquez zéro seconde pour jouer aux points ou une valeur positive pour le chronomètre de chaque joueur. **Enregistrer le jeu** crée un dossier et sélectionne le jeu. La partie en cours continue jusqu’au clic sur **Commencer**. La limite est de 512 Mo par jeu, parfois moins selon le serveur.

Placez `game.json`, `game.en.json` et `game.fr.json` dans le même dossier que le répertoire `media` de chaque quiz. Indiquez la langue de `game.json` avec `"language": "nl"`, `"en"` ou `"fr"`. Cliquez ensuite sur **Recharger les quiz**.

**Le plus malin du monde** se joue de un à six joueurs ou équipes. Après l’installation, ouvrez **Paramètres → Appareils et services → Ajouter une intégration**. Recherchez **Le plus malin du monde**, validez et actualisez le navigateur.

Dans **Nouvelle partie**, chaque quiz apparaît une seule fois. Choisissez le **Quiz**, puis la **Langue du jeu** parmi les traductions disponibles. Ce choix s’applique aux questions, aux réponses et aux deux écrans, y compris Chromecast, et reste enregistré après un redémarrage.

À la fin d’une vidéo ou après l’avoir passée, choisissez **Revoir la vidéo sur la TV** pour la relancer sur les deux écrans. Cette commande reste disponible depuis le tableau des scores tant que la même question est sélectionnée. Si le chronomètre tourne, il se met automatiquement en pause et repart à la fin de la vidéo ou dès que vous la passez. S’il était déjà en pause, il le reste.

1. Ouvrez **Smartest Quizmaster** avec un compte administrateur. Sélectionnez **Nouvelle partie**, puis **Soirée quiz**. Saisissez les noms séparés par des virgules et cliquez sur **Commencer**.
2. Sur l’écran des joueurs, ouvrez `/slimste-mens-tv/spel` ou choisissez **Caster sur la TV** dans Smartest Quizmaster. Utilisez ▶ pour démarrer ou ■ pour arrêter la diffusion. **Ouvrir la TV** ouvre Smartest TV Quiz dans un nouvel onglet. Sur certains appareils, éteindre ferme uniquement l’application Cast.
3. Choisissez le premier joueur et cliquez sur **Afficher la question**. Pour chaque réponse, attribuez le bonus au joueur ou choisissez **Révéler**. **Passer** donne la main au joueur suivant.
4. Les manches chronométrées reconnaissent les noms **3-6-9**, **Porte ouverte**, **Puzzle**, **Galerie**, **Mémoire collective** et **Finale**. Le tableau des règles en anglais détaille les bonus de chaque manche.
