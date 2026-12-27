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
      window.loadCard = type => {
        const card = document.createElement("slimste-mens-" + type);
        card.setConfig({});
        const ids = ["media_player.test","media_player.alias","media_player.other",
          "media_player.speaker","media_player.offline","media_player.second","sensor.test"];
        card.hass = {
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
    const opening = {...data, index:0, total:64, category:"3-6-9", screen:"round",
      round_size:15, bonus_questions:[3,6,9,12,15]};
    await push({...opening, screen:"title"});
    assert.equal(await page.locator('[data-value="title"]').count(), 0);
    assert.equal(await page.locator("#answers button").count(), 0);
    await page.locator('[data-action="active"][data-value="0"]').click();
    assert.deepEqual(await page.evaluate(() => sent.pop().args), {value:0});
    await push(opening);
    assert.equal(await page.locator(".sequence span").count(), 15);
    const checkSequence = async (position, screen="question") => {
      await push({...opening, screen, index:position-1, round_position:position});
      const state = await page.locator(".sequence span").evaluateAll(nodes => nodes.map(n => ({
        gold:getComputedStyle(n).backgroundColor === "rgb(255, 207, 86)",
        marked:getComputedStyle(n).outlineStyle === "solid", number:Number(n.textContent)
      })));
      assert.equal(state.length, 15);
      assert.deepEqual(state.filter(s => s.gold).map(s => s.number), [3,6,9,12,15]);
      assert.deepEqual(state.filter(s => s.marked).map(s => s.number), [position]);
      assert.ok(await page.locator('.sequence [aria-current="step"]').isVisible());
    };
    await checkSequence(3);
    await checkSequence(4, "scores");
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
      assert.equal(await mute.innerText(), muted ? "Geluid aan" : "Dempen");
      await mute.click();
      assert.deepEqual(await page.evaluate(() => sent.pop()), {
        type:"slimste_mens/control", action:"video_mute", args:{value:muted ? 0 : 1}, revision:4
      });
    }
    for (const action of ["video_pause","video_resume","video_skip"]) {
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
    await page.locator('[data-action="pass"]').click();
    assert.equal(await page.evaluate(() => sent.pop().action), "pass");
    await page.locator('[data-action="award"]').first().click();
    assert.deepEqual(await page.evaluate(() => sent.pop()), {
      type:"slimste_mens/control", action:"award", args:{value:1}, revision:4
    });
    await page.locator('[data-action="cast"]').click();
    assert.equal(await page.locator("dialog a").count(), 1);
    assert.match(await page.locator(".cast-help").getAttribute("href"), /^https:\/\/cast\.home-assistant\.io\/faq\.html/);
    await page.selectOption("select[name=entity]", "media_player.second");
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
    await page.locator('[data-action="close"]').click();
    await page.locator('[data-action="setup"]').click();
    await page.fill("input[name=names]","A, B");
    await page.locator('dialog button[type=submit]').click();
    assert.deepEqual(await page.evaluate(() => sent.pop().args), {pack:"quizavond", names:["A","B"]});
    await page.evaluate(() => loadCard("tv"));
    assert.equal(await page.evaluate(() => sub.host), false);
    await push({...data, screen:"title", cast_check:"attempt"});
    await page.waitForFunction(() => sent.some(m => m.type === "slimste_mens/cast_ready"));
    assert.deepEqual(await page.evaluate(() => sent.pop()), {type:"slimste_mens/cast_ready",token:"attempt"});
    await page.waitForFunction(() => document.querySelector("slimste-mens-tv").shadowRoot.querySelector(".splash").naturalWidth > 0);
    await snap("title");
    await push(opening);
    assert.ok(!await page.locator(".splash").isVisible());
    assert.equal(await page.locator("article h1").textContent(), "3-6-9");
    assert.deepEqual(await page.locator(".sequence span").allTextContents(), Array.from({length:15}, (_,i) => String(i+1)));
    assert.deepEqual(await page.locator(".sequence .bonus").allTextContents(), ["3","6","9","12","15"]);
    assert.ok(await page.locator(".sequence span").last().isVisible());
    for (let i=1; i<=15; i++) await checkSequence(i);
    await checkSequence(12, "scores");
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
    assert.deepEqual(errors, []);
    console.log("Dashboard smoke tests passed.");
  } finally { await b.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
