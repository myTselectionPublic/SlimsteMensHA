// De slimste mens ter wereld · Lovelace cards. No dependencies on Home Assistant's internal UI elements.
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c =>
  ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[c]);
const pad = n => String(n).padStart(2, "0");
function videoTime(seconds) {
  const n = Math.ceil(Math.max(0, seconds));
  const hours = n >= 3600 ? Math.floor(n / 3600) + ":" : "";
  return hours + pad(Math.floor(n / 60) % 60) + ":" + pad(n % 60);
}
// The Cast receiver runs on another origin. Resolve assets against the HA module.
const assetUrl = path => new URL(path, import.meta.url).href;

// One module keeps Cast and the host on the same set of translations.
const messages = {
  createPack: ["Nieuwe spelset maken","Create a game set","Créer un jeu"],
  packTitle: ["Titel van het spel","Game title","Titre du jeu"],
  initialTime: ["Startseconden per speler (0 voor punten)","Starting seconds per player (0 for points)","Secondes par joueur au départ (0 pour les points)"],
  addRound: ["+ Ronde","+ Round","+ Manche"],
  roundType: ["Rondetype","Round type","Type de manche"],
  freeRound: ["Vrije ronde","Custom round","Manche libre"],
  openRound: ["Open deur","Open door","Porte ouverte"],
  puzzleRound: ["Puzzel","Puzzle","Puzzle"],
  galleryRound: ["Galerij","Gallery","Galerie"],
  memoryRound: ["Collectief geheugen","Collective memory","Mémoire collective"],
  finalRound: ["Finale","Final","Finale"],
  questionCount: ["Aantal vragen","Question count","Nombre de questions"],
  overview: ["Alle vragen bekijken","Preview all questions","Voir toutes les questions"],
  loadingQuestions: ["Vragen laden…","Loading questions…","Chargement des questions…"],
  questionsFailed: ["Kan de vragen niet laden.","Could not load questions.","Impossible de charger les questions."],
  videoLabel: ["Video","Video","Vidéo"],
  perQuestion: ["Antwoorden per vraag","Answers per question","Réponses par question"],
  oneAnswer: ["Antwoord","Answer","Réponse"],
  fourClues: ["4 aanwijzingen","4 clues","4 indices"],
  galleryPhoto: ["Foto","Photo","Photo"],
  pointsOnly: ["Bij 0 startseconden gelden de gewone puntenregels.","With 0 starting seconds, standard points rules apply.","À 0 seconde de départ, les règles du mode points s’appliquent."],
  addQuestion: ["+ Vraag","+ Question","+ Question"],
  deleteItem: ["Verwijder","Remove","Retirer"],
  answerHint: ["Eén per regel, max. 6 van 65 tekens","One per line, up to 6 of 65 characters each","Une par ligne, 6 maximum de 65 caractères"],
  mediaFile: ["Foto of video (optioneel)","Image or video (optional)","Image ou vidéo (facultatif)"],
  reward: ["Beloning","Reward","Récompense"],
  questionTime: ["Seconden in puntenmodus","Seconds in points mode","Secondes en mode points"],
  savePack: ["Spelset opslaan","Save game set","Enregistrer le jeu"],
  savingPack: ["Opslaan…","Saving…","Enregistrement…"],
  saveFailed: ["Opslaan mislukt. Controleer de velden en bestanden.","Could not save. Check the fields and files.","Échec de l’enregistrement. Vérifiez les champs et fichiers."],
  tooLarge: ["Upload te groot (max. 512 MB per spel of de serverlimiet).","Upload too large (512 MB per game or the server limit).","Envoi trop volumineux (512 Mo par jeu ou limite du serveur)."],
  title: ["De slimste mens ter wereld","The smartest in the world","Le plus malin du monde"],
  first: ["De slimste mens","The smartest","Le plus malin"],
  last: ["ter wereld","in the world","du monde"],
  waitVideo: ["Wacht op video","Waiting for video","En attente de la vidéo"],
  timeUp: ["Tijd op","Time’s up","Temps écoulé"],
  again: ["Opnieuw","Restart","Recommencer"],
  pause: ["Pauze","Pause","Pause"],
  startClock: ["Start klok","Start timer","Démarrer le chrono"],
  image: ["Beeld bij de vraag","Question image","Illustration de la question"],
  videoError: ["Video niet afspeelbaar. Controleer FFmpeg in Home Assistant of gebruik een H.264-MP4.","Cannot play video. Check FFmpeg in Home Assistant or use an H.264 MP4.","Lecture impossible. Vérifiez FFmpeg dans Home Assistant ou utilisez un MP4 H.264."],
  mediaError: ["Kan de media niet laden","Could not load media","Impossible de charger le média"],
  bonusHint: ["Vragen met 10 bonusseconden in goud","Questions worth 10 extra seconds are in gold","Les questions en doré rapportent 10 secondes de bonus"],
  question: ["Vraag","Question","Question"],
  videoTime: ["Videotijd","Video time","Temps de lecture"],
  remaining: ["Resterend","Remaining","Temps restant"],
  duration: ["Videoduur","Duration","Durée"],
  exit: ["Toon Home Assistant","Show Home Assistant","Afficher Home Assistant"],
  expand: ["Volledig scherm","Full screen","Plein écran"],
  titleScreen: ["Titelscherm","Title screen","Écran titre"],
  round: ["Ronde","Round","Manche"],
  lastQuestion: ["Laatste vraag","Last question","Dernière question"],
  tie: ["Gelijkspel","Tie","Égalité"],
  champion: ["Winnaar finale","Final winner","Vainqueur de la finale"],
  winner: ["Winnaar","Winner","Vainqueur"],
  scores: ["Tussenstand","Scores","Classement provisoire"],
  waiting: ["Wachten op de quizmaster","Waiting for the quizmaster","En attente de l’animateur"],
  versus: ["tegen","vs","contre"],
  finalist: ["Finalist","Finalist","Finaliste"],
  choose: ["Finalisten kiezen","Choose finalists","Choisir les finalistes"],
  bottom: ["Laatste twee","Bottom two","Deux derniers"],
  top: ["Eerste twee","Top two","Deux premiers"],
  pair: ["Spelers in de finale","Players in the final","Joueurs en finale"],
  needTwo: ["Er zijn twee spelers met speeltijd nodig.","Two players must have time left.","Deux joueurs doivent avoir du temps restant."],
  left: [" resterend"," left"," restantes"],
  waitTV: ["Wachten op TV…","Waiting for TV…","En attente du téléviseur…"],
  unmute: ["Geluid aan","Unmute","Activer le son"],
  mute: ["Dempen","Mute","Couper le son"],
  of: [" van "," of "," sur "],
  openTV: ["Open TV ↗","Open TV ↗","Ouvrir la TV ↗"],
  cast: ["Cast naar TV","Cast to TV","Caster sur la TV"],
  startCast: ["Cast starten","Start casting","Démarrer la diffusion"],
  retryCast: ["Quiz opnieuw casten","Cast quiz again","Rediffuser le quiz"],
  logoHint: ["Druk op ▶ om de quiz te starten. De aan-knop toont alleen het logo.","Press ▶ to start the quiz. The power button only shows the logo.","Appuyez sur ▶ pour lancer le quiz. Le bouton d’alimentation affiche seulement le logo."],
  stopCast: ["Cast stoppen","Stop casting","Arrêter la diffusion"],
  powerOn: ["TV aanzetten","Turn TV on","Allumer la TV"],
  powerOff: ["TV uitzetten","Turn TV off","Éteindre la TV"],
  power: ["TV aan / uit","TV power","Alimentation TV"],
  tvOn: ["Aan","On","Allumée"],
  tvOff: ["Uit","Off","Éteinte"],
  castingActive: ["Actief","Active","Active"],
  castingIdle: ["Niet actief","Inactive","Inactive"],
  deviceUnavailable: ["Niet beschikbaar","Unavailable","Indisponible"],
  closePanel: ["Sluiten","Close","Fermer"],
  commandSent: ["Opdracht verzonden","Command sent","Commande envoyée"],
  castPower: ["Bij sommige Cast-apparaten sluit uitzetten alleen de Cast-app.","On some Cast devices, power off only closes the Cast app.","Sur certains appareils, éteindre ferme uniquement l’application Cast."],
  newGame: ["Nieuw spel","New game","Nouvelle partie"],
  lights: ["Lampen","Lights","Éclairage"],
  lightHint: [
    "Geselecteerde lampen gaan aan en volgen het spel. Elke speler heeft een eigen kleur.",
    "Selected lights turn on and follow the game. Each player has a color.",
    "Les lampes sélectionnées s’allument et suivent la partie. Chaque joueur a sa couleur."
  ],
  noLights: ["Geen kleurenlampen beschikbaar.","No color lights available.","Aucune lampe couleur disponible."],
  restoreLights: ["Lampen herstellen","Restore lights","Rétablir l’éclairage"],
  searchLights: ["Zoek een lamp","Find a light","Rechercher une lampe"],
  lightLegend: [
    "Groen bij een goed antwoord, oranje in de laatste 5 seconden en goud voor de winnaar.",
    "Green for a correct answer, amber for the last 5 seconds and gold for the winner.",
    "Vert pour une bonne réponse, orange pour les 5 dernières secondes et or pour le gagnant."
  ],
  reload: ["Opnieuw inlezen","Reload","Recharger"],
  onTV: ["Video op TV","Video on TV","Vidéo sur la TV"],
  paused: [" · Gepauzeerd"," · Paused"," · En pause"],
  resume: ["Hervatten","Resume","Reprendre"],
  pauseVideo: ["Pauzeren","Pause","Pause"],
  skip: ["Overslaan","Skip","Passer"],
  position: ["Afspeelpositie op TV","TV playback position","Position de lecture sur la TV"],
  volume: ["Volume op TV","TV volume","Volume de la TV"],
  showTitle: ["Titelscherm op TV","Title screen on TV","Écran titre sur la TV"],
  chooseFinalists: ["Kies finalisten","Select finalists","Sélectionner les finalistes"],
  chooseFirst: ["Kies de eerste speler","Choose the first player","Choisir le premier joueur"],
  galleryReview: ["Oplossingen · Galerij","Answers · Gallery","Réponses · Galerie"],
  previousPhoto: ["← Vorige foto","← Previous photo","← Photo précédente"],
  nextPhoto: ["Volgende foto →","Next photo →","Photo suivante →"],
  closeReview: ["Sluit oplossingen","Close answers","Fermer les réponses"],
  solutions: ["Oplossingen","Solutions","Solutions"],
  pausedScores: ["De klok staat stil. De scores blijven behouden.","The timer is paused. Scores stay the same.","Le chrono est en pause. Les scores restent inchangés."],
  next: ["Volgende →","Next →","Suivant →"],
  finalScore: ["Eindstand","Final scores","Classement final"],
  finalQuestion: ["Laatste vraag · Finale","Last question · Final","Dernière question · Finale"],
  back: ["Terug naar winnaar","Back to winner","Retour au vainqueur"],
  live: ["● Op TV","● On TV","● Sur la TV"],
  finalTV: ["Eindstand op TV","Final scores on TV","Classement final sur la TV"],
  roundTV: ["Rondeoverzicht op TV","Round overview on TV","Aperçu de la manche sur la TV"],
  preview: ["Voorbeeld","Preview","Aperçu"],
  correct: ["Goed","Correct","Correct"],
  miss: ["Fout toont het antwoord na de laatste poging.","Wrong reveals the answer after the last attempt.","« Faux » révèle la réponse après la dernière tentative."],
  retry: ["Bij Fout krijgt {name} dezelfde vraag.","If wrong, {name} gets the same question.","En cas d’erreur, {name} reçoit la même question."],
  bonus: ["Bonusvraag +10 s","Bonus question +10 s","Question bonus +10 s"],
  noBonus: ["Geen bonus","No bonus","Pas de bonus"],
  ended: ["Finale afgelopen","Final over","Finale terminée"],
  penalty: ["−20 s voor ","−20 s for ","−20 s pour "],
  nextAnswer: ["Volgend antwoord ","Next answer ","Réponse suivante "],
  review: ["Bekijk oplossingen","Show solutions","Voir les solutions"],
  reviewEnds: ["Bekijk oplossingen beëindigt deze reeks voor alle spelers.","Showing solutions ends this set for all players.","Afficher les solutions termine la série pour tous les joueurs."],
  answers: ["Antwoorden","Answers","Réponses"],
  revealed: ["Onthuld","Revealed","Révélé"],
  undo: ["Herstel","Undo","Annuler"],
  pass: ["Pas","Pass","Passer"],
  wrong: ["Fout","Wrong","Faux"],
  show: ["Toon","Reveal","Révéler"],
  previous: ["← Vorige","← Previous","← Précédent"],
  showScores: ["Toon tussenstand","Show scores","Afficher les scores"],
  startFinal: ["Start finale","Start final","Lancer la finale"],
  showQuestion: ["Toon vraag","Show question","Afficher la question"],
  revealHint: ["Toon onthult zonder beloning.","Reveal shows the answer without awarding points.","« Révéler » affiche la réponse sans récompense."],
  privateHint: ["Alleen de quizmaster ziet deze vraag.","Only the quizmaster can see this question.","Seul l’animateur voit cette question."],
  oralHint: ["Lees de vraag voor of kies ‘Toon vraag’ om ze op tv te tonen.","Read the question aloud or select “Show question” to display it on TV.","Lisez la question à voix haute ou choisissez « Afficher la question » pour la montrer à l’écran."],
  showLast: ["Toon laatste vraag en antwoorden","Show last question and answers","Afficher la dernière question et les réponses"],
  finalists: ["Finalisten","Finalists","Finalistes"],
  players: ["Spelers","Players","Joueurs"],
  adjust: ["Score aanpassen","Adjust score","Modifier le score"],
  smartest: ["Slimste van de dag: ","Smartest of the day: ","Le plus malin du jour : "],
  pairLabel: ["Finalisten: ","Finalists: ","Finalistes : "],
  and: [" en "," and "," et "],
  galleryEnd: ["Galerij afgelopen.","Gallery complete.","Galerie terminée."],
  memory: ["Vul de ontbrekende antwoorden aan uit het geheugen.","Recall the missing answers from memory.","Retrouvez les réponses manquantes de mémoire."],
  galleryHint: ["Goed of pas gaat naar het volgende beeld.","Correct or Pass advances to the next image.","« Correct » ou « Passer » affiche l’image suivante."],
  playerHint: ["Klik op een naam om de speler te kiezen.","Select a name to choose the player.","Cliquez sur un nom pour choisir le joueur."],
  time: ["Speeltijd","Time","Temps de jeu"],
  reset: ["Reset","Reset","Réinitialiser"],
  untimed: ["Geen aftelling","No countdown","Sans chrono"],
  nextImage: ["Volgend beeld","Next image","Image suivante"],
  endGallery: ["Pas → einde galerij","Pass → end gallery","Passer → fin de la galerie"],
  passTo: ["Pas → ","Pass → ","Passer → "],
  replay: ["Herhaal video op TV","Replay video on TV","Revoir la vidéo sur la TV"],
  cancel: ["Annuleren","Cancel","Annuler"],
  pack: ["Spelset","Question set","Quiz"],
  gameLanguage: ["Speltaal","Game language","Langue du jeu"],
  languageHint: ["Deze taal geldt voor de vragen, antwoorden en beide schermen.","This language applies to questions, answers and both screens.","Cette langue s’applique aux questions, aux réponses et aux deux écrans."],
  reloadSets: ["Spelsets opnieuw inlezen","Reload question sets","Recharger les quiz"],
  names: ["Spelers of teams (1–6, gescheiden door komma’s)","Players or teams (1–6, separated by commas)","Joueurs ou équipes (1 à 6, séparés par des virgules)"],
  resetHint: ["Een nieuw spel zet alle scores terug op de beginstand.","A new game resets all scores.","Une nouvelle partie réinitialise tous les scores."],
  start: ["Start spel","Start game","Commencer"],
  player: ["Speler","Player","Joueur"],
  seconds: ["Seconden erbij of eraf","Seconds to add or subtract","Secondes à ajouter ou à retirer"],
  points: ["Punten erbij of eraf","Points to add or subtract","Points à ajouter ou à retirer"],
  apply: ["Pas toe","Apply","Appliquer"],
  device: ["Kies een Google Cast-apparaat","Choose a Google Cast device","Choisir un appareil Google Cast"],
  noDevice: ["Geen beschikbare Google Cast-schermen gevonden.","No Google Cast displays available.","Aucun écran Google Cast disponible."],
  black: ["Zwart scherm?","Black screen?","Écran noir ?"],
  cors: ["CORS instellen voor Cast ↗","Configure CORS for Cast ↗","Configurer CORS pour Cast ↗"],
  connecting: ["Verbinding maken met de TV…","Connecting to the TV…","Connexion au téléviseur…"],
  gone: ["Dit scherm is niet meer beschikbaar. Open de lijst opnieuw.","Display unavailable. Reopen the list.","Cet écran est indisponible. Rouvrez la liste."],
  admin: ["Het TV-dashboard vereist beheerdersrechten. Geef ook gewone gebruikers toegang voor Cast.","The TV dashboard is restricted to administrators. Allow non-admin access for Cast.","Le tableau de bord TV est réservé aux administrateurs. Autorisez les autres utilisateurs pour Cast."],
  view: ["Controleer het TV-dashboard. Cast vereist de weergave ‘spel’ zonder paneelmodus.","Check the TV dashboard. Cast requires the ‘spel’ view with panel mode disabled.","Vérifiez le tableau de bord TV. Cast nécessite la vue « spel » sans mode panneau."],
  connected: ["De TV heeft het spelscherm geladen.","The TV has loaded the game screen.","Le téléviseur a chargé l’écran de jeu."],
  castFailed: ["Cast mislukt. Controleer de Google Cast-integratie.","Casting failed. Check the Google Cast integration.","Diffusion impossible. Vérifiez l’intégration Google Cast."],
};
const languages = ["nl", "en", "fr"];
const languageNames = {nl:"Nederlands", en:"English", fr:"Français"};
const quizTitle = title => title.replace(/\s+(?:\((?:NL|EN|FR)\)|· (?:Nederlands|English|Français))$/i, "");
const labels = Object.fromEntries(languages.map((lang, index) => [
  lang, Object.fromEntries(Object.entries(messages).map(([key, row]) => [key, row[index]]))
]));

