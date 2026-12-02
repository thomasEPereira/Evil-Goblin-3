"use strict";
/* ===== Goblins: spawning, damage, death, waves, Emperor^2 challenge =====

   Enemy types
     grunt   the pack (flankers + hunters, see squad.js). Bites on contact, telegraphed lunges.
     archer  (wave 4+) keeps its distance, winds up (aim line) and fires an arrow.
     brute   (wave 7+) big, slow, tanky. Winds up a ground slam (red circle) when you're close.
     ELITE   (wave 12+) any type can spawn elite: purple aura, +60% HP, faster, attacks more often.

   No attack happens every frame: every enemy has its own attack cooldown, and the player
   gets HIT_IFRAMES of invulnerability after any hit (see hurtPlayer).
*/

const ENEMY_TYPES = {
  grunt:  { hp: 1.0, speed: 1.0,  r: 24, bite: 12, color: "#5fd35f", dark: "#2f7d32" },
  archer: { hp: 0.7, speed: 0.85, r: 21, bite: 6,  color: "#c8d96a", dark: "#6f7d2a" },
  brute:  { hp: 4.0, speed: 0.6,  r: 38, bite: 16, color: "#4c9a5a", dark: "#24502c" }
};

const BITE_CD_MIN = 45;           // frames between bites from the same goblin
const BITE_CD_RAND = 25;

function biteCd(){ return BITE_CD_MIN + Math.random() * BITE_CD_RAND; }

function goblinSpeed(w){
  if(w <= 1) return 1.2;
  return Math.min(3.8, 1.6 + w * 0.08);
}

function randomEdge(){
  const side = Math.floor(Math.random() * 4);
  if(side === 0) return [Math.random() * view.width, -50];
  if(side === 1) return [view.width + 50, Math.random() * view.height];
  if(side === 2) return [Math.random() * view.width, view.height + 50];
  return [-50, Math.random() * view.height];
}

function spawnGoblin(x, y, type){
  if(x === undefined) [x, y] = randomEdge();
  type = type || "grunt";

  const w = dWave();
  const T = ENEMY_TYPES[type];
  const hunter = type === "grunt" && Math.random() < 0.2;
  const elite = w >= 12 && Math.random() < Math.min(0.35, (w - 11) * 0.035);
  const hp = Math.round(goblinHp(w) * T.hp * (elite ? 1.6 : 1));

  goblins.push({
    x, y,
    hp, maxHp: hp,
    type,
    speed: goblinSpeed(w) * T.speed * (hunter ? 1.15 : 1) * (elite ? 1.2 : 1),
    elite,
    r: w <= 1 ? 18 : T.r,
    role: type !== "grunt" ? type : (hunter ? "hunter" : "flanker"),
    slotAngle: undefined, slotRing: 0,
    ux: 0, uy: 0, strikeSpeed: 0, strikeLeft: 0,
    dashState: "idle", windLeft: 0,
    dashCd: nextDashCd(),            // each goblin gets its own random cooldown
    biteCd: 30,
    flash: 0,
    wob: Math.random() * 100,
    // archer
    shotCd: 80 + Math.random() * 120, aimLeft: 0, strafe: Math.random() < 0.5 ? 1 : -1,
    // brute
    slamCd: 60, slamLeft: 0
  });
}

/* Picks the enemy type for one slot of a normal wave */
function rollType(w){
  const r = Math.random();
  const brute = w >= 7 ? Math.min(0.22, 0.03 + 0.01 * w) : 0;
  const archer = w >= 4 ? Math.min(0.3, 0.05 + 0.02 * w) : 0;
  if(r < brute) return "brute";
  if(r < brute + archer) return "archer";
  return "grunt";
}

