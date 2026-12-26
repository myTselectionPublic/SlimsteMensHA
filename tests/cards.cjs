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
      if (file === "guest.html")
        return route.fulfill({path:path.resolve("custom_components/slimste_mens/guest.html")});
      if (file === "cards.js")
        return route.fulfill({path:path.resolve("custom_components/slimste_mens/cards.js"),
          contentType:"text/javascript", headers:{"Access-Control-Allow-Origin":"*"}});
      if (file === "title.png")
        return route.fulfill({path:path.resolve("custom_components/slimste_mens/title.png")});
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
          callWS: async msg => msg.type === "slimste_mens/guest"
            ? (msg.enable ? "/api/slimste_mens/guest/test?authSig=abc.def.ghi" : null) : {views:[{path:"spel"}]},
          hassUrl: url => new URL(url, location.href).href
        };
        document.body.replaceChildren(card);
      };
      loadCard("host");
    });
    const data = {
      cast_url:"https://quiz.test/slimste-mens-tv/spel",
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
    await push({...data, gallery:true, gallery_start:0, gallery_locked:true, next_player:null});
    assert.match(await page.locator('[data-action="pass"]').innerText(), /volgend beeld/);
    assert.ok(await page.locator('[data-action="active"]').first().isDisabled());
    await push({...data, untimed:true, points:0, next_player:null});
    assert.equal(await page.locator('[data-action="clock"]').count(), 0);
    assert.match(await page.locator('[data-action="award"]').first().innerText(), /Goed/);
    await push({...data, finalists:[1,2], points:-20, finished:true, next_player:null});
    assert.ok(await page.locator('[data-action="active"]').first().isDisabled());
    assert.ok(await page.locator('[data-action="award"]').first().isDisabled());
    await push(data);
    await page.locator('[data-action="pass"]').click();
    assert.equal(await page.evaluate(() => sent.pop().action), "pass");
    await page.locator('[data-action="award"]').first().click();
    assert.deepEqual(await page.evaluate(() => sent.pop()), {
      type:"slimste_mens/control", action:"award", args:{value:1}, revision:4
    });
    await page.locator('[data-action="cast"]').click();
    assert.equal(await page.locator("dialog a").getAttribute("href"), data.cast_url);
    await page.locator('[data-action="guest"]').click();
    const guestUrl = await page.locator("#guest-link a").getAttribute("href");
    assert.equal(guestUrl,"https://quiz.test/slimste_mens/guest.html#/api/slimste_mens/guest/test?authSig=abc.def.ghi");
    await page.locator('[data-action="revoke"]').click();
    assert.match(await page.locator("#guest-link").innerText(),/ingetrokken/);
    assert.deepEqual(await page.locator("select option").evaluateAll(opts => opts.map(o => o.value)),
      ["media_player.test","media_player.second"]);
    await page.locator('dialog button[type=submit]').click();
    assert.deepEqual(await page.evaluate(() => sent.pop()), {type:"slimste_mens/cast",entity_id:"media_player.test"});
    assert.match(await page.locator("#cast-status").innerText(), /geladen/);
    assert.equal(await page.locator("#cast-address a").innerText(),data.cast_url);
    await page.evaluate(() => {
      document.querySelector("slimste-mens-host").ha.callWS = async () => ({views:[]});
    });
    await page.locator('[data-action="cast"]').click();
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
    await push(data);
    await snap("tv");
    assert.equal(await page.locator(".brand strong").textContent(), "De slimste mens ter wereld");
    await push({...data, running:true, remaining:41.5});
    await page.waitForFunction(() => document.querySelector("slimste-mens-tv").shadowRoot.querySelector(".active b").textContent === "41");
    const puzzle = JSON.parse(fs.readFileSync("slimste_mens/games/quizavond/game.json")).rounds[2].questions[1];
    await push({...data, ...puzzle, category:"De rode draad", round:3, index:5,
      groups:puzzle.groups.map(n => n === 3 ? null : n-1),
      answers:puzzle.answers.map((text,i) => i === 2 ? {text:null,owner:null} : {text,owner:1})});
    assert.equal(await page.locator(".clues span").count(), 12);
    assert.equal(await page.locator(".clues .group-hidden").count(), 4);
    await snap("clues");
    await push(data);
    const txt = () => page.locator("main").innerText();
    assert.ok(!(await txt()).includes("Nederland"));
    const image = {...data, media:"/01.png", kind:"image", category:"Scherp gezien", round:2, index:2,
      prompt:"Welk dier zit er verstopt in deze vormen?", answers:[{text:null,owner:null}]};
    await push(image);
    await page.waitForFunction(() => document.querySelector("slimste-mens-tv").shadowRoot.querySelector(".asset img").naturalWidth > 0);
    await snap("picture");
    await push({...data, gallery:true, memory:true, answers:Array(10).fill({text:null,owner:null})});
    assert.equal(await page.locator(".asset img").count(), 0);
    assert.equal(await page.locator(".memory .answers .unknown").count(), 10);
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
    await push({...video, scores:[80,120,65]});
    assert.ok(await first.evaluate(el => el.isConnected));
    await push({...video, replay:1});
    assert.ok(!(await first.evaluate(el => el.isConnected)));
    assert.deepEqual(requests, []);
    await push({...video, media:"/clip-original"});
    await page.waitForFunction(() => {
      const el = document.querySelector("slimste-mens-tv").shadowRoot.querySelector("video");
      return el?.currentSrc.endsWith("/clip-fallback") && el.currentTime > 0;
    });
    assert.equal(requests[0], "/clip-original");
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
    let active = true;
    await page.route("https://quiz.test/api/slimste_mens/guest/**", route => route.fulfill(
      active ? {json:{revision:1,screen:"scores",title:"Gasttest"}} : {status:404,body:""}));
    await page.goto(guestUrl);
    await page.getByText("Gasttest").waitFor();
    active = false;
    await page.getByText(/Gastlink verlopen/).waitFor();
    assert.equal(await page.locator("slimste-mens-tv").count(),0);
    assert.deepEqual(errors, []);
    console.log("Dashboard smoke tests passed.");
  } finally { await b.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
