import assert from "node:assert/strict";
import test from "node:test";
import { Match, BLUEPRINTS, dailySetup, suggestPlacement, reactorProduction, REACTOR_FIRST_CYCLE, upgradeCost } from "../juegos/bio-lab-defense/engine.js";
import { CONTRACTS } from "../juegos/bio-lab-defense/operations.js";
import { MISSIONS } from "../juegos/bio-lab-defense/campaign.js";
import { restoreCheckpoint } from "../juegos/bio-lab-defense/checkpoint.js";
import { Profile, normalize } from "../juegos/bio-lab-defense/profile.js";

test("legacy completion opens the next chapter with expanded profile slots", () => {
  const profile = normalize({ unlockedLevel: 10, stars: Array(10).fill(2) });
  assert.equal(MISSIONS.length, 38);
  assert.equal(profile.unlockedLevel, 11);
  assert.equal(profile.stars.length, 38);
  assert.equal(profile.medals.length, 38);
  assert.deepEqual(profile.stars.slice(0, 10), Array(10).fill(2));
});

test("the forecast reports the same timings and lanes that the engine spawns", () => {
  for (const [level, contract] of [[6, null], [22, null], ...CONTRACTS.map((c) => [c.level, c])]) {
    const match = new Match(level, null, { contract });
    match.wave = match.maxWaves - 1;
    const forecast = match.preview = match.planWave(match.maxWaves);
    assert.deepEqual(forecast.order, match.planWave(match.maxWaves).order);
    assert.equal(forecast.timeline.length, 4);
    assert.ok(forecast.order.some((entry) => entry.delay >= 90));
    assert.equal(forecast.timeline.flatMap((group) => group.lanes).reduce((a, b) => a + b), forecast.count);
    if (contract?.pressure) {
      assert.ok(forecast.lanes[1] > forecast.lanes[0]);
      assert.ok(forecast.order.filter((entry) => entry.lane === 1 && !entry.boss)
        .every((entry) => entry.speed >= 1.24));
    }
    const expected = forecast.timeline.map((group) => group.time);
    const starts = [];
    match.startWave();
    match.hp = 1000; // Measure the scheduled groups even if every early enemy leaks.
    let previous = 0;
    while (match.time < expected.at(-1) && match.state === "wave") {
      const spawned = forecast.count - match.queue.length;
      if (spawned > previous) starts.push([match.time, spawned]);
      previous = spawned;
      match.tick();
    }
    starts.push([match.time, forecast.count - match.queue.length]);
    for (const time of expected) assert.ok(starts.some(([tick]) => tick === time));
  }
  const daily = dailySetup("2026-11-23");
  assert.ok(daily.map < 3);
  assert.equal(new Match(6, daily).preview.timeline.length, 1);
});

test("signature campaign waves route and announce the configured groups without changing veteran waves", () => {
  const planned = MISSIONS.flatMap((mission, index) =>
    Object.entries(mission.tactics || {}).map(([wave, tactics]) => [index + 1, Number(wave), tactics]));
  assert.equal(planned.length, 11);
  for (const [level, wave, tactics] of planned) {
    const match = new Match(level);
    const preview = match.planWave(wave);
    assert.deepEqual(preview.tactics, tactics);
    assert.equal(new Match(level, null, { veteran: true }).planWave(wave).tactics, null);
    for (const [index, directive] of tactics.groups.entries()) {
      const group = preview.timeline[index];
      assert.equal(group.name, directive.name);
      const entries = preview.order.filter(entry => entry.groupName === directive.name);
      assert.ok(entries.length > 0);
      assert.deepEqual(group.lanes, [0, 1].map(lane => entries.filter(entry => entry.lane === lane).length));
      if (directive.lane != null) assert.ok(entries.every(entry => entry.lane === directive.lane));
      if (directive.shield) assert.ok(entries.some(entry => entry.shield >= directive.shield));
      if (directive.armor) assert.ok(entries.some(entry => entry.armor >= directive.armor));
      if (directive.speed) assert.ok(entries.every(entry => entry.speed >= directive.speed));
      if (directive.gap) assert.equal(entries[0].delay, directive.gap);
      if (directive.spacing) assert.ok(entries.slice(1).every(entry => entry.delay === directive.spacing));
    }
    match.wave = wave - 1;
    match.preview = preview;
    assert.ok(match.startWave());
    assert.deepEqual(match.queue, preview.order);
  }
});

test("campaign power cuts rotate by wave and stop affected reactors until they move", () => {
  for (const level of [27, 31]) {
    const match = new Match(level);
    assert.notDeepEqual(match.blackoutForWave(3), match.blackoutForWave(4));
    assert.equal(match.blackoutForWave(5), null);
    assert.equal(new Match(level, null, { veteran: true }).blackoutForWave(3), null);
    const spot = match.firePads.find(point => match.towerOffline(point, 3));
    assert.ok(spot);
    const reactor = match.place(BLUEPRINTS.find(type => type.id === "ribosome"), spot.x, spot.y);
    assert.ok(reactor);
    match.wave = 2;
    match.preview = match.planWave(3);
    reactor.cooldown = 0;
    assert.ok(match.startWave());
    assert.equal(match.towerOffline(reactor), true);
    match.tick();
    assert.equal(reactor.produced, 0);
    match.queue = [];
    match.tick();
    assert.equal(match.state, "build");
    const atp = match.atp;
    const outside = { x: 730, y: 156 };
    assert.equal(match.towerOffline(outside, 4), false);
    assert.ok(match.relocate(reactor, outside.x, outside.y));
    assert.equal(match.atp, atp);
    assert.ok(match.startWave());
    match.tick();
    assert.ok(reactor.produced > 0);
  }
});

test("a relocation recommendation restores power and calculates total lane coverage", async () => {
  const { routeTeamCoverage, suggestPowerRelocation } = await import("../juegos/bio-lab-defense/coverage.js");
  const match = new Match(27);
  const pad = match.firePads[1];
  const tower = match.place(BLUEPRINTS[0], pad.x, pad.y);
  assert.equal(suggestPowerRelocation(match, tower), null);
  match.wave = 2;
  match.preview = match.planWave(3);
  const before = JSON.stringify(match);
  const site = suggestPowerRelocation(match, tower);
  assert.ok(site);
  assert.equal(JSON.stringify(match), before);
  assert.equal(match.checkRelocation(tower, site.point.x, site.point.y), "");
  assert.equal(match.towerOffline(site.point, 3), false);
  assert.ok(site.lanes.some(({ after }) => after > 0));
  assert.ok(match.relocate(tower, site.point.x, site.point.y));
  for (const { lane, before, after } of site.lanes) {
    assert.equal(before, 0);
    assert.equal(after, routeTeamCoverage(match.routesForWave(3)[lane], [tower]));
  }
});