function language(ha) {
  const code = (ha.locale?.language || ha.language || ha.config?.language || "en").toLowerCase().split(/[-_]/)[0];
  return languages.includes(code) ? code : "en";
}

// WebSocket errors and pack validation messages originate on the server.
// Keep the original file names, question numbers and unknown HA errors.
const serverErrors = {
  "Kies beschikbare kleurenlampen.": ["Choose available color lights.","Choisissez des lampes couleur disponibles."],
  "De quiz is niet actief": ["The quiz is inactive","Le quiz est inactif"],
  "Het spel is intussen gewijzigd. Probeer opnieuw.": ["The game has changed. Try again.","La partie a changé. Réessayez."],
  "Kies een spelset": ["Choose a question set","Choisissez un quiz"],
  "Kies een geldige speltaal": ["Choose a valid game language","Choisissez une langue de jeu valide"],
  "Wacht tot de video op de tv geladen is": ["Wait for the video to load on the TV","Attendez le chargement de la vidéo sur la TV"],
  "Geen spelset geladen": ["No question set loaded","Aucun quiz chargé"],
  "Alleen voor beheerders": ["Administrators only","Réservé aux administrateurs"],
  "De quiz is niet actief of er loopt al een Cast-controle.": ["The quiz is inactive or a Cast check is already running.","Le quiz est inactif ou un test Cast est déjà en cours."],
  "Kies een mediaspeler.": ["Choose a media player.","Choisissez un lecteur multimédia."],
  "Geen bevestiging van de TV na 30 seconden. Controleer of de TV het externe HTTPS-adres van Home Assistant kan bereiken en het certificaat vertrouwt. Controleer ook de Cast-toegang tot /slimste_mens/cards.js (CORS).": ["No response from the TV after 30 seconds. Check that the TV can reach the external Home Assistant HTTPS URL and trusts its certificate. Check Cast access to /slimste_mens/cards.js (CORS).","Aucune réponse du téléviseur après 30 secondes. Vérifiez que le téléviseur peut accéder à l’URL HTTPS externe de Home Assistant et accepte son certificat. Vérifiez aussi l’accès Cast à /slimste_mens/cards.js (CORS)."],
  "Kies verschillende namen": ["Choose distinct names","Choisissez des noms différents"],
  "De finale is nog bezig": ["The final is still in progress","La finale est toujours en cours"],
  "Sluit eerst de laatste vraag": ["Close the last question first","Fermez d’abord la dernière question"],
  "Sluit eerst de oplossingen": ["Close the solutions first","Fermez d’abord les solutions"],
  "Kies twee verschillende spelers met speeltijd": ["Choose two different players with time left","Choisissez deux joueurs différents ayant encore du temps"],
  "Kies twee finalisten": ["Choose two finalists","Choisissez deux finalistes"],
  "Gebruik Pas om de galerij door te spelen": ["Use Pass to continue the gallery","Utilisez « Passer » pour poursuivre la galerie"],
  "Kies een finalist": ["Choose a finalist","Choisissez un finaliste"],
  "Kies twee finalisten met speeltijd": ["Choose two finalists with time left","Choisissez deux finalistes ayant encore du temps"],
  "Toon eerst de vraag": ["Show the question first","Affichez d’abord la question"],
  "De finale is afgelopen": ["The final is over","La finale est terminée"],
  "Geen andere spelers meer voor deze vraag": ["No other players left for this question","Aucun autre joueur pour cette question"],
  "De galerij is afgelopen": ["The gallery is over","La galerie est terminée"],
  "De speeltijd is op. Kies een andere speler.": ["Time’s up. Choose another player.","Temps écoulé. Choisissez un autre joueur."],
  "Geen speeltijd in deze fase": ["No timer in this phase","Pas de chrono à cette étape"],
  "De speeltijd is op": ["Time’s up","Temps écoulé"],
  "Ongeldige actie": ["Invalid action","Action incorrecte"],
  "Kies aanwijzingen of media per vraag": ["Choose either clues or media for each question","Choisissez des indices ou un média par question"],
  "Geef per aanwijzing één antwoordnummer": ["Provide one answer number per clue","Indiquez un numéro de réponse par indice"],
  "Gebruik een gewone map": ["Use a regular directory","Utilisez un dossier ordinaire"],
  "Geen spelsets gevonden in slimste_mens/games": ["No question sets found in slimste_mens/games","Aucun quiz trouvé dans slimste_mens/games"],
};
const validationErrors = [
  [/^Ongeldig pad (.+)$/, "Invalid path $1", "Chemin incorrect $1"],
  [/^Ongeldig bestand (.+)$/, "Invalid file $1", "Fichier incorrect $1"],
  [/^Bestand ontbreekt (.+)$/, "Missing file $1", "Fichier introuvable $1"],
  [/^Verwacht tekst van 1 tot (\d+) tekens$/, "Expected text of 1 to $1 characters", "Texte attendu de 1 à $1 caractères"],
  [/^Verwacht een geheel getal van (-?\d+) tot (-?\d+)$/, "Expected an integer from $1 to $2", "Entier attendu de $1 à $2"],
  [/^Verwacht een lijst van 1 tot (\d+) items$/, "Expected a list of 1 to $1 items", "Liste attendue de 1 à $1 éléments"],
];

function translateError(message, lang) {
  if (!message || lang === "nl") return message;
  const index = lang === "fr" ? 1 : 0;
  return String(message).split(" · ").map(part => {
    if (Object.hasOwn(serverErrors, part)) return serverErrors[part][index];
    if (/^Vraag \d+$/.test(part)) return part.replace("Vraag", "Question");
    for (const row of validationErrors) {
      if (row[0].test(part)) return part.replace(row[0], row[index + 1]);
    }
    return part;
  }).join(" · ");
}

function castPlayers(ha) {
  const devices = new Map();
  for (const {entity_id:id, state, attributes} of Object.values(ha.states)) {
    const entry = ha.entities?.[id];
    if (!id.startsWith("media_player.") || entry?.platform !== "cast" ||
        entry.hidden || entry.hidden_by || ["speaker", "receiver"].includes(attributes.device_class) ||
        state === "unavailable" || state === "unknown") continue;
    const name = attributes.friendly_name || id;
    const key = entry.device_id || id;
    if (!devices.has(key)) devices.set(key, {id, name});
  }
  return [...devices.values()].sort((a,b) => a.name.localeCompare(b.name, language(ha)));
}

function linkedTV(ha, id) {
  // Cast turn_off quits the receiver. Prefer a TV on the same HA device for power.
  const device = ha.entities[id]?.device_id;
  const matches = device ? Object.values(ha.states).filter(state => {
    const entry = ha.entities[state.entity_id];
    return state.entity_id.startsWith("media_player.") && entry?.device_id === device &&
      entry.platform !== "cast" && !entry.hidden && !entry.hidden_by &&
      state.attributes.device_class === "tv" &&
      !["unknown","unavailable"].includes(state.state);
  }) : [];
  return matches.length === 1 ? matches[0] : null;
}

function powerTarget(ha, id, service) {
  const tv = linkedTV(ha,id);
  const feature = service === "turn_on" ? 128 : 256;
  return tv?.attributes.supported_features & feature ? tv.entity_id : id;
}
const mark = t => `<div class="brand"><svg viewBox="0 0 48 48" aria-hidden="true">
  <g stroke="currentColor" fill="none" stroke-width="4">
    <circle cx="23" cy="27" r="17"/><path d="M17 4h12M23 4v6M36 15l5-5"/>
    <path d="M23 16v12l9 4" stroke-linecap="round"/>
  </g></svg><strong>${t.first} <span>${t.last}</span></strong></div>`;

const clues = d => d.clues?.length
  ? `<div class="clues">${d.clues.map((c,i) => `<span class="group-${d.groups?.[i] ?? "hidden"}">${escapeHTML(c)}</span>`).join("")}</div>` : "";

const shared = `
  :host{display:block;color:#fff8eb;font:16px/1.35 "Segoe UI",Arial,sans-serif;--gold:#ffcf56;--red:#e32b38}
  *{box-sizing:border-box}
  .brand{display:flex;align-items:center;font-size:1.55em;letter-spacing:-.055em;font-style:italic;line-height:1}
  .brand svg{width:1.45em;margin-right:.24em;color:var(--gold)}
  .brand strong{font-weight:1000}
  .brand span{display:block;color:var(--gold)}
  .clues{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5em;width:100%;margin-bottom:.75em}
  .clues span{display:grid;place-items:center;text-align:center;padding:.5em;
    background:#350a21;border:1px solid #ffc99188;border-radius:.55em;overflow-wrap:anywhere;font-weight:bold}
  .seconds:after{content:" s";font-size:.6em}
  .sequence{display:grid;grid-template-columns:repeat(15,minmax(0,1fr));gap:.22em;align-items:center;
    max-width:42em;margin:1em auto;font-weight:800;font-variant-numeric:tabular-nums}
  .sequence span{display:grid;place-items:center;aspect-ratio:1;border-radius:50%}
  .sequence .bonus{color:#421022;background:var(--gold);box-shadow:0 0 .45em #ffb04366}
  .sequence .current{outline:.13em solid white;outline-offset:.08em;box-shadow:0 0 0 .22em #10274a}
  .sequence .current:not(.bonus){background:#10274a;color:white}
  #question .sequence{font-size:clamp(12px,1.3vw,20px)}
  @media(max-width:700px){#question .sequence{grid-template-columns:repeat(5,1fr);max-width:14em}}
  button,select,input{font:inherit;color:inherit}
  button{cursor:pointer}
  .error{background:#591823;color:#fff;padding:1em;border-radius:12px}
  .eyebrow{font-size:.77em;font-weight:800;letter-spacing:.14em;text-transform:uppercase}
  [hidden]{display:none!important}
  video,img{display:block;object-fit:contain;max-width:100%;max-height:100%}
`;

class QuizCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode: "open"});
    // A browser may require a local gesture before it allows sound.
    this.addEventListener("pointerdown", () => this.prepareAudio());
    this.addEventListener("keydown", () => this.prepareAudio());
  }

  prepareAudio() {
    try {
      if (!window.AudioContext) return;
      this.audio ??= new AudioContext();
      if (this.audio.state === "suspended") this.audio.resume().catch(() => {});
      return this.audio;
    } catch {
      // Some TV browsers do not provide Web Audio.
    }
  }

  playAnswer(cue) {
    if (!this.isConnected || (cue !== "correct" && cue !== "wrong")) return;
    const audio = this.prepareAudio();
    if (!audio || audio.state !== "running") return;
    // A bright upward ping and a low descending buzz. Fade both ends to avoid clicks.
    const correct = cue === "correct";
    const start = audio.currentTime;
    const end = start + (correct ? 0.32 : 0.26);
    const tone = audio.createOscillator();
    const level = audio.createGain();
    tone.type = correct ? "sine" : "sawtooth";
    tone.frequency.setValueAtTime(correct ? 680 : 160, start);
    tone.frequency.exponentialRampToValueAtTime(correct ? 1180 : 86, start + (correct ? 0.09 : 0.23));
    level.gain.setValueAtTime(0, start);
    level.gain.linearRampToValueAtTime(correct ? 0.15 : 0.085, start + 0.012);
    level.gain.exponentialRampToValueAtTime(correct ? 0.06 : 0.065, start + 0.16);
    level.gain.exponentialRampToValueAtTime(0.0001, end);
    tone.connect(level).connect(audio.destination);
    tone.start(start);
    tone.stop(end);
  }

  setConfig(config) {
    this.config = config;
  }

  set hass(hass) {
    this.ha = hass;
    if (this.formAction === "cast") this.refreshCast();
    if (this.updateLanguage() && this.data) {
      this.render();
      this.tick();
    }
    this.connect();
  }

  updateLanguage() {
    const gameLanguage = this.data?.player_language;
    const lang = languages.includes(gameLanguage) ? gameLanguage : language(this.ha);
    if (lang === this.lang) return false;
    this.lang = lang;
    this.labels = labels[lang];
    // Both cards build their headers and accessibility labels only on first render.
    this.resize?.disconnect();
    this.shadowRoot.replaceChildren();
    return true;
  }

  message(value) {
    return translateError(value, this.lang);
  }

  connectedCallback() {
    this.connect();
    this.interval = setInterval(() => this.tick(), 150);
  }

  disconnectedCallback() {
    clearInterval(this.interval);
    this.audio?.close().catch(() => {});
    this.audio = null;
    this.disconnect();
  }

  disconnect() {
    if (this.hostMode) this.shadowRoot.querySelector(".asset video")?.pause();
    this.connection = null;
    this.subscription?.then(unsub => unsub()).catch(() => {});
    this.subscription = null;
  }

  connect() {
    const connection = this.ha?.connection;
    if (!this.isConnected || !connection || connection === this.connection) return;
    this.disconnect();
    this.connection = connection;
    this.subscription = connection.subscribeMessage(data => {
      if (this.connection !== connection) return;
      if (data.video_progress) {
        if (this.hostMode && this.data?.video_live && this.data.revision === data.revision) {
          this.data.playback = data.video_progress;
          this.showPlayback();
        }
        return;
      }
      this.data = data;
      if (!this.hostMode) this.playAnswer(data.answer_cue);
      this.updateLanguage();
      this.received = Date.now();
      this.render();
      this.tick();
      if (data.cast_check && this instanceof TV && isCastReceiver) {
        requestAnimationFrame(() => {
          if (this.connection !== connection || !this.shadowRoot.querySelector("main")?.offsetHeight) return;
          const splash = this.shadowRoot.querySelector(".splash");
          const confirm = () => connection.sendMessagePromise({
            type:"slimste_mens/cast_ready", token:data.cast_check
          }).catch(() => {});
          if (splash.hidden || splash.naturalWidth) confirm();
          else {
            splash.addEventListener("load", confirm, {once:true});
            // The text title and scores remain playable when the artwork fails.
            splash.addEventListener("error", confirm, {once:true});
          }
        });
      }
    }, {type: "slimste_mens/subscribe", host: this.hostMode === true});
    this.subscription.catch(error => {
      if (this.connection === connection) {
        this.subscriptionError(error);
      }
    });
  }

  subscriptionError(error) {
    const t = this.labels;
    this.shadowRoot.innerHTML = `<style>${shared}</style><div class="error">${t.title} · ${escapeHTML(this.message(error.message))}</div>`;
  }

  tick() {
    const t = this.labels;
    const d = this.data;
    if (d?.remaining == null) return;
    const left = Math.max(0, d.remaining - (d.running ? (Date.now() - this.received) / 1000 : 0));
    const seconds = Math.ceil(left);
    if (d.finalists?.length === 2 && !seconds && !d.finished && d.screen === "question") {
      // The countdown runs locally between server updates.
      const scores = [...d.scores];
      scores[d.active] = 0;
      this.data = {...d, scores, remaining:0, running:false, finished:true, next_player:null};
      if (!this.hostMode) Object.assign(this.data, {screen:"final", media:null, kind:null});
      this.render();
      this.tick();
      return;
    }
    const clock = this.shadowRoot.querySelector("time");
    if (clock) {
      clock.textContent = d.timed ? seconds : seconds >= 60 ? `${Math.floor(seconds / 60)}:${pad(seconds % 60)}` : pad(seconds);
      clock.classList.toggle("last", seconds <= 5);
      clock.classList.toggle("long", seconds >= 60);
      clock.style.setProperty("--progress", (360 * left / d.seconds) + "deg");
    }
    const toggle = this.shadowRoot.querySelector('[data-action="clock"]');
    if (toggle) toggle.textContent = d.waiting_video ? t.waitVideo : !seconds ? (d.timed ? t.timeUp : t.again) : d.running ? t.pause : t.startClock;
    if (d.timed) {
      const current = this.shadowRoot.querySelector(".active b.seconds");
      if (current && d.screen === "question" && !d.finished) current.textContent = seconds;
      if (toggle && !seconds) toggle.disabled = true;
      for (const award of this.shadowRoot.querySelectorAll('[data-action="award"]')) {
        award.disabled = d.finished || d.gallery_done || !seconds || !canMarkAnswer(d);
      }
    }
  }

  playVideo(asset) {
    if (this.hostMode || this.data.video_paused) return;
    const source = asset.src;
    const current = () => asset.isConnected && asset.src === source && !asset.error && !this.data.video_paused;
    asset.play().catch(() => {
      if (!current()) return;
      asset.muted = true;
      asset.play().catch(() => {
        if (current()) asset.controls = true;
      });
    });
  }

  applyTVAudio(video) {
    const d = this.data;
    video.volume = (d.video_volume ?? 100) / 100;
    const command = String(d.video_mute_id ?? 0);
    if (video.dataset.muteId === command) return;
    video.dataset.muteId = command;
    const wasPlaying = !video.paused && !video.ended;
    video.muted = !!d.video_muted;
    // Some browsers pause an autoplaying clip when remote unmute is blocked.
    if (wasPlaying && video.paused && !video.muted) this.playVideo(video);
  }

  applyTVPosition(video) {
    const d = this.data;
    if (!d.video_token || video.dataset.playbackToken === d.video_token || !video.readyState) return;
    video.dataset.playbackToken = d.video_token;
    if (!Number.isFinite(d.video_position_ms)) return;
    // Keep a paused clip on its last frame until the quizmaster resumes it.
    const end = Math.max(0, video.duration - (d.video_paused ? 0.05 : 0));
    video.currentTime = Math.min(d.video_position_ms / 1000, end);
  }

  // Keep the playing video node in place when only the scores or clock change.
  updateMedia(slot) {
    const t = this.labels;
    const d = this.data;
    const key = d.media?.split("?")[0] + ":" + d.replay;
    const current = slot.querySelector("video");
    if (d.screen === "title" || d.video_complete || (this.hostMode && d.kind === "video" && d.screen === "question" && !d.video_live)) {
      if (!this.hostMode && !d.video_skipped && slot.dataset.key === key && current && !current.ended && !current.error) return;
      current?.pause();
      slot.replaceChildren();
      slot.hidden = true;
      delete slot.dataset.key;
      return;
    }
    const paused = String(!!d.video_paused);
    if (slot.dataset.key === key) {
      if (current && !this.hostMode) {
        this.applyTVAudio(current);
        this.applyTVPosition(current);
      }
      if (current && !this.hostMode && slot.dataset.paused !== paused) {
        slot.dataset.paused = paused;
        if (d.video_paused) current.pause();
        else this.playVideo(current);
      }
      return;
    }
    current?.pause();
    slot.dataset.paused = paused;
    slot.dataset.key = key;
    slot.replaceChildren();
    slot.hidden = !d.media;
    if (!d.media) return;
    const video = d.kind === "video";
    const asset = document.createElement(video ? "video" : "img");
    if (video) {
      asset.controls = !!this.hostMode && !d.video_live;
      asset.playsInline = true;
      asset.muted = !!this.hostMode;
      if (this.hostMode) {
        asset.defaultMuted = true;
        asset.onvolumechange = () => { if (!asset.muted) asset.muted = true; };
        asset.onloadedmetadata = () => {
          if (slot.contains(asset)) this.syncPreview();
        };
      } else {
        this.applyTVAudio(asset);
        const panel = this.shadowRoot.querySelector(".playback");
        const total = panel.querySelector(".duration");
        const left = panel.querySelector(".remaining");
        let lastReported, advancing = false;
        const refresh = event => {
          if (!slot.contains(asset)) return;
          if (event.type === "loadedmetadata") this.applyTVPosition(asset);
          if (event.type === "playing" || event.type === "seeked") advancing = true;
          if (["pause", "ended", "waiting", "seeking", "emptied"].includes(event.type)) advancing = false;
          const duration = asset.duration;
          const known = Number.isFinite(duration) && duration > 0;
          total.textContent = known ? videoTime(duration) : "--:--";
          left.textContent = known ? videoTime(duration - asset.currentTime) : "--:--";
          panel.style.setProperty("--played", (known ? 100 * asset.currentTime / duration : 0) + "%");
          const remaining = Math.max(0, Math.ceil(duration - asset.currentTime));
          const position_ms = Math.round(asset.currentTime * 1000);
          const playing = advancing && !asset.paused && !asset.ended;
          const token = asset.dataset.playbackToken;
          if (known && token && this.data.video_token === token &&
              this.connection && (playing !== lastReported?.playing || asset.muted !== lastReported?.muted ||
                remaining !== lastReported?.remaining ||
                Math.abs(position_ms - lastReported.position_ms) >= 500 || event.type === "seeked")) {
            lastReported = {remaining, duration:Math.ceil(duration), duration_ms:Math.round(duration * 1000),
              position_ms, playing, muted:asset.muted};
            this.connection.sendMessagePromise({
              type:"slimste_mens/video_progress", token, ...lastReported
            }).catch(() => { lastReported = undefined; });
          }
        };
        for (const event of ["loadstart", "loadedmetadata", "durationchange", "timeupdate", "playing",
                             "waiting", "pause", "seeking", "seeked", "emptied", "ended", "volumechange"]) {
          asset.addEventListener(event, refresh);
        }
        total.textContent = left.textContent = "--:--";
        panel.style.setProperty("--played", "0%");
      }
      if (!this.hostMode && d.video_token) {
        asset.onended = () => {
          if (!asset.isConnected) return;
          if (this.data.video_complete) {
            this.render();
            return;
          }
          if (!asset.ended || this.data.video_token !== asset.dataset.playbackToken) return;
          this.connection?.sendMessagePromise({
            type:"slimste_mens/video_ended", token:asset.dataset.playbackToken
          }).catch(() => {});
        };
      }
    } else {
      asset.alt = t.image;
    }
    let fallback = false;
    asset.onerror = () => {
      if (!asset.isConnected) return;
      // Only decoding and unsupported-source errors justify conversion.
      if (video && !fallback && d.media_fallback && [3, 4].includes(asset.error?.code)) {
        fallback = true;
        asset.src = assetUrl(d.media_fallback);
        this.playVideo(asset);
        return;
      }
      slot.textContent = fallback
        ? t.videoError
        : t.mediaError;
    };
    if (video && !this.hostMode) asset.onclick = () => { asset.muted = !asset.muted; };
    asset.src = assetUrl(d.media);
    slot.append(asset);
    if (video) this.playVideo(asset);
  }
}

