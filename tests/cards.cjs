// Run from the repository root with playwright-core and an installed Edge browser.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

(async () => {
  const b = await chromium.launch({channel: process.env.BROWSER || "msedge", headless: true});
  const errors = [];
  try {
    const page = await b.newPage({viewport: {width: 1280, height: 720}});
    page.setDefaultTimeout(5000);
    page.on("pageerror", e => errors.push(e.message));
    await page.route("https://quiz.test/**", route => {
      const file = new URL(route.request().url()).pathname.split("/").pop();
      if (file === "cards.js")
        return route.fulfill({path:path.resolve("custom_components/slimste_mens/cards.js"),
          contentType:"text/javascript", headers:{"Access-Control-Allow-Origin":"*"}});
      if (file === "title.png")
        return route.fulfill({path:path.resolve("custom_components/slimste_mens/title.png")});
      if (file === "02.mp4" && route.request().headers().range) {
        const bytes = fs.readFileSync("slimste_mens/games/quizavond/media/02.mp4");
        const [start, end] = route.request().headers().range.slice(6).split("-");
        const last = end ? Math.min(Number(end), bytes.length - 1) : bytes.length - 1;
        return route.fulfill({status:206, contentType:"video/mp4", body:bytes.subarray(Number(start), last+1),
          headers:{"Accept-Ranges":"bytes","Content-Range":`bytes ${start}-${last}/${bytes.length}`}});
      }
      if (["01.png", "02.mp4"].includes(file))
        return route.fulfill({path: path.resolve("slimste_mens/games/quizavond/media", file)});
      return route.fulfill({contentType:"text/html", body:'<body style="margin:0"></body>'});
    });
    await page.route("https://cast.home-assistant.io/**", route => route.fulfill({contentType:"text/html", body:"<body></body>"}));
    await page.goto("https://cast.home-assistant.io/");
    await page.addScriptTag({type:"module",url:"https://quiz.test/cards.js"});
    await page.evaluate(() => {
      window.sent = [];
      window.cues = [];
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function(...args) {
        cues.push(this.type);
        return start.apply(this,args);
      };
      window.loadCard = type => {
        const card = document.createElement("slimste-mens-" + type);
        card.setConfig({});
        const ids = ["media_player.test","media_player.alias","media_player.other",
          "media_player.speaker","media_player.offline","media_player.second","sensor.test"];
        card.hass = {
          language:"nl-BE",
          connection: {
            subscribeMessage: async (cb, msg) => {
              window.receive = cb;
              window.sub = msg;
              return () => {};
            },
            sendMessagePromise: async msg => sent.push(msg)
          },
          states: Object.fromEntries(ids.map(id =>
            [id,{entity_id:id,state:id.endsWith("offline") ? "unavailable" : "idle",
              attributes:{friendly_name:"TV",device_class:id.endsWith("speaker") ? "speaker" : "tv"}}])),
          entities: Object.fromEntries(ids.map(id =>
            [id,{platform:id.endsWith("other") ? "webostv" : "cast", device_id:id.endsWith("alias") ? "media_player.test" : id}])),
          callWS: async () => ({views:[{path:"spel"}]}),
          callService: async (...args) => sent.push(args),
          hassUrl: url => new URL(url, location.href).href
        };
        document.body.replaceChildren(card);
      };
      loadCard("host");
    });
    const data = {
      title:"Quizavond", sets:{quizavond:"Quizavond"}, pack:"quizavond", errors:[],
      names:["Lotte","Bram","Noor"], active:1, scores:[80,110,65], round:1, category:"Opwarmer",
      index:1, total:8, screen:"question", seconds:120, remaining:110, running:false,
      timed:true, next_player:2,
      prompt:"Welke drie landen vormen de Benelux?", points:10, revision:4,
      answers:[{text:"België",owner:1},{text:"Nederland",owner:null},{text:"Luxemburg",owner:null}]
    };
    const push = state => page.evaluate(s => receive(s), state);
    const snap = async name => {
      if (!process.env.PREVIEW) return;
      fs.mkdirSync("docs", {recursive:true});
      await page.screenshot({path:"docs/"+name+".png"});
    };
    await push(data);
    assert.equal(await page.evaluate(() => sub.host), true);
    await snap("host");
    const issues = page.locator("#issues");
    const missing = {...data, errors:["quizavond/game.en.json · Vraag 16 · Bestand ontbreekt media/en-deur1.mp4"]};
    await push(missing);
    await issues.getByRole("button",{name:"Sluiten"}).click();
    assert.ok(await issues.isHidden());
    await push({...missing, scores:[80,120,65], revision:5});
    assert.ok(await issues.isHidden());
    assert.equal(await page.evaluate(() => sent.length),0);
    await push({...missing, errors:[...missing.errors,"quizavond/game.fr.json · Vraag 16 · Bestand ontbreekt media/fr-deur1.mp4"]});
    assert.ok(await issues.isVisible());
    await issues.locator('[data-action="reload"]').click();
    assert.equal(await page.evaluate(() => sent.pop().action),"reload");
    await push(data);
    assert.ok(await issues.isHidden());
    const lights = page.locator('[data-action="lights"]');
    await lights.click();
    assert.ok(await page.locator("dialog button[type=submit]").isDisabled());
    await page.locator('[data-action="close"]').click();
    await page.evaluate(() => {
      const ha = document.body.firstElementChild.ha;
      for (const [id,mode] of Object.entries({desk:"rgb",wall:"xy",lamp:"rgbw",strip:"rgbww",
        shelf:"hs",left:"rgb",right:"rgb",white:"color_temp",lost:"rgb",hidden:"rgb"})) {
        ha.states["light."+id] = {entity_id:"light."+id,state:id==="lost" ? "unavailable" : "off",
          attributes:{friendly_name:id,supported_color_modes:[mode]}};
      }
      ha.entities["light.hidden"] = {hidden:true};
    });
    await lights.click();
    assert.equal(await page.locator('input[name="light"]').count(),7);
    await page.locator('[value="light.desk"]').check();
    await page.locator('input[type="search"]').fill("wall");
    assert.equal(await page.locator('input[name="light"]:visible').count(),1);
    await page.locator('[value="light.wall"]').check();
    await page.locator('dialog button[type=submit]').click();
    assert.deepEqual(await page.evaluate(() => sent.pop()), {
      type:"slimste_mens/control",action:"lights",args:{entities:["light.desk","light.wall"]},revision:4
    });
    await push({...data,lights:["light.desk","light.wall"]});
    assert.match(await lights.innerText(),/2/);
    await lights.click();
    assert.equal(await page.locator('input[name="light"]:checked').count(),2);
    await page.locator('[data-action="restore-lights"]').click();
    assert.deepEqual(await page.evaluate(() => sent.pop().args),{entities:[]});
    const opening = {...data, index:0, total:64, category:"3-6-9", screen:"round",
      round_size:15, bonus_questions:[3,6,9,12,15]};
    await push({...opening, screen:"title"});
    assert.equal(await page.locator('[data-value="title"]').count(), 0);
    assert.equal(await page.locator("#answers button").count(), 0);
    await page.locator('[data-action="active"][data-value="0"]').click();
    assert.deepEqual(await page.evaluate(() => sent.pop().args), {value:0});
    await push(opening);
    assert.equal(await page.locator(".sequence span").count(), 15);
    const sequenceLayout = () => page.locator(".sequence span").evaluateAll(nodes => nodes.map(n => {
      const {x,y,width,height} = n.getBoundingClientRect();
      return {x,y,width,height,font:getComputedStyle(n).fontSize};
    }));
    const checkSequence = async (position, screen="question", extra={}) => {
      await push({...opening, screen, index:position-1, round_position:position, ...extra});
      const state = await page.locator(".sequence span").evaluateAll(nodes => nodes.map(n => ({
        gold:getComputedStyle(n).backgroundColor === "rgb(255, 207, 86)",
        marked:getComputedStyle(n).outlineStyle === "solid", number:Number(n.textContent)
      })));
      assert.equal(state.length, 15);
      assert.deepEqual(state.filter(s => s.gold).map(s => s.number), [3,6,9,12,15]);
      assert.deepEqual(state.filter(s => s.marked).map(s => s.number), [position]);
      assert.ok(await page.locator('.sequence [aria-current="step"]').isVisible());
    };
    const hostLayout = await sequenceLayout();
    await checkSequence(3);
    assert.deepEqual(await sequenceLayout(), hostLayout);
    await checkSequence(4, "scores");
    const oral = {...opening, untimed:true, points:0, next_player:null, answers:[{text:"A",owner:null}]};
    await push(oral);
    await page.evaluate(() => {
      const conn = document.body.firstElementChild.ha.connection;
      const send = conn.sendMessagePromise;
      conn.sendMessagePromise = async msg => {
        conn.sendMessagePromise = send;
        await send(msg);
        return {answer_cue:"wrong"};
      };
    });
    await page.getByRole("button",{name:"Fout"}).click();
    assert.equal(await page.evaluate(() => sent.pop().action), "reveal");
    await page.locator('[data-action="award"]').click();
    assert.equal(await page.evaluate(() => sent.pop().action), "award");
    assert.deepEqual(await page.evaluate(() => cues), ["sawtooth"]);
    await push({...oral, index:2, round_position:3, screen:"scores", points:10, kind:"image", media:"/01.png"});
    await page.getByRole("button",{name:/\+10 s/}).click();
    assert.equal(await page.evaluate(() => sent.pop().action), "award");
    await page.getByRole("button",{name:"Toon vraag"}).click();
    assert.deepEqual(await page.evaluate(() => sent.pop().args), {value:"question"});
    await push({...data, screen:"scores"});
    assert.ok(await page.locator('[data-action="award"]').first().isDisabled());
    assert.ok(await page.locator('[data-action="reveal"]').last().isDisabled());
    const finalists = {...data, category:"Finale", screen:"round", index:54, total:64,
      round:6, active:2, finalists:[2,0], final_mode:"bottom", choose_finalists:true};
    await push(finalists);
    assert.equal(await page.locator(".player").count(), 3);
    await page.locator('[data-action="finalists"][data-value="top"]').click();
    assert.deepEqual(await page.evaluate(() => sent.pop().args), {value:"top"});
    await page.selectOption("#final-pair","0,1");
    assert.deepEqual(await page.evaluate(() => sent.pop().args), {value:[0,1]});
    assert.equal(await page.locator("#question .eyebrow").innerText().then(s=>s.toLowerCase()), "finale");
    await push({...data, gallery:true, memory:true, gallery_done:false, gallery_start:21, index:30});
    assert.ok(!(await page.locator("#question").innerText()).includes(data.prompt));
    await page.locator('[data-action="review"]').click();
    assert.deepEqual(await page.evaluate(() => sent.pop().args), {value:0});
    await push({...data, screen:"review", review_index:0, answers:[]});
    await page.getByText("Volgende foto →").click();
    assert.deepEqual(await page.evaluate(() => sent.pop().args), {value:1});
    await push({...data, waiting_video:true});
    assert.ok(await page.locator('[data-action="clock"]').isDisabled());
    assert.equal(await page.locator('[data-action="clock"]').innerText(), "Wacht op video");
    const liveClip = {...data, kind:"video", media:"/02.mp4", video_live:true, waiting_video:true};
    await push(liveClip);
    const seek = page.locator(".tv-seek input");
    assert.ok(await seek.isDisabled());
    await push({revision:4,video_progress:{remaining:5,duration:6,duration_ms:6000,position_ms:1000}});
    assert.equal(await seek.inputValue(), "1000");
    const bar = await seek.boundingBox();
    await seek.click({position:{x:bar.width/2,y:bar.height/2}});
    const change = await page.evaluate(() => sent.pop());
    assert.equal(change.action, "video_seek");
    assert.ok(Math.abs(change.args.value - 3000) < 100);
    assert.equal(await page.locator("#tv-remaining").innerText(), "00:05 resterend");
    await page.locator(".tv-audio input").evaluate(el => {
      el.value = "35";
      el.dispatchEvent(new Event("input"));
      el.dispatchEvent(new Event("change"));
    });
    assert.equal(await page.locator(".tv-audio output").innerText(), "35%");
    assert.deepEqual(await page.evaluate(() => sent.pop()), {
      type:"slimste_mens/control", action:"video_volume", args:{value:35}, revision:4
    });
    for (const muted of [false,true]) {
      await push({revision:4,video_progress:{remaining:5,duration:6,muted}});
      const mute = page.locator('[data-action="video_mute"]');
      assert.equal(await mute.getAttribute("aria-label"), muted ? "Geluid aan" : "Dempen");
      assert.equal(await mute.locator(".silent").isVisible(),muted);
      assert.equal(await mute.locator(".sound").isVisible(),!muted);
      await mute.click();
      assert.deepEqual(await page.evaluate(() => sent.pop()), {
        type:"slimste_mens/control", action:"video_mute", args:{value:muted ? 0 : 1}, revision:4
      });
    }
    assert.equal(await page.locator(".media-button svg").count(),4);
    for (const control of await page.locator(".media-button").all()) {
      assert.equal(await control.innerText(),"");
      assert.ok(await control.getAttribute("title"));
      assert.equal(await control.getAttribute("title"),await control.getAttribute("aria-label"));
    }
    for (const action of ["video_pause","video_resume","video_skip","replay"]) {
      await page.locator(`[data-action="${action}"]`).click();
      const request = await page.evaluate(() => sent.pop());
      assert.equal(request.action, action);
      assert.equal(request.revision, 4);
      await push({...liveClip, video_paused:action==="video_pause"});
    }
    await push({...data, gallery:true, kind:"image", points:15, answers:[data.answers[1]], gallery_start:0, gallery_locked:true, next_player:null});
    assert.equal(await page.locator('.answer [data-action="pass"]').innerText(), "Pas");
    assert.match(await page.locator('.answer [data-action="award"]').innerText(), /\+15 s/);
    assert.equal(await page.locator('[data-action="reveal"],[data-action="review"]').count(), 0);
    await page.locator('.answer [data-action="pass"]').click();
    assert.equal(await page.evaluate(() => sent.pop().action), "pass");
    assert.ok(await page.locator('[data-action="active"]').first().isDisabled());
    await push({...data, untimed:true, points:0, next_player:null, next_attempt:2});
    assert.ok((await page.locator("#answers").innerText()).includes("Noor dezelfde vraag"));
    await page.getByText("Fout", {exact:true}).first().click();
    assert.deepEqual(await page.evaluate(() => sent.pop().args), {value:1});
    assert.equal(await page.locator('[data-action="clock"]').count(), 0);
    assert.match(await page.locator('[data-action="award"]').first().innerText(), /Goed/);
    const hostDuel = {...finalists, screen:"question", choose_finalists:false, remaining:65, next_player:0};
    await push(hostDuel);
    assert.deepEqual(await page.locator('.player button:first-child').allTextContents(), ["Lotte","Noor"]);
    assert.deepEqual(await page.locator('.player b').allTextContents(), ["80","65"]);
    assert.ok(!(await page.locator("aside").innerText()).includes("Bram"));
    await page.locator('[data-action="plus"][data-value="2"]').click();
    assert.deepEqual(await page.evaluate(() => sent.pop().args), {player:2, value:1});
    await page.locator('[data-action="score"]').click();
    assert.deepEqual(await page.locator('select[name="player"] option').allTextContents(), ["Lotte","Noor"]);
    await page.locator('[data-action="close"]').click();
    await push({...hostDuel, running:true, remaining:0.3});
    await page.locator("#question .winner").waitFor();
    assert.equal(await page.locator("#question h1").textContent(), "Lotte");
    assert.deepEqual(await page.locator(".player b").allTextContents(), ["80","0"]);
    await push({...hostDuel, scores:[0,110,65], finished:true, next_player:null});
    assert.equal(await page.locator("#question h1").textContent(), "Noor");
    assert.ok(!await page.locator("time").isVisible());
    assert.ok(await page.locator('[data-action="active"]').first().isDisabled());
    assert.ok(await page.locator('[data-action="award"]').first().isDisabled());
    await page.getByText("Toon laatste vraag en antwoorden").click();
    assert.deepEqual(await page.evaluate(() => sent.pop().args), {value:"final_review"});
    const recap = {...hostDuel, screen:"final_review", finished:true, scores:[0,110,65], remaining:null};
    await push(recap);
    assert.equal(await page.locator("#question h1").textContent(), data.prompt);
    assert.equal(await page.locator(".answer").count(), data.answers.length);
    await page.getByText("Terug naar winnaar").click();
    assert.deepEqual(await page.evaluate(() => sent.pop().args), {value:"winner"});
    await push(data);
    const turnPanel = page.locator(".turn-controls");
    const passButton = turnPanel.locator('[data-action="pass"]');
    const panel = await turnPanel.boundingBox();
    assert.ok(panel.y + panel.height <= (await page.locator(".roster").boundingBox()).y);
    await page.setViewportSize({width:360,height:640});
    await push({...data, running:true, answers:[...data.answers,...data.answers]});
    const passBox = await passButton.boundingBox();
    assert.ok(passBox.height >= 50 && passBox.width >= 150 && passBox.x + passBox.width <= 360);
    assert.ok(passBox.y + passBox.height <= (await page.locator("#question").boundingBox()).y);
    assert.equal(await turnPanel.locator('[data-action="clock"]').innerText(), "Pauze");
    await page.evaluate(() => window.scrollTo(0,480));
    assert.ok(await page.evaluate(() => window.scrollY > 300));
    assert.ok((await turnPanel.boundingBox()).y >= 0);
    await passButton.click();
    assert.equal(await page.evaluate(() => sent.pop().action), "pass");
    await page.evaluate(() => window.scrollTo(0,0));
    await page.setViewportSize({width:1280,height:720});
    await push(data);
    await page.locator('[data-action="pass"]').click();
    assert.equal(await page.evaluate(() => sent.pop().action), "pass");
    await page.locator('[data-action="award"]').first().click();
    assert.deepEqual(await page.evaluate(() => sent.pop()), {
      type:"slimste_mens/control", action:"award", args:{value:1}, revision:4
    });
    await page.locator('[data-action="cast"]').click();
    assert.equal(await page.locator("nav .open-tv").count(), 0);
    assert.equal(await page.locator("dialog .open-tv").getAttribute("href"),"/slimste-mens-tv/spel");
    assert.match(await page.locator(".cast-help").getAttribute("href"), /^https:\/\/cast\.home-assistant\.io\/faq\.html/);
    await page.evaluate(() => {
      const ha = document.querySelector("slimste-mens-host").ha;
      ha.entities["media_player.other"].device_id = "media_player.second";
      ha.states["media_player.other"].attributes.supported_features = 128 | 256;
      ha.states["media_player.other"].state = "off";
    });
    const checkCast = async (power,casting,disabled) => {
      assert.equal(await page.locator("#power-state").innerText(),power);
      assert.equal(await page.locator("#casting-state").innerText(),casting);
      assert.deepEqual(await page.locator(".cast-row button").evaluateAll(nodes => nodes.map(n => n.disabled)),disabled);
    };
    const updateTV = (power,state,app_id,media) => page.evaluate(({power,state,app_id,media}) => {
      const card = document.querySelector("slimste-mens-host");
      const states = card.ha.states;
      states["media_player.other"].state = power;
      states["media_player.second"].state = state;
      states["media_player.second"].attributes.app_id = app_id;
      states["media_player.second"].attributes.media_content_id = media;
      card.hass = {...card.ha, states:{...states}};
    }, {power,state,app_id,media});
    await checkCast("Aan","Niet actief",[true,false,false,true]);
    await page.selectOption("select[name=entity]", "media_player.second");
    await checkCast("Uit","Niet actief",[false,true,false,true]);
    for (const [power,state,app,media] of [
      ["off","off"],["off","standby"],["on","playing","another-app"],
      ["on","playing","CC1AD845","https://www.home-assistant.io/images/cast/splash.png"],
      ["on","playing","A078F6B0"]
    ]) {
      await updateTV(power,state,app,media);
      if (media) await checkCast("Aan","Niet actief",[true,false,false,true]);
      assert.equal(await page.locator(".logo-hint").isVisible(),!!media);
      const start = page.locator("dialog button[type=submit]");
      assert.equal(await start.getAttribute("title"),app === "A078F6B0" ? "Quiz opnieuw casten" : "Cast starten");
      assert.ok(await start.isEnabled(), "Can launch Cast from "+state);
      await start.click();
      assert.deepEqual(await page.evaluate(() => sent.pop()), {type:"slimste_mens/cast",entity_id:"media_player.second"});
      await page.locator('[data-action="cast"]').click();
    }
    await updateTV("off","off");
    for (const action of ["turn_on","turn_off","stop_cast"]) {
      if (action === "turn_off") {
        await updateTV("on","idle");
        await checkCast("Aan","Niet actief",[true,false,false,true]);
      }
      if (action === "stop_cast") {
        for (const state of ["playing","paused","buffering","idle"]) {
          await updateTV("on",state,state === "idle" ? "A078F6B0" : undefined);
          await checkCast("Aan","Actief",[true,false,false,false]);
        }
      }
      await page.locator('dialog [data-action="'+action+'"]').click();
      const stop = action === "stop_cast";
      assert.deepEqual(await page.evaluate(() => sent.pop()), ["media_player",stop ? "turn_off" : action,
        {entity_id:stop ? "media_player.second" : "media_player.other"}]);
    }
    await updateTV("on","unavailable");
    await checkCast("Niet beschikbaar","Niet beschikbaar",[true,true,true,true]);
    await updateTV("on","idle");
    await checkCast("Aan","Niet actief",[true,false,false,true]);
    assert.deepEqual(await page.locator("select option").evaluateAll(opts => opts.map(o => o.value)),
      ["media_player.test","media_player.second"]);
    await page.locator('dialog button[type=submit]').click();
    assert.deepEqual(await page.evaluate(() => sent.pop()), {type:"slimste_mens/cast",entity_id:"media_player.second"});
    assert.match(await page.locator("#cast-status").innerText(), /geladen/);
    await page.evaluate(() => loadCard("host"));
    await push(data);
    await page.locator('[data-action="cast"]').click();
    assert.equal(await page.inputValue("select[name=entity]"), "media_player.second");
    await page.locator('[data-action="close"]').click();
    await page.evaluate(() => {
      document.querySelector("slimste-mens-host").ha.states["media_player.second"].state = "unavailable";
      document.querySelector("slimste-mens-host").ha.callWS = async () => ({views:[]});
    });
    await page.locator('[data-action="cast"]').click();
    assert.equal(await page.inputValue("select[name=entity]"), "media_player.test");
    await page.locator('dialog button[type=submit]').click();
    assert.match(await page.locator("#cast-status").innerText(), /TV-dashboard/);
    assert.equal(await page.evaluate(() => sent.length), 0);
    await page.evaluate(() => {document.querySelector("slimste-mens-host").ha.entities = {};});
    await page.locator('[data-action="cast"]').click();
    assert.ok(await page.locator("dialog button[type=submit]").isDisabled());
    assert.equal(await page.locator("dialog .cast-row button:disabled").count(),4);
    assert.ok(await page.locator("dialog .open-tv").isVisible());
    await page.locator('[data-action="close"]').click();
    await push({...data, sets:{quizavond:"Quizavond",junior1:"Junior 1 · Dieren (NL)",english:"Quiz night"},
      set_languages:{quizavond:"nl",junior1:"nl",english:"en"}, pack:"junior1",
      set_variants:{quizavond:{nl:"Quizavond",en:"Quiz night",fr:"Soirée quiz"},
        junior1:{nl:"Junior 1 · Dieren (NL)",fr:"Junior 1 · Animaux (FR)"},english:{en:"Quiz night"}}});
    await page.evaluate(() => {
      window.overviews = [];
      document.querySelector("slimste-mens-host").ha.callWS = async msg => {
        overviews.push(msg);
        return [{number:1,name:"Intro",questions:[{prompt:msg.pack+" "+msg.player_language+" <b>safe</b>"}]},
          {number:2,name:"Media",questions:[{prompt:"A",kind:"image"},{prompt:"B",kind:"video"}]}];
      };
    });
    await page.locator('[data-action="setup"]').click();
    const playerLanguage = page.locator("select[name=player_language]");
    const quizPicker = page.locator("select[name=pack]");
    assert.deepEqual(await quizPicker.locator("option").allTextContents(), ["Quizavond","Junior 1 · Dieren","Quiz night"]);
    assert.deepEqual(await playerLanguage.locator("option").allTextContents(), ["Nederlands","Français"]);
    assert.equal(await playerLanguage.inputValue(), "nl");
    assert.equal(await page.evaluate(() => overviews.length),0);
    const preview = page.locator("dialog .overview");
    await preview.locator("summary").click();
    await preview.locator("li").first().waitFor();
    assert.equal(await preview.locator("li").first().textContent(),"junior1 nl <b>safe</b>");
    assert.equal(await preview.locator("li small").count(),2);
    assert.equal(await preview.locator("ol").last().getAttribute("start"),"2");
    assert.match(await preview.locator("summary").textContent(),/\(3\)/);
    await quizPicker.selectOption("english");
    assert.equal(await preview.locator("li").first().textContent(),"english en <b>safe</b>");
    await quizPicker.selectOption("junior1");
    await playerLanguage.selectOption("fr");
    assert.equal(await preview.locator("li").first().textContent(),"junior1 fr <b>safe</b>");
    await preview.locator("summary").click();
    assert.equal(await quizPicker.locator("option:checked").textContent(), "Junior 1 · Animaux");
    await page.locator('dialog button[type=submit]').click();
    assert.deepEqual(await page.evaluate(() => sent.pop().args), {pack:"junior1",player_language:"fr",names:data.names});
    await page.locator('[data-action="setup"]').click();
    await page.selectOption("select[name=pack]", "english");
    assert.deepEqual(await playerLanguage.locator("option").allTextContents(), ["English"]);
    assert.equal(await playerLanguage.inputValue(), "en");
    await page.selectOption("select[name=pack]", "quizavond");
    assert.deepEqual(await playerLanguage.locator("option").allTextContents(), ["Nederlands","English","Français"]);
    assert.equal(await playerLanguage.inputValue(), "nl");
    await page.fill("input[name=names]","A, B");
    await page.evaluate(() => {
      document.querySelector("slimste-mens-host").ha.fetchWithAuth = async (path,{method,body}) => {
        const retry = !!window.upload;
        window.upload = [path,method,JSON.parse(body.get("game")),body.get("1").name,body.get("2").name];
        return retry ? Response.json({key:"created",title:"Weekend"}) : new Response("",{status:413});
      };
    });
    await page.click('[data-action="create"]');
    await page.fill('[name="packTitle"]',"Weekend");
    const roundType = page.locator('[name="roundType"]').first();
    assert.equal(await roundType.inputValue(),"custom");
    for (const [type,count,answers] of [
      ["3-6-9",15,1],["open",3,4],["memory",3,5],["final",10,5],["gallery",30,1],["puzzle",3,3]
    ]) {
      await roundType.selectOption(type);
      assert.equal(await page.locator("dialog .entry").count(),count);
      assert.equal(await page.locator("dialog [name=answer]").count(),count*answers);
      if (type === "gallery") {
        assert.equal(await page.locator("dialog input[type=file]:required").count(),30);
        assert.deepEqual(await page.locator("[name=questionCount] option").evaluateAll(opts => opts.map(o => Number(o.value))),
          [10,20,30,40,50,60,70,80,90,100]);
      }
    }
    await page.selectOption("[name=questionCount]","1");
    assert.equal(await page.locator("dialog [name=clue]").count(),12);
    await page.locator("dialog [name=answer], dialog [name=clue]").evaluateAll(inputs =>
      inputs.forEach((input,i) => {input.value = String(i);}));
    await roundType.selectOption("custom");
    await page.click('[data-action="add-question"]');
    await page.locator('[data-action="remove-question"]').last().click();
    await page.click('[data-action="add-round"]');
    for (const [i,file] of ["01.png","02.mp4"].entries()) {
      const round = page.locator("dialog fieldset").nth(i);
      await round.locator('[name="category"]').fill("Ronde " + (i+1));
      await round.locator('[name="prompt"]').fill("Wat zie je?");
      await round.locator("textarea").fill("Vos\nBos");
      await round.locator('[type="file"]').setInputFiles("slimste_mens/games/quizavond/media/"+file);
    }
    await roundType.selectOption("puzzle");
    assert.equal(await page.inputValue("[name=questionCount]"),"1");
    assert.equal(await page.locator("[name=answer]").first().inputValue(),"0");
    await roundType.selectOption("custom");
    await page.click('[data-action="add-round"]');
    await page.locator("[name=roundType]").last().selectOption("puzzle");
    await page.selectOption("[name=questionCount]","1");
    await page.locator("dialog [name=answer], dialog [name=clue]").evaluateAll(inputs =>
      inputs.forEach((input,i) => {input.value = String(i);}));
    await page.locator('dialog button[type=submit]').click();
    assert.match(await page.locator("dialog [role=alert]").innerText(),/512/);
    await page.locator('dialog button[type=submit]').click();
    await page.waitForSelector('select[name=pack]');
    const [url,method,game,picture,clipName] = await page.evaluate(() => window.upload);
    assert.equal(game.language, "nl");
    assert.deepEqual([url,method,game.title,game.rounds.length,picture,clipName],
      ["/api/slimste_mens/games","POST","Weekend",3,"01.png","02.mp4"]);
    assert.equal(game.rounds[2].name,"Puzzel");
    const puzzleEntry = game.rounds[2].questions[0];
    assert.deepEqual(puzzleEntry.answers,["0","5","10"]);
    assert.equal(new Set(puzzleEntry.clues).size,12);
    assert.deepEqual(puzzleEntry.groups,puzzleEntry.clues.map(c => 1+Math.floor(Number(c)/5)));
    assert.deepEqual(game.rounds[1].questions[0].answers,["Vos","Bos"]);
    assert.equal(await page.inputValue("select[name=pack]"),"created");
    assert.equal(await playerLanguage.inputValue(), "nl");
    assert.equal(await playerLanguage.locator("option").count(), 1);
    assert.equal(await page.inputValue("input[name=names]"),"A, B");
    await page.locator('dialog button[type=submit]').click();
    assert.deepEqual(await page.evaluate(() => sent.pop().args), {pack:"created", player_language:"nl", names:["A","B"]});
    await page.evaluate(() => loadCard("tv"));
    assert.equal(await page.evaluate(() => sub.host), false);
    await push({...data, screen:"title", cast_check:"attempt"});
    await page.waitForFunction(() => sent.some(m => m.type === "slimste_mens/cast_ready"));
    assert.deepEqual(await page.evaluate(() => sent.pop()), {type:"slimste_mens/cast_ready",token:"attempt"});
    await page.waitForFunction(() => document.querySelector("slimste-mens-tv").shadowRoot.querySelector(".splash").naturalWidth > 0);
    await snap("title");
    await push({...opening,answer_cue:"correct"});
    await push({...opening,answer_cue:"wrong"});
    await push(opening);
    assert.deepEqual(await page.evaluate(() => cues), ["sawtooth","sine","sawtooth"]);
    assert.ok(!await page.locator(".splash").isVisible());
    assert.equal(await page.locator("article h1").textContent(), "3-6-9");
    assert.deepEqual(await page.locator(".sequence span").allTextContents(), Array.from({length:15}, (_,i) => String(i+1)));
    assert.deepEqual(await page.locator(".sequence .bonus").allTextContents(), ["3","6","9","12","15"]);
    assert.ok(await page.locator(".sequence span").last().isVisible());
    const startLayout = await sequenceLayout();
    const roundTitle = await page.locator("article h1").boundingBox();
    for (let i=1; i<=15; i++) {
      await checkSequence(i);
      assert.deepEqual(await sequenceLayout(), startLayout);
    }
    await checkSequence(12, "scores");
    assert.deepEqual(await sequenceLayout(), startLayout);
    assert.deepEqual(await page.locator("article h1").boundingBox(), roundTitle);
    await checkSequence(13, "question", {prompt:"A longer question ".repeat(12)});
    assert.deepEqual(await sequenceLayout(), startLayout);
    await checkSequence(14, "question", {kind:"image", media:"/01.png"});
    const pictureLayout = await sequenceLayout();
    assert.deepEqual(pictureLayout.map(({y,...rest}) => rest), startLayout.map(({y,...rest}) => rest));
    assert.ok(await page.locator(".asset img").isVisible());
    await push(data);
    await snap("tv");
    assert.equal(await page.locator(".brand strong").textContent(), "De slimste mens ter wereld");
    await push({...data, running:true, remaining:41.5});
    await page.waitForFunction(() => document.querySelector("slimste-mens-tv").shadowRoot.querySelector(".active b").textContent === "41");
    const puzzle = JSON.parse(fs.readFileSync("slimste_mens/games/quizavond/game.json")).rounds[2].questions[1];
    await push({...data, ...puzzle, category:"Puzzel", round:3, index:19,
      groups:puzzle.groups.map(n => n === 3 ? null : n-1),
      answers:puzzle.answers.map((text,i) => i === 2 ? {text:null,owner:null} : {text,owner:1})});
    assert.equal(await page.locator(".clues span").count(), 12);
    assert.equal(await page.locator(".clues .group-hidden").count(), 4);
    await snap("clues");
    await push(data);
    const txt = () => page.locator("main").innerText();
    assert.ok(!(await txt()).includes("Nederland"));
    await push({...data, screen:"scores", category:"Open deur"});
    assert.equal(await page.locator("article h1").innerText(), "Open deur");
    assert.ok(!(await txt()).includes(data.title));
    await push({...data, index:14, total:64});
    assert.equal(await page.locator(".track span").count(), 15);
    assert.match(await page.locator(".status").textContent(), /Vraag 15/);
    await push({...data, index:15, total:64});
    assert.equal(await page.locator(".track span").count(), 0);
    assert.doesNotMatch(await page.locator(".status").textContent(), /Vraag/);
    await push(finalists);
    assert.equal(await page.locator(".qualifier").count(), 2);
    assert.deepEqual(await page.locator(".seat.active strong").allTextContents(), ["Lotte","Noor"]);
    assert.ok((await txt()).includes("Finale"));
    const duel = {...finalists, screen:"question", choose_finalists:false, active:0};
    await push({...duel, remaining:0.6, running:true});
    assert.deepEqual(await page.locator(".seat strong").allTextContents(), ["Lotte","Noor"]);
    assert.deepEqual(await page.locator(".seat.active strong").allTextContents(), ["Lotte"]);
    await page.locator("article h1").filter({hasText:"Noor"}).waitFor();
    assert.equal(await page.locator(".heading").textContent(), "Winnaar finale");
    assert.ok(await page.locator(".heading.winner").isVisible());
    assert.deepEqual(await page.locator(".seat b").allTextContents(), ["0","65"]);
    assert.deepEqual(await page.locator(".seat.active strong").allTextContents(), ["Noor"]);
    await push({...duel, screen:"final", finished:true, scores:[80,110,0], remaining:null});
    assert.equal(await page.locator("article h1").innerText(), "Lotte");
    assert.deepEqual(await page.locator(".seat b").allTextContents(), ["80","0"]);
    await push(recap);
    assert.equal(await page.locator("article h1").textContent(), data.prompt);
    assert.deepEqual(await page.locator(".answers span").allTextContents(), data.answers.map(a => a.text));
    assert.ok(!await page.locator("time").isVisible());
    const image = {...data, media:"/01.png", kind:"image", category:"Scherp gezien", round:2, index:2,
      prompt:"Welk dier zit er verstopt in deze vormen?", answers:[{text:null,owner:null}]};
    await push(image);
    await page.waitForFunction(() => document.querySelector("slimste-mens-tv").shadowRoot.querySelector(".asset img").naturalWidth > 0);
    await snap("picture");
    await push({...image, gallery:true, category:"Galerij"});
    assert.ok(!(await txt()).includes(image.prompt));
    assert.ok(await page.locator(".asset img").isVisible());
    await push({...image, screen:"review", gallery:true, prompt:"Een vos"});
    assert.equal(await page.locator("article h1").innerText(), "Een vos");
    assert.ok(await page.locator(".asset img").isVisible());
    await push(image);
    const checkMediaLayout = async (selector, heightFraction, players) => {
      const bounds = await page.locator(selector).boundingBox();
      const size = page.viewportSize();
      assert.equal(bounds.width, size.width);
      assert.ok(bounds.height >= size.height * heightFraction);
      assert.equal(await page.locator(selector).evaluate(el => getComputedStyle(el).objectFit), "contain");
      assert.equal(await page.locator(".seat").count(), players);
      assert.equal(await page.locator(".seat.active strong").textContent(), "Bram");
      assert.ok(await page.locator(".seat").evaluateAll(seats => seats.every(seat => {
        const rect = seat.getBoundingClientRect();
        return rect.left >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight &&
          seat.scrollWidth <= seat.clientWidth + 1;
      })));
    };
    await checkMediaLayout(".asset img", .8, 3);
    assert.ok((await txt()).includes(image.prompt));
    assert.ok(await page.locator(".playback").isHidden());
    await push({...data, gallery:true, memory:true, answers:Array(10).fill({text:null,owner:null})});
    assert.equal(await page.locator(".asset img").count(), 0);
    assert.equal(await page.locator(".memory .answers .unknown").count(), 10);
    assert.ok(!(await txt()).includes(data.prompt));
    const requests = [];
    await page.route("https://quiz.test/clip-*", route => {
      const file = new URL(route.request().url()).pathname;
      requests.push(file);
      if (file === "/clip-fallback")
        return route.fulfill({contentType:"video/mp4", path:path.resolve("slimste_mens/games/quizavond/media/02.mp4")});
      if (file === "/clip-unavailable") return route.fulfill({status:503, body:""});
      return route.fulfill({contentType:"video/x-flv", body:"unsupported"});
    });
    const video = {...image, media:"/02.mp4", media_fallback:"/clip-fallback", kind:"video", replay:0};
    await push(video);
    await page.waitForFunction(() => document.querySelector("slimste-mens-tv").shadowRoot.querySelector("video")?.currentTime > 0);
    const first = await page.locator("video").elementHandle();
    await checkMediaLayout("video", .88, 3);
    assert.equal(await page.locator(".duration").textContent(), "00:06");
    await page.waitForFunction(() => {
      const el = document.querySelector("slimste-mens-tv").shadowRoot.querySelector("video");
      if (el.currentTime < 2) return false;
      el.pause();
      return true;
    });
    await page.locator(".remaining", {hasText:"00:04"}).waitFor();
    await push({...video, names:["Langste spelersnaam","Bram","Noor","Team 4","Team 5","Team 6"],
      scores:[80,110,65,123,456,789]});
    await checkMediaLayout("video", .8, 6);
    await page.setViewportSize({width:390,height:844});
    await checkMediaLayout("video", .8, 6);
    await page.setViewportSize({width:1280,height:720});
    assert.equal(await page.locator(".remaining").textContent(), "00:04");
    await push({...video, scores:[80,120,65]});
    assert.ok(await first.evaluate(el => el.isConnected));
    await push({...video, replay:1});
    assert.ok(!(await first.evaluate(el => el.isConnected)));
    assert.deepEqual(requests, []);
    await push({...video, media:"/clip-original", waiting_video:true, video_token:"current"});
    await page.waitForFunction(() => {
      const el = document.querySelector("slimste-mens-tv").shadowRoot.querySelector("video");
      return el?.currentSrc.endsWith("/clip-fallback") && el.currentTime > 0;
    });
    assert.equal(requests[0], "/clip-original");
    assert.ok(await page.evaluate(() => sent.some(m => m.type === "slimste_mens/video_progress" &&
      m.token === "current" && m.duration === 6 && m.remaining > 0)));
    const liveTV = {...video, media:"/clip-original", waiting_video:true, video_token:"current"};
    await push({...liveTV, video_paused:true});
    const pausedAt = await page.locator("video").evaluate(el => el.currentTime);
    await page.waitForTimeout(300);
    assert.equal(await page.locator("video").evaluate(el => el.currentTime), pausedAt);
    await push({...liveTV, video_paused:false});
    await page.waitForFunction(t => document.querySelector("slimste-mens-tv").shadowRoot.querySelector("video").currentTime > t, pausedAt);
    assert.ok(!(await txt()).includes(video.prompt));
    assert.equal(await page.locator("article .answers").count(), 0);
    await page.locator("video").evaluate(el => { el.playbackRate = 8; });
    await page.waitForFunction(() => sent.some(m => m.type === "slimste_mens/video_ended"));
    assert.deepEqual(await page.evaluate(() => sent.pop()), {type:"slimste_mens/video_ended",token:"current"});
    await push({...video, media:"/clip-original", video_complete:true});
    assert.ok(await page.locator(".playback").isHidden());
    assert.ok((await txt()).includes(video.prompt));
    assert.equal(await page.locator("video").count(), 0);
    await push({...video, video_token:"skip", replay:2});
    await page.waitForFunction(() => document.querySelector("slimste-mens-tv").shadowRoot.querySelector("video")?.currentTime > 0);
    await push({...video, video_complete:true, video_skipped:true, replay:2});
    assert.equal(await page.locator("video").count(), 0);
    assert.ok((await txt()).includes(video.prompt));
    await push({...video, media:"/clip-broken", media_fallback:"/clip-unavailable"});
    await page.getByText(/Controleer FFmpeg/).waitFor();
    assert.equal(requests.filter(path => path === "/clip-unavailable").length, 1);
    await push({...data, screen:"final", scores:[110,110,65]});
    assert.match(await txt(), /Lotte & Bram/);
    await push({...data, screen:"scores"});
    await snap("scores");
    assert.ok(!(await txt()).includes("Benelux"));
    await page.route("https://quiz.test/missing.png", async route => {
      await new Promise(resolve => setTimeout(resolve, 150));
      await route.fulfill({status:404, body:""});
    });
    await page.evaluate(state => {
      loadCard("tv");
      receive(state);
      document.querySelector("slimste-mens-tv").shadowRoot.querySelector(".splash").src = "https://quiz.test/missing.png";
    }, {...data, screen:"title", cast_check:"fallback"});
    await page.waitForFunction(() => sent.some(m => m.token === "fallback"));
    assert.ok(await page.locator(".splash").isHidden());
    assert.match(await txt(), /Quizavond/i);
    // Relay actual TV playback reports to a second, muted quizmaster card.
    await page.evaluate(state => {
      const tv = document.querySelector("slimste-mens-tv");
      const host = document.createElement("slimste-mens-host");
      host.setConfig({});
      let seekId = 0;
      host.hass = {...tv.ha, connection:{
        subscribeMessage: async cb => { window.hostPush = cb; return () => {}; },
        sendMessagePromise: async msg => {
          if (msg.action === "replay") return liveVideo(false, host.data.replay + 1);
          if (msg.action !== "video_seek") throw Error("Unexpected preview command " + msg.type);
          const position_ms = msg.args.value;
          seekId++;
          hostPush({...host.data, playback:{...host.data.playback, position_ms}});
          receive({...tv.data, video_token:"sync-0-" + seekId, video_position_ms:position_ms});
        }
      }};
      document.body.append(host);
      window.liveVideo = (pause=false, replay=0, audio={}) => {
        const shared = {...state, replay, video_live:true, video_paused:pause, ...audio};
        hostPush({...shared, playback:replay === tv.data.replay ? host.data?.playback : undefined});
        receive({...shared, video_token:"sync-" + replay + "-" + seekId});
      };
      tv.connection.sendMessagePromise = async msg => {
        if (msg.type === "slimste_mens/video_progress")
          hostPush({revision:state.revision, video_progress:msg});
      };
      window.preview = () => host.shadowRoot.querySelector("video");
      window.screenVideo = () => tv.shadowRoot.querySelector("video");
      liveVideo();
    }, video);
    await page.waitForFunction(() => preview()?.currentTime > .5 && !preview().paused);
    assert.ok(await page.evaluate(() => preview().muted && !preview().controls &&
      Math.abs(preview().currentTime - screenVideo().currentTime) < .35));
    await page.evaluate(() => { preview().pause(); preview().currentTime = 0; });
    await page.waitForFunction(() => !preview().paused && preview().muted &&
      Math.abs(preview().currentTime - screenVideo().currentTime) < .3);
    await page.evaluate(() => liveVideo(true));
    await page.waitForFunction(() => preview().paused && screenVideo().paused &&
      Math.abs(preview().currentTime - screenVideo().currentTime) < .1);
    const scrub = ms => page.locator(".tv-seek input").evaluate((el, target) => {
      el.value = String(target);
      el.dispatchEvent(new Event("input"));
      el.dispatchEvent(new Event("change"));
    }, ms);
    await scrub(4000);
    await page.waitForFunction(() => preview().paused && screenVideo().paused &&
      Math.abs(preview().currentTime - 4) < .1 && Math.abs(screenVideo().currentTime - 4) < .1);
    await page.evaluate(() => {
      window.beforeAudio = screenVideo();
      liveVideo(true, 0, {video_volume:35, video_muted:true, video_mute_id:1});
    });
    await page.waitForFunction(() => screenVideo().muted && screenVideo().volume === .35 &&
      preview().muted && preview().paused && screenVideo().paused);
    await page.evaluate(() => liveVideo(true, 0, {video_volume:35, video_muted:false, video_mute_id:2}));
    await page.waitForFunction(() => !screenVideo().muted && screenVideo().volume === .35 &&
      screenVideo() === beforeAudio && preview().muted && screenVideo().paused);
    await page.evaluate(() => { preview().muted = false; });
    await page.waitForFunction(() => preview().muted && !screenVideo().muted);
    await page.evaluate(() => liveVideo(false));
    await page.waitForFunction(() => !preview().paused && !screenVideo().paused);
    await scrub(500);
    await page.waitForFunction(() => !preview().paused && !screenVideo().paused &&
      screenVideo().currentTime < 2 && preview().muted && Math.abs(preview().currentTime - screenVideo().currentTime) < .3);
    await page.evaluate(() => liveVideo(false, 0, {video_volume:62, video_muted:true, video_mute_id:3}));
    await page.waitForFunction(() => screenVideo().muted && screenVideo().volume === .62 &&
      !screenVideo().paused && preview().muted && !preview().paused);
    await page.evaluate(() => liveVideo(false, 0, {video_volume:62, video_muted:false, video_mute_id:4}));
    await page.waitForFunction(() => !screenVideo().muted && screenVideo().volume === .62 &&
      !screenVideo().paused && preview().muted && !preview().paused && screenVideo() === beforeAudio);
    await page.evaluate(() => { window.oldPreview = preview(); liveVideo(false, 1); });
    await page.waitForFunction(() => preview() !== oldPreview && preview().currentTime > .1);
    assert.ok(await page.evaluate(() => preview().muted && !oldPreview.isConnected));
    await page.evaluate(state => {
      hostPush({...state, replay:1, video_live:false});
      receive({...state, replay:1, video_complete:true, video_skipped:true});
    }, video);
    assert.equal(await page.locator("video").count(), 0);
    const replayButton = page.locator('.tv-controls [data-action="replay"]');
    assert.equal(await replayButton.innerText(), "Herhaal video op TV");
    // Both cards share this test page, so the full-screen TV covers the host.
    await replayButton.evaluate(button => button.click());
    await page.waitForFunction(() => screenVideo()?.currentTime > .1 && preview()?.currentTime > .1);
    await page.evaluate(() => { screenVideo().currentTime = screenVideo().duration - .1; });
    await page.waitForFunction(() => screenVideo()?.ended);
    await page.evaluate(state => {
      hostPush({...state, replay:2, video_live:false});
      receive({...state, replay:2, video_complete:true});
    }, video);
    assert.equal(await page.locator("video").count(), 0);
    await replayButton.evaluate(button => button.click());
    await page.waitForFunction(() => screenVideo()?.currentTime > .1 && preview()?.currentTime > .1);
    assert.deepEqual(errors, []);
    for (const [language, title, setup, question, invalid] of [
      ["en-GB", "The smartest in the world", "New game", "Question", "Missing file"],
      ["fr-BE", "Le plus malin du monde", "Nouvelle partie", "Question", "Fichier introuvable"],
      ["nl", "De slimste mens ter wereld", "Nieuw spel", "Vraag", "Bestand ontbreekt"],
      ["de", "The smartest in the world", "New game", "Question", "Missing file"],
    ]) {
      for (const type of ["host", "tv"]) {
        await page.evaluate(({type, language, data}) => {
          loadCard(type);
          receive(data);
          const card = document.body.firstElementChild;
          card.hass = {...card.ha, locale:{language}};
        }, {type, language, data:{...data, errors:["pack · Vraag 3 · Bestand ontbreekt a.png"]}});
        assert.equal(await page.locator(".brand strong").textContent(), title);
        if (type === "host") {
          assert.equal(await page.locator('[data-action="setup"]').textContent(), setup);
          assert.ok((await page.locator("#issues").textContent()).includes(`pack · ${question} 3 · ${invalid} a.png`));
          assert.ok((await page.locator("#question").textContent()).includes(data.prompt));
          await page.locator('[data-action="setup"]').click();
          assert.equal(await page.locator("dialog h2").textContent(), setup);
        } else {
          assert.ok((await page.locator(".status").textContent()).includes(question));
          await push({...data, screen:"title"});
          if (language !== "nl") {
            assert.ok(await page.locator(".splash").isHidden());
            assert.equal((await page.locator(".translated-title").innerText()).replace(/\s+/g," ").toLowerCase(), title.toLowerCase());
          }
        }
      }
    }
    assert.deepEqual(errors, []);
    // The receiver stays English while the quizmaster changes game languages.
    await page.evaluate(() => {
      loadCard("tv");
      const card = document.body.firstElementChild;
      card.hass = {...card.ha, locale:{language:"en-US"}};
    });
    for (const [player_language, round, winner, exit] of [
      ["nl","Ronde","Winnaar finale","Toon Home Assistant"],
      ["fr","Manche","Vainqueur de la finale","Afficher Home Assistant"],
      ["en","Round","Final winner","Show Home Assistant"],
      ["nl","Ronde","Winnaar finale","Toon Home Assistant"],
    ]) {
      const state = {...duel, player_language, round:6, remaining:null, running:false};
      await push({...state, screen:"round"});
      assert.equal(await page.locator(".heading").textContent(), round + " 6");
      assert.equal(await page.locator(".exit").getAttribute("aria-label"), exit);
      assert.ok(await page.locator(".exit").isHidden(), "No navigation icon on Cast");
      await push({...state, screen:"final", finished:true, scores:[80,110,0]});
      await page.evaluate(() => {
        const card = document.body.firstElementChild;
        card.hass = {...card.ha, locale:{language:"en-US"}};
      });
      assert.equal(await page.locator(".heading").textContent(), winner);
      assert.equal(await page.locator(".status").textContent(), round + " 6");
    }
    assert.deepEqual(errors, []);
    await page.evaluate(() => loadCard("host"));
    for (const [player_language, setup, label] of [
      ["fr", "Nouvelle partie", "Langue du jeu"],
      ["en", "New game", "Game language"],
      ["nl", "Nieuw spel", "Speltaal"],
    ]) {
      await push({...data, player_language, set_languages:{quizavond:"nl"}});
      await page.evaluate(() => {
        const card = document.body.firstElementChild;
        card.hass = {...card.ha, locale:{language:"en-US"}};
      });
      assert.equal(await page.locator('[data-action="setup"]').textContent(), setup);
      await page.locator('[data-action="setup"]').click();
      assert.equal(await page.getByLabel(label).inputValue(), "nl");
      await page.locator('[data-action="close"]').click();
    }
    assert.deepEqual(errors, []);
    const mobile = await b.newPage({viewport:{width:390,height:844},hasTouch:true});
    mobile.on("pageerror", e => errors.push(e.message));
    await mobile.route("https://quiz.test/**", route => {
      if (route.request().url().endsWith("cards.js"))
        return route.fulfill({path:path.resolve("custom_components/slimste_mens/cards.js"),contentType:"text/javascript"});
      return route.fulfill({contentType:"text/html",body:'<body style="margin:0"><button id="menu" style="height:56px">Menu</button></body>'});
    });
    await mobile.goto("https://quiz.test/slimste-mens-tv/spel");
    await mobile.addScriptTag({type:"module",url:"https://quiz.test/cards.js"});
    await mobile.evaluate(state => {
      const card = document.createElement("slimste-mens-tv");
      card.hass = {language:"en",connection:{subscribeMessage:async cb => {
        window.receive = cb;
        cb({...state,screen:"title"});
        return () => {};
      }}};
      document.body.append(card);
    },data);
    const toggle = mobile.locator(".exit");
    const stage = mobile.locator("main");
    assert.equal((await stage.boundingBox()).y,0);
    assert.equal((await toggle.boundingBox()).width,44);
    assert.equal(await toggle.getAttribute("aria-label"),"Show Home Assistant");
    await toggle.tap();
    assert.equal((await stage.boundingBox()).y,56);
    assert.equal(await mobile.evaluate(() => document.elementFromPoint(10,10).id),"menu");
    assert.equal(await toggle.getAttribute("aria-label"),"Full screen");
    await mobile.evaluate(state => receive(state),data);
    assert.equal((await stage.boundingBox()).y,56);
    await toggle.tap();
    assert.equal((await stage.boundingBox()).y,0);
    assert.equal(mobile.url(),"https://quiz.test/slimste-mens-tv/spel");
    assert.deepEqual(errors,[]);
    await mobile.close();
    console.log("Dashboard smoke tests passed.");
  } finally { await b.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