test("campaign finales apply each advertised phase once and schedule the matching reinforcements", () => {
  const finales = MISSIONS.flatMap((mission, index) => mission.finale ? [[index + 1, mission.finale]] : []);
  assert.equal(finales.length, 10);
  for (const [level, finale] of finales) {
    const match = new Match(level);
    if (match.power) assert.ok(match.selectPowerLine(0));
    match.wave = match.maxWaves - 1;
    match.preview = match.planWave(match.maxWaves);
    assert.deepEqual(match.preview.finale, finale);
    const veteran = new Match(level, null, {veteran: true});
    assert.equal(veteran.planWave(veteran.maxWaves).finale, null);
    assert.ok(match.startWave());
    match.queue = match.queue.filter(entry => entry.boss);
    match.spawn();
    const boss = match.enemies[0];
    if (boss.mirror || boss.zero) continue;
    const armor = boss.armor;
    let expectedOrders = 0;
    for (const [index, stage] of finale.stages.entries()) {
      boss.hp = boss.maxHp * (index ? 0.3 : 0.6);
      match.advanceBoss(boss);
      assert.equal(boss.phase, index + 2);
      assert.equal(match.combatCue.text, stage.name);
      if (stage.plating) assert.equal(boss.armor, armor + stage.plating);
      if (stage.releasePlating) assert.equal(boss.armor, armor);
      if (stage.shield) assert.equal(boss.shield, Math.round(boss.maxHp * stage.shield));
      if (stage.discharge) assert.equal(boss.shield, 0);
      if (stage.reinforcements) {
        const order = match.mirrorOrders.at(-1);
        assert.equal(order.lane, stage.reinforcements.lane);
        assert.equal(order.ticks, stage.reinforcements.delay);
        expectedOrders++;
      }
      match.advanceBoss(boss);
      assert.equal(match.mirrorOrders.length, expectedOrders);
    }
    const first = match.mirrorOrders[0];
    if (first) {
      const delay = first.ticks;
      for (let tick = 0; tick < delay + 1 && !match.queue.length; tick++) match.tick();
      assert.ok(match.queue.some(entry => entry.lane === first.lane && entry.groupName === first.name));
    }
  }
});

test("console defeat records the enemies and uncovered approach separately from core leaks", () => {
  const match = new Match(2);
  assert.ok(match.startWave());
  const console = match.console;
  for (let index = 0; index < 5; index++) {
    match.spawn();
    Object.assign(match.enemies.at(-1), {
      x: console.x, y: console.y, wp: console.waypoint, coverageGaps: [0, 4],
    });
  }
  match.tick();
  const report = match.waveObjectiveHits;
  assert.equal(match.state, "lost");
  assert.equal(match.hp, 100);
  assert.deepEqual(match.waveLeaks.lanes, [0]);
  assert.deepEqual(report.objective.points.at(-1), [console.x, console.y]);
  assert.equal(report.count, 4);
  assert.deepEqual([...report.gaps.values()], [{ lane: 0, waypoint: 1, count: 4 }]);
  assert.equal([...report.entries.values()].reduce((total, entry) => total + entry.count, 0), 4);
});

test("all story sectors have longer routes and usable fixed construction sites", () => {
  for (let level = 1; level <= MISSIONS.length; level++) {
    const old = new Match(level);
    const current = new Match(level, null, { fixedLayout: true });
    assert.ok(current.buildSites.length >= 18, `sector ${level}`);
    for (const [lane, path] of current.routes.entries()) {
      assert.ok(path.remaining[0] >= old.routes[lane].remaining[0] * 1.2, `sector ${level}, entrada ${lane}`);
      assert.deepEqual(path.points.at(-1), old.routes[lane].points.at(-1));
    }
    for (const site of current.buildSites)
      assert.equal(current.checkPlacement(BLUEPRINTS[0], site.x, site.y), "", `sector ${level}`);
  }
});

test("fixed layouts round-trip through checkpoints while prior builds keep their positions", () => {
  const current = new Match(1, null, { fixedLayout: true });
  const [first, second] = current.buildSites;
  assert.equal(current.place(BLUEPRINTS[0], first.x + 1, first.y), null);
  assert.equal(current.closestBuildSite(first.x + 1, first.y), first);
  const tower = current.place(BLUEPRINTS[0], first.x, first.y);
  assert.ok(tower);
  assert.equal(current.place(BLUEPRINTS[0], first.x, first.y), null);
  assert.ok(current.relocate(tower, second.x, second.y));
  const restored = restoreCheckpoint({ ...current, towers: [{ ...tower, angle: 0, branch: -1 }] }).match;
  assert.ok(restored.fixedLayout);
  assert.deepEqual(restored.buildSites, current.buildSites);
  assert.deepEqual([restored.towers[0].x, restored.towers[0].y], [second.x, second.y]);
  assert.equal(restoreCheckpoint({ ...new Match(1), fixedLayout: undefined }).match.fixedLayout, false);
});

test("entry alerts use the first enemy actually queued for each lane", () => {
  const match = new Match(8, null, { contract: CONTRACTS.find(contract => contract.pressure) });
  const { arrivals } = match.preview;
  assert.equal(arrivals[0].name, "Cambio de entrada");
  assert.ok(arrivals[0].ticks > arrivals[1].ticks);
  match.startWave();
  assert.deepEqual(match.incomingGroups, arrivals);
  for (const [lane, arrival] of arrivals.entries()) {
    const replay = new Match(8, null, { contract: CONTRACTS.find(contract => contract.pressure) });
    replay.startWave();
    for (let tick = 1; tick < arrival.ticks; tick++) {
      replay.tick();
      assert.equal(replay.enemies.some(enemy => enemy.lane === lane), false);
    }
    replay.tick();
    assert.ok(replay.enemies.some(enemy => enemy.lane === lane));
    if (replay.queue.some(entry => entry.lane === lane))
      assert.ok(replay.incomingGroups[lane], "the alert continues through a partially spawned group");
  }
});

test("the next tower skips an enemy already covered by another shot", () => {
  const match = new Match(1);
  assert.ok(match.place(BLUEPRINTS[0], 145, 171));
  assert.ok(match.place(BLUEPRINTS[0], 150, 240));
  match.startWave();
  match.spawn();
  match.spawn();
  const [front, back] = match.enemies;
  Object.assign(front, { x: 220, y: 205, wp: 2, hp: 8 });
  Object.assign(back, { x: 220, y: 182, wp: 2 });
  match.tick();
  assert.equal(match.shots.length, 2);
  assert.equal(match.shots[0].target, front);
  assert.equal(match.shots[1].target, back);
});

test("fixed between-wave support is distinct from controlled recovery", () => {
  const match = new Match(6);
  const count = match.preview.count;
  const reactor = match.place(BLUEPRINTS[7], 50, 60);
  assert.ok(reactor);
  reactor.cooldown = 0;
  match.startWave();
  match.tick();
  assert.ok(match.sell(reactor));
  match.spawn();
  const enemy = match.enemies[0];
  match.combo = 5;
  match.damage(enemy, enemy.hp * 8, "#fff", { piercing: true });
  assert.equal(match.grossATP, enemy.reward + 13);
  match.waveLeaks.lanes[0] = 2;
  match.queue.length = 0;
  match.tick();
  assert.equal(match.debrief.reserve, count * 3);
  assert.equal(match.debrief.recovery, 6);
  assert.equal(match.debrief.reactor, 13);
  assert.equal(match.debrief.bounties, enemy.reward);
  assert.deepEqual(match.debrief.leaks, [2, 0]);
  const { atp, payout, bounties, reserve, recovery } = match.debrief;
  assert.equal(atp, payout + bounties + reserve + recovery + 13);
  assert.equal(match.state, "build");
});

test("Veterano changes formations and combat tempo with a fixed nanobot", () => {
  const standard = new Match(10);
  const veteran = new Match(10, null, { veteran: true, heroId: "vega" });
  assert.equal(veteran.hero.id, "iris");
  assert.equal(veteran.ranked, true);
  assert.notDeepEqual(veteran.preview.order, standard.preview.order);
  assert.ok(veteran.preview.order[0].delay < standard.preview.order[0].delay);
  assert.equal(veteran.startWave(), true);
  const ticks = veteran.incomingGroups.find(Boolean).ticks;
  veteran.tick();
  assert.equal(veteran.incomingGroups.find(Boolean).ticks, ticks - 1);
  const profile = normalize({ stars: [2], veteranRecords: [1350] });
  assert.equal(profile.veteranRecords[0], 1350);
  assert.equal(profile.stars[0], 2);
  const end = veteran.planWave(veteran.maxWaves);
  veteran.queue = [end.order.find((entry) => entry.boss)];
  veteran.spawn();
  const boss = veteran.enemies.at(-1);
  veteran.damage(boss, boss.maxHp * 0.8, "#fff", { piercing: true });
  assert.deepEqual(veteran.mirrorOrders.map((order) => order.lane), [1, 0]);
  assert.equal(veteran.combatCue.kind, "phase");
});

