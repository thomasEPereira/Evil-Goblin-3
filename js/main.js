"use strict";
/* ===== Game loop ===== */

function update(){
  if(gameOver || paused) return;

  if(spawnDelay > 0 && --spawnDelay === 0) spawnChallengeWave();

  updateWaveBreak();
  updateSpawner();
  updatePlayer();
  updateBullets();
  updateSquad();
  updateGoblins();
  reapDead();
  updateCoins();
  updateParticles();
  updateMeteors();
  updateEBullets();

  player.level = 1 + Math.floor(player.kills / 10);

  if(player.hp <= 0){
    gameOver = true;
    showMessage(
      "EVIL GOBLIN 3<br><br>GAME OVER<br><br>Wave " + wave +
      "<br>Kills " + player.kills +
      "<br><br><span style='font-size:24px'>Press R to restart</span>"
    );
  }
}

/* Fixed 60 updates/sec so the game runs at the same speed on 60Hz and 144Hz screens */
const STEP = 1000 / 60;
let lastTime = performance.now();
let acc = 0;

/* While paused / in the shop nothing moves, so only redraw after input */
let uiDirty = true;
for(const ev of ["keydown", "mousemove", "mousedown", "wheel", "resize"]){
  addEventListener(ev, () => { uiDirty = true; }, { passive: true });
}

/* Q cycles graphics quality: HIGH (default) -> MEDIUM -> LOW */
addEventListener("keydown", e => {
  if((e.key === "q" || e.key === "Q") && !e.repeat && !gameOver){
    const order = ["high", "medium", "low"];
    qualityMode = order[(order.indexOf(qualityMode) + 1) % order.length];
    resize();
    showMessage("<span style='font-size:26px'>Graphics: " + qualityMode.toUpperCase() + "</span>", 1200);
  }
});

function frame(now){
  if(shopNote.until && now > shopNote.until){ shopNote.until = 0; uiDirty = true; }   // let "Bought!" fade
  acc += Math.min(now - lastTime, 250);
  lastTime = now;

  // run the fixed 60/sec game updates; never more than 4 per frame, so one slow frame
  // can't snowball into a "spiral" of catch-up updates
  let steps = 0;
  while(acc >= STEP && steps < 4){
    update();
    acc -= STEP;
    steps++;
  }
  if(steps === 4) acc = 0;

  // only redraw when the game actually changed: on 120/144Hz screens this skips
  // the extra redraws that showed exactly the same picture
  if(steps > 0 || ((paused || gameOver) && uiDirty)){
    uiDirty = false;
    draw();
  }
  requestAnimationFrame(frame);
}

spawnWave();
requestAnimationFrame(frame);