function spawnKing(){
  const w = wave;
  const maxHp = goblinHp(w) * 40;
  goblins.push({
    x: view.width / 2,
    y: -100,
    hp: maxHp,
    maxHp,
<<<<<<< HEAD:js/enemies.js
    speed: 1.8 + w * 0.06,
=======
    speed: 3 + wave * 0.15,
>>>>>>> 0fa71e55d3256c3d1f6272f7f4b402a6cfdac884:evil-goblin-3/js/enemies.js
    r: 90,
    boss: true,
    kind: "king",
    title: "GOBLIN KING",
    reward: 250 + 60 * w,
    phase: 1,
    meteorCooldown: 240,
    dashCooldown: 420,
    streamTimer: 0,
    targetTimer: 0,
    chainLeft: 0,
    chainTimer: 0,
    biteCd: 0,
    flash: 0
  });
}

/* Emperor + his escort (used by wave 10, wave 20 and every challenge round) */
function spawnChallengeWave(){
  spawnEmperor();
  const n = 10 + Math.floor(wave / 2);
  for(let i = 0; i < n; i++) spawnQueue.push(rollType(dWave()));
}

function spawnWave(){
  spawnQueue = [];
  spawnTimer = 30;

  if(wave % 10 === 0){
    if(wave >= 20) challenge = true;       // wave 20: Emperor^2 starts automatically
    spawnChallengeWave();
    return;
  }

  if(wave % 5 === 0){
    spawnKing();
<<<<<<< HEAD:js/enemies.js
    for(let i = 0; i < 6; i++) spawnQueue.push(rollType(wave));      // small escort
    showMessage("WAVE " + wave + "<br><span style='font-size:28px'>The Goblin King approaches</span>", 2000);
=======
    for(let i = 0; i < 6; i++) spawnGoblin();      // small escort
>>>>>>> 0fa71e55d3256c3d1f6272f7f4b402a6cfdac884:evil-goblin-3/js/enemies.js
    return;
  }

  const amount = wave === 1 ? 5 : Math.min(60, 8 + wave * 3);
  for(let i = 0; i < amount; i++) spawnQueue.push(wave === 1 ? "grunt" : rollType(wave));
  showMessage("WAVE " + wave, 1300);
}

/* Enemies enter a few at a time so the screen doesn't flood */
function updateSpawner(){
  if(spawnQueue.length === 0) return;
  if(--spawnTimer > 0) return;
  spawnTimer = 14;
  const cap = Math.min(45, 16 + Math.round(dWave() * 1.3));
  let alive = 0;
  for(const g of goblins) if(!g.boss) alive++;
  if(alive < cap) spawnGoblin(undefined, undefined, spawnQueue.shift());
}

function clearField(){
  goblins.length = 0;
  meteors.length = 0;
  eBullets.length = 0;
  bullets.length = 0;
  spawnQueue = [];
  waveBreak = 0;
  squad.lastCount = -1;
}

/* G key: jump straight into the Emperor^2 challenge */
function tryStartChallenge(){
  if(challenge || gameOver) return;
  if(emperorKills < 1){
    showMessage("Beat the Goblin Emperor first!", 1500);
    return;
  }
  if(goblins.some(g => g.boss)){
    showMessage("Finish the boss fight first!", 1500);
    return;
  }

  challenge = true;
  clearField();
  showMessage("EMPEROR² CHALLENGE<br><span style='font-size:28px'>Each kill doubles his power</span>", 2000);
  spawnDelay = 90;
}

/* All damage to goblins goes through here so boss phases can't be skipped */
function damageGoblin(g, amount){
  if(g.hp <= 0) return;
  g.hp -= amount;
  g.flash = 6;
  if(amount >= 1) floatText(g.x, g.y - g.r - 6, fmt(amount), g.boss ? "#ffe27a" : "#ffffff", g.boss ? 15 : 13);
  if(!g.boss) return;

  if(g.kind === "emperor"){
    // Each Emperor phase is a full health bar: "dying" starts the next phase (no reward)
    if(g.hp <= 0 && g.phase < EMP_PHASES) emperorNextPhase(g);
  }else{
    if(g.phase === 1 && g.hp <= g.maxHp * 0.5) startPhase2(g);
    if(g.phase === 2 && g.hp <= g.maxHp * 0.1) startPhase3(g);
  }
}