test("Archive terminal A switches to B after the first defended wave", () => {
  const match = new Match(16);
  assert.equal(match.activeTerminal.lane, 0);
  assert.ok(match.preview.lanes[0] > match.preview.lanes[1]);
  match.startWave();
  match.queue = [];
  match.tick();
  assert.equal(match.state, "build");
  assert.equal(match.archive[0].complete, true);
  assert.equal(match.combatCue.kind, "objective");
  assert.equal(match.activeTerminal.lane, 1);
  assert.ok(match.preview.lanes[1] > match.preview.lanes[0]);

  match.startWave();
  const terminal = match.activeTerminal;
  const entry = match.queue.find((enemy) => enemy.lane === 1);
  match.queue = Array(4).fill(entry);
  for (let i = 0; i < 4; i++) {
    match.spawn();
    Object.assign(match.enemies.at(-1), { wp: terminal.waypoint, x: terminal.x, y: terminal.y });
  }
  match.tick();
  assert.equal(terminal.hp, 0);
  assert.equal(match.state, "lost");
  assert.equal(match.hp, 100);
});

test("Carga inversa requires a choice and reverses the effect on the third wave", () => {
  const match = new Match(20);
  const initial = match.planWave(1).order;
  assert.equal(match.startWave(), false);
  assert.equal(match.selectPowerLine(1), true);
  const power = match.preview.order;
  for (const [index, entry] of power.entries())
    assert.equal(entry.speed, initial[index].speed * (entry.lane === 1 ? 0.8 : 1.12));
  assert.equal(match.isolatedLane(3), 0);
  assert.equal(match.isolatedLane(5), null);
  assert.equal(match.startWave(), true);
  assert.equal(match.selectPowerLine(0), false);
});

test("bosses display real disease names and have distinct sprite silhouettes", () => {
  const levels = [4, 6, 8, 10, 14, 18, 22];
  const bosses = levels.flatMap((level) => {
    const match = new Match(level);
    return match.planWave(match.maxWaves).order.filter((entry) => entry.boss).map((entry) => entry.spec);
  });
  assert.deepEqual(bosses.map((spec) => spec.name), [
    "Peste bubónica", "Sarampión", "Difteria", "Cólera", "Gripe de 1918",
    "Tuberculosis", "Poliomielitis", "Viruela",
  ]);
  assert.equal(new Set(bosses.map((spec) => spec.shape)).size, 8);
  const match = new Match(22);
  const normals = match.planWave(5).order.filter((entry) => !entry.boss);
  assert.ok(normals.some((entry) => entry.spec.name === "Norovirus"));
});

function openSmallpoxNodes() {
  const match = new Match(22);
  match.wave = match.maxWaves - 1;
  match.preview = match.planWave(match.maxWaves);
  match.startWave();
  match.queue = [match.queue.find((entry) => entry.zero)];
  match.spawn();
  const boss = match.enemies[0];
  match.damage(boss, boss.hp * 0.4, "#fff", { piercing: true });
  assert.equal(boss.name, "Viruela");
  assert.ok(boss.shield > 0);
  assert.equal(match.zeroNodes.length, 2);
  return { match, boss };
}

test("destroying both nodes exposes the smallpox boss before any reinforcements", () => {
  const { match, boss } = openSmallpoxNodes();
  for (const node of match.zeroNodes)
    match.damage(node, node.hp, "#fff", { piercing: true });
  assert.equal(boss.shield, 0);
  assert.ok(boss.stun >= 170);
  assert.equal(match.queue.length, 0);
  assert.equal(match.kills, 0);
});

test("surviving one node produces reinforcements from that lane only", () => {
  const { match, boss } = openSmallpoxNodes();
  const [left, right] = match.zeroNodes;
  match.damage(left, left.hp, "#fff", { piercing: true });
  while (match.time < right.nextPulse) {
    match.tick();
    if (match.queue.length) break;
  }
  assert.ok(match.queue.length > 0);
  assert.ok(match.queue.every((entry) => entry.lane === 1));
  assert.ok(boss.shield > 0);
  assert.equal(right.destroyed, undefined);
});

test("nanobot abilities boost the expected tower attacks", () => {
  for (const [heroId, flag, type, expected] of [
    ["iris", "markedUntil", "single", 57.5],
    ["mara", "frozenUntil", "splash", 60],
    ["ivo", "exposedUntil", "single", 45],
  ]) {
    const match = new Match(4, null, { heroId });
    match.startWave();
    match.spawn();
    const enemy = match.enemies[0];
    Object.assign(enemy, { hp: 500, x: match.hero.x, y: match.hero.y, armor: heroId === "ivo" ? 10 : 0 });
    assert.equal(match.heroAbility(), true);
    assert.ok(enemy[flag] > match.time);
    const before = enemy.hp;
    match.damage(enemy, 50, "#fff", {}, { rank: 1, type, inflicted: 0, defeated: 0 });
    assert.ok(Math.abs(before - enemy.hp - expected) < 0.001);
  }
});

test("touch snapping only suggests nearby positions that pass placement checks", () => {
  const match = new Match(1);
  const type = BLUEPRINTS[0];
  const check = (x, y) => match.checkPlacement(type, x, y);
  assert.equal(suggestPlacement({ x: 220, y: 200 }, check), null);
  const point = suggestPlacement({ x: 190, y: 200 }, check);
  assert.ok(point);
  assert.equal(check(point.x, point.y), "");
  assert.ok(Math.hypot(point.x - 190, point.y - 200) <= 30);
});

test("three sectors disclose and apply a new B route at the announced wave", () => {
  for (const [level, wave] of [[11, 3], [13, 4], [19, 4]]) {
    const match = new Match(level);
    const original = match.routes[1];
    const alternate = match.routeEvent.alternate;
    assert.notDeepEqual(alternate.points, original.points);
    assert.deepEqual(alternate.points.at(0), original.points.at(0));
    assert.deepEqual(alternate.points.at(-1), original.points.at(-1));
    assert.equal(match.routeEventStatus, null);
    match.wave = wave - 2;
    assert.equal(match.routeEventStatus, "warning");
    assert.equal(match.routes[1], original);
    assert.equal(match.routesForWave(match.coverageWave)[1], original);
    match.wave++;
    assert.equal(match.routesForWave(match.coverageWave)[1], alternate);
    assert.equal(match.routes[1], original, "preview must not open the route");
    if (match.routeEvent.blackout) {
      assert.equal(match.towerOffline(match.routeEvent.blackout, match.coverageWave), true);
      assert.equal(match.towerOffline(match.routeEvent.blackout), false);
    }
    match.preview = match.planWave(wave);
    assert.equal(match.startWave(), true);
    assert.equal(match.routes[1], alternate);
    assert.equal(match.routeEventStatus, "active");
    const { blackout } = match.routeEvent;
    if (level === 19) {
      assert.equal(match.towerOffline(blackout), true);
      assert.equal(match.towerOffline({ x: 876, y: 516 }), false);
      match.state = "build";
      assert.equal(match.towerOffline(blackout), false);
    }
    match.queue = [match.planWave(wave).order.find((entry) => entry.lane === 1)];
    match.spawn();
    assert.equal(match.enemies.at(-1).path, alternate);
  }
  assert.equal(new Match(11, dailySetup("2026-11-23")).routeEvent, undefined);
});

