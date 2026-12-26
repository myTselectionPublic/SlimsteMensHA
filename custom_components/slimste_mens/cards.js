// De slimste mens ter wereld · Lovelace cards. No dependencies on Home Assistant's internal UI elements.
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c =>
  ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[c]);
const pad = n => String(n).padStart(2, "0");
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
      this.data = data;
      this.received = Date.now();
      this.render();
      this.tick();
      if (data.cast_check && !this.hostMode &&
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
        this.shadowRoot.innerHTML = `<style>${shared}</style><div class="error">De slimste mens ter wereld · ${escapeHTML(error.message)}</div>`;
      }
    });
  }

  tick() {
    const d = this.data;
    if (d?.remaining == null) return;
    const left = Math.max(0, d.remaining - (d.running ? (Date.now() - this.received) / 1000 : 0));
    const seconds = Math.ceil(left);
    if (d.finalists && !seconds && !d.finished && d.screen === "question") {
      // The countdown runs locally between server updates.
      this.data = {...d, remaining:0, running:false, finished:true, next_player:null};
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
    if (toggle) toggle.textContent = !seconds ? (d.timed ? "Tijd op" : "Opnieuw") : d.running ? "Pauze" : "Start klok";
    if (d.timed) {
      const current = this.shadowRoot.querySelector(".active b.seconds");
      if (current && d.screen === "question") current.textContent = seconds;
      if (toggle && !seconds) toggle.disabled = true;
      for (const award of this.shadowRoot.querySelectorAll('[data-action="award"]')) {
        award.disabled = d.finished || d.gallery_done || !seconds || d.screen !== "question";
      }
    }
  }

  // Keep the playing video node in place when only the scores or clock change.
  updateMedia(slot) {
    const d = this.data;
    const key = d.media?.split("?")[0] + ":" + d.replay;
    if (slot.dataset.key === key) return;
    slot.dataset.key = key;
    slot.replaceChildren();
    slot.hidden = !d.media;
    if (!d.media) return;
    const video = d.kind === "video";
    const asset = document.createElement(video ? "video" : "img");
    if (video) {
      asset.controls = !!this.hostMode;
      asset.playsInline = true;
      asset.muted = !!this.hostMode;
    } else {
      asset.alt = "Beeld bij de vraag";
    }
    const play = () => {
      if (!video || this.hostMode) return;
      const source = asset.src;
      asset.play().catch(() => {
        if (!asset.isConnected || asset.src !== source || asset.error) return;
        asset.muted = true;
        asset.play().catch(() => {
          if (asset.src === source && !asset.error) asset.controls = true;
        });
      });
    };
    let fallback = false;
    asset.onerror = () => {
      if (!asset.isConnected) return;
      // Only decoding and unsupported-source errors justify conversion.
      if (video && !fallback && d.media_fallback && [3, 4].includes(asset.error?.code)) {
        fallback = true;
        asset.src = assetUrl(d.media_fallback);
        play();
        return;
      }
      slot.textContent = fallback
        ? "Video niet afspeelbaar. Controleer FFmpeg in Home Assistant of gebruik een H.264-MP4."
        : "Kan de media niet laden";
    };
    if (video && !this.hostMode) asset.onclick = () => { asset.muted = !asset.muted; };
    asset.src = assetUrl(d.media);
    slot.append(asset);
    play();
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
  .asset{position:absolute;inset:0;background:#060408;display:grid;place-items:center;grid-template-rows:minmax(0,1fr)}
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
  .track span{display:grid;place-items:center;width:1.72em;height:1.72em;border-radius:50%}
  .track .current{color:#ffb182;background:linear-gradient(125deg,#ee4434,#750b0b);box-shadow:0 .1em .37em #380008}
  .track span:nth-child(3n){transform:translateY(-.45em)}
  main.standings{grid-template-columns:1fr;grid-template-rows:64% 36%}
  .standings section{grid-row:auto;border:0;text-align:center}
  .standings .brand{text-align:left}
  .standings h1{font-style:italic;font-size:4.3em;transform:rotate(-5deg);margin:.35em 0}
  .standings .players{font-size:1.2em}
  .standings .track{font-size:1.45em}
  .standings .studio{display:none}
  .splash{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#270609;z-index:1}
  .exit{position:fixed;right:5px;top:5px;opacity:0;border:0;border-radius:50%;background:#230212;color:white;
    font-size:24px;width:42px;height:42px;z-index:2}
  .exit:hover,.exit:focus-visible{opacity:1}
  @media(max-aspect-ratio:1/1){
    main,main.board{grid-template-columns:1fr;grid-template-rows:53% 25% 22%;font-size:3vw}
    section,.board section{grid-row:auto;border:0;padding:2vh 6vw}
    .studio:before{border-bottom-width:1em}
    .standings h1{font-size:3em}
    .standings .players{font-size:1em}
    .standings .track{font-size:1em}
    .answers{gap:.6em}
    .seat{flex-basis:30%}
  }
`;

function progress(d) {
  if (!d.total) return "";
  const count = Math.min(d.total, 15);
  const start = Math.max(0, Math.min(d.index - 7, d.total - count));
  return Array.from({length:count}, (_,i) => `<span class="${i+start === d.index ? "current" : ""}">${start+i+1}</span>`).join("");
}

class TV extends QuizCard {
  render() {
    const root = this.shadowRoot;
    if (!root.querySelector("main")) {
      root.innerHTML = `<style>${shared}${stageCSS}</style><main>
        <section><header>${mark}<div class="status"></div></header><article></article></section>
        <div class="studio"><div class="turn"></div><time></time><div class="asset"></div></div>
        <footer><div class="players"></div><div class="track"></div></footer>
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
    const contenders = d.finalists || (d.scores || []).map((_, i) => i);
    const best = Math.max(...contenders.map(i => d.scores[i]));
    const winners = d.names?.filter((_, i) => contenders.includes(i) && d.scores[i] === best) || [];
    const banner = d.screen === "title" ? "Titelscherm"
      : live ? d.category : final ? (winners.length > 1 ? "Gelijkspel" : d.finalists ? "Winnaar dagfinale" : "Winnaar") : "Tussenstand";
    const title = live ? d.prompt : final ? winners.join(" & ") : d.title || "Wachten op de quizmaster";
    const splash = root.querySelector(".splash");
    splash.hidden = d.screen !== "title" || (splash.complete && !splash.naturalWidth);
    root.querySelector("main").className = !live ? "standings" : d.memory ? "memory" : d.clues?.length ? "board" : "";
    root.querySelector(".status").textContent = d.total ? `Ronde ${d.round}  ·  Vraag ${d.index+1} / ${d.total}` : "";
    this.updateMedia(root.querySelector(".asset"));
    root.querySelector(".turn").textContent = d.names?.[d.active] || "";
    root.querySelector("article").innerHTML = `<div class="heading">${escapeHTML(banner)}</div>
      <h1>${escapeHTML(title)}</h1>${live ? `${clues(d)}
      <div class="answers">${d.answers.map(a => a.owner != null && a.text
        ? `<div><b class="group-${a.owner < 0 ? "free" : d.clues?.length ? d.answers.indexOf(a) : "plain"}">${a.owner < 0 ? "–" : Math.ceil(a.change ?? d.points)}</b><span>${escapeHTML(a.text)}</span></div>`
        : `<div class="unknown"><b></b><span></span></div>`).join("")}</div>` : ""}`;
    const footer = root.querySelector("footer");
    footer.className = d.names?.length > 3 ? "many" : "";
    root.querySelector(".players").innerHTML = (d.names || []).map((name,i) => `
      <div class="seat ${(final ? contenders.includes(i) && d.scores[i] === best : i === d.active) ? "active" : ""}">
      <strong>${escapeHTML(name)}</strong><b class="${d.timed ? "seconds" : ""}">${d.scores[i]}</b></div>`).join("");
    const track = root.querySelector(".track");
    track.innerHTML = progress(d);
    track.style.fontSize = d.total > 10 && live ? ".73em" : "";
    this.fit();
  }

  fit() {
    const section = this.shadowRoot.querySelector("section");
    const article = section.querySelector("article");
    const style = getComputedStyle(section);
    const available = section.clientHeight - section.querySelector("header").offsetHeight
      - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - parseFloat(style.rowGap);
    if (available <= 0) return;
    let size = 100;
    article.style.fontSize = "";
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
  button,select,input,a{border-radius:10px;padding:10px 14px;background:#353247;
    border:1px solid #ffffff16;font-weight:600;min-height:44px;text-decoration:none;color:inherit}
  button:hover,a:hover{background:#48445e}
  .tv-link{margin:12px 0;overflow-wrap:anywhere}
  .tv-link a{display:block;color:var(--gold);user-select:all;margin:6px 0}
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
  time{font-weight:bold;font-variant-numeric:tabular-nums;font-size:2.6em;color:var(--gold)}
  time.last{color:#ff7373}
  .error{margin:12px 0;white-space:pre-line}
  dialog{width:min(94vw,480px);color:inherit}
  dialog::backdrop{background:#080511cc}
  dialog h2{margin-bottom:16px}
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

function tvLink(url, label) {
  if (!url) return "<p>Geen HTTPS-adres beschikbaar voor Cast.</p>";
  return `<div class="tv-link"><small>${label}</small>
    <a target="_blank" rel="noopener noreferrer" href="${escapeHTML(url)}">${escapeHTML(url)}</a>
    ${button("copy-link","Kopieer link")}</div>`;
}

class Host extends QuizCard {
  hostMode = true;

  render() {
    const root = this.shadowRoot;
    if (!root.querySelector("main")) {
      root.innerHTML = `<style>${shared}${deskCSS}</style><main>
        <header>${mark}<nav><a target="_blank" rel="noopener" href="/slimste-mens-tv/spel">Open TV ↗</a>
        ${button("screen","Titelscherm","title")}${button("cast", "Cast naar TV")}${button("setup", "Nieuw spel", "", "primary")}</nav></header>
        <div role="alert" class="error" hidden></div>
        <div id="cast-status" role="status" hidden></div>
        <div id="cast-address"></div>
        <div id="issues" class="error" hidden></div>
        <div class="layout"><section><div id="question"></div><div class="asset"></div>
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
    this.updateMedia(root.querySelector(".asset"));
    root.querySelector("#question").innerHTML = `
      <div class="row"><span class="eyebrow">${escapeHTML(d.category)} · ${pad(d.index+1)} / ${pad(d.total)}</span>
      <span class="badge ${live ? "on" : ""}">${live ? "● Op TV" : final ? "Eindstand op TV" : d.screen === "title" ? "Titelscherm op TV" : "Voorbeeld"}</span></div>
      <h1>${escapeHTML(d.prompt)}</h1>${clues(d)}`;
    const opponent = d.finalists?.find(i => i !== d.active);
    const reward = d.finalists || (d.untimed && !d.points) ? "Goed" : "+" + d.points + (d.timed ? " s" : "");
    const note = d.untimed ? (d.points ? "Bonusvraag +10 s" : "Geen bonus")
      : d.finalists ? (d.finished ? "Finale afgelopen" : "−20 s voor " + d.names[opponent])
      : "Volgend antwoord " + reward;
    root.querySelector("#answers").innerHTML = `
      <div class="row"><h2>Antwoorden</h2><span class="note">${escapeHTML(note)}</span></div>
      ${d.answers.map((a,i) => {
        const shown = a.owner !== null;
        const who = a.owner >= 0 ? escapeHTML(d.names[a.owner]) : "Onthuld";
        return `<div class="answer ${shown ? "done" : ""}"><div><strong>${escapeHTML(a.text)}</strong>
          ${shown ? `<small>${who}</small>` : ""}</div>
          ${shown ? button("reveal", "Herstel", i, "", !live)
          : button("reveal", d.untimed ? "Fout" : "Toon", i, "", !live) +
            button("award", reward + " · " + d.names[d.active], i, "gold", !live)}</div>`;
      }).join("")}
      <div class="transport">${button("move","← Vorige",(d.gallery_start ?? d.index)-1,"",!(d.gallery_start ?? d.index))}
      ${button("screen",live ? "Toon tussenstand" : "Toon vraag",live ? "scores" : "question","primary")}
      ${d.gallery && !d.memory ? "" : d.index+1 < d.total && !d.finished ? button("move","Volgende →",d.index+1)
        : button("screen","Eindstand","final","",final)}</div>
      <small>${escapeHTML(d.title)} · Ronde ${d.round} · ${live ? (d.untimed ? "Bij fout wisselt de speler na Volgende." : "Toon onthult zonder beloning.") : "Alleen de quizmaster ziet deze vraag."}</small>`;
    root.querySelector("aside").innerHTML = `<section>
      <div class="row"><h2>Spelers</h2>${button("score","Score aanpassen")}</div>
      <small>${d.finalists?.length === 2 && d.names.length === 3
        ? "Slimste van de dag: " + escapeHTML(d.names.find((_, i) => !d.finalists.includes(i)))
        : d.gallery_done ? "Galerij afgelopen." : d.memory ? "Vul de ontbrekende antwoorden aan uit het geheugen."
        : d.gallery ? "Goed of pas gaat naar het volgende beeld." : "Klik op een naam om de speler te kiezen."}</small>
      ${d.names.map((name,i) => `<div class="player ${i === d.active ? "active" : ""}">
        ${button("active",name,i,"",d.gallery_locked || (d.finalists && !d.finalists.includes(i)))}<b class="${d.timed ? "seconds" : ""}">${d.scores[i]}</b>
        ${button("minus","−1",i)}${button("plus","+1",i)}</div>`).join("")}</section>
      <section><div class="eyebrow">Speeltijd${d.timed ? " · " + escapeHTML(d.names[d.active]) : ""}</div><div class="row"><time></time>
        <div class="row">${d.timed ? "" : button("reset_clock","Reset","","",!live)}
        ${d.untimed ? "Geen aftelling" : button("clock","Start klok","","gold",!live || d.finished || d.gallery_done || (d.timed && d.answers.every(a => a.owner != null)))}</div></div>
        ${d.gallery && !d.memory ? button("pass",d.index < d.gallery_start+9 ? "Pas → volgend beeld" : "Pas → einde reeks","","",!live)
          : d.gallery && !d.gallery_done && d.next_player == null ? button("pass","Pas → einde galerij","","",!live)
          : d.timed && !d.gallery_done && d.next_player != null ? button("pass","Pas → " + d.names[d.next_player],"","",!live) : ""}
        ${d.kind === "video" ? button("replay","Herhaal video op TV","","",!live) : ""}
      </section>`;
  }

  showDialog(title, fields, action, confirm) {
    const dialog = this.shadowRoot.querySelector("dialog");
    this.formAction = action;
    dialog.querySelector("form").innerHTML = `<h2>${title}</h2>${fields}
      <div class="error" role="alert" hidden></div>
      <div class="row">${button("close","Annuleren")}<button class="primary" type="submit">${confirm}</button></div>`;
    dialog.showModal();
  }

  async clickAction(target) {
    const {action, value} = target.dataset;
    const d = this.data;
    switch (action) {
      case "copy-link": {
        const link = target.previousElementSibling;
        try {
          await navigator.clipboard.writeText(link.href);
          target.textContent = "Gekopieerd";
        } catch {
          const range = document.createRange();
          range.selectNodeContents(link);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          target.textContent = "Kopieer de geselecteerde URL";
        }
        break;
      }
      case "guest":
      case "revoke": {
        const output = this.shadowRoot.querySelector("#guest-link");
        target.disabled = true;
        try {
          const path = await this.ha.callWS({type:"slimste_mens/guest",enable:action === "guest"});
          output.innerHTML = path ? tvLink(new URL("/slimste_mens/guest.html#" + path,
            d.cast_url || location.href).href, "Gastlink zonder login · 4 uur geldig") : "Gastlink ingetrokken.";
        } catch (e) {
          output.textContent = e.message || "Gastlink niet beschikbaar.";
        } finally {
          target.disabled = false;
        }
        break;
      }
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
        this.showDialog("Score aanpassen", `<label>Speler<select name="player">${d.names.map((name,i) =>
          `<option value="${i}" ${i === d.active ? "selected" : ""}>${escapeHTML(name)}</option>`).join("")}
          </select></label><label>${d.timed ? "Seconden" : "Punten"} erbij of eraf<input required type="number" min="-999" max="999"
          name="value" value="${Math.abs(d.points) || 1}"></label>`, "adjust", "Pas toe");
        break;
      case "cast": {
        const players = castPlayers(this.ha);
        const picker = players.length ? `<label>Kies een Google Cast-apparaat<select required name="entity">
          ${players.map(({id,name}) => `<option value="${escapeHTML(id)}">${escapeHTML(name === id ? id : name + " · " + id)}</option>`).join("")}
          </select></label>` : "<p>Geen beschikbare Google Cast-schermen gevonden.</p>";
        this.showDialog("Cast naar TV", `${picker}${tvLink(d.cast_url,"Cast-dashboard · login nodig in de browser")}
          <p>Iedereen met de gastlink kan het spel volgen zonder login. Een nieuwe link vervangt de vorige.</p>
          ${d.total ? button("guest","Gastlink maken") : "Start eerst een spel."} ${button("revoke","Gastlink intrekken")}
          <div id="guest-link" role="status"></div>`,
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
    status.textContent = "Wachten op bevestiging van " + entity_id + "…";
    this.shadowRoot.querySelector("#cast-address").innerHTML = tvLink(this.data.cast_url, "Cast-dashboard");
    try {
      if (!castPlayers(this.ha).some(p => p.id === entity_id))
        throw new Error("Dit scherm is niet meer beschikbaar. Open de lijst opnieuw.");
      const path = "slimste-mens-tv";
      if (this.ha.panels?.[path]?.require_admin)
        throw new Error("Het TV-dashboard vereist beheerdersrechten. Geef ook gewone gebruikers toegang voor Cast.");
      const config = await this.ha.callWS({type:"lovelace/config", url_path:path});
      const view = config.views?.find(v => v.path === "spel");
      if (!view || view.panel || view.type === "panel")
        throw new Error("Controleer het TV-dashboard. Cast vereist de weergave ‘spel’ zonder paneelmodus.");
      await this.ha.connection.sendMessagePromise({type:"slimste_mens/cast", entity_id});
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

// The standalone player never receives Home Assistant credentials or host state.
if (location.pathname === "/slimste_mens/guest.html") {
  const card = document.querySelector("slimste-mens-tv");
  const status = document.querySelector('[role="status"]');
  const path = location.hash.slice(1);
  let revision;
  async function poll() {
    try {
      const response = await fetch(path, {credentials:"omit", cache:"no-store", redirect:"error"});
      if ([401,403,404].includes(response.status)) {
        card.remove();
        status.hidden = false;
        status.textContent = "Gastlink verlopen of ingetrokken. Vraag de quizmaster om een nieuwe link.";
        return;
      }
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (revision !== data.revision) {
        card.data = data;
        card.received = Date.now();
        card.render();
        card.tick();
        revision = data.revision;
      }
      status.hidden = true;
      card.style.display = "";
    } catch {
      card.style.display = "none";
      status.hidden = false;
      status.textContent = "Verbinding verbroken. Opnieuw verbinden…";
    }
    setTimeout(poll, status.hidden ? 1000 : 4000);
  }
  if (/^\/api\/slimste_mens\/guest\/[\w-]+\?authSig=[\w.-]+$/.test(path)) poll();
  else {
    card.remove();
    status.textContent = "Ongeldige gastlink.";
  }
}