const isCastReceiver = location.hostname === "cast.home-assistant.io" || /CrKey/.test(navigator.userAgent);
const stageCSS = `
  :host{position:fixed;inset:0;margin:0!important;z-index:10;background:#180405;overflow:hidden}
  :host([embedded]){position:relative;inset:auto;z-index:auto;width:100%;
    height:calc(100vh - var(--header-height,56px) - 24px);
    height:calc(100dvh - var(--header-height,56px) - 24px)}
  main{position:absolute;inset:0;display:grid;grid-template-columns:58fr 42fr;grid-template-rows:59% 41%;
    font:600 min(1.7vw,3vh)/1.13 "Arial Narrow","Roboto Condensed","Segoe UI",sans-serif;
    color:#fff5e3;text-shadow:0 .09em .14em #360205ae}
  main.board{grid-template-columns:64fr 36fr}
  section,footer{position:relative;isolation:isolate;overflow:hidden;
    background:radial-gradient(ellipse at 86% 16%,#e26441,#b22721 48%,#650c16 94%)}
  section:before,footer:before{content:"";position:absolute;inset:0;z-index:-1;
    background:radial-gradient(#47000433 22%,transparent 35%) 0 0/.32em .32em;
    mask-image:linear-gradient(35deg,#000 5%,transparent 74%)}
  section:after{content:"";position:absolute;z-index:-1;inset:-48% -14% 12% -42%;
    border-radius:50%;transform:rotate(31deg);box-shadow:0 0 .14em #560405,inset 0 0 .16em #ff9774;
    background:linear-gradient(110deg,transparent 58%,#59000d20)}
  section{grid-row:1/3;display:grid;grid-template-rows:auto minmax(0,1fr);gap:3vh;
    padding:5vh 4vw;border-right:.34em solid #072949}
  header,.status,footer,.players,.seat,.answers div,.track,.studio{display:flex;align-items:center}
  header{justify-content:space-between;gap:1em}
  .brand{font-size:1em;line-height:1.04;transform:rotate(-5deg);color:#ffe8c9;letter-spacing:-.02em}
  .brand svg{display:none}
  .brand span{color:inherit}
  .status{font-size:.84em;letter-spacing:.08em;text-transform:uppercase;text-align:right}
  article{align-self:center;min-width:0}
  .heading{text-transform:uppercase;letter-spacing:.12em;color:#ffdfb4;font-size:.95em}
  h1{margin:.32em 0 .62em;font-size:2.33em;letter-spacing:-.02em;line-height:1.1;
    overflow-wrap:anywhere;text-wrap:balance;font-weight:800}
  .answers{display:grid;gap:1.05em}
  .memory .answers{grid-template-columns:repeat(2,minmax(0,1fr));font-size:.77em}
  .answers div{gap:1.2em;min-width:0}
  .answers b,.seat b{display:grid;place-items:center;min-width:2.45em;height:1.53em;padding:0 .32em;
    font-size:1.52em;border-radius:50%;box-shadow:inset 0 .05em .12em #0009,0 .14em .18em #3d000e77;
    background:linear-gradient(#06315a,#006295);font-weight:800;font-variant-numeric:tabular-nums}
  .answers span{font-size:1.28em;letter-spacing:.045em;text-transform:uppercase;font-weight:750;overflow-wrap:anywhere}
  .answers .unknown b{background:#5704102e;border-top:.05em solid #052c50}
  .answers .unknown span{width:44%;height:.56em;border-radius:.2em;background:#63081542;filter:blur(.12em)}
  .board section{padding:4vh 3.8vw;gap:2vh}
  .board h1{font-size:1.5em;margin:.22em 0 .56em}
  .board .heading{font-size:.8em}
  .board .clues{gap:.32em;margin-bottom:1.05em}
  .board .clues span{border:none;border-radius:.08em;min-height:3em;font-size:1.06em;
    font-weight:800;text-transform:uppercase;background:#ca442e44;padding:.3em .43em;
    box-shadow:inset 0 .06em .1em #ffe5d75c,0 .1em .2em #64040497}
  .group-0,.group-3{background:#032747!important;color:white}
  .group-1,.group-4{background:#d9eeff!important;color:#083356;text-shadow:none}
  .group-2,.group-5{background:#ffde9a!important;color:#572016;text-shadow:none}
  .board .answers{gap:.65em;font-size:.84em}
  .studio{background:#080508;min-height:0;min-width:0;position:relative;justify-content:center;overflow:hidden;
    isolation:isolate;flex-direction:column;text-align:center}
  .studio:before{content:"";position:absolute;z-index:-1;inset:-48% -45% 15%;border-radius:50%;
    border-bottom:3.1em solid #ffb000;box-shadow:inset 0 -.65em #fff7ea,0 .3em 1.4em #f883004f;
    background:radial-gradient(ellipse at bottom,#492029 0%,#08050b 61%)}
  .studio:after{content:"";position:absolute;z-index:-1;top:6%;width:92%;height:7%;
    background:repeating-linear-gradient(90deg,transparent 0 15.6%,#070209 15.6% 16.666%),linear-gradient(#033db0,#067bff);
    clip-path:polygon(0 0,50% 13%,100% 0,100% 87%,50% 100%,0 87%)}
  .turn{font-size:1.5em;max-width:90%;overflow-wrap:anywhere;line-height:1.05}
  time{font-size:4.15em;font-weight:800;font-variant-numeric:tabular-nums;line-height:1.05}
  time.last{color:#ff774b}
  .asset{position:absolute;inset:0;background:#060408;display:grid;place-items:center;grid-template:minmax(0,1fr) / minmax(0,1fr)}
  .asset>*{width:100%;height:100%}
  footer{flex-direction:column;justify-content:space-evenly;background:radial-gradient(ellipse at 55% 40%,#df5034,#9f1219 56%,#460612 105%);
    border-top:.35em solid #20090a;box-shadow:inset 0 1.1em 2em #27030cb0}
  .players{justify-content:space-evenly;width:100%;align-items:flex-start;flex-wrap:wrap;row-gap:.45em}
  .seat{min-width:0;flex:0 1 32%;flex-direction:column;gap:.45em}
  .seat strong{font-size:1.1em;overflow-wrap:anywhere;text-align:center;max-width:100%}
  .seat b{background:#52050c;font-size:1.45em;min-width:2.24em;color:white}
  .seat.active strong{color:#ffbc83}
  .seat.active b{box-shadow:0 0 .82em #ffb043,inset 0 .07em .12em #140009}
  .seconds:after{display:none}
  .many .players{font-size:.75em}
  .track{justify-content:space-evenly;width:95%;font-weight:800;font-style:italic;gap:.12em}
  .track>span{display:grid;place-items:center;width:1.72em;height:1.72em;border-radius:50%}
  .track>.current{color:#ffb182;background:linear-gradient(125deg,#ee4434,#750b0b);box-shadow:0 .1em .37em #380008}
  .track>span:nth-child(3n){transform:translateY(-.45em)}
  /* The 3-6-9 strip has its own row so fitting a long prompt never shrinks it. */
  .round-strip{display:flow-root;padding:0 4vw;background:#8b1920}
  .round-strip .sequence{margin:.65em auto}
  main.opening:not(.media){grid-template-rows:minmax(0,1fr) auto 36%}
  .opening:not(.media) section{padding-bottom:0}
  .opening:not(.media) .answers div{justify-content:center}
  .opening.live:not(.media) h1{font-size:2.33em;font-style:normal;transform:none;margin:.25em 0}
  main.opening.media{grid-template-rows:minmax(0,1fr) auto auto auto}
  .opening.media .round-strip{grid-row:3}
  .opening.media footer{grid-row:4}
  main.standings{grid-template-columns:1fr;grid-template-rows:64% 36%}
  .standings section{grid-row:auto;border:0;text-align:center}
  .standings .brand{text-align:left}
  .standings h1{font-style:italic;font-size:4.3em;transform:rotate(-5deg);margin:.35em 0}
  .standings .players{font-size:1.2em}
  .standings .track{font-size:1.45em}
  .standings .studio{display:none}
  .standings.recap h1{transform:none;font-style:normal;font-size:1.9em}
  .recap .answers{gap:.5em}
  .recap .answers div{justify-content:center}
  .standings .heading.winner{font-size:1.9em;font-weight:800;color:var(--gold)}
  .overview .heading{font-weight:800;letter-spacing:.18em;color:var(--gold)}
  .overview h1{transform:none;font-style:normal;margin:.18em 0}
  .duel{font-size:2em;line-height:1.15;overflow-wrap:anywhere}
  .duel span{color:var(--gold);font-size:.65em;margin:0 .6em}
  .seat .qualifier{color:var(--gold);font-size:.74em;letter-spacing:.12em;text-transform:uppercase}
  .overview .seat:not(.active){opacity:.7}
  .overview .players{align-items:flex-end}
  .overview .many .players{font-size:.82em}
  .splash{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#270609;z-index:1}
  .translated-title{position:absolute;inset:0;display:grid;place-items:center;z-index:1;
    background:radial-gradient(ellipse at 30% 75%,#c03918,#930000 55%,#5a0506);
    color:#fff5e3;text-align:center;text-transform:uppercase;font:bold italic min(10vw,16vh)/1.04 "Arial Narrow",sans-serif}
  .translated-title strong{transform:rotate(-5deg)}
  .exit{position:absolute;right:env(safe-area-inset-right,0px);top:env(safe-area-inset-top,0px);
    display:grid;place-items:center;width:44px;height:44px;padding:0;z-index:3;
    background:transparent;border:0;color:white;opacity:.5;touch-action:manipulation}
  .exit svg{width:17px;height:17px;filter:drop-shadow(0 1px 2px #000)}
  .exit:hover,.exit:focus-visible,.exit:active{opacity:1}
  .playback{display:none}
  main.media{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto auto}
  .media .studio{grid-row:1}
  .media .studio:before,.media .studio:after,.media .turn,.media time,.media header,
  .media .heading,.media .track,.media .unknown,.media.clip section,.media.gallery-photo section,
  .media section:before,.media section:after{display:none}
  .media section{grid-row:2;display:block;border:0;padding:.36em 2vw;text-align:center;background:#111729}
  .media h1{font-size:1.16em;margin:0;line-height:1.22}
  .media .answers{display:flex;justify-content:center;flex-wrap:wrap;gap:0 1.2em;font-size:.73em}
  .media .answers div{margin-top:.35em;gap:.45em;color:var(--gold)}
  .media .answers b{font-size:1em}
  .media footer{grid-row:3;flex-direction:row;padding:.35em 1vw;border-top:.12em solid #e95235;
    background:linear-gradient(110deg,#530b18,#941c22 50%,#530b18);box-shadow:none}
  .media .players{flex:1;min-width:0;align-items:stretch;flex-wrap:nowrap;gap:.5em}
  .media .seat{flex:1;flex-direction:row;justify-content:center;gap:.6em;border-radius:.42em;
    padding:.3em .4em;line-height:1.1}
  .media .seat strong{min-width:0}
  .media .seat b{display:flex;align-items:baseline;justify-content:center;line-height:1.53;gap:.12em;
    flex:none;font-size:1.14em;border-radius:.35em;background:#310915;box-shadow:none}
  .media .seat.active{background:#ffcf56;text-shadow:none}
  .media .seat.active strong{color:#361023}
  .media .seat.active strong:before{content:"▶ ";font-size:.76em}
  .media .seat.active b{background:#19243e}
  .duel-scores .seconds{display:flex;align-items:baseline;justify-content:center;line-height:1.53;gap:.12em}
  .duel-scores .seconds:after,.media .seconds:after{display:inline}
  .media.clip .playback{display:flex;position:relative;align-items:center;gap:1em;margin-left:1vw;
    padding:.25em .9em .35em;background:#12182a;border-radius:.38em;overflow:hidden;
    font-variant-numeric:tabular-nums;line-height:1.1}
  .playback span{display:grid;text-align:center;gap:.06em}
  .playback small{font-size:.6em;letter-spacing:.08em;text-transform:uppercase;color:#e3def0}
  .playback .remaining{color:var(--gold)}
  .playback:after{content:"";position:absolute;bottom:0;left:0;height:.13em;background:var(--gold);width:var(--played,0%)}
  @media(min-aspect-ratio:1/1){
    .media .many .seat{flex-direction:column;gap:.18em}
  }
  @media(max-aspect-ratio:1/1){
    main,main.board{grid-template-columns:1fr;grid-template-rows:53% 25% 22%;font-size:3vw}
    section,.board section{grid-row:auto;border:0;padding:2vh 6vw}
    .studio:before{border-bottom-width:1em}
    .standings h1{font-size:3em}
    .standings .players{font-size:1em}
    .standings .track{font-size:1em}
    .answers{gap:.6em}
    .seat{flex-basis:30%}
    .media footer{flex-direction:column;gap:.4em}
    .media .players{flex-wrap:wrap;gap:.3em;font-size:1em}
    .media .seat{flex-direction:column;gap:.25em}
    .media .many .seat{flex:1 1 30%}
    .media.clip .playback{margin:0;justify-content:center;width:100%;font-size:1.15em}
    .playback span{display:flex;align-items:center;gap:.5em}
  }
`;

// Preserve the original seat indices for scores and quizmaster actions.
function playerIndices(d, duel) {
  const seats = (d.names || []).map((_, i) => i);
  return duel ? seats.filter(i => d.finalists.includes(i)) : seats;
}

function canMarkAnswer(d) {
  return d.screen === "question" || (d.untimed && ["round", "scores"].includes(d.screen));
}

function inDuel(d) {
  return d.finalists?.length === 2 && !d.choose_finalists;
}

function roundSequence(d, t) {
  if (!d.bonus_questions) return "";
  const numbers = Array.from({length:Math.min(15, d.round_size)}, (_,i) => {
    const current = i+1 === d.round_position;
    const bonus = d.bonus_questions.includes(i+1);
    return `<span class="${bonus ? "bonus" : ""}${current ? " current" : ""}"${current ? ' aria-current="step"' : ""}>${i+1}</span>`;
  });
  return `<div class="sequence" aria-label="${t.bonusHint}">${numbers.join("")}</div>`;
}

function progress(d) {
  if (!d.total || d.index >= 15 || d.screen !== "question") return "";
  const count = Math.min(d.total, 15);
  return Array.from({length:count}, (_,i) => `<span class="${i === d.index ? "current" : ""}">${i+1}</span>`).join("");
}

function questionNumber(d, t) {
  return d.index < 15 ? ` · ${t.question} ${d.index+1} / ${Math.min(d.total,15)}` : "";
}

class TV extends QuizCard {
  setEmbedded(embedded) {
    this.toggleAttribute("embedded",embedded);
    const toggle = this.shadowRoot.querySelector(".exit");
    toggle.title = embedded ? this.labels.expand : this.labels.exit;
    toggle.setAttribute("aria-label",toggle.title);
    toggle.querySelector("path").setAttribute("d", embedded
      ? "M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"
      : "M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5");
  }