test("escorts protect their lane and scout acceleration stops when hit", () => {
  const match = new Match(11);
  const preview = match.planWave(2);
  const escort = preview.order.find((entry) => entry.variant === "escort");
  const scout = preview.order.find((entry) => entry.variant === "scout");
  const other = preview.order.find((entry) => entry.lane === escort.lane && !entry.variant);
  assert.notEqual(escort.lane, scout.lane);
  match.preview = preview;
  match.startWave();
  match.queue = [escort, other, scout];
  match.spawn();
  match.spawn();
  match.spawn();
  const [guard, ally, runner] = match.enemies;
  ally.shield = 0;
  ally.armor = 0;
  match.tick();
  const hp = ally.hp;
  match.damage(ally, 20, "#fff");
  assert.equal(hp - ally.hp, 11);
  match.damage(guard, guard.hp * 5, "#fff", { piercing: true });
  match.damage(ally, 20, "#fff");
  assert.equal(hp - ally.hp, 31);

  match.time = runner.scoutReady;
  const fastX = runner.x;
  match.tick();
  assert.ok(Math.abs(runner.x - fastX - runner.speed * 1.35) < 1e-6);
  match.damage(runner, 1, "#fff");
  const regularX = runner.x;
  match.tick();
  assert.ok(Math.abs(runner.x - regularX - runner.speed) < 1e-6);
});

test("the conductive line hits a crossing enemy and reconnects after selling its partner", () => {
  const match = new Match(3);
  const coil = { ...BLUEPRINTS[5], x: 100, y: 100, rank: 3, cooldown: 99,
    branch: { link: true }, targeting: "first", inflicted: 0, defeated: 0, paid: 100 };
  const near = { ...BLUEPRINTS[0], x: 257, y: 100, rank: 1, cooldown: 99, paid: 50 };
  const far = { ...BLUEPRINTS[0], x: 260, y: 152, rank: 1, cooldown: 99, paid: 50 };
  match.towers.push(coil, near, far);
  match.startWave();
  match.spawn();
  const enemy = match.enemies.at(-1);
  Object.assign(enemy, { x: 168, y: 100, hp: 100, shield: 0, armor: 0, stun: 3 });
  assert.equal(match.linkPartner(coil), near);
  match.tick();
  const hp = 100 - Math.round(coil.damage * 0.55);
  assert.equal(enemy.hp, hp);
  match.tick();
  assert.equal(enemy.hp, hp);
  match.sell(near);
  assert.equal(match.linkPartner(coil), far);
});

test("the loss report distinguishes a repeated coverage gap from a brief uncovered moment", () => {
  const match = new Match(11);
  match.startWave();
  match.spawn();
  const enemy = match.enemies.at(-1);
  enemy.coverageGaps = [, 6, 2];
  match.recordLeak(enemy, 10);
  match.recordLeak({ ...enemy, lane: 1 - enemy.lane, coverageGaps: [, 2] }, 10);
  assert.equal(match.waveLeaks.impact.loss, 20);
  assert.ok(match.waveLeaks.impact.lanes.includes(0) && match.waveLeaks.impact.lanes.includes(1));
  assert.deepEqual(match.waveLeaks.lanes, [1, 1]);
  assert.deepEqual([...match.waveLeaks.entries.values()].map(({ uncovered }) => uncovered), [1, 0]);
  assert.deepEqual([...match.waveLeaks.gaps.values()], [{ lane: enemy.lane, waypoint: 1, count: 1 }]);
});

test("expansion sectors have two buildable fire pads and preserve previous completions", () => {
  assert.equal(normalize({ unlockedLevel: 22, stars: Array(22).fill(2) }).unlockedLevel, 23);
  for (let level = 23; level <= MISSIONS.length; level++) {
    const match = new Match(level);
    assert.equal(match.firePads.length, 2);
    for (const [index, pad] of match.firePads.entries()) {
      const tower = match.place(BLUEPRINTS[0], pad.x, pad.y);
      assert.ok(tower);
      const active = match.activePad();
      assert.equal(match.padBonus(tower), active == null ? 1.25 : index === active ? 1.5 : 1);
      assert.equal(match.padBonus({ ...tower, type: "eco" }), 1);
      assert.equal(match.padBonus({ ...tower, x: -100 }), 1);
    }
  }
});

test("rotating platforms use the correct wave for forecasts, rehearsals and damage", async () => {
  const { startDrill } = await import("../juegos/bio-lab-defense/drill.js");
  const level = MISSIONS.findIndex(mission => mission.name === "Cúpula partida") + 1;
  const match = new Match(level);
  assert.equal(match.padCycle.length, match.maxWaves);
  assert.ok(match.selectPowerLine(0));
  const towers = match.firePads.map(pad => match.place(BLUEPRINTS[0], pad.x, pad.y));
  assert.ok(towers.every(Boolean));
  assert.deepEqual(towers.map(tower => match.padBonus(tower, 1)), [1.5, 1]);
  assert.deepEqual(towers.map(tower => match.padBonus(tower, 2)), [1, 1.5]);
  match.wave = 1;
  match.preview = match.planWave(2);
  const sim = startDrill(match);
  assert.deepEqual(sim.towers.map(tower => sim.padBonus(tower)), [1, 1.5]);
  const entry = { spec: match.preview.order[0].spec, lane: 0 };
  assert.ok(match.estimateImpact(towers[0], entry, 1).damage > match.estimateImpact(towers[0], entry, 2).damage);
  const veteran = new Match(level, null, { veteran: true });
  const pad = veteran.firePads[0];
  assert.equal(veteran.padBonus({ ...pad, rank: 1, type: "single" }, 2), 1.25);
});

test("coverage clips at endpoints and counts both arms of a bend", async () => {
  const { routeCoverage } = await import("../juegos/bio-lab-defense/coverage.js");
  const route = { points: [[0, 0], [100, 0], [100, 100]], remaining: [200, 100, 0] };
  assert.equal(routeCoverage(route, { x: 100, y: 0, range: 30 }), 30);
  assert.equal(routeCoverage(route, { x: 0, y: 0, range: 30 }), 15);
  assert.equal(routeCoverage(route, { x: 30, y: -30, range: 30 }), 0);
  assert.equal(routeCoverage(route, { x: 0, y: 0, range: 200 }), 100);
});

test("objective approach coverage combines overlapping ranges and stops at the defended device", async () => {
  const { routeTeamCoverage } = await import("../juegos/bio-lab-defense/coverage.js");
  const lane = { points: [[0, 0], [100, 0]], remaining: [100, 0] };
  assert.equal(routeTeamCoverage(lane, [{ x: 20, y: 0, range: 30 }, { x: 60, y: 0, range: 20 }]), 80);
  assert.equal(routeTeamCoverage(lane, []), 0);
  const match = new Match(2);
  const objective = match.defenseObjective;
  assert.deepEqual(match.objectiveApproach().points.at(-1), [objective.x, objective.y]);
  match.console.complete = true;
  assert.equal(match.objectiveApproach(), null);
});

test("late archive sectors vary the defense order and restore existing checkpoints safely", () => {
  const levelOf = name => MISSIONS.findIndex(mission => mission.name === name) + 1;
  const foundry = new Match(levelOf("Crisol doble"));
  assert.deepEqual(foundry.archive.map(device => device.waypoint), [4, 3]);
  const garden = new Match(levelOf("Semillas de memoria"));
  assert.deepEqual(garden.archive.map(device => device.lane), [1, 0]);
  assert.ok(garden.preview.lanes[1] > garden.preview.lanes[0]);
  const saved = { ...garden, wave: 1 };
  const resumed = restoreCheckpoint({ ...saved, archiveFirstLane: 1 });
  assert.equal(resumed.match.activeTerminal.lane, 0);
  assert.ok(resumed.match.archive[0].complete);
  const legacy = restoreCheckpoint(saved);
  assert.equal(legacy.match.activeTerminal.lane, 1);
  assert.ok(legacy.match.archive[0].complete);
});