/* Removes dead goblins, drops loot, starts the wave break when the field is clear */
function reapDead(){
  let killed = false;
  let emperorDown = false;

  for(let j = goblins.length - 1; j >= 0; j--){
    const g = goblins[j];
    if(g.hp > 0) continue;

    const v = coinValue(dWave()) * (g.type === "brute" ? 3 : 1) * (g.elite ? 2 : 1);
    coins.push({ x: g.x, y: g.y, r: g.type === "brute" ? 12 : 9, value: v, spin: Math.random() * 6 });
    explode(g.x, g.y, g.boss ? "#ffd700" : "lime");
    goblins.splice(j, 1);

    player.kills++;
    if(g.boss){
      const reward = Math.round((g.reward || 500) * player.goldMult);
      player.gold += reward;
      floatText(g.x, g.y - 40, "+" + fmt(reward) + "g", "#ffd24a", 26);
      eBullets.length = 0;
      shake = 18;
    }
    if(g.kind === "emperor") emperorDown = true;
    killed = true;
  }

  if(emperorDown){
    emperorKills++;
    if(challenge){
      showMessage("EMPEROR DEFEATED<br><span style='font-size:28px'>Next: ×" + Math.pow(2, emperorKills) + " power</span>", 2500);
    }else{
      showMessage(
        "THE GOBLIN EMPEROR<br>HAS FALLEN!<br>" +
        "<span style='font-size:26px'>Keep playing to wave 20, or press G for the EMPEROR² challenge</span>", 7000);
    }
  }

  if(killed && goblins.length === 0 && spawnQueue.length === 0){
    eBullets.length = 0;
    squad.lastCount = -1;

    if(challenge){
      spawnDelay = 150;                    // same wave, bigger Emperor
    }else{
      // short breather: heal a bit, bonus gold, coins fly to you. Good time to shop.
      const bonus = 10 + wave * 5;
      player.gold += bonus;
      const heal = Math.round(player.maxHp * 0.10);
      player.hp = Math.min(player.maxHp, player.hp + heal);
      waveBreak = 210;
      if(!emperorDown){
        showMessage("WAVE " + wave + " CLEARED<br><span style='font-size:24px'>+" + bonus +
          " gold &nbsp; +" + heal + " HP &nbsp;&middot;&nbsp; press B to shop</span>", 2600);
      }
    }
  }
}

function updateWaveBreak(){
  if(waveBreak <= 0) return;
  if(--waveBreak === 0){
    wave++;
    spawnWave();
  }
}

/* Contact damage: each enemy bites on its own cooldown instead of every frame */
function contactDamage(g){
  if(--g.biteCd > 0) return;
  const d = Math.hypot(player.x - g.x, player.y - g.y);
  if(d >= g.r + player.size * 0.6) return;

  let dmg;
  if(g.kind === "emperor") dmg = empDmg(g, 24);
  else if(g.kind === "king") dmg = 22 * enemyDmgScale(wave);
  else{
    dmg = ENEMY_TYPES[g.type].bite * enemyDmgScale(dWave());
    if(g.dashState === "dash") dmg *= 1.6;          // a lunge that connects hurts more
    if(g.elite) dmg *= 1.25;
  }

  hurtPlayer(dmg);
  g.biteCd = g.boss ? 40 : biteCd() * (g.elite ? 0.7 : 1);

  // small bump so they don't sit inside you
  if(!g.boss && d > 0){
    g.x -= (player.x - g.x) / d * 14;
    g.y -= (player.y - g.y) / d * 14;
  }
}

