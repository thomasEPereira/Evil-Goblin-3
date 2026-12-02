"use strict";
/* ===== Player: movement, dash (Space), sword (left click), taking damage ===== */

function swordDamage(){
  const s = player.sword;
  return Math.round(SWORD_TIERS[s.tier].dmg * (1 + 0.08 * s.sharpen));
}
const WHIRL_DMG = 0.7;      // Whirlwind hits everything around you, at 70% damage

function swordRange(){
  const s = player.sword;
  return SWORD_TIERS[s.tier].range + s.extraRange;
}

/* Every source of damage goes through here. A hit gives HIT_IFRAMES of invulnerability,
   so overlapping attacks (rays, orbs, a crowd of goblins) can't shred you every frame. */
function hurtPlayer(amount){
  if(player.invuln > 0 || amount <= 0) return false;
  const dealt = Math.max(1, Math.round(amount * (1 - armorReduction(player.armor))));
  player.hp -= dealt;
  player.invuln = HIT_IFRAMES;
  player.hurtFlash = 10;
  player.regenWait = REGEN_DELAY;
  shake = Math.min(14, shake + 3 + dealt * 0.15);
  floatText(player.x, player.y - 24, "-" + dealt, "#ff5b5b", 16);
  explode(player.x, player.y, "#ff5b5b");
  return true;
}

/* ---------- Dash (Space) ---------- */
function tryDash(){
  const d = player.dash;
  if(d.cdTimer > 0 || d.timer > 0) return;

  let dx = (keys["d"] ? 1 : 0) - (keys["a"] ? 1 : 0);
  let dy = (keys["s"] ? 1 : 0) - (keys["w"] ? 1 : 0);
  if(!dx && !dy){               // standing still: dash toward the mouse
    dx = mouse.x - player.x;
    dy = mouse.y - player.y;
  }
  const len = Math.hypot(dx, dy) || 1;

  d.dx = dx / len;
  d.dy = dy / len;
  d.timer = d.duration;
  d.cdTimer = d.cooldown;
  d.hit = new Set();
  player.invuln = Math.max(player.invuln, d.duration + 6);   // i-frames
}

function dashShockwave(){
  const d = player.dash;
  const dmg = swordDamage() * d.shockMult;
  for(const g of goblins){
    if(d.hit.has(g)) continue;
    if(Math.hypot(player.x - g.x, player.y - g.y) < g.r + player.size){
      d.hit.add(g);
      damageGoblin(g, dmg);
      explode(g.x, g.y, "deepskyblue");
    }
  }
}

/* ---------- Sword (left click) ---------- */
function trySwing(){
  const s = player.sword;
  if(s.cdTimer > 0) return;

  s.cdTimer = s.cooldown;
  s.swing = s.swingTime;
  s.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
  s.arc = s.whirlwind ? Math.PI * 2 : SWORD_ARC;

  const range = swordRange();
  const dmg = swordDamage() * (s.whirlwind ? WHIRL_DMG : 1);
  let hits = 0, kills = 0;

  for(const g of goblins){
    const dx = g.x - player.x;
    const dy = g.y - player.y;
    const dist = Math.hypot(dx, dy);
    if(dist > range + g.r) continue;

    // arc check (skip if we're basically touching the enemy)
    if(!s.whirlwind && dist > g.r + player.size){
      if(Math.abs(angleDiff(Math.atan2(dy, dx), s.angle)) > s.arc / 2) continue;
    }

    const wasAlive = g.hp > 0;
    damageGoblin(g, dmg);
    hits++;
    if(wasAlive && g.hp <= 0 && !g.boss) kills++;
    explode(g.x, g.y, SWORD_TIERS[s.tier].color);

    if(!g.boss && dist > 0){      // knockback (brutes barely budge)
      const kb = g.type === "brute" ? 10 : 40;
      g.x += dx / dist * kb;
      g.y += dy / dist * kb;
    }
  }

  if(kills > 0 && s.lifesteal > 0){          // Vampiric Edge: heal per sword kill (max 4 per swing)
    const heal = s.lifesteal * Math.min(kills, 4);
    player.hp = Math.min(player.maxHp, player.hp + heal);
    floatText(player.x, player.y - 30, "+" + r1(heal), "#5be37d", 13);
  }
  reapDead();
}