test("objective targeting prefers an approaching enemy while manual focus overrides it", () => {
  for (const [mode, manual, expected] of [["first", false, "passed"], ["objective", false, "approach"], ["objective", true, "passed"]]) {
    const match = new Match(2);
    const tower = match.place(BLUEPRINTS[0], 265, 195);
    assert.ok(tower);
    tower.targeting = mode;
    match.startWave();
    match.spawn();
    match.spawn();
    const [approach, passed] = match.enemies;
    Object.assign(approach, { x: 220, y: 185, wp: 2 });
    Object.assign(passed, { x: 240, y: 150, wp: 3 });
    if (manual) match.focusFire(passed);
    match.tick();
    assert.equal(match.shots[0].target, expected === "passed" ? passed : approach);
  }
});

test("focus fire overrides route priority in range and releases a defeated target", () => {
  const match = new Match(1);
  const tower = match.place(BLUEPRINTS[0], 145, 171);
  assert.equal(match.focusFire({}), false);
  match.startWave();
  match.spawn();
  match.spawn();
  const [front, back] = match.enemies;
  Object.assign(front, { x: 220, y: 205, wp: 2 });
  Object.assign(back, { x: 220, y: 182, wp: 2 });
  assert.equal(match.focusFire(back), true);
  match.tick();
  assert.equal(match.shots[0].target, back);
  Object.assign(back, { x: 510, y: 182 });
  tower.cooldown = 0;
  match.tick();
  assert.equal(match.shots.at(-1).target, front);
  match.damage(back, 10000, "#fff");
  match.tick();
  assert.equal(match.focusTarget, null);
  assert.equal(match.focusFire(back), false);
});

test("a rehearsal reproduces an unattended wave without changing the prepared defense", async () => {
  const { startDrill } = await import("../juegos/bio-lab-defense/drill.js");
  for (const level of [1, 2, 11, 19, 22, 38]) {
    const match = new Match(level, null, { heroId: "iris" });
    if (level === 22) match.wave = match.maxWaves - 1;
    if (match.routeEvent) match.wave = match.routeEvent.wave - 1;
    match.preview = match.planWave(match.wave + 1);
    const pad = match.firePads[0];
    if (pad) match.place(BLUEPRINTS[0], pad.x, pad.y);
    const before = JSON.stringify(match);
    const sim = startDrill(match);
    while (sim.state === "wave") sim.tick();
    assert.equal(JSON.stringify(match), before);
    match.startWave();
    while (match.state === "wave") match.tick();
    assert.deepEqual([sim.hp, sim.kills, sim.state, sim.waveLeaks], [match.hp, match.kills, match.state, match.waveLeaks]);
  }
  assert.equal(startDrill(new Match(20)), null);
});

test("upgrade rehearsals match a purchased specialization and leave the original defense intact", async () => {
  const { startDrill } = await import("../juegos/bio-lab-defense/drill.js");
  const match = new Match(1);
  const tower = match.place(BLUEPRINTS[0], 145, 171);
  assert.ok(match.upgrade(tower));
  const before = JSON.stringify(match);
  const rehearsals = [0, 1].map(choice => startDrill(match, { towerIndex: 0, choice }));
  assert.notEqual(rehearsals[0].towers[0].branch.name, rehearsals[1].towers[0].branch.name);
  for (const sim of rehearsals) {
    assert.equal(sim.towers[0].rank, 3);
    assert.equal(sim.atp, match.atp - upgradeCost(tower));
    while (sim.state === "wave") sim.tick();
  }
  assert.equal(JSON.stringify(match), before);
  assert.equal(startDrill(match, { towerIndex: 9, choice: 0 }), null);
  assert.ok(match.upgrade(tower, 0));
  match.startWave();
  while (match.state === "wave") match.tick();
  const result = sim => [sim.hp, sim.atp, sim.kills, sim.state, sim.waveLeaks];
  assert.deepEqual(result(rehearsals[0]), result(match));
});

test("restored towers keep their investment and legacy saves keep the catalog price", () => {
  const match = new Match(1);
  const tower = match.place(BLUEPRINTS[0], 145, 171);
  const data = { ...match, towers: [{ ...tower, branch: -1, angle: 0, paid: 42 }], selected: 0, lastBuild: 0 };
  const restored = restoreCheckpoint(data);
  assert.equal(restored.selected, restored.match.towers[0]);
  assert.equal(restored.match.undoPlacement().paid, 42);
  assert.equal(restored.match.atp, match.atp + 42);

  delete data.towers[0].paid;
  delete data.selected;
  const legacy = restoreCheckpoint(data);
  assert.equal(legacy.selected, null);
  assert.equal(legacy.match.towers[0].paid, tower.cost);
});

test("reactor production forecasts match the first cycle and both specialization intervals", () => {
  for (const branch of [null, 0, 1]) {
    const match = new Match(1);
    match.atp = 400;
    const reactor = match.place(BLUEPRINTS[7], 50, 60);
    assert.ok(reactor);
    if (branch !== null) {
      assert.ok(match.upgrade(reactor));
      assert.ok(match.upgrade(reactor, branch));
    }
    const forecast = reactorProduction(reactor);
    const initialCharge = match.charge;
    match.startWave();
    for (let tick = 1; tick < REACTOR_FIRST_CYCLE; tick++) match.tick();
    assert.equal(reactor.produced, 0);
    match.tick();
    assert.equal(reactor.produced, forecast.output);
    assert.equal(match.charge, initialCharge + forecast.charge);
    for (let tick = 1; tick < forecast.ticks; tick++) match.tick();
    assert.equal(reactor.produced, forecast.output);
    match.tick();
    assert.equal(reactor.produced, 2 * forecast.output);
  }
});

test("campaign affinities modify tower damage without changing nanobot damage", () => {
  const match = new Match(6);
  match.startWave();
  const phage = match.preview.order.find(entry => entry.spec.shape === "phage");
  assert.ok(phage);
  match.queue.unshift(phage);
  match.spawn();
  const enemy = match.enemies.at(-1);
  assert.deepEqual(enemy.affinity, { weak: "Láser", resist: "Térmico" });
  const tower = { rank: 1, inflicted: 0 };
  for (const [id, expected] of [["nanolaser", 25], ["plasma", 15], ["tesla", 20], ["iris", 20]]) {
    Object.assign(enemy, { hp: 100, armor: 0, shield: 0 });
    const source = id === "iris" ? { id, inflicted: 0 } : { ...tower, id };
    match.damage(enemy, 20, "#fff", {}, source);
    assert.equal(enemy.hp, 100 - expected);
  }
  assert.equal(new Match(2).hasAffinities, false);
  assert.equal(new Match(6, dailySetup("2026-11-24")).hasAffinities, false);
});

