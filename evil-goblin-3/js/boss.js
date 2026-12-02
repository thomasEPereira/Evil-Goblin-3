"use strict";
/* ===== Goblin King: 3 phases + meteors + telegraphed dashes ===== */

function spawnMeteor(x, y, timer, dmg){
  meteors.push({ x, y, timer, max: timer, dmg });
}

function randomMeteors(count, timer, dmg){
  for(let i = 0; i < count; i++){
    spawnMeteor(Math.random() * view.width, Math.random() * view.height, timer, dmg);
  }
}

/* King damage scales with the wave he shows up on (x1 at wave 5) */
function kDmg(base){ return Math.round(base * enemyDmgScale(wave)); }

function startPhase2(g){
  g.phase = 2;
<<<<<<< HEAD:js/boss.js
  g.speed *= 1.3;

  showMessage("GOBLIN KING<br>PHASE 2", 2000);

  for(let i = 0; i < 8; i++) spawnGoblin(undefined, undefined, rollType(wave));
  randomMeteors(10, 120, kDmg(50));
=======
  g.speed *= 1.4;

  showMessage("GOBLIN KING<br>PHASE 2", 2000);

  for(let i = 0; i < 12; i++) spawnGoblin();
  randomMeteors(12, 110, 75);
>>>>>>> 0fa71e55d3256c3d1f6272f7f4b402a6cfdac884:evil-goblin-3/js/boss.js
}

function startPhase3(g){
  g.phase = 3;
  g.hp = g.maxHp * 0.6;         // heals back up to 60%
  g.dashA = null;
  g.chainLeft = 0;
  g.chainTimer = 0;
  g.dashCooldown = 150;
  g.streamTimer = 45;
  g.targetTimer = 90;

  showMessage("GOBLIN KING<br>FINAL PHASE", 2500);

<<<<<<< HEAD:js/boss.js
  for(let i = 0; i < 6; i++) spawnGoblin(undefined, undefined, rollType(wave));
=======
  for(let i = 0; i < 6; i++) spawnGoblin();
>>>>>>> 0fa71e55d3256c3d1f6272f7f4b402a6cfdac884:evil-goblin-3/js/boss.js
  for(let i = 0; i < 6; i++) explode(g.x, g.y, "#a020f0");
}

/* ---------- Dash: windup (flash + shake, faster than the small goblins) -> quick slide ---------- */
function beginBossDash(g, dmg, wind){
<<<<<<< HEAD:js/boss.js
  wind = Math.max(wind, BOSS_DASH_LOCK + 4);
  g.dashA = { wind, dmg, n: 8, slide: 0, sx: 0, sy: 0, ex: 0, ey: 0, locked: false };
=======
  g.dashA = { wind, dmg, n: 8, slide: 0, sx: 0, sy: 0, ex: 0, ey: 0 };
>>>>>>> 0fa71e55d3256c3d1f6272f7f4b402a6cfdac884:evil-goblin-3/js/boss.js
  g.moveLock = true;
}

const BOSS_DASH_LOCK = 24;     // the dash path locks this many frames before the slide (sidestep it!)

function runBossDash(g){
  const a = g.dashA;
  g.moveLock = true;

  if(a.wind > 0){
    g.windup = true;
    if(!a.locked && a.wind <= BOSS_DASH_LOCK){
      // lock the target: the path is drawn on the ground until the slide starts
      const dx = player.x - g.x;
      const dy = player.y - g.y;
      const d = Math.hypot(dx, dy) || 1;
      a.sx = g.x;
      a.sy = g.y;
      a.ex = clamp(g.x + dx / d * 260, 0, view.width);
      a.ey = clamp(g.y + dy / d * 260, 0, view.height);
      a.locked = true;
    }
    if(--a.wind === 0) a.slide = a.n;
    return;
  }

  g.x += (a.ex - a.sx) / a.n;
  g.y += (a.ey - a.sy) / a.n;
  trailPuff(g.x, g.y, g.phase === 3 ? "#a020f0" : "orange", 26, 18);

  if(!a.hitDone && Math.hypot(player.x - g.x, player.y - g.y) < g.r * 0.85 + player.size / 2){
    if(hurtPlayer(a.dmg)) a.hitDone = true;       // one hit per slide
  }

  if(--a.slide <= 0) g.dashA = null;
}