  render() {
    const t = this.labels;
    const root = this.shadowRoot;
    if (!root.querySelector("main")) {
      root.innerHTML = `<style>${shared}${stageCSS}</style><main>
        <section><header>${mark(t)}<div class="status"></div></header><article></article></section>
        <div class="studio"><div class="turn"></div><time></time><div class="asset"></div></div>
        <div class="round-strip" hidden></div>
        <footer><div class="players"></div><div class="track"></div>
          <div class="playback" aria-label="${t.videoTime}">
            <span><small>${t.remaining}</small><b class="remaining"></b></span>
            <span><small>${t.duration}</small><b class="duration"></b></span>
          </div></footer>
        <img hidden class="splash" alt="${t.title}">
        <div hidden class="translated-title"><strong>${t.first}<br>${t.last}</strong></div>
        <button type="button" class="exit" ${isCastReceiver ? "hidden" : ""}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path/></svg>
        </button></main>`;
      const splash = root.querySelector(".splash");
      splash.onerror = () => { splash.hidden = true; };
      if (this.lang === "nl") splash.src = assetUrl("/slimste_mens/title.png");
      this.setEmbedded(this.hasAttribute("embedded"));
      root.querySelector(".exit").onclick = () => {
        const embedded = !this.hasAttribute("embedded");
        if (embedded && document.fullscreenElement) document.exitFullscreen().catch(() => {});
        this.setEmbedded(embedded);
      };
      root.querySelector("main").ondblclick = event => {
        if (event.target.closest(".exit")) return;
        this.setEmbedded(false);
        if (!document.fullscreenElement) this.requestFullscreen?.().catch(() => {});
      };
      if (window.ResizeObserver) {
        this.resize = new ResizeObserver(() => this.fit());
        this.resize.observe(root.querySelector("section"));
      }
    }
    const d = this.data;
    const live = d.screen === "question";
    const final = d.screen === "final";
    const overview = d.screen === "round";
    const review = d.screen === "review";
    const recap = d.screen === "final_review";
    const duel = d.finalists?.length === 2;
    const matchup = overview && duel;
    const contenders = d.finalists || (d.scores || []).map((_, i) => i);
    const best = Math.max(...contenders.map(i => d.scores[i]));
    const winners = d.names?.filter((_, i) => contenders.includes(i) && d.scores[i] === best) || [];
    const banner = d.screen === "title" ? t.titleScreen : overview ? t.round + " " + d.round
      : recap ? t.lastQuestion : live ? d.category : final ? (winners.length > 1 ? t.tie : d.finalists ? t.champion : t.winner) : t.scores;
    const title = live && d.memory ? "" : live || review || recap ? d.prompt : final ? winners.join(" & ")
      : overview || d.screen === "scores" ? d.category : d.title || t.waiting;
    const splash = root.querySelector(".splash");
    root.querySelector(".translated-title").hidden = this.lang === "nl" || d.screen !== "title";
    splash.hidden = this.lang !== "nl" || d.screen !== "title" || (splash.complete && !splash.naturalWidth);
    root.querySelector("main").className = recap ? "standings recap" : overview ? "standings overview" : !live && !review ? "standings"
      : d.memory ? "memory" : d.clues?.length ? "board" : "";
    root.querySelector(".status").textContent = d.total && !overview ? `${t.round} ${d.round}${live ? questionNumber(d, t) : ""}` : "";
    this.updateMedia(root.querySelector(".asset"));
    const showMedia = (live || review) && !root.querySelector(".asset").hidden;
    const galleryPhoto = live && d.gallery && d.kind === "image";
    root.querySelector("main").classList.toggle("gallery-photo", !!galleryPhoto);
    const playing = showMedia && d.kind === "video";
    const strip = root.querySelector(".round-strip");
    strip.innerHTML = roundSequence(d, t);
    strip.hidden = !d.bonus_questions;
    if (d.bonus_questions) {
      const main = root.querySelector("main");
      main.classList.add("opening");
      main.classList.add(live ? "live" : "overview");
      if (!showMedia) main.classList.add("standings");
    }
    root.querySelector("main").classList.toggle("media", showMedia);
    root.querySelector("main").classList.toggle("clip", playing);
    root.querySelector(".turn").textContent = d.names?.[d.active] || "";
    root.querySelector("article").innerHTML = playing || galleryPhoto ? "" : `<div class="heading${final && duel ? " winner" : ""}">${escapeHTML(banner)}</div>
      <h1>${escapeHTML(title)}</h1>${matchup ? `<div class="duel">${contenders.map(i => escapeHTML(d.names[i])).join(`<span>${t.versus}</span>`)}</div>` : ""}${live ? `${clues(d)}
      <div class="answers">${d.answers.map(a => a.owner != null && a.text
        ? `<div><b class="group-${a.owner < 0 ? "free" : d.clues?.length ? d.answers.indexOf(a) : "plain"}">${a.owner < 0 ? "–" : Math.ceil(a.change ?? d.points)}</b><span>${escapeHTML(a.text)}</span></div>`
        : `<div class="unknown"><b></b><span></span></div>`).join("")}</div>` : ""}`;
    if (recap) root.querySelector("article").insertAdjacentHTML("beforeend",
      `<div class="answers">${d.answers.map(a => `<div><span>${escapeHTML(a.text)}</span></div>`).join("")}</div>`);
    const footer = root.querySelector("footer");
    footer.className = duel ? "duel-scores" : d.names?.length > 3 ? "many" : "";
    root.querySelector(".players").innerHTML = playerIndices(d, duel).map(i => `
      <div class="seat ${(final ? contenders.includes(i) && d.scores[i] === best : matchup ? contenders.includes(i) : !review && i === d.active) ? "active" : ""}">
      ${matchup && contenders.includes(i) ? `<span class="qualifier">${t.finalist}</span>` : ""}
      <strong>${escapeHTML(d.names[i])}</strong><b class="${d.timed ? "seconds" : ""}">${d.scores[i]}</b></div>`).join("");
    const track = root.querySelector(".track");
    track.innerHTML = d.bonus_questions ? "" : progress(d);
    track.hidden = !track.childElementCount;
    track.style.fontSize = d.total > 10 && live ? ".73em" : "";
    this.fit();
  }