test("new Story battles telegraph distinct counters per lane and apply them in combat", () => {
  for (const [level, wave, weakness] of [
    [5, 2, ["Térmico", "Láser"]], [15, 3, ["Eléctrico", "Impacto"]],
    [33, 4, ["Control", "Corrosión"]],
  ]) {
    const match = new Match(level, null, { fixedLayout: true });
    const forecast = match.planWave(wave);
    for (const [lane, attack] of weakness.entries()) {
      const enemies = forecast.order.filter(entry => entry.lane === lane);
      assert.ok(enemies.length);
      for (const enemy of enemies) {
        const { affinity } = match.entryDefense(enemy, wave);
        assert.equal(affinity.weak, attack);
        assert.equal(affinity.weakness, 1.5);
        assert.equal(affinity.resistance, 0.5);
      }
    }
    assert.notEqual(new Match(level).planWave(wave).tactics?.name, forecast.tactics.name);
  }

  const match = new Match(5, null, { fixedLayout: true });
  match.wave = 1;
  match.preview = match.planWave(2);
  match.startWave();
  const sample = match.preview.order.find(entry => entry.spec.shape === "phage");
  match.queue.unshift(sample);
  match.spawn();
  const enemy = match.enemies.at(-1);
  const legacy = new Match(5);
  assert.equal(match.entryDefense(sample, 2).hp, legacy.entryDefense(sample, 2).hp);
  assert.ok(match.entryDefense(sample, 3).hp > legacy.entryDefense(sample, 3).hp);
  for (const [id, expected] of [["nanolaser", 30], ["plasma", 10], ["tesla", 20]]) {
    Object.assign(enemy, { hp: 100, armor: 0, shield: 0 });
    const tower = { id, rank: 1, inflicted: 0 };
    match.damage(enemy, 20, "#fff", {}, tower);
    assert.equal(enemy.hp, 100 - expected);
  }
});

test("affinity targeting prefers vulnerable enemies while respecting manual focus", () => {
  const match = new Match(5, null, { fixedLayout: true });
  const { x, y } = match.buildSites[0];
  const tower = match.place(BLUEPRINTS[0], x, y);
  tower.targeting = "weakness";
  match.wave = 1;
  match.preview = match.planWave(2);
  match.startWave();
  const [resistant, vulnerable] = ["rod", "phage"].map(shape => {
    match.queue.unshift(match.preview.order.find(entry => entry.spec.shape === shape));
    match.spawn();
    return match.enemies.at(-1);
  });
  Object.assign(resistant, { x: x + 40, y, remaining: 100 });
  Object.assign(vulnerable, { x, y: y + 40, remaining: 250 });
  match.tick();
  assert.equal(match.shots[0].target, vulnerable);
  assert.ok(match.focusFire(resistant));
  tower.cooldown = 0;
  match.tick();
  assert.equal(match.shots.at(-1).target, resistant);
});

test("the first hit forecast matches affinity, armor, shields and specialization", () => {
  const match = new Match(6);
  const tower = match.place(BLUEPRINTS[0], 50, 60);
  match.atp = 1000;
  assert.ok(match.upgrade(tower));
  assert.ok(match.upgrade(tower, 0)); // Partial shield bypass.
  const sample = match.planWave(2).order.find(entry => entry.spec.shape === "phage");
  assert.ok(sample);
  const entry = { ...sample, shield: 0.42, armor: 8 };
  match.wave = 1;
  match.preview = match.planWave(2);
  const preview = match.estimateImpact(tower, entry);
  match.startWave();
  match.queue.unshift(entry);
  match.spawn();
  const enemy = match.enemies.at(-1);
  const shield = enemy.shield;
  const hp = enemy.hp;
  match.hit(enemy, { tower, type: tower.type, damage: tower.damage, color: tower.color, branch: tower.branch });
  assert.ok(preview.damage > 0 && preview.shieldDamage > 0);
  assert.ok(Math.abs(preview.damage - (hp - enemy.hp)) < 1e-8);
  assert.equal(preview.shieldDamage, shield - enemy.shield);
  assert.ok(preview.unshieldedDamage > preview.damage);
  let shots = 1;
  while (enemy.hp > 0 && shots < 100) {
    match.hit(enemy, { tower, type: tower.type, damage: tower.damage, color: tower.color, branch: tower.branch });
    shots++;
  }
  assert.equal(shots, preview.hitsToDefeat);
  const boss = match.planWave(match.maxWaves).order.find(item => item.boss);
  assert.equal(match.estimateImpact(tower, boss, match.maxWaves).hitsToDefeat, null);
});

test("Filtrado and Paralaje preview the precise routes, counters and archive objective", () => {
  const filtration = new Match(5, null, { fixedLayout: true });
  const split = filtration.planWave(4);
  assert.equal(split.tactics.name, "Intercepción en el cruce");
  assert.deepEqual([...new Set(split.order.filter(e => e.lane === 1).map(e => e.spec.id))],
    ["phage-t4", "subtilis"]);

  const parallax = new Match(28, null, { fixedLayout: true });
  parallax.wave = 1;
  parallax.archive[0].complete = true;
  parallax.preview = parallax.planWave(2);
  assert.equal(parallax.defenseObjective.lane, 1);
  assert.ok(parallax.preview.order.filter(e => e.lane === 0).some(e => e.armor >= 11));
  assert.ok(parallax.preview.order.filter(e => e.lane === 1).every(e => e.spec.id === "borrelia" && !e.armor));
  const scheduled = parallax.preview.order.map(e => e.spec.id);
  assert.ok(parallax.startWave());
  assert.deepEqual(parallax.queue.map(e => e.spec.id), scheduled);
});

test("the last Story boss's emisor and regulator have independent effects and expire on defeat", () => {
  for (const first of ["reinforcements", "shield"]) {
    const match = new Match(38, null, { fixedLayout: true });
    match.wave = match.maxWaves;
    match.queue.push(match.planWave(match.wave).order.find(entry => entry.boss));
    match.spawn();
    const boss = match.enemies[0];
    match.damage(boss, boss.hp * 0.37, "#fff", { piercing: true });
    assert.ok(boss.shield > 0);
    assert.equal(match.zeroNodes.length, 2);
    const target = match.zeroNodes.find(node => node.role === first);
    match.damage(target, target.hp, "#fff", { piercing: true });
    match.time += 131;
    match.tickZeroNodes();
    if (first === "reinforcements") {
      assert.ok(boss.shield > 0);
      assert.equal(match.queue.length, 0);
    } else {
      assert.equal(boss.shield, 0);
      assert.ok(boss.moduleExposureUntil > match.time);
      const health = boss.hp;
      const needle = { id: "phagocyte", rank: 1, inflicted: 0 };
      match.damage(boss, 20, "#fff", { piercing: true }, needle);
      assert.equal(health - boss.hp, 24);
      assert.equal(match.queue.length, 3);
      assert.ok(match.queue.every(entry => entry.lane === 0));
    }
    match.damage(boss, boss.hp * 2, "#fff", { piercing: true });
    assert.ok(match.zeroNodes.every(node => node.hp <= 0));
  }
});

test("the tower combinations add real armor and area damage and count each contribution", () => {
  const match = new Match(5, null, { fixedLayout: true });
  match.startWave();
  match.spawn();
  const enemy = match.enemies[0];
  Object.assign(enemy, { hp: 300, affinity: null, armor: 15, shield: 0 });
  const tower = id => ({ ...BLUEPRINTS.find(entry => entry.id === id), rank: 1, inflicted: 0 });
  const fire = (source, damage = source.damage) => match.hit(enemy,
    { tower: source, type: source.type, damage, color: "#fff", branch: {}, radius: 70 });
  fire(tower("toxin"));
  assert.ok(enemy.corrodedUntil > match.time);
  const phagocyte = tower("phagocyte");
  fire(phagocyte, 30);
  assert.ok(phagocyte.corrosionDamage > 8);
  assert.equal(phagocyte.corrosionDamage, match.waveStart.corrosionDamage);
  fire(tower("cryo"));
  assert.ok(enemy.chilledUntil > match.time);
  const plasma = tower("plasma");
  fire(plasma, 30);
  assert.ok(plasma.chillDamage > 4);
  assert.equal(plasma.chillDamage, match.waveStart.chillDamage);
  match.time = enemy.chilledUntil;
  fire(plasma, 30);
  assert.equal(plasma.chillDamage, match.waveStart.chillDamage);
});