/* The locked dash path, drawn under everything */
function drawBossDashPaths(){
  for(const g of goblins){
    const a = g.dashA;
    if(!a || !a.locked || a.wind <= 0) continue;
    const prog = 1 - a.wind / BOSS_DASH_LOCK;
    const ang = Math.atan2(a.ey - a.sy, a.ex - a.sx);
    const len = Math.hypot(a.ex - a.sx, a.ey - a.sy);
    ctx.save();
    ctx.translate(a.sx, a.sy);
    ctx.rotate(ang);
    ctx.fillStyle = "rgba(255,60,30," + (0.12 + 0.25 * prog) + ")";
    ctx.fillRect(0, -g.r * 0.85, len, g.r * 1.7);
    ctx.strokeStyle = "rgba(255,90,60,.8)";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, -g.r * 0.85, len, g.r * 1.7);
    ctx.fillStyle = "rgba(255,200,80,.35)";
    ctx.fillRect(0, -g.r * 0.85, len * prog, g.r * 1.7);
    ctx.restore();
  }
}

function updateBossAttacks(g){
  g.windup = false;
  g.moveLock = false;
  if(g.dashA) runBossDash(g);

  /* ---- Phase 3: constant meteors + chain dashes ---- */
  if(g.phase === 3){
    if(--g.streamTimer <= 0){
      g.streamTimer = 26;
<<<<<<< HEAD:js/boss.js
      spawnMeteor(Math.random() * view.width, Math.random() * view.height, 90, kDmg(30));
=======
      spawnMeteor(Math.random() * canvas.width, Math.random() * canvas.height, 90, 50);
>>>>>>> 0fa71e55d3256c3d1f6272f7f4b402a6cfdac884:evil-goblin-3/js/boss.js
    }

    if(--g.targetTimer <= 0){          // one lands right next to you
      g.targetTimer = 100;
      spawnMeteor(
        player.x + (Math.random() - 0.5) * 120,
        player.y + (Math.random() - 0.5) * 120,
<<<<<<< HEAD:js/boss.js
        80, kDmg(30)
=======
        80, 50
>>>>>>> 0fa71e55d3256c3d1f6272f7f4b402a6cfdac884:evil-goblin-3/js/boss.js
      );
    }

    if(g.chainLeft > 0){
      if(!g.dashA && --g.chainTimer <= 0){
<<<<<<< HEAD:js/boss.js
        beginBossDash(g, kDmg(30), 24);       // windup, then the slide
        g.chainLeft--;
        g.chainTimer = 22;
=======
        beginBossDash(g, 50, 18);       // windup, then the slide
        g.chainLeft--;
        g.chainTimer = 16;
>>>>>>> 0fa71e55d3256c3d1f6272f7f4b402a6cfdac884:evil-goblin-3/js/boss.js
        if(g.chainLeft === 0) g.dashCooldown = 280;
      }
    }else if(!g.dashA && --g.dashCooldown <= 0){
      g.chainLeft = 3;                 // 3 dashes in a row
      g.chainTimer = 0;
    }
    return;
  }

  /* ---- Phase 1 & 2 ---- */
  if(--g.meteorCooldown <= 0){
    g.meteorCooldown = g.phase === 1 ? 420 : 260;
<<<<<<< HEAD:js/boss.js
    randomMeteors(5, 150, kDmg(g.phase === 2 ? 50 : 35));
    if(g.phase === 2){
      for(let i = 0; i < 2; i++) spawnGoblin(undefined, undefined, rollType(wave));
=======
    randomMeteors(5, 150, g.phase === 2 ? 75 : 40);
    if(g.phase === 2){
      for(let i = 0; i < 2; i++) spawnGoblin();
>>>>>>> 0fa71e55d3256c3d1f6272f7f4b402a6cfdac884:evil-goblin-3/js/boss.js
    }
  }

  if(!g.dashA && --g.dashCooldown <= 0){
    g.dashCooldown = g.phase === 1 ? 420 : 240;
<<<<<<< HEAD:js/boss.js
    beginBossDash(g, kDmg(30), 28);
=======
    beginBossDash(g, 35, 28);
>>>>>>> 0fa71e55d3256c3d1f6272f7f4b402a6cfdac884:evil-goblin-3/js/boss.js
  }
}

function updateMeteors(){
  for(let i = meteors.length - 1; i >= 0; i--){
    const m = meteors[i];
    if(--m.timer > 0) continue;

    if(Math.hypot(player.x - m.x, player.y - m.y) < 80) hurtPlayer(m.dmg);
    explode(m.x, m.y, "orange");
    explode(m.x, m.y, "#ffdd55");
    shake = Math.min(14, shake + 2);
    meteors.splice(i, 1);
  }
}