  fit() {
    const section = this.shadowRoot.querySelector("section");
    if (!section) return;
    const article = section.querySelector("article");
    article.style.fontSize = "";
    if (section.closest("main.media")) return;
    const style = getComputedStyle(section);
    const available = section.clientHeight - section.querySelector("header").offsetHeight
      - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - parseFloat(style.rowGap);
    if (available <= 0) return;
    let size = 100;
    while ((article.scrollHeight > available || article.scrollWidth > article.clientWidth) && size > 35) {
      size -= 5;
      article.style.fontSize = size + "%";
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeAttribute("embedded");
    this.resize?.disconnect();
    this.shadowRoot.replaceChildren();
  }
}


const deskCSS = `
  :host{background:#12101b;min-height:100vh;--panel:#211f30;--muted:#c0bbcf}
  main{max-width:1220px;margin:auto;padding:24px}
  header,.row,nav,.player,.answer,.transport{display:flex;align-items:center;gap:10px}
  header{justify-content:space-between;margin-bottom:26px;flex-wrap:wrap}
  nav,.transport{flex-wrap:wrap}
  .row{justify-content:space-between}
  h1{font-size:clamp(23px,2.1vw,33px);line-height:1.23;letter-spacing:-.03em;margin:16px 0 22px;overflow-wrap:anywhere}
  h2{font-size:1.13em;margin:0}
  .eyebrow{color:var(--gold)}
  .winner{font-size:1.5em;color:var(--gold);font-weight:800}
  button,select,input,a{border-radius:10px;padding:10px 14px;background:#353247;
    border:1px solid #ffffff16;font-weight:600;min-height:44px;text-decoration:none;color:inherit}
  button:hover,a:hover{background:#48445e}
  button:disabled{opacity:.42;cursor:default}
  button.primary{background:#d52236}
  button.primary:hover{background:#ec3346}
  button.gold{background:var(--gold);color:#28132c}
  input,select{background:#15121f;width:100%;margin:7px 0 14px}
  .layout{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(340px,1fr);gap:18px;align-items:start}
  section,dialog{background:var(--panel);border:1px solid #ffffff12;border-radius:20px;padding:22px}
  .turn-controls:not([hidden])+.roster{margin-top:16px}
  .turn-controls{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);gap:10px;align-items:center}
  .turn-controls .eyebrow{overflow-wrap:anywhere;grid-column:1/-1}
  .turn-controls time{line-height:1.1}
  .clock-buttons{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  .clock-buttons button{flex:1}
  .turn-controls button{overflow-wrap:anywhere;min-height:50px}
  .turn-controls>button{grid-column:1/-1}
  small,.note{color:var(--muted)}
  small{display:block;font-size:.86em;margin-top:6px}
  .badge{background:#393449;border-radius:30px;font-weight:700;font-size:.83em;padding:6px 12px}
  .on{background:#8c2033}
  .asset{height:clamp(140px,26vh,300px);margin-bottom:20px}
  .tv-controls{flex-wrap:wrap;background:#15121f;border-radius:12px;padding:12px;margin-bottom:12px}
  .tv-controls .transport{margin:0;gap:8px}
  .tv-controls b{display:block;font-size:1.2em;font-variant-numeric:tabular-nums}
  .tv-seek{width:100%;font-variant-numeric:tabular-nums}
  .tv-seek input{flex:1;min-width:0;margin:0;padding:0;accent-color:var(--gold);cursor:pointer;height:32px}
  .tv-seek output{color:var(--gold)}
  .tv-audio{width:100%;border-top:1px solid #ffffff20;padding-top:10px}
  .tv-audio label{display:flex;align-items:center;gap:10px;flex:1;min-width:145px}
  .tv-audio input{flex:1;min-width:60px;margin:0;padding:0;accent-color:var(--gold);cursor:pointer}
  .tv-audio output{font-variant-numeric:tabular-nums;min-width:4ch;text-align:right}
  .media-button{display:grid;place-items:center;min-width:48px;min-height:48px;padding:8px}
  .media-button svg{width:24px;height:24px;pointer-events:none}
  .media-button[aria-pressed="false"] .silent,.media-button[aria-pressed="true"] .sound{display:none}
  .asset>*{height:100%;width:100%;border-radius:10px;background:#100e18}
  .answer,.player{margin-top:12px;padding:9px 10px 9px 15px;border-radius:13px;
    background:#171421;border:1px solid #ffffff0f}
  .answer div,.player div{flex:1;overflow-wrap:anywhere}
  .answer.done{background:#233b36}
  .player{padding:9px;gap:6px}
  .player.active{border-color:var(--gold);background:#352833}
  .player button{padding:7px 11px}
  .player button:first-child{flex:1;overflow-wrap:anywhere;text-align:left;background:none;border:0}
  .player b{font-size:1.45em;color:var(--gold);margin-right:8px}
  .transport{margin-top:20px}
  .transport .primary{flex:1}
  .final-choice{margin:0 0 16px;padding:14px;background:#15121f;border-radius:12px}
  .final-choice .transport{margin-top:10px}
  .final-choice select{margin-bottom:0}
  .player.finalist{border-color:var(--gold)}
  .player.finalist button:first-child{color:var(--gold);opacity:1}
  .solutions{margin:0 0 15px}
  time{font-weight:bold;font-variant-numeric:tabular-nums;font-size:2.6em;color:var(--gold)}
  time.last{color:#ff7373}
  .error{margin:12px 0;white-space:pre-line}
  #issues{display:grid;grid-template-columns:1fr auto auto;align-items:start;gap:12px;white-space:normal}
  #issues span{white-space:pre-line;overflow-wrap:anywhere;align-self:center}
  #issues [data-action="dismiss-issues"]{font-size:24px;padding:0;width:44px}
  @media(max-width:600px){
    #issues{grid-template-columns:1fr auto}
    #issues [data-action="dismiss-issues"]{grid-area:1/2}
    #issues [data-action="reload"]{justify-self:start}
  }
  dialog{width:min(94vw,480px);color:inherit}
  dialog.editor{width:min(94vw,760px);max-height:90vh}
  .editor fieldset{min-width:0;margin:16px 0;padding:16px;border:1px solid #ffffff36;border-radius:14px}
  .editor legend{color:var(--gold);font-weight:bold;padding:0 6px}
  .editor .entry{border-top:1px solid #ffffff29;margin:8px 0 16px}
  .editor .row{flex-wrap:wrap;margin-bottom:10px}
  .editor .row label{min-width:125px;flex:1}
  .editor .answer-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr));gap:0 12px}
  .editor .clue-set{background:#ffffff08;border-radius:12px;padding:12px;margin-bottom:12px}
  .editor .preset .entry{padding-top:10px}
  .editor .preset .row strong{color:var(--gold)}
  .editor .preset .entry input{margin-bottom:8px}
  .editor .rounds.timed .preset .scoring{display:none}
  .editor textarea{display:block;width:100%;margin:7px 0 14px;padding:12px;border:1px solid #ffffff29;
    background:#15121f;color:inherit;font:inherit;border-radius:10px;resize:vertical}
  .editor [data-action^="remove"]{font-size:.85em;padding:6px 10px}
  .editor fieldset:only-child [data-action="remove-round"],.entry:only-child [data-action="remove-question"]{display:none}
  dialog::backdrop{background:#080511cc}
  dialog h2{margin-bottom:16px}
  .overview{border:1px solid #ffffff24;border-radius:12px;background:#15121f}
  .overview summary{cursor:pointer;padding:12px 14px;font-weight:600;color:var(--gold)}
  .overview-list{max-height:34vh;overflow:auto;overscroll-behavior:contain;overflow-wrap:anywhere;padding:0 12px 10px}
  .overview-list h3{margin:0;padding:9px 0;position:sticky;top:0;background:#15121f;color:var(--gold);font-size:.94em}
  .overview-list ol{padding-left:2.5em;margin:0}
  .overview-list li{padding:7px 0;border-top:1px solid #ffffff14}
  .overview-list li::marker{color:var(--muted);font-variant-numeric:tabular-nums}
  .overview-list small{display:inline-block;margin:0 6px 0 0;padding:2px 6px;background:#353247;border-radius:5px}
  nav .lit{border-color:var(--gold);color:var(--gold)}
  .light-players{display:flex;flex-wrap:wrap;gap:6px 15px;margin-top:12px}
  .light-players span:before{content:"";display:inline-block;width:.8em;height:.8em;margin-right:.4em;
    background:var(--light);border-radius:50%;box-shadow:0 0 8px var(--light)}
  .light-list{max-height:36vh;overflow:auto;margin:12px 0}
  .light-list label{display:flex;align-items:center;gap:12px;cursor:pointer;padding:10px;border-radius:10px;overflow-wrap:anywhere}
  .light-list label:hover{background:#ffffff0b}
  .light-list label:has(:checked){background:#ffcf5617;color:var(--gold)}
  .light-list input{width:20px;height:20px;min-height:0;flex:none;margin:0;accent-color:var(--gold)}
  .light-list small{margin:2px 0 0}
  .light-list label[hidden]{display:none}
  .light-list + small{line-height:1.5;margin:10px 0}
  dialog .cast-help{padding:0;border:0;background:none;color:var(--gold);text-decoration:underline}
  .cast-row{display:grid;grid-template-columns:1fr 54px 54px;gap:10px;align-items:center;margin-bottom:10px}
  .cast-row [data-action="turn_on"]{color:#86e6ad}
  .cast-row [data-action="turn_off"]{color:#ff8585}
  .cast-row button:disabled{cursor:not-allowed;opacity:.32}
  .cast-state{display:block;color:var(--muted);font-size:.9em;font-weight:600;margin-top:3px}
  .cast-state::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:7px;background:currentColor}
  .cast-state.enabled{color:#86e6ad}
  dialog .open-tv{display:inline-flex;align-items:center}
  dialog .row{margin-top:12px}
  @media(max-width:850px){
    .layout{grid-template-columns:100%;gap:12px}
    main{padding:14px}section{padding:15px}
    aside{display:contents}
    .turn-controls:not([hidden])+.roster{margin-top:0}
    .turn-controls{order:-1;gap:6px 10px;padding:10px 12px}
    .turn-controls.live{position:sticky;top:0;z-index:2;box-shadow:0 6px 14px #0005}
    .turn-controls .eyebrow{grid-column:1/2;font-size:.85em;letter-spacing:.04em}
    .turn-controls time{text-align:right;font-size:2em}
    .clock-buttons{grid-column:1/-1}
    .turn-controls:has(>[data-action="pass"]) .clock-buttons{grid-column:1/2}
    .turn-controls>[data-action="pass"]{grid-column:2;align-self:stretch;font-size:1.1em}
    .turn-controls button{padding:8px}
  }
  @media(max-width:500px){
    :host{font-size:14px}button,a{padding:9px}
    .answer{flex-wrap:wrap}.answer div{flex-basis:100%}
    nav{gap:6px}.row{flex-wrap:wrap}
  }
`;

const button = (action, text, value = "", style = "", disabled = false) =>
  `<button type="button" class="${style}" data-action="${action}" data-value="${value}"
    ${disabled ? "disabled" : ""}>${escapeHTML(text)}</button>`;

const mediaIcons = {
  turn_on:'<path d="M12 3v9M6.5 6a9 9 0 1 0 11 0" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  turn_off:'<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.4"/>',
  start_cast:'<path d="M6 3.5v17L20 12z"/>',
  stop_cast:'<rect x="4" y="4" width="16" height="16" rx="2"/>',
  video_pause:'<rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/>',
  video_resume:'<path d="M6 3.5v17L20 12z"/>',
  video_skip:'<path d="M4 4v16l12-8z"/><rect x="17" y="4" width="3" height="16" rx="1"/>',
  video_mute:'<path d="M2 9h4l6-5v16l-6-5H2z"/><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
    '<path class="sound" d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/><path class="silent" d="m16 9 6 6m0-6-6 6"/></g>',
  replay:'<path fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" d="M4 4v6h6M4 10a8.5 8.5 0 1 1 .6 6"/>'
};

const mediaButton = (action, label, style = "", disabled = false) =>
  `<button ${action === "start_cast" ? 'type="submit"' : `type="button" data-action="${action}"`} class="media-button ${style}" data-value=""
    aria-label="${escapeHTML(label)}" title="${escapeHTML(label)}" ${disabled ? "disabled" : ""}>
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${mediaIcons[action]}</svg></button>`;

// The game engine recognizes these localized round names. Defaults follow Quizavond.
const roundTypes = t => ({
  custom:{name:t.freeRound},
  "3-6-9":{name:"3-6-9", count:15, answers:1, points:10, max:15},
  open:{name:t.openRound, count:3, answers:4, points:20},
  puzzle:{name:t.puzzleRound, count:3, answers:3, points:30},
  gallery:{name:t.galleryRound, count:30, answers:1, points:15, step:10},
  memory:{name:t.memoryRound, count:3, answers:5, points:10},
  final:{name:t.finalRound, count:10, answers:5, points:20}
});

function answerFields(t, type, count) {
  if (!count) return `<label>${t.answers} · ${t.answerHint}<textarea name="answers" rows="3" required></textarea></label>`;
  const fields = Array.from({length:count}, (_,i) => {
    const answer = `<label>${t.oneAnswer} ${i+1}<input required name="answer" maxlength="65" pattern=".*[^ ].*"></label>`;
    if (type !== "puzzle") return answer;
    return `<div class="clue-set">${answer}<small>${t.fourClues}</small><div class="answer-grid">
      ${[1,2,3,4].map(n => `<input aria-label="${t.fourClues} · ${i+1}.${n}" name="clue" required maxlength="36" pattern=".*[^ ].*">`).join("")}
    </div></div>`;
  });
  return type === "puzzle" ? fields.join("") : `<div class="answer-grid">${fields.join("")}</div>`;
}

function questionFields(t, type="custom") {
  const preset = roundTypes(t)[type];
  const photo = type === "gallery";
  const images = ".jpg,.jpeg,.png,.gif,.webp,.bmp,.apng,.avif";
  const videos = ".mp4,.webm,.mov,.m4v,.mkv,.avi,.wmv,.flv,.3gp,.mpg,.mpeg,.ts,.m2ts";
  return `<div class="entry">
  <div class="row"><strong></strong>${type === "custom" ? button("remove-question",t.deleteItem) : ""}</div>
  <label>${t.question}<input name="prompt" required maxlength="220" pattern=".*[^ ].*" value="${photo || type === "puzzle" ? preset.name : ""}"></label>
  ${answerFields(t,type,preset.answers)}
  ${type === "puzzle" ? "" : `<label>${photo ? t.galleryPhoto : t.mediaFile}<input type="file" name="media"
    ${photo ? "required" : ""} accept="${photo ? images : images+","+videos}"></label>`}
  <div class="row scoring"><label>${t.reward}<input name="points" required type="number" min="1" max="999" value="${preset.points || 10}"></label>
  <label>${t.questionTime}<input name="seconds" required type="number" min="1" max="599" value="30"></label></div>
</div>`;
}

const roundFields = t => `<fieldset><legend></legend>
  <label>${t.roundType}<select name="roundType">${Object.entries(roundTypes(t)).map(([key,p]) =>
    `<option value="${key}">${p.name}</option>`).join("")}</select></label>
  <div class="round-body" data-type="custom">
    <label>${t.round}<input name="category" required maxlength="40" pattern=".*[^ ].*"></label>
    <div class="entries">${questionFields(t)}</div>
    ${button("add-question",t.addQuestion)}
  </div>
  <div class="row">${button("remove-round",t.deleteItem+" · "+t.round)}</div>
</fieldset>`;

function updateRound(round, t) {
  const type = round.querySelector('[name="roundType"]').value;
  const preset = roundTypes(t)[type];
  const current = round.querySelector(".round-body");
  // Keep inactive drafts detached so even file selections survive switching types.
  if (!round.drafts) round.drafts = new Map();
  round.drafts.set(current.dataset.type,current);
  let body = round.drafts.get(type);
  if (!body) {
    body = document.createElement("div");
    body.className = "round-body preset";
    body.dataset.type = type;
    const step = preset.step || 1;
    body.innerHTML = `<input type="hidden" name="category" value="${preset.name}">
      <div class="row"><label>${t.questionCount}<select name="questionCount">
      ${Array.from({length:(preset.max || 100)/step},(_,i) => (i+1)*step).map(n =>
        `<option ${n === preset.count ? "selected" : ""}>${n}</option>`).join("")}
      </select></label><span>${t.perQuestion} · ${preset.answers}</span></div>
      <div class="entries"></div>`;
    body.spare = [];
  }
  if (current !== body) current.replaceWith(body);
  if (type === "custom") return;
  const entries = body.querySelector(".entries");
  const count = Number(body.querySelector("select").value);
  while (entries.childElementCount > count) {
    body.spare.push(entries.lastElementChild);
    entries.lastElementChild.remove();
  }
  while (entries.childElementCount < count) {
    if (body.spare.length) entries.append(body.spare.pop());
    else entries.insertAdjacentHTML("beforeend",questionFields(t,type));
  }
}

function numberEditor(form, t) {
  const rounds = form.querySelectorAll("fieldset");
  form.querySelector('[data-action="add-round"]').disabled = rounds.length >= 50;
  rounds.forEach((round,i) => {
    round.querySelector("legend").textContent = t.round + " " + (i+1);
    const entries = round.querySelectorAll(".entry");
    const add = round.querySelector('[data-action="add-question"]');
    if (add) add.disabled = entries.length >= 100;
    entries.forEach((entry,j) => entry.querySelector("strong").textContent = t.question + " " + (j+1));
  });
}

function packUpload(form, t, language) {
  const files = [];
  let index = 0;
  const rounds = [...form.querySelectorAll("fieldset")].map(round => ({
    name:round.querySelector('[name="category"]').value.trim(),
    questions:[...round.querySelectorAll(".entry")].map(entry => {
      index++;
      const field = name => entry.querySelector(`[name="${name}"]`);
      const answers = field("answers") ? field("answers").value.split("\n").map(a => a.trim()).filter(Boolean)
        : [...entry.querySelectorAll('[name="answer"]')].map(input => input.value.trim());
      if (!answers.length || answers.length > 6 || answers.some(a => [...a].length > 65)) {
        (field("answers") || field("answer")).focus();
        throw new Error(t.answerHint);
      }
      const q = {prompt:field("prompt").value.trim(), answers,
        seconds:Number(field("seconds").value), points:Number(field("points").value)};
      if (field("clue")) {
        const clues = [...entry.querySelectorAll('[name="clue"]')].map((input,i) =>
          ({text:input.value.trim(), group:1+Math.floor(i/4)}));
        for (let i=clues.length-1;i>0;i--) {
          const j = Math.floor(Math.random()*(i+1));
          [clues[i],clues[j]] = [clues[j],clues[i]];
        }
        q.clues = clues.map(c => c.text);
        q.groups = clues.map(c => c.group);
      }
      const file = field("media")?.files[0];
      if (file) {
        q.media = true;
        files.push([String(index), file]);
      }
      return q;
    })
  }));
  const body = new FormData();
  body.append("game", JSON.stringify({title:form.elements.packTitle.value.trim(), language,
    start_seconds:Number(form.elements.initialTime.value), rounds}));
  for (const [id,file] of files) body.append(id,file);
  return body;
}

class Host extends QuizCard {
  async savePack() {
    const t = this.labels;
    const dialog = this.shadowRoot.querySelector("dialog");
    const form = dialog.querySelector("form");
    if (form.inert) return;
    const error = form.querySelector('[role="alert"]');
    const submit = form.querySelector('[type="submit"]');
    error.hidden = true;
    try {
      const body = packUpload(form, t, language(this.ha));
      form.inert = true;
      dialog.oncancel = event => event.preventDefault();
      submit.textContent = t.savingPack;
      const response = await this.ha.fetchWithAuth("/api/slimste_mens/games", {method:"POST", body});
      if (!response.ok) throw new Error(response.status === 413 ? t.tooLarge : t.saveFailed);
      const {key,title} = await response.json();
      this.data.sets[key] = title;
      (this.data.set_languages ??= {})[key] = language(this.ha);
      (this.data.set_variants ??= {})[key] = {[language(this.ha)]:title};
      this.clickAction({dataset:{action:"setup", value:key}});
      form.elements.names.value = this.draftNames;
      form.elements.names.focus();
    } catch (e) {
      error.textContent = e.message || t.saveFailed;
      error.hidden = false;
      error.scrollIntoView({block:"nearest"});
    } finally {
      form.inert = false;
      dialog.oncancel = null;
      submit.textContent = t.savePack;
    }
  }
  finalistControls(d) {
    const t = this.labels;
    if (!d.choose_finalists) return "";
    const options = [];
    d.names.forEach((name, i) => {
      for (let j=i+1; j<d.names.length; j++) {
        if (d.scores[i] <= 0 || d.scores[j] <= 0) continue;
        const selected = d.finalists.includes(i) && d.finalists.includes(j);
        options.push(`<option value="${i},${j}" ${selected ? "selected" : ""}>${escapeHTML(name)} ${t.versus} ${escapeHTML(d.names[j])}</option>`);
      }
    });
    return `<div class="final-choice"><h2>${t.choose}</h2>
      <div class="transport">
        ${button("finalists",t.bottom,"bottom",d.final_mode === "bottom" ? "gold" : "")}
        ${button("finalists",t.top,"top",d.final_mode === "top" ? "gold" : "")}
      </div>
      ${options.length ? `<label><small>${t.pair}</small><select id="final-pair">${options.join("")}</select></label>`
        : `<small>${t.needTwo}</small>`}
    </div>`;
  }

  syncPreview() {
    const video = this.shadowRoot.querySelector(".asset video");
    if (!video) return;
    const d = this.data;
    video.muted = true;
    if (!d.video_live && !video.controls) video.pause();
    video.controls = !d.video_live;
    if (!d.video_live) return;
    const sample = d.playback;
    const playing = sample?.playing && !d.video_paused;
    if (!playing) video.pause();
    if (d.video_paused && sample?.playing) return;
    if (!Number.isFinite(sample?.position_ms) || !video.readyState) return;
    // Account for local loading time without depending on synchronized device clocks.
    const elapsed = playing ? (performance.now() - this.sampleTime) / 1000 : 0;
    const target = Math.min(video.duration, sample.position_ms / 1000 + elapsed);
    if (!video.seeking && Math.abs(video.currentTime - target) > (playing ? 0.3 : 0.05)) {
      video.currentTime = target;
    }
    if (playing && video.paused && target < video.duration) video.play().catch(() => {});
  }

  showPlayback() {
    const t = this.labels;
    const sample = this.data.playback;
    if (sample?.position_ms !== this.lastSample?.position_ms || sample?.playing !== this.lastSample?.playing) {
      this.sampleTime = performance.now();
    }
    this.lastSample = sample;
    this.syncPreview();
    const output = this.shadowRoot.querySelector("#tv-remaining");
    if (!output) return;
    output.textContent = sample ? videoTime(sample.remaining) + t.left : t.waitTV;
    const seek = this.shadowRoot.querySelector(".tv-seek input");
    if (sample?.duration_ms && !seek.matches(":active")) {
      seek.disabled = false;
      seek.max = sample.duration_ms;
      seek.value = sample.position_ms;
      seek.nextElementSibling.textContent = videoTime(sample.duration_ms / 1000);
      this.showSeekTime(seek);
    }
    const mute = this.shadowRoot.querySelector('[data-action="video_mute"]');
    const muted = sample?.muted ?? this.data.video_muted;
    mute.dataset.value = muted ? "0" : "1";
    mute.title = muted ? t.unmute : t.mute;
    mute.setAttribute("aria-label", mute.title);
    mute.setAttribute("aria-pressed", String(!!muted));
  }