test("Vatio reactivates the nearest offline tower and Nexo pulls back within the current route segment", () => {
  const relay = new Match(30, null, { fixedLayout: true, heroId: "relay" });
  const [site] = relay.buildSites;
  const tower = relay.place(BLUEPRINTS[0], site.x, site.y);
  relay.moveHero(site.x, site.y);
  relay.powerCuts = { 1: { ...site, radius: 35 } };
  relay.startWave();
  assert.ok(relay.towerOffline(tower));
  assert.ok(relay.heroAbility());
  assert.equal(relay.towerOffline(tower), false);
  relay.time += 300;
  assert.ok(relay.towerOffline(tower));

  const anchor = new Match(5, null, { fixedLayout: true, heroId: "lure" });
  anchor.startWave();
  anchor.spawn();
  const enemy = anchor.enemies[0];
  const [x, y] = enemy.path.points[0];
  const [endX, endY] = enemy.path.points[1];
  Object.assign(enemy, { x: x + (endX - x) * 0.6, y: y + (endY - y) * 0.6, remaining: 0 });
  Object.assign(anchor.hero, { x, y });
  assert.ok(anchor.heroAbility());
  anchor.tick();
  assert.ok(enemy.remaining > 0);
  assert.ok(Math.hypot(x - enemy.x, y - enemy.y) < Math.hypot(x - endX, y - endY) * 0.6);
  assert.equal(enemy.wp, 1);
});

test("a rehearsal compares a relocation without moving or charging the real tower", async () => {
  const { startDrill } = await import("../juegos/bio-lab-defense/drill.js");
  const match = new Match(5, null, { fixedLayout: true });
  const [site, destination] = match.buildSites;
  const tower = match.place(BLUEPRINTS[0], site.x, site.y);
  const simulation = startDrill(match, { towerIndex: 0, position: destination });
  assert.equal(simulation.towers[0].x, destination.x);
  assert.equal(simulation.towers[0].y, destination.y);
  assert.equal(simulation.atp, match.atp);
  assert.deepEqual([tower.x, tower.y], [site.x, site.y]);
  assert.equal(match.state, "build");
});

test("all mastery rules apply in the right chapter and keep medals separate from ordinary contracts", async () => {
  const { MASTERY } = await import("../juegos/bio-lab-defense/operations.js");
  assert.equal(MASTERY.length, new Set(MISSIONS.map(mission => mission.chapter)).size);
  for (const contract of MASTERY) {
    const match = new Match(contract.level, null, { fixedLayout: true, contract, heroId: "lure" });
    assert.equal(match.mission.chapter, contract.chapter);
    assert.ok(match.ranked && match.fixedLayout);
    assert.equal(match.hero.id, "lure");
    const [site] = match.buildSites;
    const tower = match.place(BLUEPRINTS[0], site.x, site.y);
    assert.equal(match.sell(tower), !contract.noSell);
    assert.equal(match.towerLimit, contract.towerLimit ?? match.mission.towerLimit);
  }
  const save = normalize({ contracts: { "mastery-4": 7300, guardia: 500 }, masteryMedals: { "mastery-4": true } });
  assert.equal(save.contracts["mastery-4"], 7300);
  assert.equal(save.contracts.guardia, 500);
  assert.equal(save.masteryMedals["mastery-4"], true);
  assert.equal(save.masteryMedals["mastery-8"], false);
});

test("Última luz announces a leading emitter and its destruction benefits precision fire", () => {
  const match = new Match(38, null, { fixedLayout: true });
  match.wave = 2;
  match.preview = match.planWave(3);
  assert.equal(match.preview.order[0].variant, "emitter");
  assert.ok(match.preview.order[1].delay >= 75);
  match.startWave();
  match.spawn();
  match.spawn();
  const [emitter, follower] = match.enemies;
  match.damage(emitter, emitter.hp * 3, "#fff", { piercing: true });
  match.tick();
  assert.ok(follower.signalLost);
  Object.assign(follower, { affinity: null, shield: 0, armor: 0 });
  const hp = follower.hp;
  match.damage(follower, 10, "#fff", { piercing: true }, { id: "sniper", type: "single", rank: 1, inflicted: 0 });
  assert.ok(Math.abs(hp - follower.hp - 24) < 1e-8);
});

test("Paralaje alternates visible lens segments and a defeat preserves the last five seconds", () => {
  const match = new Match(28, null, { fixedLayout: true, heroId: "relay" });
  assert.equal(match.lens(1).lane, 0);
  assert.equal(match.lens(2).lane, 1);
  match.startWave();
  match.spawnIn = 999;
  for (let i = 0; i < 310; i++) match.tick();
  match.spawn();
  const enemy = match.enemies.at(-1);
  match.hp = 10;
  enemy.wp = enemy.path.points.length - 1;
  [enemy.x, enemy.y] = enemy.path.points.at(-1);
  match.tick();
  assert.equal(match.state, "lost");
  assert.equal(match.breachEnemy, enemy.encounterId);
  assert.equal(match.replay.length, 31);
  assert.ok(match.replay.at(-1).enemies.some(([, , id]) => id === match.breachEnemy));
  assert.ok(match.replay.every(frame => frame.hero.length === 2));
});

test("restoring preparations keeps nanobot performance and remaining barrier time", async () => {
  const { Checkpoint } = await import("../juegos/bio-lab-defense/checkpoint.js");
  const match = new Match(8, null, { heroId: "ivo", fixedLayout: true });
  Object.assign(match.hero, { inflicted: 82, defeated: 2, shieldsBroken: 3 });
  match.startWave();
  match.time = 600;
  assert.ok(match.closeBarrier());
  match.time += 40;
  match.state = "build";
  const cp = new Checkpoint();
  let raw = null;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: () => raw, setItem: (_, value) => { raw = value; },
  } });
  try {
    assert.ok(cp.write(match, { speed: 1 }));
    const { match: restored } = restoreCheckpoint(cp.read(38));
    assert.equal(restored.barrier.until - restored.time, 200);
    assert.equal(restored.barrier.used, true);
    assert.deepEqual([restored.hero.inflicted, restored.hero.defeated, restored.hero.shieldsBroken], [82, 2, 3]);
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  }
});

test("reconnecting with a clean account cache retrieves progress without spending or playing", async () => {
  const profile = new Profile(() => {});
  profile.user = "account";
  profile.cache = () => {};
  profile.download = async () => ({ revision: 4, data: { unlockedLevel: 12 } });
  await profile.flush();
  assert.equal(profile.data.unlockedLevel, 12);
  assert.equal(profile.revision, 4);
  assert.equal(profile.changed, profile.saved);
});

test("refreshing acid between pulses preserves its periodic damage", () => {
  const run = refresh => {
    const match = new Match(5);
    match.startWave();
    match.spawn();
    match.queue = [];
    const [enemy] = match.enemies;
    Object.assign(enemy, { hp: 10000, maxHp: 10000, armor: 0, shield: 0, speed: 0 });
    const shot = { damage: 10, type: "dot", color: "#fff", branch: {} };
    match.hit(enemy, shot);
    let pulses = 0;
    for (let tick = 0; tick < 120; tick++) {
      if (refresh && tick && tick % 6 === 0) match.hit(enemy, shot);
      const before = enemy.hp;
      match.tick();
      if (enemy.hp < before) pulses++;
    }
    return pulses;
  };
  assert.equal(run(false), 10);
  assert.equal(run(true), 10);
});

