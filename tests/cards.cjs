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
      const file = route.request().url().split("/").pop();
      if (file === "title.png")
        return route.fulfill({path:path.resolve("custom_components/slimste_mens/title.png")});
      if (["01.png", "02.mp4"].includes(file))
        return route.fulfill({path: path.resolve("slimste_mens/games/quizavond/media", file)});
      return route.fulfill({contentType:"text/html", body:'<body style="margin:0"></body>'});
    });
    await page.goto("https://quiz.test/");
    await page.addScriptTag({path:"custom_components/slimste_mens/cards.js"});
    await page.evaluate(() => {
      window.sent = [];
      window.loadCard = type => {
        const card = document.createElement("slimste-mens-" + type);
        card.setConfig({});
        card.hass = {
          connection: {
            subscribeMessage: async (cb, msg) => {
              window.receive = cb;
              window.sub = msg;
              return () => {};
            },
            sendMessagePromise: async msg => sent.push(msg)
          },
          states: {"media_player.test": {entity_id:"media_player.test", attributes:{}}},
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
    await page.locator('[data-action="pass"]').click();
    assert.equal(await page.evaluate(() => sent.pop().action), "pass");
    await page.locator('[data-action="award"]').first().click();
    assert.deepEqual(await page.evaluate(() => sent.pop()), {
      type:"slimste_mens/control", action:"award", args:{value:1}, revision:4
    });
    await page.locator('[data-action="cast"]').click();
    await page.locator('dialog button[type=submit]').click();
    assert.deepEqual(await page.evaluate(() => sent.pop()), ["cast","show_lovelace_view",
      {entity_id:"media_player.test",dashboard_path:"slimste-mens-tv",view_path:"spel"}]);
    await page.locator('[data-action="setup"]').click();
    await page.fill("input[name=names]","A, B");
    await page.locator('dialog button[type=submit]').click();
    assert.deepEqual(await page.evaluate(() => sent.pop().args), {pack:"quizavond", names:["A","B"]});
    await page.evaluate(() => loadCard("tv"));
    assert.equal(await page.evaluate(() => sub.host), false);
    await push({...data, screen:"title"});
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
    const video = {...image, media:"/02.mp4", kind:"video", replay:0};
    await push(video);
    await page.waitForFunction(() => document.querySelector("slimste-mens-tv").shadowRoot.querySelector("video")?.currentTime > 0);
    const first = await page.locator("video").elementHandle();
    await push({...video, scores:[80,120,65]});
    assert.ok(await first.evaluate(el => el.isConnected));
    await push({...video, replay:1});
    assert.ok(!(await first.evaluate(el => el.isConnected)));
    await push({...data, screen:"final", scores:[110,110,65]});
    assert.match(await txt(), /Lotte & Bram/);
    await push({...data, screen:"scores"});
    await snap("scores");
    assert.ok(!(await txt()).includes("Benelux"));
    assert.deepEqual(errors, []);
    console.log("Dashboard smoke tests passed.");
  } finally { await b.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
