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
  return [...devices.values()].sort((a,b) => a.name.localeCompare(b.name, "nl"));
}
const mark = `<div class="brand"><svg viewBox="0 0 48 48" aria-hidden="true">
  <g stroke="currentColor" fill="none" stroke-width="4">
    <circle cx="23" cy="27" r="17"/><path d="M17 4h12M23 4v6M36 15l5-5"/>
    <path d="M23 16v12l9 4" stroke-linecap="round"/>
  </g></svg><strong>De slimste mens <span>ter wereld</span></strong></div>`;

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
  }

  setConfig(config) {
    this.config = config;
  }

  set hass(hass) {
    this.ha = hass;
    this.connect();
  }

  connectedCallback() {
    this.connect();
    this.interval = setInterval(() => this.tick(), 150);
  }

  disconnectedCallback() {
    clearInterval(this.interval);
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
      this.received = Date.now();
      this.render();
      this.tick();
      if (data.cast_check && this instanceof TV &&
          (location.hostname === "cast.home-assistant.io" || /CrKey/.test(navigator.userAgent))) {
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
    this.shadowRoot.innerHTML = `<style>${shared}</style><div class="error">De slimste mens ter wereld · ${escapeHTML(error.message)}</div>`;
  }

  tick() {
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
    if (toggle) toggle.textContent = d.waiting_video ? "Wacht op video" : !seconds ? (d.timed ? "Tijd op" : "Opnieuw") : d.running ? "Pauze" : "Start klok";
    if (d.timed) {
      const current = this.shadowRoot.querySelector(".active b.seconds");
      if (current && d.screen === "question" && !d.finished) current.textContent = seconds;
      if (toggle && !seconds) toggle.disabled = true;
      for (const award of this.shadowRoot.querySelectorAll('[data-action="award"]')) {
        award.disabled = d.finished || d.gallery_done || !seconds || d.screen !== "question";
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
      asset.alt = "Beeld bij de vraag";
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
        ? "Video niet afspeelbaar. Controleer FFmpeg in Home Assistant of gebruik een H.264-MP4."
        : "Kan de media niet laden";
    };
    if (video && !this.hostMode) asset.onclick = () => { asset.muted = !asset.muted; };
    asset.src = assetUrl(d.media);
    slot.append(asset);
    if (video) this.playVideo(asset);
  }
}

const stageCSS = `
  :host{position:fixed;inset:0;margin:0!important;z-index:10;background:#180405;overflow:hidden}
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
  .track .sequence{width:100%;margin:.3em auto;gap:.32em;font-style:normal;text-shadow:none}
  .media .track.opening{display:flex;width:min(95%,32em);margin:0 .6em}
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
  .exit{position:fixed;right:5px;top:5px;opacity:0;border:0;border-radius:50%;background:#230212;color:white;
    font-size:24px;width:42px;height:42px;z-index:2}
  .exit:hover,.exit:focus-visible{opacity:1}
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

function inDuel(d) {
  return d.finalists?.length === 2 && !d.choose_finalists;
}

function roundSequence(d) {
  if (!d.bonus_questions) return "";
  const numbers = Array.from({length:Math.min(15, d.round_size)}, (_,i) => {
    const current = i+1 === d.round_position;
    const bonus = d.bonus_questions.includes(i+1);
    return `<span class="${bonus ? "bonus" : ""}${current ? " current" : ""}"${current ? ' aria-current="step"' : ""}>${i+1}</span>`;
  });
  return `<div class="sequence" aria-label="Vragen met 10 bonusseconden in goud">${numbers.join("")}</div>`;
}

function progress(d) {
  if (!d.total || d.index >= 15 || d.screen !== "question") return "";
  const count = Math.min(d.total, 15);
  return Array.from({length:count}, (_,i) => `<span class="${i === d.index ? "current" : ""}">${i+1}</span>`).join("");
}

function questionNumber(d) {
  return d.index < 15 ? ` · Vraag ${d.index+1} / ${Math.min(d.total,15)}` : "";
}

class TV extends QuizCard {
  render() {
    const root = this.shadowRoot;
    if (!root.querySelector("main")) {
      root.innerHTML = `<style>${shared}${stageCSS}</style><main>
        <section><header>${mark}<div class="status"></div></header><article></article></section>
        <div class="studio"><div class="turn"></div><time></time><div class="asset"></div></div>
        <footer><div class="players"></div><div class="track"></div>
          <div class="playback" aria-label="Videotijd">
            <span><small>Resterend</small><b class="remaining"></b></span>
            <span><small>Videoduur</small><b class="duration"></b></span>
          </div></footer>
        <img hidden class="splash" alt="De slimste mens ter wereld">
        <button class="exit" aria-label="Sluit scherm">×</button></main>`;
      const splash = root.querySelector(".splash");
      splash.onerror = () => { splash.hidden = true; };
      splash.src = assetUrl("/slimste_mens/title.png");
      root.querySelector(".exit").onclick = () => {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (history.length > 1) history.back();
        else location.assign("/");
      };
      root.querySelector("main").ondblclick = () => {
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
    const banner = d.screen === "title" ? "Titelscherm" : overview ? "Ronde " + d.round
      : recap ? "Laatste vraag" : live ? d.category : final ? (winners.length > 1 ? "Gelijkspel" : d.finalists ? "Winnaar finale" : "Winnaar") : "Tussenstand";
    const title = live && d.memory ? "" : live || review || recap ? d.prompt : final ? winners.join(" & ")
      : overview || d.screen === "scores" ? d.category : d.title || "Wachten op de quizmaster";
    const splash = root.querySelector(".splash");
    splash.hidden = d.screen !== "title" || (splash.complete && !splash.naturalWidth);
    root.querySelector("main").className = recap ? "standings recap" : overview ? "standings overview" : !live && !review ? "standings"
      : d.memory ? "memory" : d.clues?.length ? "board" : "";
    root.querySelector(".status").textContent = d.total && !overview ? `Ronde ${d.round}${live ? questionNumber(d) : ""}` : "";
    this.updateMedia(root.querySelector(".asset"));
    const showMedia = (live || review) && !root.querySelector(".asset").hidden;
    const galleryPhoto = live && d.gallery && d.kind === "image";
    root.querySelector("main").classList.toggle("gallery-photo", !!galleryPhoto);
    const playing = showMedia && d.kind === "video";
    root.querySelector("main").classList.toggle("media", showMedia);
    root.querySelector("main").classList.toggle("clip", playing);
    root.querySelector(".turn").textContent = d.names?.[d.active] || "";
    root.querySelector("article").innerHTML = playing || galleryPhoto ? "" : `<div class="heading${final && duel ? " winner" : ""}">${escapeHTML(banner)}</div>
      <h1>${escapeHTML(title)}</h1>${live ? "" : roundSequence(d)}${matchup ? `<div class="duel">${contenders.map(i => escapeHTML(d.names[i])).join("<span>tegen</span>")}</div>` : ""}${live ? `${clues(d)}
      <div class="answers">${d.answers.map(a => a.owner != null && a.text
        ? `<div><b class="group-${a.owner < 0 ? "free" : d.clues?.length ? d.answers.indexOf(a) : "plain"}">${a.owner < 0 ? "–" : Math.ceil(a.change ?? d.points)}</b><span>${escapeHTML(a.text)}</span></div>`
        : `<div class="unknown"><b></b><span></span></div>`).join("")}</div>` : ""}`;
    if (recap) root.querySelector("article").insertAdjacentHTML("beforeend",
      `<div class="answers">${d.answers.map(a => `<div><span>${escapeHTML(a.text)}</span></div>`).join("")}</div>`);
    const footer = root.querySelector("footer");
    footer.className = duel ? "duel-scores" : d.names?.length > 3 ? "many" : "";
    root.querySelector(".players").innerHTML = playerIndices(d, duel).map(i => `
      <div class="seat ${(final ? contenders.includes(i) && d.scores[i] === best : matchup ? contenders.includes(i) : !review && i === d.active) ? "active" : ""}">
      ${matchup && contenders.includes(i) ? '<span class="qualifier">Finalist</span>' : ""}
      <strong>${escapeHTML(d.names[i])}</strong><b class="${d.timed ? "seconds" : ""}">${d.scores[i]}</b></div>`).join("");
    const track = root.querySelector(".track");
    track.classList.toggle("opening", live && !!d.bonus_questions);
    track.innerHTML = live && d.bonus_questions ? roundSequence(d) : progress(d);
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
  section+section{margin-top:16px}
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
  .tv-audio button{min-width:8em}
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
  dialog{width:min(94vw,480px);color:inherit}
  dialog::backdrop{background:#080511cc}
  dialog h2{margin-bottom:16px}
  dialog .cast-help{padding:0;border:0;background:none;color:var(--gold);text-decoration:underline}
  dialog .row{margin-top:12px}
  @media(max-width:850px){.layout{grid-template-columns:100%}main{padding:14px}section{padding:15px}}
  @media(max-width:500px){
    :host{font-size:14px}button,a{padding:9px}
    .answer{flex-wrap:wrap}.answer div{flex-basis:100%}
    nav{gap:6px}.row{flex-wrap:wrap}
  }
`;

const button = (action, text, value = "", style = "", disabled = false) =>
  `<button type="button" class="${style}" data-action="${action}" data-value="${value}"
    ${disabled ? "disabled" : ""}>${escapeHTML(text)}</button>`;

class Host extends QuizCard {
  finalistControls(d) {
    if (!d.choose_finalists) return "";
    const options = [];
    d.names.forEach((name, i) => {
      for (let j=i+1; j<d.names.length; j++) {
        if (d.scores[i] <= 0 || d.scores[j] <= 0) continue;
        const selected = d.finalists.includes(i) && d.finalists.includes(j);
        options.push(`<option value="${i},${j}" ${selected ? "selected" : ""}>${escapeHTML(name)} tegen ${escapeHTML(d.names[j])}</option>`);
      }
    });
    return `<div class="final-choice"><h2>Finalisten kiezen</h2>
      <div class="transport">
        ${button("finalists","Laatste twee","bottom",d.final_mode === "bottom" ? "gold" : "")}
        ${button("finalists","Eerste twee","top",d.final_mode === "top" ? "gold" : "")}
      </div>
      ${options.length ? `<label><small>Spelers in de finale</small><select id="final-pair">${options.join("")}</select></label>`
        : "<small>Er zijn twee spelers met speeltijd nodig.</small>"}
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
    const sample = this.data.playback;
    if (sample?.position_ms !== this.lastSample?.position_ms || sample?.playing !== this.lastSample?.playing) {
      this.sampleTime = performance.now();
    }
    this.lastSample = sample;
    this.syncPreview();
    const output = this.shadowRoot.querySelector("#tv-remaining");
    if (!output) return;
    output.textContent = sample ? videoTime(sample.remaining) + " resterend" : "Wachten op TV…";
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
    mute.textContent = muted ? "Geluid aan" : "Dempen";
    mute.setAttribute("aria-pressed", String(!!muted));
  }

  showSeekTime(seek) {
    const elapsed = videoTime(Math.floor(seek.valueAsNumber / 1000));
    seek.previousElementSibling.textContent = elapsed;
    seek.setAttribute("aria-valuetext", elapsed + " van " + seek.nextElementSibling.textContent);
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
    const root = this.shadowRoot;
    if (!root.querySelector("main")) {
      root.innerHTML = `<style>${shared}${deskCSS}</style><main>
        <header>${mark}<nav><a target="_blank" rel="noopener" href="/slimste-mens-tv/spel">Open TV ↗</a>
        ${button("cast", "Cast naar TV")}${button("setup", "Nieuw spel", "", "primary")}</nav></header>
        <div role="alert" class="error" hidden></div>
        <div id="cast-status" role="status" hidden></div>
        <div id="issues" class="error" hidden></div>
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
    issues.hidden = !d.errors.length;
    issues.innerHTML = escapeHTML(d.errors.join("\n")) + " " + button("reload", "Opnieuw inlezen");
    root.querySelector(".layout").hidden = !d.total;
    if (!d.total) return;
    const opening = d.screen === "title";
    this.updateMedia(root.querySelector(".asset"));
    const controls = root.querySelector(".tv-controls");
    controls.hidden = !d.video_live;
    controls.innerHTML = d.video_live ? `
      <div><span class="eyebrow">Video op TV${d.video_paused ? " · Gepauzeerd" : ""}</span>
        <b id="tv-remaining"></b></div>
      <div class="transport">
        ${d.video_paused ? button("video_resume","Hervatten","","gold") : button("video_pause","Pauzeren","","gold")}
        ${button("video_skip","Overslaan")}
      </div>
      <label class="tv-seek row"><output>00:00</output>
        <input type="range" min="0" step="1" value="0" disabled aria-label="Afspeelpositie op TV">
        <span>--:--</span></label>
      <div class="tv-audio row">
        <label>Volume <input type="range" min="0" max="100" value="${d.video_volume ?? 100}" aria-label="Volume op TV">
          <output>${d.video_volume ?? 100}%</output></label>
        ${button("video_mute","Dempen",1)}
      </div>` : "";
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
      root.querySelector("#question").innerHTML = `<div class="eyebrow">Titelscherm op TV</div>
        <h1>${escapeHTML(d.title)}</h1>`;
      root.querySelector("#answers").innerHTML = "";
      root.querySelector("aside").innerHTML = `<section>${d.choose_finalists
        ? button("screen","Kies finalisten","round","primary")
        : `<h2>Kies de eerste speler</h2>${d.names.map((name,i) =>
          `<div class="player">${button("active",name,i)}<b class="${d.timed ? "seconds" : ""}">${d.scores[i]}</b></div>`).join("")}`}</section>`;
      return;
    }
    if (d.screen === "review") {
      root.querySelector("#question").innerHTML = `<div class="eyebrow">Oplossingen · Galerij</div>
        <h1>${escapeHTML(d.prompt)}</h1>`;
      root.querySelector("#answers").innerHTML = `<div class="transport">
        ${button("review","← Vorige foto",d.review_index-1,"",d.review_index===0)}
        ${button("review","Volgende foto →",d.review_index+1,"",d.review_index===9)}
        ${button("screen","Sluit oplossingen","scores","primary")}</div>`;
      root.querySelector("aside").innerHTML = `<section><h2>Oplossingen</h2>
        <small>De klok staat stil. De scores blijven behouden.</small>
        <div class="transport">${d.index+1 < d.total ? button("move","Volgende →",d.index+1)
          : button("screen","Eindstand","final")}</div></section>`;
      return;
    }
    const duel = inDuel(d);
    const ended = duel && (d.finished || final);
    if (d.screen === "final_review") {
      root.querySelector("#question").innerHTML = `<div class="eyebrow">Laatste vraag · Finale</div><h1>${escapeHTML(d.prompt)}</h1>`;
      root.querySelector("#answers").innerHTML = d.answers.map(a =>
        `<div class="answer"><strong>${escapeHTML(a.text)}</strong></div>`).join("");
      root.querySelector("aside").innerHTML = `<section>${button("screen","Terug naar winnaar","winner","primary")}
        ${playerIndices(d, duel).map(i => `<div class="player">${escapeHTML(d.names[i])}<b class="seconds">${d.scores[i]}</b></div>`).join("")}</section>`;
      return;
    }
    const winner = duel && d.finished ? d.finalists.find(i => d.scores[i] > 0) : null;
    root.querySelector("#question").innerHTML = winner != null ? `
      <div role="status"><div class="winner">Winnaar finale</div>
      <h1>${escapeHTML(d.names[winner])}</h1></div>` : `
      <div class="row"><span class="eyebrow">${escapeHTML(d.category)}${questionNumber(d)}</span>
      <span class="badge ${live ? "on" : ""}">${live ? "● Op TV" : final ? "Eindstand op TV" : d.screen === "round" ? "Rondeoverzicht op TV" : "Voorbeeld"}</span></div>
      ${roundSequence(d)}${d.memory || (d.gallery && d.kind === "image") ? "" : `<h1>${escapeHTML(d.prompt)}</h1>`}${clues(d)}`;
    const opponent = d.finalists?.find(i => i !== d.active);
    const reward = d.finalists || (d.untimed && !d.points) ? "Goed" : "+" + d.points + (d.timed ? " s" : "");
    const miss = d.next_attempt == null ? "Fout toont het antwoord na de laatste poging."
      : "Bij Fout krijgt " + d.names[d.next_attempt] + " dezelfde vraag.";
    const note = d.untimed ? (d.points ? "Bonusvraag +10 s" : "Geen bonus")
      : d.finalists ? (d.finished ? "Finale afgelopen" : "−20 s voor " + d.names[opponent])
      : "Volgend antwoord " + reward;
    root.querySelector("#answers").innerHTML = `
      ${d.memory ? button("review","Bekijk oplossingen",0,"primary solutions") : ""}
      ${d.memory && !d.gallery_done ? "<small>Bekijk oplossingen beëindigt deze reeks voor alle spelers.</small>" : ""}
      <div class="row"><h2>Antwoorden</h2><span class="note">${escapeHTML(note)}</span></div>
      ${d.answers.map((a,i) => {
        const shown = a.owner !== null;
        const who = a.owner >= 0 ? escapeHTML(d.names[a.owner]) : "Onthuld";
        return `<div class="answer ${shown ? "done" : ""}"><div><strong>${escapeHTML(a.text)}</strong>
          ${shown ? `<small>${who}</small>` : ""}</div>
          ${shown ? button("reveal", "Herstel", i, "", !live)
          : (d.gallery && !d.memory ? button("pass","Pas",i,"",!live)
            : button("reveal", d.untimed ? "Fout" : "Toon", i, "", !live)) +
            button("award", reward + " · " + d.names[d.active], i, "gold", !live)}</div>`;
      }).join("")}
      ${ended ? "" : `<div class="transport">${button("move","← Vorige",(d.gallery_start ?? d.index)-1,"",!(d.gallery_start ?? d.index))}
      ${button("screen",live ? "Toon tussenstand" : d.choose_finalists ? "Start finale" : "Toon vraag",live ? "scores" : "question","primary",d.choose_finalists && d.finished)}
      ${d.gallery && !d.memory ? "" : d.index+1 < d.total && !d.finished ? button("move","Volgende →",d.index+1)
        : button("screen","Eindstand","final","",final)}</div>
      <small>${escapeHTML(d.category)} · Ronde ${d.round} · ${live ? (d.untimed ? escapeHTML(miss) : "Toon onthult zonder beloning.") : "Alleen de quizmaster ziet deze vraag."}</small>`}`;
    root.querySelector("aside").innerHTML = `<section>
      ${ended ? button("screen","Toon laatste vraag en antwoorden","final_review","primary") : ""}
      ${this.finalistControls(d)}
      <div class="row"><h2>${duel ? "Finalisten" : "Spelers"}</h2>${button("score","Score aanpassen")}</div>
      <small>${duel ? "" : d.finalists?.length === 2 && d.names.length === 3 && d.final_mode === "bottom"
        ? "Slimste van de dag: " + escapeHTML(d.names.find((_, i) => !d.finalists.includes(i)))
        : d.finalists ? "Finalisten: " + d.finalists.map(i => escapeHTML(d.names[i])).join(" en ")
        : d.gallery_done ? "Galerij afgelopen." : d.memory ? "Vul de ontbrekende antwoorden aan uit het geheugen."
        : d.gallery ? "Goed of pas gaat naar het volgende beeld." : "Klik op een naam om de speler te kiezen."}</small>
      ${playerIndices(d, duel).map(i => `<div class="player ${d.choose_finalists ? (d.finalists.includes(i) ? "finalist" : "") : i === (winner ?? d.active) ? "active" : ""}">
        ${button("active",d.names[i],i,"",d.choose_finalists || d.gallery_locked || (duel && d.finished))}<b class="${d.timed ? "seconds" : ""}">${d.scores[i]}</b>
        ${button("minus","−1",i)}${button("plus","+1",i)}</div>`).join("")}</section>
      <section ${winner != null ? "hidden" : ""}><div class="eyebrow">Speeltijd${d.timed ? " · " + escapeHTML(d.names[d.active]) : ""}</div><div class="row"><time></time>
        <div class="row">${d.timed ? "" : button("reset_clock","Reset","","",!live)}
        ${d.untimed ? "Geen aftelling" : button("clock","Start klok","","gold",!live || d.waiting_video || d.finished || d.gallery_done || (d.timed && d.answers.every(a => a.owner != null)))}</div></div>
        ${d.gallery && !d.memory ? (d.answers.every(a => a.owner != null) ? button("pass","Volgend beeld","","",!live) : "")
          : d.gallery && !d.gallery_done && d.next_player == null ? button("pass","Pas → einde galerij","","",!live)
          : d.timed && !d.gallery_done && d.next_player != null ? button("pass","Pas → " + d.names[d.next_player],"","",!live) : ""}
        ${d.kind === "video" ? button("replay","Herhaal video op TV","","",!live) : ""}
      </section>`;
    const pair = root.querySelector("#final-pair");
    if (pair) pair.onchange = () => this.send("finalists", {value:pair.value.split(",").map(Number)});
  }

  showDialog(title, fields, action, confirm) {
    const dialog = this.shadowRoot.querySelector("dialog");
    this.formAction = action;
    dialog.querySelector("form").innerHTML = `<h2>${title}</h2>${fields}
      <div class="error" role="alert" hidden></div>
      <div class="row">${button("close","Annuleren")}<button class="primary" type="submit">${confirm}</button></div>`;
    dialog.showModal();
  }

  clickAction(target) {
    const {action, value} = target.dataset;
    const d = this.data;
    switch (action) {
      case "finalists": this.send(action, {value}); break;
      case "close": this.shadowRoot.querySelector("dialog").close(); break;
      case "setup":
        this.showDialog("Nieuw spel", `
          <label>Spelset<select name="pack" required>${Object.entries(d.sets).map(([id,title]) =>
            `<option value="${escapeHTML(id)}" ${id === d.pack ? "selected" : ""}>${escapeHTML(title)}</option>`
          ).join("")}</select></label>
          ${button("reload","Spelsets opnieuw inlezen")}
          <p><label>Spelers of teams (1–6, gescheiden door komma’s)
          <input required name="names" value="${escapeHTML(d.names?.join(", "))}"></label></p>
          <small>Een nieuw spel zet alle scores terug op de beginstand.</small>`, "start", "Start spel");
        break;
      case "score":
        this.showDialog("Score aanpassen", `<label>Speler<select name="player">${playerIndices(d, inDuel(d)).map(i =>
          `<option value="${i}" ${i === d.active ? "selected" : ""}>${escapeHTML(d.names[i])}</option>`).join("")}
          </select></label><label>${d.timed ? "Seconden" : "Punten"} erbij of eraf<input required type="number" min="-999" max="999"
          name="value" value="${Math.abs(d.points) || 1}"></label>`, "adjust", "Pas toe");
        break;
      case "cast": {
        const players = castPlayers(this.ha);
        let last;
        try { last = localStorage.getItem(this.castStorageKey); }
        catch { /* Use the first available player. */ }
        const picker = players.length ? `<label>Kies een Google Cast-apparaat<select required name="entity">
          ${players.map(({id,name}) => `<option value="${escapeHTML(id)}"${id === last ? " selected" : ""}>${escapeHTML(name === id ? id : name + " · " + id)}</option>`).join("")}
          </select></label>` : "<p>Geen beschikbare Google Cast-schermen gevonden.</p>";
        this.showDialog("Cast naar TV", `${picker}
          <small>Zwart scherm? <a class="cast-help" href="https://cast.home-assistant.io/faq.html#:~:text=Why%20do%20some%20custom%20cards%20not%20work" target="_blank" rel="noopener noreferrer">CORS instellen voor Cast ↗</a></small>`,
          "cast", "Cast naar TV");
        this.shadowRoot.querySelector("dialog button[type=submit]").disabled = !players.length;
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
    if (action === "start") this.send(action, {
      pack:form.get("pack"), names:form.get("names").split(",").map(n => n.trim()).filter(Boolean)
    });
    if (action === "adjust") this.send(action, {player:Number(form.get("player")), value:Number(form.get("value"))});
    if (action === "cast" && form.get("entity")) this.cast(form.get("entity"));
  }

  async cast(entity_id) {
    const status = this.shadowRoot.querySelector("#cast-status");
    const button = this.shadowRoot.querySelector('[data-action="cast"]');
    this.shadowRoot.querySelector("dialog").close();
    button.disabled = true;
    status.hidden = false;
    status.className = "";
    status.textContent = "Verbinding maken met de TV…";
    const path = "slimste-mens-tv";
    try {
      if (!castPlayers(this.ha).some(p => p.id === entity_id))
        throw new Error("Dit scherm is niet meer beschikbaar. Open de lijst opnieuw.");
      if (this.ha.panels?.[path]?.require_admin)
        throw new Error("Het TV-dashboard vereist beheerdersrechten. Geef ook gewone gebruikers toegang voor Cast.");
      const config = await this.ha.callWS({type:"lovelace/config", url_path:path});
      const view = config.views?.find(v => v.path === "spel");
      if (!view || view.panel || view.type === "panel")
        throw new Error("Controleer het TV-dashboard. Cast vereist de weergave ‘spel’ zonder paneelmodus.");
      await this.ha.connection.sendMessagePromise({type:"slimste_mens/cast", entity_id});
      this.rememberCast(entity_id);
      status.textContent = "De TV heeft het spelscherm geladen.";
    } catch (e) {
      status.className = "error";
      status.textContent = e.message || "Cast mislukt. Controleer de Google Cast-integratie.";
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
      await this.ha.connection.sendMessagePromise({
        type:"slimste_mens/control", action, args, revision:this.data.revision
      });
      if (dialog.open) dialog.close();
    } catch (e) {
      error.textContent = e.message || String(e);
      error.hidden = false;
    } finally {
      this.busy = false;
    }
  }
}

if (!customElements.get("slimste-mens-tv")) customElements.define("slimste-mens-tv", TV);
if (!customElements.get("slimste-mens-host")) customElements.define("slimste-mens-host", Host);