/* ---------- Per-frame update ---------- */
function updatePlayer(){
  const p = player, d = p.dash, s = p.sword;

  if(keys[" "]) tryDash();
  if(mouse.left) trySwing();
  if(p.gunTimer > 0) p.gunTimer--;
  if(mouse.right && p.gunTimer <= 0) shoot();
  p.face = Math.atan2(mouse.y - p.y, mouse.x - p.x);

  const ox = p.x, oy = p.y;

  if(d.timer > 0){
    const steps = Math.ceil(d.speed / 10);      // sub-steps so we can't tunnel through enemies
    const sp = d.speed / steps;
    for(let i = 0; i < steps; i++){
      p.x += d.dx * sp;
      p.y += d.dy * sp;
      if(d.shockwave) dashShockwave();
    }
    d.timer--;
    trailPuff(p.x, p.y, "deepskyblue", p.size, 12);
  }else{
    if(keys["w"]) p.y -= p.speed;
    if(keys["s"]) p.y += p.speed;
    if(keys["a"]) p.x -= p.speed;
    if(keys["d"]) p.x += p.speed;
  }

  p.x = clamp(p.x, 0, view.width);
  p.y = clamp(p.y, 0, view.height);

  p.vx = p.vx * 0.85 + (p.x - ox) * 0.15;
  p.vy = p.vy * 0.85 + (p.y - oy) * 0.15;

  if(d.cdTimer > 0) d.cdTimer--;
  if(s.cdTimer > 0) s.cdTimer--;
  if(s.swing > 0) s.swing--;
  if(p.invuln > 0) p.invuln--;
  if(p.hurtFlash > 0) p.hurtFlash--;
  if(p.regenWait > 0) p.regenWait--;

  if(p.regen > 0 && p.hp < p.maxHp && p.regenWait <= 0){
    p.hp = Math.min(p.maxHp, p.hp + p.regen);
  }
}

function updateBullets(){
  for(let i = bullets.length - 1; i >= 0; i--){
    const b = bullets[i];
    b.x += b.vx;
    b.y += b.vy;

    if(b.x < 0 || b.x > view.width || b.y < 0 || b.y > view.height){
      bullets.splice(i, 1);
      continue;
    }

    for(const g of goblins){
      if(b.hit.has(g)) continue;
      if(Math.hypot(b.x - g.x, b.y - g.y) < g.r){
        damageGoblin(g, b.damage);
        b.hit.add(g);
        if(b.pierce > 0){
          b.pierce--;
        }else{
          bullets.splice(i, 1);
          break;
        }
      }
    }
  }
  reapDead();
}

function updateCoins(){
  for(let i = coins.length - 1; i >= 0; i--){
    const c = coins[i];
    const d = Math.hypot(player.x - c.x, player.y - c.y);
    // during the between-wave break, every coin flies to you so nothing is lost
    if(waveBreak > 0 || d < player.magnet * 2.2){
      const pull = waveBreak > 0 ? 14 : 7;
      c.x += (player.x - c.x) / (d || 1) * Math.min(pull, d);
      c.y += (player.y - c.y) / (d || 1) * Math.min(pull, d);
    }
    if(d < player.magnet || d < 20){
      const v = Math.round((c.value || 5) * player.goldMult);
      player.gold += v;
      floatText(c.x, c.y - 10, "+" + v, "#ffd24a", 12);
      explode(c.x, c.y, "gold");
      coins.splice(i, 1);
    }
  }
}

function updateParticles(){
  for(let i = particles.length - 1; i >= 0; i--){
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.93;
    p.vy *= 0.93;
    if(--p.life <= 0) particles.splice(i, 1);
  }
  for(let i = floaters.length - 1; i >= 0; i--){
    const f = floaters[i];
    f.y -= 0.8;
    if(--f.life <= 0) floaters.splice(i, 1);
  }
  if(shake > 0) shake = Math.max(0, shake * 0.88 - 0.05);
}