  showSeekTime(seek) {
    const t = this.labels;
    const elapsed = videoTime(Math.floor(seek.valueAsNumber / 1000));
    seek.previousElementSibling.textContent = elapsed;
    seek.setAttribute("aria-valuetext", elapsed + t.of + seek.nextElementSibling.textContent);
  }

  get castStorageKey() {
    return "slimste_mens.lastCast." + (this.ha.user?.id || "default");
  }

  rememberCast(id) {
    try { localStorage.setItem(this.castStorageKey, id); }
    catch { /* Storage may be disabled. Casting still works. */ }
  }

  hostMode = true;

  render() {
    const t = this.labels;
    const root = this.shadowRoot;
    if (!root.querySelector("main")) {
      root.innerHTML = `<style>${shared}${deskCSS}</style><main>
        <header>${mark(t)}<nav>
        ${button("lights", t.lights)}${button("cast", t.cast)}${button("setup", t.newGame, "", "primary")}</nav></header>
        <div role="alert" class="error" hidden></div>
        <div id="cast-status" role="status" hidden></div>
        <div id="issues" class="error" hidden>
          <span role="status"></span>${button("reload", t.reload)}
          <button type="button" data-action="dismiss-issues" aria-label="${t.closePanel}" title="${t.closePanel}">×</button>
        </div>
        <div class="layout"><section><div id="question"></div><div class="tv-controls row" hidden></div><div class="asset"></div>
        <div id="answers"></div></section><aside></aside></div>
        <dialog><form></form></dialog></main>`;
      root.querySelector("main").onclick = e => {
        const target = e.target.closest("[data-action]");
        if (target) this.clickAction(target);
      };
      root.querySelector("form").onsubmit = e => {
        e.preventDefault();
        this.submit(new FormData(e.target));
      };
    }
    const d = this.data;
    const live = d.screen === "question";
    const final = d.screen === "final";
    const issues = root.querySelector("#issues");
    const lightButton = root.querySelector('[data-action="lights"]');
    lightButton.textContent = d.lights?.length ? t.lights + " · " + d.lights.length : t.lights;
    lightButton.classList.toggle("lit", !!d.lights?.length);
    if (this.dismissedIssues !== JSON.stringify(d.errors)) this.dismissedIssues = null;
    issues.hidden = !d.errors.length || !!this.dismissedIssues;
    const warning = issues.querySelector("span");
    const message = d.errors.map(error => this.message(error)).join("\n");
    if (warning.textContent !== message) warning.textContent = message;
    root.querySelector(".layout").hidden = !d.total;
    if (!d.total) return;
    const opening = d.screen === "title";
    this.updateMedia(root.querySelector(".asset"));
    const controls = root.querySelector(".tv-controls");
    const canReplay = d.kind === "video" && (live || d.video_seen);
    controls.hidden = !canReplay;
    controls.innerHTML = d.video_live ? `
      <div><span class="eyebrow">${t.onTV}${d.video_paused ? t.paused : ""}</span>
        <b id="tv-remaining"></b></div>
      <div class="transport">
        ${d.video_paused ? mediaButton("video_resume",t.resume,"gold") : mediaButton("video_pause",t.pauseVideo,"gold")}
        ${mediaButton("video_skip",t.skip)}
        ${mediaButton("replay",t.replay)}
      </div>
      <label class="tv-seek row"><output>00:00</output>
        <input type="range" min="0" step="1" value="0" disabled aria-label="${t.position}">
        <span>--:--</span></label>
      <div class="tv-audio row">
        <label>Volume <input type="range" min="0" max="100" value="${d.video_volume ?? 100}" aria-label="${t.volume}">
          <output>${d.video_volume ?? 100}%</output></label>
        ${mediaButton("video_mute",t.mute)}
      </div>` : canReplay ? button("replay", t.replay) : "";
    if (d.video_live) {
      const seek = controls.querySelector(".tv-seek input");
      seek.oninput = () => this.showSeekTime(seek);
      seek.onchange = () => this.send("video_seek", {value:seek.valueAsNumber});
      const slider = controls.querySelector(".tv-audio input");
      slider.oninput = () => { controls.querySelector(".tv-audio output").textContent = slider.value + "%"; };
      slider.onchange = () => this.send("video_volume", {value:slider.valueAsNumber});
    }
    this.showPlayback();
    if (opening) {
      root.querySelector("#question").innerHTML = `<div class="eyebrow">${t.showTitle}</div>
        <h1>${escapeHTML(d.title)}</h1>`;
      root.querySelector("#answers").innerHTML = "";
      root.querySelector("aside").innerHTML = `<section>${d.choose_finalists
        ? button("screen",t.chooseFinalists,"round","primary")
        : `<h2>${t.chooseFirst}</h2>${d.names.map((name,i) =>
          `<div class="player">${button("active",name,i)}<b class="${d.timed ? "seconds" : ""}">${d.scores[i]}</b></div>`).join("")}`}</section>`;
      return;
    }
    if (d.screen === "review") {
      root.querySelector("#question").innerHTML = `<div class="eyebrow">${t.galleryReview}</div>
        <h1>${escapeHTML(d.prompt)}</h1>`;
      root.querySelector("#answers").innerHTML = `<div class="transport">
        ${button("review",t.previousPhoto,d.review_index-1,"",d.review_index===0)}
        ${button("review",t.nextPhoto,d.review_index+1,"",d.review_index===9)}
        ${button("screen",t.closeReview,"scores","primary")}</div>`;
      root.querySelector("aside").innerHTML = `<section><h2>${t.solutions}</h2>
        <small>${t.pausedScores}</small>
        <div class="transport">${d.index+1 < d.total ? button("move",t.next,d.index+1)
          : button("screen",t.finalScore,"final")}</div></section>`;
      return;
    }
    const duel = inDuel(d);
    const ended = duel && (d.finished || final);
    if (d.screen === "final_review") {
      root.querySelector("#question").innerHTML = `<div class="eyebrow">${t.finalQuestion}</div><h1>${escapeHTML(d.prompt)}</h1>`;
      root.querySelector("#answers").innerHTML = d.answers.map(a =>
        `<div class="answer"><strong>${escapeHTML(a.text)}</strong></div>`).join("");
      root.querySelector("aside").innerHTML = `<section>${button("screen",t.back,"winner","primary")}
        ${playerIndices(d, duel).map(i => `<div class="player">${escapeHTML(d.names[i])}<b class="seconds">${d.scores[i]}</b></div>`).join("")}</section>`;
      return;
    }
    const winner = duel && d.finished ? d.finalists.find(i => d.scores[i] > 0) : null;
    root.querySelector("#question").innerHTML = winner != null ? `
      <div role="status"><div class="winner">${t.champion}</div>
      <h1>${escapeHTML(d.names[winner])}</h1></div>` : `
      <div class="row"><span class="eyebrow">${escapeHTML(d.category)}${questionNumber(d, t)}</span>
      <span class="badge ${live ? "on" : ""}">${live ? t.live : final ? t.finalTV : d.screen === "round" ? t.roundTV : t.preview}</span></div>
      ${roundSequence(d, t)}${d.memory || (d.gallery && d.kind === "image") ? "" : `<h1>${escapeHTML(d.prompt)}</h1>`}${clues(d)}`;
    const canMark = canMarkAnswer(d);
    const opponent = d.finalists?.find(i => i !== d.active);
    const reward = d.finalists || (d.untimed && !d.points) ? t.correct : "+" + d.points + (d.timed ? " s" : "");
    const miss = d.next_attempt == null ? t.miss
      : t.retry.replace("{name}", () => d.names[d.next_attempt]);
    const note = d.untimed ? (d.points ? t.bonus : t.noBonus)
      : d.finalists ? (d.finished ? t.ended : t.penalty + d.names[opponent])
      : t.nextAnswer + reward;
    root.querySelector("#answers").innerHTML = `
      ${d.memory ? button("review",t.review,0,"primary solutions") : ""}
      ${d.memory && !d.gallery_done ? `<small>${t.reviewEnds}</small>` : ""}
      <div class="row"><h2>${t.answers}</h2><span class="note">${escapeHTML(note)}</span></div>
      ${d.answers.map((a,i) => {
        const shown = a.owner !== null;
        const who = a.owner >= 0 ? escapeHTML(d.names[a.owner]) : t.revealed;
        return `<div class="answer ${shown ? "done" : ""}"><div><strong>${escapeHTML(a.text)}</strong>
          ${shown ? `<small>${who}</small>` : ""}</div>
          ${shown ? button("reveal", t.undo, i, "", !canMark)
          : (d.gallery && !d.memory ? button("pass",t.pass,i,"",!live)
            : button("reveal", d.untimed ? t.wrong : t.show, i, "", !canMark)) +
            button("award", reward + " · " + d.names[d.active], i, "gold", !canMark)}</div>`;
      }).join("")}
      ${ended ? "" : `<div class="transport">${button("move",t.previous,(d.gallery_start ?? d.index)-1,"",!(d.gallery_start ?? d.index))}
      ${button("screen",live ? t.showScores : d.choose_finalists ? t.startFinal : t.showQuestion,live ? "scores" : "question","primary",d.choose_finalists && d.finished)}
      ${d.gallery && !d.memory ? "" : d.index+1 < d.total && !d.finished ? button("move",t.next,d.index+1)
        : button("screen",t.finalScore,"final","",final)}</div>
      <small>${escapeHTML(d.category)} · ${t.round} ${d.round} · ${live ? (d.untimed ? escapeHTML(miss) : t.revealHint) : canMark ? t.oralHint : t.privateHint}</small>`}`;
    root.querySelector("aside").innerHTML = `
      <section class="turn-controls${live ? " live" : ""}" ${winner != null ? "hidden" : ""}><div class="eyebrow">${t.time}${d.timed ? " · " + escapeHTML(d.names[d.active]) : ""}</div><time></time>
        <div class="clock-buttons">${d.timed ? "" : button("reset_clock",t.reset,"","",!live)}
        ${d.untimed ? t.untimed : button("clock",t.startClock,"","gold",!live || d.waiting_video || d.finished || d.gallery_done || (d.timed && d.answers.every(a => a.owner != null)))}</div>
        ${d.gallery && !d.memory ? (d.answers.every(a => a.owner != null) ? button("pass",t.nextImage,"","primary",!live) : "")
          : d.gallery && !d.gallery_done && d.next_player == null ? button("pass",t.endGallery,"","primary",!live)
          : d.timed && !d.gallery_done && d.next_player != null ? button("pass",t.passTo + d.names[d.next_player],"","primary",!live) : ""}
      </section>
      <section class="roster">
      ${ended ? button("screen",t.showLast,"final_review","primary") : ""}
      ${this.finalistControls(d)}
      <div class="row"><h2>${duel ? t.finalists : t.players}</h2>${button("score",t.adjust)}</div>
      <small>${duel ? "" : d.finalists?.length === 2 && d.names.length === 3 && d.final_mode === "bottom"
        ? t.smartest + escapeHTML(d.names.find((_, i) => !d.finalists.includes(i)))
        : d.finalists ? t.pairLabel + d.finalists.map(i => escapeHTML(d.names[i])).join(t.and)
        : d.gallery_done ? t.galleryEnd : d.memory ? t.memory
        : d.gallery ? t.galleryHint : t.playerHint}</small>
      ${playerIndices(d, duel).map(i => `<div class="player ${d.choose_finalists ? (d.finalists.includes(i) ? "finalist" : "") : i === (winner ?? d.active) ? "active" : ""}">
        ${button("active",d.names[i],i,"",d.choose_finalists || d.gallery_locked || (duel && d.finished))}<b class="${d.timed ? "seconds" : ""}">${d.scores[i]}</b>
        ${button("minus","−1",i)}${button("plus","+1",i)}</div>`).join("")}</section>`;
    const pair = root.querySelector("#final-pair");
    if (pair) pair.onchange = () => this.send("finalists", {value:pair.value.split(",").map(Number)});
  }

  setupOverview(form) {
    const t = this.labels;
    const panel = form.querySelector(".overview");
    const list = panel.querySelector(".overview-list");
    let request = 0;
    const refresh = async () => {
      const current = ++request;
      const pack = form.elements.pack.value;
      const player_language = form.elements.player_language.value;
      panel.hidden = !pack || !player_language;
      panel.querySelector("summary").textContent = t.overview;
      list.replaceChildren();
      if (!panel.open || panel.hidden) return;
      list.textContent = t.loadingQuestions;
      try {
        const rounds = await this.ha.callWS({type:"slimste_mens/overview", pack, player_language});
        if (current !== request || !panel.isConnected) return;
        let count = 0;
        list.innerHTML = rounds.map(round => {
          const first = count + 1;
          count += round.questions.length;
          return `<h3>${t.round} ${round.number} · ${escapeHTML(round.name)}</h3>
            <ol start="${first}">${round.questions.map(({prompt,kind}) => {
              const label = kind === "video" ? t.videoLabel : kind === "image" ? t.galleryPhoto : "";
              return `<li>${label ? `<small>${label}</small>` : ""}${escapeHTML(prompt)}</li>`;
            }).join("")}</ol>`;
        }).join("");
        list.scrollTop = 0;
        panel.querySelector("summary").textContent = `${t.overview} (${count})`;
      } catch (error) {
        if (current === request) list.textContent = this.message(error.message) || t.questionsFailed;
      }
    };
    panel.ontoggle = refresh;
    return refresh;
  }

  showDialog(title, fields, action, confirm) {
    const t = this.labels;
    const dialog = this.shadowRoot.querySelector("dialog");
    this.formAction = action;
    dialog.classList.toggle("editor", action === "create");
    dialog.querySelector("form").innerHTML = `<h2>${title}</h2>${fields}
      <div class="error" role="alert" hidden></div>
      <div class="row">${action === "cast"
        ? `<a class="open-tv" target="_blank" rel="noopener" href="/slimste-mens-tv/spel">${t.openTV}</a>${button("close",t.closePanel)}`
        : `${button("close",t.cancel)}<button class="primary" type="submit">${confirm}</button>`}</div>`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }

  clickAction(target) {
    const t = this.labels;
    const {action, value} = target.dataset;
    const d = this.data;
    switch (action) {
      case "finalists": this.send(action, {value}); break;
      case "close": this.shadowRoot.querySelector("dialog").close(); break;
      case "dismiss-issues":
        this.dismissedIssues = JSON.stringify(d.errors);
        this.shadowRoot.querySelector("#issues").hidden = true;
        break;
      case "reload":
        this.dismissedIssues = null;
        this.send("reload", {});
        break;
      case "restore-lights": this.send("lights", {entities:[]}); break;
      case "lights": {
        const selected = new Set(d.lights || []);
        const choices = new Map([...selected].map(id => [id, id]));
        for (const [id, state] of Object.entries(this.ha.states)) {
          if (!id.startsWith("light.")) continue;
          const entry = this.ha.entities?.[id];
          if (!selected.has(id) && (entry?.hidden || entry?.hidden_by ||
              !["on","off"].includes(state.state) ||
              !state.attributes.supported_color_modes?.some(mode =>
                ["rgb","rgbw","rgbww","hs","xy"].includes(mode)))) continue;
          choices.set(id, state.attributes.friendly_name || id);
        }
        const options = [...choices].sort((a,b) => a[1].localeCompare(b[1], this.lang));
        this.showDialog(t.lights, `
          <small>${options.length ? t.lightHint : t.noLights}</small>
          ${options.length && d.player_colors && d.names ? `<div class="light-players">${d.names.map((name,i) =>
            `<span style="--light:rgb(${d.player_colors[i].join(",")})">${escapeHTML(name)}</span>`).join("")}</div>` : ""}
          ${options.length > 6 ? `<input type="search" aria-label="${t.searchLights}" placeholder="${t.searchLights}">` : ""}
          <div class="light-list">${options.map(([id,name]) =>
            `<label><input type="checkbox" name="light" value="${escapeHTML(id)}" ${selected.has(id) ? "checked" : ""}>
              <span>${escapeHTML(name)}${name === id ? "" : `<small>${escapeHTML(id)}</small>`}</span></label>`
          ).join("")}</div>
          ${options.length ? `<small>${t.lightLegend}</small>` : ""}
          ${selected.size ? button("restore-lights",t.restoreLights) : ""}`, "lights", t.apply);
        const form = this.shadowRoot.querySelector("dialog form");
        form.querySelector('[type="submit"]').disabled = !options.length;
        const search = form.querySelector('[type="search"]');
        if (search) search.oninput = () => {
          for (const row of form.querySelectorAll(".light-list label"))
            row.hidden = !row.textContent.toLowerCase().includes(search.value.trim().toLowerCase());
        };
        break;
      }
      case "create": {
        this.draftNames = target.form.elements.names.value;
        this.showDialog(t.createPack, `
          <label>${t.packTitle}<input name="packTitle" required maxlength="60" pattern=".*[^ ].*"></label>
          <label>${t.initialTime}<input type="number" name="initialTime" min="0" max="599" required value="90"></label>
          <small>${t.pointsOnly}</small>
          <div class="rounds">${roundFields(t)}</div>${button("add-round",t.addRound)}`, "create", t.savePack);
        const form = this.shadowRoot.querySelector("form");
        const rounds = form.querySelector(".rounds");
        const time = form.elements.initialTime;
        time.oninput = () => rounds.classList.toggle("timed",time.valueAsNumber > 0);
        time.oninput();
        rounds.onchange = ({target}) => {
          if (!["roundType","questionCount"].includes(target.name)) return;
          updateRound(target.closest("fieldset"),t);
          numberEditor(form,t);
        };
        numberEditor(form,t);
        form.elements.packTitle.focus();
        break;
      }
      case "add-round": case "add-question": case "remove-round": case "remove-question": {
        const form = target.form;
        const round = target.closest("fieldset");
        if (action.startsWith("add")) {
          const list = round ? round.querySelector(".entries") : form.querySelector(".rounds");
          list.insertAdjacentHTML("beforeend", round ? questionFields(t) : roundFields(t));
          list.lastElementChild.querySelector("select,input").focus();
        } else {
          (action === "remove-round" ? round : target.closest(".entry")).remove();
        }
        numberEditor(form,t);
        break;
      }
      case "setup": {
        const selected = value || d.pack;
        this.showDialog(t.newGame, `
          <label>${t.pack}<select name="pack" required>${Object.entries(d.sets).map(([id,title]) =>
            `<option value="${escapeHTML(id)}" ${id === selected ? "selected" : ""}>${escapeHTML(quizTitle(title))}</option>`
          ).join("")}</select></label>
          <div class="row">${button("create",t.createPack,"","gold")}${button("reload",t.reloadSets)}</div>
          <p><label>${t.gameLanguage}<select name="player_language" required></select></label>
          <small>${t.languageHint}</small></p>
          <details class="overview"><summary>${t.overview}</summary>
            <div class="overview-list" tabindex="0" aria-label="${t.overview}"></div>
          </details>
          <p><label>${t.names}
          <input required name="names" value="${escapeHTML(d.names?.join(", "))}"></label></p>
          <small>${t.resetHint}</small>`, "start", t.start);
        const form = this.shadowRoot.querySelector("dialog form");
        const fields = form.elements;
        const refreshOverview = this.setupOverview(form);
        const updateTitles = () => {
          for (const option of fields.pack.options) {
            const title = d.set_variants?.[option.value]?.[fields.player_language.value];
            option.textContent = quizTitle(title || d.sets[option.value]);
          }
          refreshOverview();
        };
        const useSetLanguage = () => {
          const key = fields.pack.value;
          const preferred = d.set_languages?.[key] || this.lang;
          const variants = d.set_variants?.[key] || {[preferred]:d.sets[key]};
          const options = languages.filter(code => variants[code]).map(code =>
            new Option(languageNames[code], code, false, code === preferred));
          fields.player_language.replaceChildren(...options);
          updateTitles();
        };
        fields.pack.onchange = useSetLanguage;
        fields.player_language.onchange = updateTitles;
        useSetLanguage();
        break;
      }
      case "score":
        this.showDialog(t.adjust, `<label>${t.player}<select name="player">${playerIndices(d, inDuel(d)).map(i =>
          `<option value="${i}" ${i === d.active ? "selected" : ""}>${escapeHTML(d.names[i])}</option>`).join("")}
          </select></label><label>${d.timed ? t.seconds : t.points}<input required type="number" min="-999" max="999"
          name="value" value="${Math.abs(d.points) || 1}"></label>`, "adjust", t.apply);
        break;
      case "turn_on": case "turn_off": case "stop_cast":
        this.controlTV(target.form,action);
        break;
      case "cast": {
        const players = castPlayers(this.ha);
        let last;
        try { last = localStorage.getItem(this.castStorageKey); }
        catch { /* Use the first available player. */ }
        const picker = players.length ? `<label>${t.device}<select required name="entity">
          ${players.map(({id,name}) => `<option value="${escapeHTML(id)}"${id === last ? " selected" : ""}>${escapeHTML(name === id ? id : name + " · " + id)}</option>`).join("")}
          </select></label>` : `<p>${t.noDevice}</p>`;
        this.showDialog(t.cast, `${picker}
          <div class="cast-row"><div><strong>${t.power}</strong><span class="cast-state" id="power-state" role="status"></span></div>
            ${mediaButton("turn_on",t.powerOn,"",!players.length)}
            ${mediaButton("turn_off",t.powerOff,"",!players.length)}</div>
          <div class="cast-row"><div><strong>${t.cast}</strong><span class="cast-state" id="casting-state" role="status"></span></div>
            ${mediaButton("start_cast",t.startCast,"primary",!players.length)}
            ${mediaButton("stop_cast",t.stopCast,"",!players.length)}</div>
          <div role="status" class="device-status"></div>
          <small class="logo-hint" hidden>${t.logoHint}</small>
          <small>${t.castPower}</small>
          <small>${t.black} <a class="cast-help" href="https://cast.home-assistant.io/faq.html#:~:text=Why%20do%20some%20custom%20cards%20not%20work" target="_blank" rel="noopener noreferrer">${t.cors}</a></small>`,
          "cast");
        const select = this.shadowRoot.querySelector('select[name="entity"]');
        if (select) select.onchange = () => {
          select.form.querySelector(".device-status").textContent = "";
          select.form.querySelector(".device-status").classList.remove("error");
          this.refreshCast();
        };
        this.refreshCast();
        break;
      }
      case "plus": case "minus":
        this.send("adjust", {player:Number(value), value:action === "plus" ? 1 : -1}); break;
      default:
        this.send(action, {value:action === "screen" ? value : Number(value)});
    }
  }

  submit(form) {
    const action = this.formAction;
    if (action === "create") return this.savePack();
    if (action === "lights") return this.send(action, {entities:form.getAll("light")});
    if (action === "start") this.send(action, {
      pack:form.get("pack"), player_language:form.get("player_language"),
      names:form.get("names").split(",").map(n => n.trim()).filter(Boolean)
    });
    if (action === "adjust") this.send(action, {player:Number(form.get("player")), value:Number(form.get("value"))});
    if (action === "cast" && form.get("entity") && !this.shadowRoot.querySelector("dialog [type=submit]").disabled)
      this.cast(form.get("entity"));
  }

  refreshCast() {
    const form = this.shadowRoot.querySelector("dialog[open] form");
    if (!form || this.formAction !== "cast") return;
    const t = this.labels;
    const picker = form.elements.entity;
    const id = picker?.value;
    const receiver = this.ha.states[id];
    const available = receiver && this.ha.entities?.[id]?.platform === "cast" &&
      !["unknown","unavailable"].includes(receiver.state);
    const power = available && (linkedTV(this.ha,id) || receiver);
    const on = available && !["off","standby"].includes(power.state);
    // A dashboard can be loaded even when no media stream is playing.
    const dashboard = available && !["off","standby"].includes(receiver.state) &&
      (receiver.attributes.app_id === "A078F6B0" || /^Home Assistant( Cast)?$/i.test(receiver.attributes.app_name));
    // media_player.turn_on plays this static image through the default receiver.
    const splash = available && !dashboard && receiver.state !== "off" &&
      receiver.attributes.media_content_id === "https://www.home-assistant.io/images/cast/splash.png";
    form.querySelector(".logo-hint").hidden = !splash;
    const active = dashboard || (available && !splash && ["playing","paused","buffering"].includes(receiver.state));
    const display = (selector, enabled, yes, no) => {
      const el = form.querySelector(selector);
      const text = available ? (enabled ? yes : no) : t.deviceUnavailable;
      if (el.textContent !== text) el.textContent = text;
      el.classList.toggle("enabled",!!enabled);
    };
    display("#power-state",on,t.tvOn,t.tvOff);
    display("#casting-state",active,t.castingActive,t.castingIdle);
    const disabled = !available || picker.disabled;
    form.querySelector('[data-action="turn_on"]').disabled = disabled || on;
    form.querySelector('[data-action="turn_off"]').disabled = disabled || !on;
    // Cast can wake an idle receiver. Playback alone doesn't identify the quiz.
    const start = form.querySelector('[type="submit"]');
    start.disabled = disabled;
    const label = dashboard ? t.retryCast : t.startCast;
    if (start.title !== label) {
      start.title = label;
      start.setAttribute("aria-label",label);
      start.querySelector("svg").innerHTML = dashboard ? mediaIcons.replay : mediaIcons.start_cast;
    }
    form.querySelector('[data-action="stop_cast"]').disabled = disabled || !active;
  }

  async controlTV(form, action) {
    const t = this.labels;
    const picker = form.elements.entity;
    if (!picker || picker.disabled) return;
    const id = picker.value;
    const status = form.querySelector(".device-status");
    picker.disabled = true;
    this.refreshCast();
    status.textContent = "";
    status.classList.remove("error");
    try {
      if (!castPlayers(this.ha).some(p => p.id === id)) throw new Error(t.gone);
      const stop = action === "stop_cast";
      const entity_id = stop ? id : powerTarget(this.ha,id,action);
      await this.ha.callService("media_player",stop ? "turn_off" : action,{entity_id});
      const label = {turn_on:t.powerOn, turn_off:t.powerOff, stop_cast:t.stopCast}[action];
      status.textContent = label + " · " + t.commandSent;
      if (action !== "turn_on") this.shadowRoot.querySelector("#cast-status").hidden = true;
    } catch (e) {
      status.classList.add("error");
      status.textContent = this.message(e.message) || t.castFailed;
    } finally {
      picker.disabled = false;
      this.refreshCast();
    }
  }

  async cast(entity_id) {
    const t = this.labels;
    const status = this.shadowRoot.querySelector("#cast-status");
    const button = this.shadowRoot.querySelector('[data-action="cast"]');
    this.shadowRoot.querySelector("dialog").close();
    button.disabled = true;
    status.hidden = false;
    status.className = "";
    status.textContent = t.connecting;
    const path = "slimste-mens-tv";
    try {
      if (!castPlayers(this.ha).some(p => p.id === entity_id))
        throw new Error(t.gone);
      if (this.ha.panels?.[path]?.require_admin)
        throw new Error(t.admin);
      const config = await this.ha.callWS({type:"lovelace/config", url_path:path});
      const view = config.views?.find(v => v.path === "spel");
      if (!view || view.panel || view.type === "panel")
        throw new Error(t.view);
      await this.ha.connection.sendMessagePromise({type:"slimste_mens/cast", entity_id});
      this.rememberCast(entity_id);
      status.textContent = t.connected;
    } catch (e) {
      status.className = "error";
      status.textContent = this.message(e.message) || t.castFailed;
    } finally {
      button.disabled = false;
    }
  }

  async send(action, args) {
    if (this.busy) return;
    this.busy = true;
    const dialog = this.shadowRoot.querySelector("dialog");
    const error = (dialog.open ? dialog : this.shadowRoot).querySelector('[role="alert"]');
    error.hidden = true;
    try {
      const result = await this.ha.connection.sendMessagePromise({
        type:"slimste_mens/control", action, args, revision:this.data.revision
      });
      this.playAnswer(result?.answer_cue);
      if (dialog.open) dialog.close();
    } catch (e) {
      error.textContent = this.message(e.message) || String(e);
      error.hidden = false;
    } finally {
      this.busy = false;
    }
  }
}

if (!customElements.get("slimste-mens-tv")) customElements.define("slimste-mens-tv", TV);
if (!customElements.get("slimste-mens-host")) customElements.define("slimste-mens-host", Host);