test("a surviving boss crossing both thresholds deploys its shield and reinforcements once", () => {
  const match = new Match(1);
  match.wave = match.maxWaves - 1;
  match.preview = match.planWave(match.maxWaves);
  match.startWave();
  match.queue = match.queue.filter(entry => entry.boss);
  match.spawn();
  const [boss] = match.enemies;
  const speed = boss.speed;
  match.damage(boss, boss.hp * 0.75, "#fff", { piercing: true });
  match.advanceBoss(boss);
  assert.equal(boss.phase, 3);
  assert.equal(match.queue.length, 3);
  assert.equal(boss.shield, Math.round(boss.maxHp * 0.19));
  assert.equal(boss.speed, speed * 1.5);
});

test("the precision forecast includes the mobile emitter multiplier used on impact", () => {
  const match = new Match(38, null, { fixedLayout: true });
  const wave = match.maxWaves;
  const entry = match.planWave(wave).order.find(e => e.variant === "emitter");
  const tower = { ...BLUEPRINTS.find(t => t.id === "sniper"), rank: 1, x: 0, y: 0, inflicted: 0 };
  const estimate = match.estimateImpact(tower, entry, wave);
  match.wave = wave;
  match.queue = [entry];
  match.spawn();
  const [target] = match.enemies;
  const initial = target.hp;
  match.damage(target, tower.damage, tower.color, {}, tower);
  assert.equal(estimate.damage, initial - target.hp);
});

test("a nearby tower intercepts a leak when another lethal shot cannot reach the core or console in time", () => {
  for (const level of [1, 2]) {
    for (const distant of [false, true]) {
      const match = new Match(level);
      match.startWave();
      match.spawn();
      match.queue = [];
      const [enemy] = match.enemies;
      const wp = match.defenseObjective?.waypoint ?? enemy.path.points.length - 1;
      const [endX, endY] = enemy.path.points[wp];
      const [startX, startY] = enemy.path.points[wp - 1];
      const length = Math.hypot(startX - endX, startY - endY);
      const x = endX + 4 * (startX - endX) / length;
      const y = endY + 4 * (startY - endY) / length;
      Object.assign(enemy, { wp, x, y, speed: 1, hp: 8 });
      const backup = { ...BLUEPRINTS[0], x, y, rank: 1, cooldown: 0, inflicted: 0, defeated: 0 };
      match.towers.push(backup);
      const prior = { ...backup, x: x + (distant ? 110 : 1) };
      match.shots.push({ ...prior, target: enemy, tower: prior, branch: {} });
      match.tick();
      assert.equal(match.kills, 1);
      assert.equal(backup.defeated, Number(distant));
      assert.equal(prior.defeated, Number(!distant));
      assert.equal(match.hp, 100);
      if (match.console) assert.equal(match.console.hp, 4);
    }
  }
});

test("last-line reservations respect scout acceleration and the bounds and expiry of control effects", () => {
  const scenarios = [
    { status: "distant barrier", fromCore: 8, gun: 80 },
    { status: "brief barrier", fromCore: 8, gun: 80 },
    { status: "sustained barrier", fromCore: 8, gun: 80, timely: true },
    { status: "stun", fromCore: 8, gun: 80 },
    { status: "brief pull", fromCore: 8, gun: 80 },
    { status: "thaw", fromCore: 8, gun: 60 },
    { status: "sprint", fromCore: 15, gun: 60 },
    { status: "upcoming sprint", fromCore: 16, gun: 69 },
  ];
  for (const { status, fromCore, gun, timely = false } of scenarios) {
    for (const withBackup of [false, true]) {
      const match = new Match(1);
      match.startWave();
      match.spawn();
      match.queue = [];
      const [enemy] = match.enemies;
      const points = enemy.path.points;
      const [coreX, coreY] = points.at(-1);
      const [prevX, prevY] = points.at(-2);
      const length = Math.hypot(prevX - coreX, prevY - coreY);
      const point = distance => ({
        x: coreX + distance * (prevX - coreX) / length,
        y: coreY + distance * (prevY - coreY) / length,
      });
      Object.assign(enemy, point(fromCore), { wp: points.length - 1, speed: 2, hp: 8 });
      if (status.includes("barrier"))
        match.barrier = { ...point(status === "distant barrier" ? 200 : 0), until: status === "brief barrier" ? 3 : 50 };
      if (status === "stun") enemy.stun = 2;
      if (status === "brief pull") enemy.anchor = { ...point(fromCore + 1), until: 3, outside: [] };
      if (status === "thaw") match.hit(enemy, { damage: 1, type: "slow", branch: { slow: 1, slowFactor: 0.4 } });
      if (status.includes("sprint"))
        Object.assign(enemy, { variant: "scout", scoutReady: status === "sprint" ? 0 : 3 });
      const backup = { ...BLUEPRINTS[0], ...point(fromCore), rank: 1, cooldown: 0, inflicted: 0, defeated: 0 };
      const prior = { ...backup, ...point(gun) };
      match.shots.push({ ...prior, target: enemy, tower: prior, branch: {} });
      if (withBackup) match.towers.push(backup);
      match.tick();
      if (withBackup) assert.equal(backup.firedAt === match.time, !timely, status);
      for (let i = 0; i < 90 && match.state === "wave"; i++) match.tick();
      assert.equal(match.kills, Number(withBackup || timely), status);
      assert.equal(prior.defeated, Number(timely), status);
    }
  }
});

test("overlapping slows expire per source and only credit actual slowed movement", () => {
  const match = new Match(1);
  match.startWave();
  match.spawn();
  match.queue = [];
  const [enemy] = match.enemies;
  Object.assign(enemy, { hp: 1000, speed: 1 });
  const apply = (tower, factor, duration) => match.hit(enemy, {
    type: "slow", tower, branch: { slow: duration, slowFactor: factor }, damage: 1, color: "#fff",
  });
  const strong = { slowTicks: 0, inflicted: 0 };
  const weak = { slowTicks: 0, inflicted: 0 };
  apply(strong, 0.25, 4);
  match.tick();
  match.tick();
  apply(weak, 0.7, 7);
  enemy.stun = 2;
  match.tick();
  match.tick();
  const x = enemy.x;
  match.tick();
  assert.ok(Math.abs(Math.abs(x - enemy.x) - 0.7) < 1e-8);
  assert.equal(strong.slowTicks, 2);
  assert.equal(weak.slowTicks, 1);
  for (let tick = 0; tick < 4; tick++) match.tick();
  assert.equal(enemy.slow, 0);
  assert.equal(weak.slowTicks, 5);
});

test("overlapping acid keeps damage, piercing and kill credit with the active dose", () => {
  const match = new Match(1);
  match.startWave();
  match.spawn();
  match.queue = [];
  const [enemy] = match.enemies;
  Object.assign(enemy, { hp: 1000, armor: 8, speed: 0 });
  const strong = { inflicted: 0, defeated: 0 };
  const weak = { inflicted: 0, defeated: 0 };
  const dose = (tower, damage, burn, piercing) => match.hit(enemy, {
    type: "dot", tower, branch: { burn, piercing }, damage, color: "#fff",
  });
  dose(strong, 100, 24, false);
  for (let i = 0; i < 10; i++) match.tick();
  dose(weak, 20, 30, true);
  const hp = enemy.hp;
  const strongCredit = strong.inflicted;
  for (let i = 0; i < 14; i++) match.tick();
  const armoredPulse = 100 * 0.115 * 0.35;
  assert.ok(Math.abs(hp - enemy.hp - armoredPulse * 2) < 1e-8);
  assert.ok(Math.abs(strong.inflicted - strongCredit - armoredPulse * 2) < 1e-8);
  enemy.hp = 2;
  for (let i = 0; i < 12; i++) match.tick();
  assert.equal(weak.defeated, 1);
  assert.equal(strong.defeated, 0);
});