function updateArcher(g){
  const dx = player.x - g.x, dy = player.y - g.y;
  const d = Math.hypot(dx, dy) || 1;

  if(g.aimLeft > 0){                       // winding up a shot: stand still
    if(--g.aimLeft === 0){
      const lead = d / 7;
      const tx = player.x + player.vx * lead * 0.6, ty = player.y + player.vy * lead * 0.6;
      const a = Math.atan2(ty - g.y, tx - g.x);
      fireArrow(g.x, g.y, a, Math.min(10, 6.5 + dWave() * 0.12), 14 * enemyDmgScale(dWave()));
      if(g.elite){                                  // elites fire a 3-arrow volley
        fireArrow(g.x, g.y, a - 0.18, 7, 14 * enemyDmgScale(dWave()));
        fireArrow(g.x, g.y, a + 0.18, 7, 14 * enemyDmgScale(dWave()));
      }
      g.shotCd = (130 + Math.random() * 90) * Math.max(0.5, 1.1 - 0.03 * dWave()) * (g.elite ? 0.75 : 1);
    }
    return;
  }

  // keep at range, strafe around you
  const want = 340;
  const ux = dx / d, uy = dy / d;
  let mx = 0, my = 0;
  if(d > want + 60){ mx += ux; my += uy; }
  else if(d < want - 60){ mx -= ux; my -= uy; }
  mx += -uy * g.strafe * 0.6;
  my += ux * g.strafe * 0.6;
  if(Math.random() < 0.004) g.strafe *= -1;
  const ml = Math.hypot(mx, my) || 1;
  g.x = clamp(g.x + mx / ml * g.speed, -60, view.width + 60);
  g.y = clamp(g.y + my / ml * g.speed, -60, view.height + 60);
  if(g.x < 30 || g.x > view.width - 30 || g.y < 30 || g.y > view.height - 30){
    g.x += ux * g.speed * 0.5;            // don't hug the screen edge forever
    g.y += uy * g.speed * 0.5;
  }

  const onScreen = g.x > 0 && g.x < view.width && g.y > 0 && g.y < view.height;
  if(--g.shotCd <= 0 && onScreen && d < 700) g.aimLeft = 38;
}

const BRUTE_SLAM_R = 125;
function updateBrute(g){
  const dx = player.x - g.x, dy = player.y - g.y;
  const d = Math.hypot(dx, dy) || 1;

  if(g.slamLeft > 0){
    if(--g.slamLeft === 0){
      if(d < BRUTE_SLAM_R + player.size / 2) hurtPlayer(34 * enemyDmgScale(dWave()) * (g.elite ? 1.3 : 1));
      shake = Math.min(14, shake + 5);
      for(let i = 0; i < 3; i++){
        explode(g.x + (Math.random() - 0.5) * 120, g.y + (Math.random() - 0.5) * 120, "#a87b4f");
      }
      g.slamCd = 140 + Math.random() * 60;
    }
    return;
  }

  if(g.slamCd > 0) g.slamCd--;
  if(g.slamCd <= 0 && d < BRUTE_SLAM_R - 10){
    g.slamLeft = 50;                        // windup - get out of the circle!
    return;
  }
  chasePoint(g, player.x, player.y, g.speed);
}

function updateGoblins(){
  for(const g of goblins){
    if(g.flash > 0) g.flash--;

    if(g.boss){
      if(g.kind === "emperor") updateEmperor(g);
      else updateBossAttacks(g);

      if(!g.moveLock){
        const dx = player.x - g.x;
        const dy = player.y - g.y;
        const d = Math.hypot(dx, dy) || 1;
        g.x += dx / d * g.speed;
        g.y += dy / d * g.speed;
      }
    }else if(g.type === "archer"){
      updateArcher(g);
    }else if(g.type === "brute"){
      updateBrute(g);
    }else{
      moveSquadGoblin(g);
    }

<<<<<<< HEAD:js/enemies.js
    contactDamage(g);
=======
    const d = Math.hypot(player.x - g.x, player.y - g.y);
    if(d < g.r + player.size){
      const em = g.kind === "emperor" ? empMult(g) : 1;    // Emperor^2 hits harder on contact too
      const damage = 0.25 * em;                  // armor is applied inside hurtPlayer()

      if(wave === 1){
        hurtPlayer(damage);
      }else{
        hurtPlayer(damage * 4);
        if(Math.random() < 0.01) hurtPlayer(20 * em);
      }
    }
>>>>>>> 0fa71e55d3256c3d1f6272f7f4b402a6cfdac884:evil-goblin-3/js/enemies.js
  }
}
