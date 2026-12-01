const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.BASE_URL || "http://127.0.0.1:8818";

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true, isMobile: true, reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route((url) => !url.href.startsWith(base) && !url.href.includes("adsbygoogle"), (route) => route.abort());
    await page.route("**/adsbygoogle.js?*", (route) => route.fulfill({
      contentType: "application/javascript",
      body: `
const queue = window.adsbygoogle;
function handle(option) {
  if (option.onReady) return option.onReady();
  option.beforeReward(() => {
    if (!navigator.userActivation.isActive) throw new Error("Expected one tap");
    option.beforeAd();
    window.finishTestAd = (viewed) => {
      if (viewed) option.adViewed();
      else option.adDismissed();
      option.afterAd();
      option.adBreakDone({ breakStatus: viewed ? "viewed" : "dismissed" });
    };
    window.testAds = (window.testAds || 0) + 1;
  });
}
queue.push = handle;
queue.forEach(handle);
`,
    }));
    await page.route("**/juegos/bio-lab-defense/game.js?*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        // The scripted coordinates below exercise the original campaign layout.
        body: (await response.text()).replaceAll("fixedLayout: true", "fixedLayout: false") + `
window.testRun = {
  get state() { return { state: match.state, wave: match.wave, hero: match.hero?.id,
    cooldown: match.hero?.abilityCooldown, x: match.hero?.x, y: match.hero?.y, hp: match.hp, time: match.time }; },
  spawnNearHero() {
    match.spawn();
    Object.assign(match.enemies.at(-1), { x: match.hero.x + 15, y: match.hero.y });
  },
  triggerFinale() {
    match.queue = match.queue.filter(entry => entry.boss);
    match.enemies = [];
    match.spawn();
    const boss = match.enemies[0];
    match.damage(boss, boss.maxHp * 0.55, "#fff", { piercing: true });
  },
  inspectCoverage(inRange) {
    const enemy = fireChoices[$("fire-choice").selectedIndex];
    const tower = match.towers[0];
    const original = { x: enemy.x, y: enemy.y };
    Object.assign(enemy, inRange ? { x: tower.x + 55, y: tower.y } : { x: WIDTH - 30, y: 25 });
    inspectFireTarget();
    Object.assign(enemy, original);
  },
  winContract() { match.kills = 15; match.state = "won"; },
  towerCap() {
    const type = BLUEPRINTS[0];
    for (let y = 24; y < HEIGHT - 24; y += 38) {
      for (let x = 24; x < WIDTH - 24; x += 38) {
        if (match.towers.length === 4) return match.checkPlacement(type, x, y);
        if (!match.checkPlacement(type, x, y)) match.place(type, x, y);
      }
    }
  },
  loseConsole() {
    for (let i = 0; i < 4; i++) {
      match.spawn();
      Object.assign(match.enemies.at(-1), { x: match.console.x, y: match.console.y, wp: 2, coverageGaps: [0, 4] });
    }
  },
  mirrorPhase() {
    match.queue.unshift(match.planWave(match.maxWaves).order.find((entry) => entry.mirror));
    match.spawn();
    const boss = match.enemies.at(-1);
    match.damage(boss, boss.maxHp * 0.8, "#fff", { piercing: true });
  },
  previewFinalWave() {
    match.wave = match.maxWaves - 1;
    match.preview = match.planWave(match.maxWaves);
  },
  awakenViruela() {
    match.queue = [match.planWave(match.maxWaves).order.find((entry) => entry.zero)];
    match.spawn();
    const boss = match.enemies.at(-1);
    match.damage(boss, boss.maxHp * 0.4, "#fff", { piercing: true });
  },
  breakViruelaNodes() {
    for (const node of match.zeroNodes) match.damage(node, node.hp, "#fff", { piercing: true });
  },
  finishCurrentWave() {
    match.enemies = [];
    this.leakRegularEnemy();
    match.enemies[0].coverageGaps = [0, 4];
    match.queue = [];
    match.shots = [];
    match.mirrorOrders = [];
    match.tick();
  },
  breakTestShield() {
    match.spawn();
    const target = match.enemies.at(-1);
    target.shield = 8;
    match.damage(target, 8, "#fff");
  },
  barrierActive() { return match.barrier.until > match.time; },
  leakRegularEnemy() {
    match.spawn();
    const enemy = match.enemies.at(-1);
    enemy.wp = enemy.path.points.length - 1;
    [enemy.x, enemy.y] = enemy.path.points.at(-1);
    return enemy.name;
  },
  prepareBlackout() {
    const { x, y } = match.routeEvent.blackout;
    selected = match.place(BLUEPRINTS[0], x, y + 56) || match.place(BLUEPRINTS[0], x, y - 56);
    blueprint = null;
    match.wave = match.routeEvent.wave - 2;
    match.preview = match.planWave(match.wave + 1);
    return !!selected;
  },
  nextPreparation() {
    match.wave++;
    match.preview = match.planWave(match.wave + 1);
  },
};`,
      });
    });
    await page.addInitScript(() => {
      if (!localStorage.getItem("biolab_save_v1"))
        localStorage.setItem("biolab_save_v1", JSON.stringify({
          unlockedLevel: 31, bioGems: 61, stars: Array(22).fill(1).with(13, 0),
        }));
    });
    await page.goto(base + "/juegos/bio-lab-defense/");
    const codex = page.getByRole("dialog", { name: "Enciclopedia del laboratorio" });
    await page.locator("#home-codex").tap();
    const sprites = new Set();
    for (const [category, total] of [["Torres", 12], ["Enemigos", 10], ["Jefes", 8]]) {
      await codex.getByRole("button", { name: category, exact: true }).tap();
      const entries = codex.locator("#codex-list button");
      assert.equal(await entries.count(), total);
      for (const entry of await entries.all()) {
        await entry.tap();
        assert.equal(await codex.locator("h3").textContent(), await entry.textContent());
        const sprite = await codex.locator("#codex-detail canvas").evaluate((canvas) => {
          const hasPixels = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height)
            .data.some((pixel, index) => index % 4 === 3 && pixel > 0);
          return hasPixels ? canvas.toDataURL() : null;
        });
        assert.ok(sprite);
        sprites.add(sprite);
      }
    }
    assert.equal(sprites.size, 30);
    await codex.getByRole("button", { name: "Enemigos", exact: true }).tap();
    const search = codex.getByRole("searchbox", { name: "Buscar en esta categoría" });
    await search.fill("bacteriofago");
    assert.equal(await codex.locator("#codex-list button").count(), 1);
    await codex.getByRole("heading", { name: "Bacteriófago T4" }).waitFor();
    await codex.getByText("Láser · +25 %", { exact: true }).waitFor();
    await codex.getByText("Térmico · −25 %", { exact: true }).waitFor();
    await codex.getByRole("button", { name: /Nano-Láser.*ATP/ }).tap();
    assert.equal(await codex.locator("h3").textContent(), "Nano-Láser");
    assert.equal(await page.evaluate(() => document.activeElement.id), "codex-entry-title");
    await codex.getByRole("button", { name: /Volver a Bacteriófago T4/ }).tap();
    assert.equal(await search.inputValue(), "bacteriofago");
    assert.equal(await codex.locator("#codex-list button").count(), 1);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.tower), "nanolaser");
    await search.fill("sin coincidencias");
    await codex.getByText("No hay fichas que coincidan.").waitFor();
    assert.equal(await codex.locator("#codex-detail").isVisible(), false);
    await codex.getByRole("button", { name: "Torres", exact: true }).tap();
    assert.equal(await search.inputValue(), "");
    await search.fill("bio-reactor");
    await codex.getByText("260 ATP/min", { exact: true }).waitFor();
    await codex.getByText("1,75 s", { exact: true }).waitFor();
    await codex.getByRole("button", { name: "Cerrar" }).tap();
    await page.locator("#operations-button").tap();
    await page.getByRole("heading", { name: "Nanobots de campaña" }).waitFor();
    assert.deepEqual(await page.locator("#heroes h3").allTextContents(), [
      "Óptix · Reconocimiento", "Crión · Control térmico", "Volt · Antiescudos", "Helio · Asalto",
      "Vatio · Energía de emergencia", "Nexo · Control de rutas",
    ]);
    assert.equal(await page.locator(".hero-art").count(), 6);
    assert.match(await page.locator("#fielded-hero").textContent(), /Óptix/);
    const heroFilter = page.getByLabel("Filtrar nanobots");
    const contractFilter = page.getByLabel("Filtrar contratos");
    await heroFilter.selectOption("owned");
    assert.deepEqual(await page.locator("#heroes h3").allTextContents(), ["Óptix · Reconocimiento"]);
    await heroFilter.selectOption("locked");
    assert.equal(await page.locator("#heroes h3").count(), 5);
    await contractFilter.selectOption("ready");
    assert.equal(await page.locator("#contracts button:disabled").count(), 0);
    assert.equal(await page.locator("#contracts button").count(), 5);
    assert.equal(await page.locator('[data-operation="contract-escolta"]').count(), 0);
    await contractFilter.selectOption("all");
    assert.equal(await page.locator('[data-operation="contract-escolta"]').isDisabled(), true);
    await heroFilter.selectOption("all");
    await page.getByText("Entre disparos").first().waitFor();
    await page.locator("#heroes article").filter({ hasText: "Óptix" }).getByText("Recarga · 12 s").waitFor();
    await page.locator('[data-operation="buy-vega"]').tap();
    await page.locator('[data-operation="equip-vega"]').tap();
    assert.match(await page.locator("#operations-balance").textContent(), /6 biogemas/);
    assert.match(await page.locator("#fielded-hero").textContent(), /Helio/);
    const cryoProgress = page.getByRole("progressbar", { name: "Anuncios completados para desbloquear a Crión" });
    assert.equal(await cryoProgress.getAttribute("max"), "2");
    const ad = page.locator('[data-operation="ad-mara"]');
    for (const [index, viewed] of [false, true, true].entries()) {
      await ad.tap();
      await page.waitForFunction((n) => window.testAds === n, index + 1);
      await page.evaluate((it) => finishTestAd(it), viewed);
      if (index === 0) assert.equal(await cryoProgress.getAttribute("value"), "0");
      if (index === 1) assert.equal(await cryoProgress.getAttribute("value"), "1");
    }
    await page.locator('[data-operation="equip-mara"]').waitFor();
    await heroFilter.selectOption("owned");
    assert.equal(await page.locator("#heroes h3").count(), 3);
    await page.reload();
    await page.locator("#operations-button").tap();
    assert.equal(await page.locator('[data-operation="equip-vega"]').isDisabled(), true);
    await page.locator('[data-operation="equip-mara"]').waitFor();
    const mastery = page.locator('[data-operation="contract-mastery-4"]');
    await mastery.getByText("Jugar desafío").waitFor();
    assert.equal(await page.locator('[data-operation="contract-mastery-14"]').isDisabled(), true);
    await mastery.tap();
    await page.locator("#sector").getByText("Cuatro puestos").waitFor();
    await page.locator("#tower-limit").getByText("0/4 instaladas").waitFor();
    assert.equal(await page.locator("#supplies").isVisible(), false);
    await page.locator("#next").tap();
    await page.evaluate(() => testRun.winContract());
    await page.getByRole("heading", { name: "Nuevo récord de maestría" }).waitFor();
    await page.getByRole("button", { name: "Volver a maestría" }).tap();
    await page.locator("#mastery").getByText("Medalla de maestría obtenida").waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.dataset.operation), "contract-mastery-4");
    await page.locator('[data-operation="contract-guardia"]').tap();
    assert.equal(await page.locator("#supplies").isVisible(), false);
    assert.equal(await page.locator("#field-specials").isVisible(), false);
    assert.match(await page.evaluate(() => testRun.towerCap()), /máximo de torres/);
    await page.getByText("4/4 instaladas", { exact: true }).waitFor();
    assert.match(await page.locator('[data-type="nanolaser"]').textContent(), /Límite/);
    await page.locator("#entry-start-a").tap();
    await page.locator("#field-codex").tap();
    await codex.getByRole("heading", { name: "Nano-Láser" }).waitFor();
    const guidePausedAt = await page.evaluate(() => testRun.state.time);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.equal(await page.evaluate(() => testRun.state.time), guidePausedAt);
    await page.keyboard.press("Escape");
    await codex.waitFor({ state: "hidden" });
    await page.waitForFunction((time) => testRun.state.time > time, guidePausedAt);
    await page.evaluate(() => testRun.winContract());
    await page.getByRole("heading", { name: "Nuevo récord de élite" }).waitFor();
    await page.getByRole("button", { name: "Volver a contratos" }).tap();
    await page.locator("#contracts").getByText(/Récord personal · \d/).waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.dataset.operation), "contract-guardia");
    await page.locator("#back-operations").tap();
    assert.equal(await page.evaluate(() => document.activeElement.id), "operations-button");

    const launch = async (index) => {
      await page.locator("#campaign-button").tap();
      await page.locator(".level").nth(index).tap();
      await page.locator("#launch-mission").tap();
      const replace = page.getByRole("button", { name: "Empezar y reemplazar" });
      if (await replace.isVisible()) await replace.tap();
    };
    await launch(1);
    await page.locator("#objective-coverage-title").getByText("Consola · 0 % del acceso cubierto").waitFor();
    await page.getByText(/Protege la consola · Integridad 4\/4/).waitFor();
    const board = page.locator("#board");
    await board.scrollIntoViewIfNeeded();
    const screenPoint = async (x, y) => {
      const bounds = await board.boundingBox();
      return {
        x: bounds.x + 1 + ((bounds.width - 2) * x) / 900,
        y: bounds.y + 1 + ((bounds.height - 2) * y) / 540,
      };
    };
    const devtools = await page.context().newCDPSession(page);
    const atpBeforeDrag = Number(await page.locator("#atp").textContent());
    await devtools.send("Input.dispatchTouchEvent", {
      type: "touchStart", touchPoints: [await screenPoint(220, 240)],
    });
    await page.getByText("Deja despejado el conducto.", { exact: true }).waitFor();
    await devtools.send("Input.dispatchTouchEvent", {
      type: "touchMove", touchPoints: [await screenPoint(120, 215)],
    });
    await page.getByText("Suelta para instalar · 50 ATP", { exact: true }).waitFor();
    await page.locator("#placement-analysis").getByText(/Recorrido al alcance · A/).waitFor();
    assert.match(await page.locator("#placement-analysis").textContent(), /14 de daño por impacto/);
    await devtools.send("Input.dispatchTouchEvent", {
      type: "touchMove", touchPoints: [await screenPoint(190, 215)],
    });
    await page.getByText("Punto sugerido · suelta para instalar · 50 ATP", { exact: true }).waitFor();
    assert.equal(Number(await page.locator("#atp").textContent()), atpBeforeDrag);
    await devtools.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.getByText("Nano-Láser instalada.", { exact: true }).waitFor();
    await page.locator("#objective-coverage-title").getByText(/Consola · [1-9][0-9]* % del acceso cubierto/).waitFor();
    assert.equal(Number(await page.locator("#atp").textContent()), atpBeforeDrag - 50);
    await devtools.detach();
    const { x, y } = await page.evaluate(() => testRun.state);
    const bounds = await board.boundingBox();
    await board.tap({ position: {
      x: ((bounds.width - 2) * x) / 900,
      y: ((bounds.height - 2) * y) / 540,
    } });
    assert.equal(await page.locator("#move-hero").getAttribute("aria-pressed"), "true");
    await board.tap({ position: { x: 125, y: 83 } });
    const heroPosition = await page.evaluate(() => testRun.state.x);
    assert.ok(heroPosition < 400);
    await page.reload();
    await page.locator("#home-resume-run").tap();
    assert.equal(await page.evaluate(() => testRun.state.hero), "vega");
    assert.equal(await page.evaluate(() => testRun.state.x), heroPosition);
    await page.getByRole("button", { name: "Mover a Helio" }).waitFor();
    await page.locator("#entry-start-a").tap();
    await page.evaluate(() => testRun.spawnNearHero());
    await page.locator("#focus-fire").tap();
    await page.getByRole("dialog", { name: "Concentrar fuego" }).waitFor();
    const stopped = await page.evaluate(() => testRun.state.time);
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.equal(await page.evaluate(() => testRun.state.time), stopped);
    await page.locator("#fire-details").getByText(/Vida \d+ \/ \d+/).waitFor();
    await page.evaluate(() => testRun.inspectCoverage(false));
    await page.getByText("0 torres operativas con alcance").waitFor();
    await page.getByText("La orden queda activa hasta que alguna torre pueda alcanzarlo.").waitFor();
    assert.equal(await page.locator("#fire-confirm").isEnabled(), true);
    await page.evaluate(() => testRun.inspectCoverage(true));
    await page.getByText("1 torre operativa con alcance").waitFor();
    await page.locator("#fire-coverage-detail").getByText("Nano-Láser", { exact: true }).waitFor();
    await page.locator("#fire-confirm").tap();
    await page.locator("#focus-fire").getByText(/Objetivo ·/).waitFor();
    await page.locator("#focus-fire").tap();
    await page.locator("#fire-clear").tap();
    await page.locator("#focus-fire").getByText("Concentrar fuego").waitFor();
    await page.locator("#hero-ability").tap();
    assert.ok(await page.evaluate(() => testRun.state.cooldown) > 0);
    await page.evaluate(() => testRun.loseConsole());
    await page.getByText(/La consola de Muestreo fue destruida/).waitFor();
    await page.getByRole("img", { name: "Tramo hasta el objetivo · Consola · Entrada A" }).waitFor();
    await page.locator("#modal-text").getByText(/4 enemigos alcanzaron el objetivo/).waitFor();
    await page.getByRole("button", { name: "Repreparar la oleada" }).tap();
    await page.getByText(/Protege la consola · Integridad 4\/4/).waitFor();
    await page.locator("#retry-review").getByText(/Pasaron 4 enemigos fuera del alcance/).waitFor();
    await page.getByRole("button", { name: "Quitar marca del mapa" }).tap();
    assert.ok(await page.locator("#retry-review").isHidden());
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "Abandonar partida" }).tap();
    await page.locator(".level").nth(7).tap();
    await page.locator("#launch-mission").tap();
    await page.locator("#entry-start-b").tap();
    await page.locator("#barrier-action").tap();
    assert.ok(await page.evaluate(() => testRun.barrierActive()));
    assert.equal(await page.locator("#barrier-action").isDisabled(), true);
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "Abandonar partida" }).tap();
    await page.locator(".level").nth(9).tap();
    await page.locator("#launch-mission").tap();
    await page.evaluate(() => testRun.previewFinalWave());
    await page.locator("#wave-roster").getByRole("button", { name: /Jefe · Gripe de 1918/ }).tap();
    await codex.getByRole("heading", { name: "Gripe de 1918", exact: true }).waitFor();
    await codex.getByText("Virus de la gripe A (H1N1)", { exact: true }).waitFor();
    await codex.getByRole("button", { name: "Cerrar" }).tap();
    const bossBeacon = page.getByRole("button", {
      name: /Iniciar oleada .* completa\. Entrada B: .* incluye jefe/,
    });
    await bossBeacon.waitFor();
    await page.locator("#entry-start-a").tap();
    await page.evaluate(() => testRun.mirrorPhase());
    await page.locator("#combat-cue").getByText(/Fase final/).waitFor();
    await page.getByText("Refuerzos · A", { exact: true }).waitFor();
    await page.getByText("Refuerzos · B", { exact: true }).waitFor();
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "Abandonar partida" }).tap();
    await page.locator(".level").nth(15).tap();
    await page.locator("#launch-mission").tap();
    await page.getByText("Protege la terminal A · Integridad 4/4").waitFor();
    await page.locator("#objective-coverage-title").getByText("Terminal A · 0 % del acceso cubierto").waitFor();
    await page.locator("#next").tap();
    await page.waitForFunction(() =>
      !document.querySelector("#next-group-a").hidden ||
      !document.querySelector("#next-group-b").hidden);
    await page.evaluate(() => testRun.breakTestShield());
    await page.locator("#combat-cue").getByText("Escudo roto").waitFor();
    await page.evaluate(() => testRun.finishCurrentWave());
    await page.locator("#combat-cue").getByText("Terminal A asegurada").waitFor();
    await page.getByText("Protege la terminal B · Integridad 4/4").waitFor();
    await page.locator("#objective-coverage-title").getByText("Terminal B · 0 % del acceso cubierto").waitFor();
    await page.locator("#wave-debrief-title").tap();
    await page.getByText(/Entrada A · [01] fugas? \/ Entrada B · [01] fugas?/).waitFor();
    const gapText = page.locator("#wave-debrief-gap-text");
    await gapText.getByText(/Faltó cobertura.*1 enemigo/).waitFor();
    await page.locator("#wave-debrief-worst").getByText(/Mayor golpe al núcleo · −10 %/).waitFor();
    const markGap = page.locator("#wave-debrief-map");
    const yellowPixels = () => page.locator("#board").evaluate(canvas => {
      const pixels = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i] === 255 && pixels[i + 1] === 240 && pixels[i + 2] === 166) count++;
      return count;
    });
    const beforeMarking = await yellowPixels();
    await markGap.tap();
    assert.equal(await markGap.getAttribute("aria-pressed"), "true");
    await page.locator("#entry-start-a").waitFor({ state: "hidden" });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.ok(await yellowPixels() > beforeMarking);
    await markGap.tap();
    assert.equal(await markGap.getAttribute("aria-pressed"), "false");
    await page.locator("#entry-start-a").waitFor();
    const payout = await page.locator("#wave-debrief-atp").textContent();
    assert.match(payout, /Cierre de oleada.*Refuerzo/);
    await page.reload();
    await page.locator("#home-resume-run").tap();
    await page.getByText("Protege la terminal B · Integridad 4/4").waitFor();
    await page.locator("#wave-debrief-title").tap();
    assert.equal(await page.locator("#wave-debrief-atp").textContent(), payout);
    await gapText.getByText(/Faltó cobertura.*1 enemigo/).waitFor();
    await markGap.tap();
    assert.equal(await markGap.getAttribute("aria-pressed"), "true");
    await page.locator("#next").tap();
    await markGap.waitFor({ state: "hidden" });
    assert.equal(await markGap.getAttribute("aria-pressed"), "false");
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "Volver con guardado" }).tap();
    await page.locator(".level").nth(19).tap();
    await page.locator("#launch-veteran").tap();
    await page.getByRole("heading", { name: "Veterano · Carga inversa" }).waitFor();
    assert.equal(await page.locator("#next").isDisabled(), true);
    assert.equal(await page.locator("#supplies").isVisible(), false);
    assert.equal(await page.evaluate(() => testRun.state.hero), "iris");
    await page.locator("#cut-b").tap();
    await page.getByText("Línea B aislada · Enemigos más lentos.").waitFor();
    await page.locator("#next").tap();
    await page.evaluate(() => testRun.winContract());
    await page.getByRole("heading", { name: "Nuevo récord Veterano" }).waitFor();
    await page.getByRole("button", { name: "Volver al sector" }).tap();
    await page.getByText(/Récord Veterano · \d/).waitFor();
    await page.reload();
    await page.locator("#home-resume-run").tap();
    await page.getByText("Protege la terminal B · Integridad 4/4").waitFor();
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "Abandonar partida" }).tap();
    await page.locator(".level").nth(19).tap();
    await page.locator("#launch-mission").tap();
    await page.locator("#cut-b").tap();
    await page.reload();
    await page.locator("#home-resume-run").tap();
    assert.equal(await page.locator("#cut-b").getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator("#next").isDisabled(), false);
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "Abandonar partida" }).tap();
    await page.locator(".level").nth(18).tap();
    await page.locator("#launch-mission").tap();
    assert.equal(await page.evaluate(() => testRun.prepareBlackout()), true);
    const forecast = page.locator("#placement-analysis");
    await forecast.getByText("Apagón aquí en la oleada 4").waitFor();
    await page.evaluate(() => testRun.nextPreparation());
    await forecast.getByText("Sin energía en la oleada 4").waitFor();
    await forecast.getByText("Recorrido al alcance · A 0 % / B 0 %").waitFor();
    await page.locator("#next").tap();
    await forecast.getByText("Sin energía hasta el final de la oleada").waitFor();
    const leakedEnemy = await page.evaluate(() => testRun.leakRegularEnemy());
    await page.locator("#core-impact").getByText(`Núcleo −10 % · ${leakedEnemy} · Entrada`, { exact: false }).waitFor();
    assert.equal(await page.locator("#hp").textContent(), "90%");
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "Abandonar partida" }).tap();
    await page.locator(".level").nth(21).tap();
    await page.locator("#launch-mission").tap();
    await page.evaluate(() => testRun.previewFinalWave());
    await page.locator("#wave-roster").getByText(/Jefe · Viruela/).waitFor();
    await page.locator("#entry-start-b").tap();
    await page.evaluate(() => testRun.awakenViruela());
    await page.locator("#boss-name").getByText("Viruela", { exact: true }).waitFor();
    await page.getByRole("region", { name: "Nodos de la viruela" }).waitFor();
    await page.evaluate(() => testRun.breakViruelaNodes());
    await page.getByText("Nodos destruidos · Viruela expuesta").waitFor();
    assert.equal(await page.locator("#zero-state-a").textContent(), "Destruido");
    assert.equal(await page.locator("#zero-state-b").textContent(), "Destruido");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "Abandonar partida" }).tap();
    await page.locator(".level").filter({ hasText: "Eco orbital" }).tap();
    const powerMap = page.getByLabel("Ver corte de energía");
    assert.equal(await powerMap.inputValue(), "3");
    await powerMap.selectOption("4");
    await page.locator("#launch-mission").tap();
    await page.evaluate(() => testRun.nextPreparation());
    await page.locator("#power-cut-detail").getByText(/Corte anunciado/).waitFor();
    assert.ok(await page.locator("#power-cut-relocate").isHidden());
    const tapPowerBoard = async (x, y) => {
      const bounds = await board.boundingBox();
      await board.tap({ position: { x: (bounds.width - 2) * x / 900, y: (bounds.height - 2) * y / 540 } });
    };
    await tapPowerBoard(503, 241);
    await page.locator("#board-status").getByText("Nano-Láser instalada.").waitFor();
    await page.evaluate(() => testRun.nextPreparation());
    await page.locator("#power-cut-detail").getByText(/1 torre afectada/).waitFor();
    const budget = await page.locator("#atp").textContent();
    await page.locator("#power-cut-relocate").tap();
    await page.locator("#board-status").getByText(/fuera de la zona ámbar/).waitFor();
    const marker = page.getByRole("button", { name: "Confirmar traslado sugerido" });
    await marker.waitFor();
    await page.locator("#power-cut-suggestion").getByText(/Cobertura total prevista/).waitFor();
    await page.locator("#placement-analysis").getByText(/0 → 14 de daño por impacto/).waitFor();
    await page.keyboard.press("Escape");
    await marker.waitFor({ state: "hidden" });
    assert.equal(await page.locator("#atp").textContent(), budget);
    await page.locator("#power-cut-relocate").tap();
    await marker.tap();
    await marker.waitFor({ state: "hidden" });
    await page.locator("#board-status").getByText("Nano-Láser reubicada.").waitFor();
    await page.locator("#power-cut-detail").getByText(/0 torres afectadas/).waitFor();
    assert.equal(await page.locator("#atp").textContent(), budget);
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "Abandonar partida" }).tap();
    await page.locator(".level").filter({ hasText: "Cúpula partida" }).tap();
    await page.locator("#briefing-power-pads").getByText(/Plataforma A activa/).waitFor();
    await page.locator("#launch-mission").tap();
    await page.locator("#power-pads-title").getByText(/Plataforma A activa/).waitFor();
    await page.locator("#cut-a").tap();
    await tapPowerBoard(302, 166);
    await page.locator("#board-status").getByText("Nano-Láser instalada.").waitFor();
    await tapPowerBoard(302, 166);
    await forecast.getByText(/21 de daño por impacto · Plataforma \+50 %/).waitFor();
    await page.evaluate(() => testRun.nextPreparation());
    await page.locator("#power-pads-title").getByText(/Plataforma B activa/).waitFor();
    await forecast.getByText(/14 de daño por impacto/).waitFor();
    await page.locator("#next").tap();
    const legend = page.getByRole("group", { name: "Indicadores de combate" });
    await legend.getByText("Blindaje", { exact: true }).waitFor();
    await legend.getByText("Escudo", { exact: true }).waitFor();
    assert.equal(await page.locator("#next-group-a").evaluate(node => node.parentElement.id), "compact-incoming");
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "Abandonar partida" }).tap();
    await page.locator(".level").filter({ hasText: "Cúpula partida" }).tap();
    await page.locator("#briefing-finale").getByText(/Descarga de la cúpula/).waitFor();
    await page.locator("#launch-mission").tap();
    await page.locator("#cut-a").tap();
    await page.evaluate(() => testRun.previewFinalWave());
    const finale = page.getByRole("region", { name: "Descarga de la cúpula" });
    await finale.getByText(/Escudo del jefe y escoltas por A/).waitFor();
    await page.locator("#next").tap();
    await page.evaluate(() => testRun.triggerFinale());
    await page.locator("#boss-finale").getByText(/Relevo de la cúpula/).waitFor();
    const warning = page.locator("#compact-incoming #entry-warning");
    await warning.getByText(/Relevo de la cúpula · Entrada A/).waitFor();
    await page.evaluate(() => testRun.winContract());
    await page.getByRole("heading", { name: "Final de capítulo superado" }).waitFor();
    await page.locator("#modal-context").getByText("Capítulo 7 · Marea de vidrio").waitFor();
    await page.getByRole("button", { name: "Siguiente capítulo" }).tap();
    await page.getByRole("heading", { name: "Eco orbital" }).waitFor();
    assert.deepEqual(errors, []);
    console.log("Bio-Lab map beacons, hero payment and ads, contracts, equipment and Mirror warnings passed.");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
