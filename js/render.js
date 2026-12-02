"use strict";
/* ===== Drawing + HUD ===== */

/* ---------- ground (pre-rendered once per resize) ---------- */
let groundCanvas = null;
function buildGround(){
  // rendered once per screen size, then used as the canvas's CSS background (never redrawn per frame)
  const W = view.width, H = view.height;
  groundCanvas = document.createElement("canvas");
  groundCanvas.width = canvas.width;
  groundCanvas.height = canvas.height;
  const c = groundCanvas.getContext("2d");
  c.scale(canvas.width / W, canvas.height / H);

  const grad = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7);
  grad.addColorStop(0, "#2f5e2e");
  grad.addColorStop(0.55, "#1f421f");
  grad.addColorStop(1, "#102611");
  c.fillStyle = grad;
  c.fillRect(0, 0, W, H);

  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // darker dirt patches
  for(let i = 0; i < 26; i++){
    c.fillStyle = "rgba(20,35,15," + (0.15 + rnd() * 0.2) + ")";
    c.beginPath();
    c.ellipse(rnd() * W, rnd() * H, 40 + rnd() * 90, 20 + rnd() * 50, rnd() * 3, 0, Math.PI * 2);
    c.fill();
  }
  // grass tufts
  const n = Math.floor(W * H / 2600);
  for(let i = 0; i < n; i++){
    const x = rnd() * W, y = rnd() * H;
    c.strokeStyle = rnd() < 0.5 ? "rgba(120,190,90,.22)" : "rgba(30,70,25,.45)";
    c.lineWidth = 1.5;
    c.beginPath();
    for(let k = -1; k <= 1; k++){
      c.moveTo(x + k * 3, y);
      c.lineTo(x + k * 5 + (rnd() - 0.5) * 3, y - 5 - rnd() * 5);
    }
    c.stroke();
  }
  // small pebbles + flowers
  for(let i = 0; i < n / 12; i++){
    const x = rnd() * W, y = rnd() * H, r = rnd();
    if(r < 0.6){
      c.fillStyle = "rgba(150,160,140,.25)";
      c.beginPath(); c.ellipse(x, y, 3 + rnd() * 3, 2 + rnd() * 2, 0, 0, Math.PI * 2); c.fill();
    }else{
      c.fillStyle = r < 0.8 ? "rgba(255,240,150,.55)" : "rgba(230,140,220,.5)";
      for(let k = 0; k < 4; k++){
        c.beginPath(); c.arc(x + Math.cos(k * 1.57) * 2.5, y + Math.sin(k * 1.57) * 2.5, 1.8, 0, Math.PI * 2); c.fill();
      }
    }
  }
  groundCanvas.toBlob(blob => {
    if(!blob) return;
    if(canvas.dataset.bg) URL.revokeObjectURL(canvas.dataset.bg);
    canvas.dataset.bg = URL.createObjectURL(blob);
    canvas.style.backgroundImage = "url(" + canvas.dataset.bg + ")";
    canvas.style.backgroundSize = "100% 100%";
  });
}
addEventListener("resize", () => { groundCanvas = null; });

/* ---------- sprite cache ----------
   Anything that looks the same frame to frame (goblin bodies, the King, the Emperor, orbs, glows)
   is drawn ONCE into a small offscreen canvas and then just copied ("stamped") each frame.
   Copying an image is far cheaper than rebuilding gradients, paths and blur every frame. */
const spriteCache = new Map();

/* Where the world currently sits on the pixel buffer (set by draw(): resolution scale + shake).
   Sprites are blitted in DEVICE pixels, at whole-pixel positions and at their stored size,
   so the browser does a plain 1:1 copy instead of resampling the image every frame. */
let devOX = 0, devOY = 0;

function makeSprite(key, size, fn){
  const rs = renderScale;
  key += "@" + rs;                                       // sprites are stored at render resolution
  let c = spriteCache.get(key);
  if(c) return c;
  c = document.createElement("canvas");
  c.width = c.height = Math.max(1, Math.ceil(size * rs));
  const old = ctx;
  ctx = c.getContext("2d");
  ctx.scale(rs, rs);
  try{ fn(c.width / rs / 2, c.height / rs / 2); }
  finally{ ctx = old; }
  if(spriteCache.size > 2000) spriteCache.clear();      // safety valve (~a few MB)
  spriteCache.set(key, c);
  return c;
}

/* draw an image at device-pixel position (dx, dy), untransformed */
function blitDevice(c, dx, dy){
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(c, dx, dy);
  ctx.setTransform(renderScale, 0, 0, renderScale, devOX, devOY);
}

/* stamp a sprite centered on world point (x, y) */
function stamp(c, x, y){
  blitDevice(c,
    Math.round(x * renderScale + devOX - c.width / 2),
    Math.round(y * renderScale + devOY - c.height / 2));
}

/* A screen region (HUD panel etc.) rendered into its own canvas and only re-rendered when
   `key` changes. fn draws with normal world/screen coordinates. */
const layerCache = {};
function cachedLayer(name, key, x, y, w, h, fn){
  const rs = renderScale;
  const full = key + "@" + rs + "@" + x + "," + y + "," + w + "," + h;
  let L = layerCache[name];
  if(!L) L = layerCache[name] = { c: document.createElement("canvas"), key: "" };
  if(L.key !== full){
    L.key = full;
    L.c.width = Math.max(1, Math.ceil(w * rs));
    L.c.height = Math.max(1, Math.ceil(h * rs));
    const old = ctx;
    ctx = L.c.getContext("2d");
    ctx.setTransform(rs, 0, 0, rs, -x * rs, -y * rs);
    try{ fn(); }
    finally{ ctx = old; }
  }
  blitDevice(L.c, Math.round(x * rs + devOX), Math.round(y * rs + devOY));
}

/* text drawn once into a little canvas and reused (damage numbers repeat a LOT) */
const textCache = new Map();
function textSprite(text, color, size){
  const key = text + "|" + color + "|" + size + "@" + renderScale;
  let c = textCache.get(key);
  if(c) return c;
  const font = "800 " + size + "px " + UI_FONT;
  ctx.font = font;
  const w = ctx.measureText(text).width + 6;
  const rs = renderScale;
  c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w * rs));
  c.height = Math.max(1, Math.ceil((size + 6) * rs));
  const t = c.getContext("2d");
  t.scale(rs, rs);
  t.font = font;
  t.textAlign = "center";
  t.textBaseline = "middle";
  t.fillStyle = "rgba(0,0,0,.75)";
  t.fillText(text, w / 2 + 1.5, (size + 6) / 2 + 1.5);
  t.fillStyle = color;
  t.fillText(text, w / 2, (size + 6) / 2);
  if(textCache.size > 300) textCache.clear();
  textCache.set(key, c);
  return c;
}

function drawShadow(x, y, r){
  ctx.fillStyle = "rgba(0,0,0,.28)";
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.85, r * 0.95, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
}

/* eye whites + brows (baked into the sprite) */
function drawEyeWhites(x, y, r, eyeColor){
  const s = r / 20;
  ctx.fillStyle = eyeColor;
  for(const side of [-1, 1]){
    ctx.beginPath(); ctx.ellipse(x + side * 7 * s, y - 3 * s, 4.2 * s, 3.4 * s, side * 0.35, 0, Math.PI * 2); ctx.fill();
  }
  // angry brows
  ctx.strokeStyle = "rgba(0,0,0,.65)";
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(x - 11 * s, y - 9 * s); ctx.lineTo(x - 3 * s, y - 6 * s);
  ctx.moveTo(x + 11 * s, y - 9 * s); ctx.lineTo(x + 3 * s, y - 6 * s);
  ctx.stroke();
}

/* pupils that look toward the player (drawn live, just 2 dots) */
function drawPupils(x, y, r, look, pupil){
  const s = r / 20;
  const lx = Math.cos(look) * 1.6 * s, ly = Math.sin(look) * 1.6 * s;
  ctx.fillStyle = pupil;
  ctx.beginPath();
  ctx.arc(x - 7 * s + lx, y - 3 * s + ly, 1.9 * s, 0, Math.PI * 2);
  ctx.moveTo(x + 7 * s + lx + 1.9 * s, y - 3 * s + ly);
  ctx.arc(x + 7 * s + lx, y - 3 * s + ly, 1.9 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawGoblinBody(x, y, r, body, dark, ears){
  // ears
  if(ears){
    ctx.fillStyle = dark;
    for(const side of [-1, 1]){
      ctx.beginPath();
      ctx.moveTo(x + side * r * 0.7, y - r * 0.35);
      ctx.lineTo(x + side * r * 1.55, y - r * 0.75);
      ctx.lineTo(x + side * r * 0.8, y + r * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(x + side * r * 0.82, y - r * 0.3);
      ctx.lineTo(x + side * r * 1.35, y - r * 0.62);
      ctx.lineTo(x + side * r * 0.86, y - r * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = dark;
    }
  }
  // head
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  grad.addColorStop(0, body);
  grad.addColorStop(1, dark);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.55)";
  ctx.lineWidth = Math.max(2, r * 0.08);
  ctx.stroke();
}

function drawMouth(x, y, r, wide){
  const s = r / 20;
  ctx.fillStyle = "#2a0c0c";
  ctx.beginPath();
  ctx.ellipse(x, y + 7 * s, (wide ? 8 : 6) * s, (wide ? 4.5 : 2.6) * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f4f0d8";                     // fangs
  ctx.beginPath();
  ctx.moveTo(x - 4 * s, y + 5 * s); ctx.lineTo(x - 2.5 * s, y + 9 * s); ctx.lineTo(x - 1 * s, y + 5 * s);
  ctx.moveTo(x + 4 * s, y + 5 * s); ctx.lineTo(x + 2.5 * s, y + 9 * s); ctx.lineTo(x + 1 * s, y + 5 * s);
  ctx.fill();
}

function drawMiniHp(g){
  if(g.hp >= g.maxHp || !g.maxHp) return;
  const w = Math.max(26, g.r * 1.5), x = g.x - w / 2, y = g.y - g.r - 12;
  ctx.fillStyle = "rgba(0,0,0,.6)";
  ctx.fillRect(x - 1, y - 1, w + 2, 6);
  ctx.fillStyle = g.type === "brute" ? "#f59e0b" : "#ef4444";
  ctx.fillRect(x, y, w * clamp(g.hp / g.maxHp, 0, 1), 4);
}

/* Each goblin is ONE cached image: body, face, pupils, bow/club and hit flash all baked in.
   Facing is snapped to 16 directions so the number of distinct images stays small. */
const DIRS = 16;
const qAngle = a => ((Math.round(a / (Math.PI * 2) * DIRS) % DIRS) + DIRS) % DIRS;

function drawGoblin(g){
  if(g.kind === "emperor"){ drawEmperor(g); return; }
  if(g.boss){ drawKing(g); return; }

  const T = ENEMY_TYPES[g.type] || ENEMY_TYPES.grunt;
  const winding = g.dashState === "wind" || g.aimLeft > 0 || g.slamLeft > 0;
  const t = performance.now() / 1000;
  const gx = g.x + (winding ? (Math.random() - 0.5) * 3 : 0);
  const gy = g.y + Math.sin(t * 8 + g.wob) * 1.5;
  const r = g.r;
  const hunter = g.role === "hunter";

  if(g.elite){                                   // elite aura (pre-rendered glow, pulsing alpha)
    const aura = makeSprite("aura|" + r, (r + 6) * 2 + 60, (cx, cy) => {
      ctx.shadowColor = "#c04dff";
      ctx.shadowBlur = 24;
      ctx.strokeStyle = "rgba(200,90,255,.9)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, r + 6, 0, Math.PI * 2); ctx.stroke();
      ctx.stroke();
    });
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 6 + g.wob);
    stamp(aura, gx, gy);
    ctx.globalAlpha = 1;
  }

  let cstate = 0;                                // 0 normal, 1 windup flash, 2 lunging
  if(winding && Math.floor(performance.now() / 70) % 2 === 0) cstate = 1;
  else if(g.dashState === "dash") cstate = 2;
  const wide = winding || g.dashState === "dash";
  const dir = qAngle(Math.atan2(player.y - g.y, player.x - g.x));
  const flash = g.flash > 0 ? 1 : 0;

  // weapon pose (quantized too)
  let wdir = dir, pull = 0;
  if(g.type === "brute"){
    wdir = g.slamLeft > 0 ? qAngle(-Math.PI / 2 + Math.sin(g.slamLeft * 0.4) * 0.2) : qAngle(dir / DIRS * Math.PI * 2 + 0.9);
  }
  if(g.type === "archer" && g.aimLeft > 0) pull = 1 + Math.min(3, Math.floor((1 - g.aimLeft / 38) * 4));

  const key = "g|" + g.type + "|" + (hunter ? 1 : 0) + "|" + cstate + "|" + (wide ? 1 : 0) + "|" +
              dir + "|" + wdir + "|" + pull + "|" + flash + "|" + r;
  const size = g.type === "grunt" ? r * 3.4 + 14 : r * 4 + 34;
  const spr = makeSprite(key, size, (x, y) => {
    const look = dir / DIRS * Math.PI * 2;
    let body = T.color, dark = T.dark;
    if(hunter){ body = "#9be04a"; dark = "#3f6e12"; }
    if(cstate === 1){ body = "#ffb347"; dark = "#b35a00"; }
    else if(cstate === 2){ body = "#ff7a3a"; dark = "#9c3200"; }

    drawShadow(x, y, r);

    if(g.type === "brute"){                      // club behind the body
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(wdir / DIRS * Math.PI * 2);
      ctx.fillStyle = "#6b4423";
      ctx.fillRect(r * 0.4, -5, r * 1.3, 10);
      ctx.fillStyle = "#8a5a2b";
      ctx.beginPath(); ctx.arc(r * 1.75, 0, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#cfcfcf";
      for(let k = 0; k < 3; k++){ ctx.fillRect(r * 1.6 + k * 6 - 2, -15, 3, 6); }
      ctx.restore();
    }

    drawGoblinBody(x, y, r, body, dark, true);
    if(g.type === "archer"){                     // hood
      ctx.fillStyle = "#3d4a1e";
      ctx.beginPath();
      ctx.arc(x, y - r * 0.15, r * 1.02, Math.PI * 1.05, Math.PI * 1.95);
      ctx.lineTo(x, y - r * 1.35);
      ctx.closePath();
      ctx.fill();
    }
    if(g.type === "brute"){                      // horns + tusks
      ctx.fillStyle = "#e9e2c8";
      for(const side of [-1, 1]){
        ctx.beginPath();
        ctx.moveTo(x + side * r * 0.45, y - r * 0.75);
        ctx.lineTo(x + side * r * 0.8, y - r * 1.35);
        ctx.lineTo(x + side * r * 0.2, y - r * 0.9);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x + side * r * 0.3, y + r * 0.35);
        ctx.lineTo(x + side * r * 0.38, y + r * 0.05);
        ctx.lineTo(x + side * r * 0.18, y + r * 0.3);
        ctx.closePath(); ctx.fill();
      }
    }
    drawEyeWhites(x, y, r, hunter || g.type === "brute" ? "#ffdf3d" : "#fff6c9");
    drawPupils(x, y, r, look, hunter ? "#c00" : "#111");
    drawMouth(x, y, r, wide);
    if(hunter){                                  // red war-paint stripe
      ctx.fillStyle = "rgba(200,20,20,.8)";
      ctx.fillRect(x - r * 0.55, y - r * 0.55, r * 1.1, r * 0.12);
    }

    if(g.type === "archer"){                     // bow (+ nocked arrow while aiming)
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(look);
      ctx.strokeStyle = "#8a5a2b";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(r * 0.9, 0, r * 0.8, -1.2, 1.2); ctx.stroke();
      const pl = pull * 2;
      ctx.strokeStyle = "rgba(255,255,255,.7)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(r * 0.9 + Math.cos(-1.2) * r * 0.8, Math.sin(-1.2) * r * 0.8);
      ctx.lineTo(r * 0.9 - pl, 0);
      ctx.lineTo(r * 0.9 + Math.cos(1.2) * r * 0.8, Math.sin(1.2) * r * 0.8);
      ctx.stroke();
      if(pull > 0){
        ctx.strokeStyle = "#ddd";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(r * 0.9 - pl, 0); ctx.lineTo(r * 1.9, 0); ctx.stroke();
      }
      ctx.restore();
    }

    if(flash){                                   // white hit flash
      ctx.fillStyle = "rgba(255,255,255,.55)";
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  });
  stamp(spr, gx, gy);

  drawMiniHp(g);
}

/* The Goblin King: gold (phase 1), red (phase 2), shadow (phase 3) */
function drawKing(g){
  const flash = g.windup && Math.floor(performance.now() / 50) % 2 === 0;
  const gx = g.x + (g.windup ? (Math.random() - 0.5) * 8 : 0);
  const gy = g.y + (g.windup ? (Math.random() - 0.5) * 8 : 0);
  const r = g.r;
  const look = Math.atan2(player.y - g.y, player.x - g.x);

  const key = "k|" + g.phase + "|" + (flash ? 1 : 0) + "|" + (g.windup ? 1 : 0) + "|" + r;
  const spr = makeSprite(key, r * 2.6 + 90, (x, y) => {
    let body = "#6fbf4a", dark = "#2c5e1e";
    if(g.phase === 2){ body = "#c9473b"; dark = "#5e1410"; }
    if(g.phase === 3){ body = "#3a1a52"; dark = "#0c0414"; }
    if(flash){ body = "#ffb347"; dark = "#b35a00"; }

    drawShadow(x, y, r);
    ctx.fillStyle = g.phase === 3 ? "#2a0040" : "#7a1020";          // royal cape
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.25, r * 1.15, r * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();

    if(g.phase === 3){ ctx.shadowColor = "#b000ff"; ctx.shadowBlur = 30; }
    drawGoblinBody(x, y, r, body, dark, true);
    ctx.shadowBlur = 0;

    ctx.fillStyle = g.phase === 3 ? "#7a00cc" : "#d9d2b8";          // beard
    ctx.beginPath();
    ctx.moveTo(x - r * 0.45, y + r * 0.35);
    ctx.quadraticCurveTo(x, y + r * 1.25, x + r * 0.45, y + r * 0.35);
    ctx.closePath();
    ctx.fill();

    drawEyeWhites(x, y, r, g.phase === 3 ? "#ff2a2a" : "#fff6c9");
    drawMouth(x, y, r, g.windup);

    ctx.fillStyle = "#ffd700";                                        // crown
    ctx.strokeStyle = "#a87b00";
    ctx.lineWidth = 2;
    const by = y - r * 0.78;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.55, by);
    for(let i = 0; i < 5; i++){
      const cx = x - r * 0.55 + (i + 0.5) * r * 0.22;
      ctx.lineTo(cx, by - r * (i % 2 === 0 ? 0.42 : 0.28));
      ctx.lineTo(cx + r * 0.11, by);
    }
    ctx.lineTo(x + r * 0.55, by + 6);
    ctx.lineTo(x - r * 0.55, by + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e0203a";
    ctx.beginPath(); ctx.arc(x, by - 2, 5, 0, Math.PI * 2); ctx.fill();
  });
  stamp(spr, gx, gy);
  drawPupils(gx, gy, r, look, "#111");

  if(g.flash > 0){
    ctx.fillStyle = "rgba(255,255,255," + (g.flash / 6 * 0.35) + ")";
    ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2); ctx.fill();
  }
}

/* Telegraphs for brute slams and archer shots (drawn on the ground) */
function drawEnemyTelegraphs(){
  for(const g of goblins){
    if(g.slamLeft > 0){
      const prog = 1 - g.slamLeft / 50;
      ctx.fillStyle = "rgba(255,40,40," + (0.08 + 0.22 * prog) + ")";
      ctx.beginPath(); ctx.arc(g.x, g.y, BRUTE_SLAM_R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255,80,80,.9)";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = "#ffd24a";
      ctx.beginPath(); ctx.arc(g.x, g.y, BRUTE_SLAM_R * prog, 0, Math.PI * 2); ctx.stroke();
    }
    if(g.aimLeft > 0){
      const a = Math.atan2(player.y - g.y, player.x - g.x);
      ctx.save();
      ctx.strokeStyle = "rgba(255,60,60," + (0.25 + 0.5 * (1 - g.aimLeft / 38)) + ")";
      ctx.lineWidth = 2;
      // (solid line: dashed lines are slow to rasterize)
      ctx.beginPath();
      ctx.moveTo(g.x, g.y);
      ctx.lineTo(g.x + Math.cos(a) * 900, g.y + Math.sin(a) * 900);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawSword(){
  const s = player.sword;
  const tier = SWORD_TIERS[s.tier];
  const range = swordRange();

  if(s.swing > 0){
    const progress = 1 - s.swing / s.swingTime;
    const start = s.angle - s.arc / 2;
    const end = start + s.arc * progress;

    ctx.save();
    ctx.globalAlpha = 0.25 + 0.5 * (s.swing / s.swingTime);
    ctx.fillStyle = tier.color;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.arc(player.x, player.y, range, start, end);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = tier.color;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(player.x, player.y, range, start, end);
    ctx.stroke();

    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + Math.cos(end) * range, player.y + Math.sin(end) * range);
    ctx.stroke();
    ctx.restore();
  }else{
    // little sword held toward the mouse
    const a = Math.atan2(mouse.y - player.y, mouse.x - player.x);
    ctx.strokeStyle = tier.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(player.x + Math.cos(a) * 14, player.y + Math.sin(a) * 14);
    ctx.lineTo(player.x + Math.cos(a) * 34, player.y + Math.sin(a) * 34);
    ctx.stroke();
  }
}

function drawCooldownBar(x, y, frac, color){
  ctx.fillStyle = "rgba(0,0,0,.6)";
  ctx.fillRect(x, y, 34, 4);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 34 * frac, 4);
}

function drawPlayer(){
  const p = player;
  const r = p.size / 2;

  drawShadow(p.x, p.y, r + 2);
  drawSword();

  ctx.save();
  if(p.invuln > 0 && p.dash.timer <= 0 && Math.floor(p.invuln / 3) % 2 === 0) ctx.globalAlpha = 0.45;

  // cape (flows opposite to movement)
  const ma = Math.hypot(p.vx, p.vy) > 0.3 ? Math.atan2(p.vy, p.vx) : p.face;
  ctx.fillStyle = "#b3202a";
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(ma + 1.6) * r, p.y + Math.sin(ma + 1.6) * r);
  ctx.lineTo(p.x - Math.cos(ma) * r * 2.0 + Math.cos(ma + 1.6) * r * 0.6, p.y - Math.sin(ma) * r * 2.0 + Math.sin(ma + 1.6) * r * 0.6);
  ctx.lineTo(p.x - Math.cos(ma) * r * 2.0 + Math.cos(ma - 1.6) * r * 0.6, p.y - Math.sin(ma) * r * 2.0 + Math.sin(ma - 1.6) * r * 0.6);
  ctx.lineTo(p.x + Math.cos(ma - 1.6) * r, p.y + Math.sin(ma - 1.6) * r);
  ctx.closePath();
  ctx.fill();

  // body (armored, rounded)
  const grad = ctx.createLinearGradient(p.x, p.y - r, p.x, p.y + r);
  grad.addColorStop(0, "#7fd8ff");
  grad.addColorStop(1, "#1f7fbf");
  rr(p.x - r, p.y - r, p.size, p.size, 7);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = "#0b3350";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // armor plating grows with your armor stat
  if(p.armor > 0){
    ctx.strokeStyle = "rgba(220,235,245," + (0.3 + 0.6 * p.armor / ARMOR_CAP) + ")";
    ctx.lineWidth = 2;
    rr(p.x - r + 3, p.y - r + 3, p.size - 6, p.size - 6, 5);
    ctx.stroke();
  }

  // helmet visor facing the mouse
  ctx.translate(p.x, p.y);
  ctx.rotate(p.face);
  ctx.fillStyle = "#0b2236";
  ctx.fillRect(r * 0.15, -r * 0.55, r * 0.55, r * 1.1);
  ctx.fillStyle = "#bff3ff";
  ctx.fillRect(r * 0.35, -r * 0.4, r * 0.18, r * 0.22);
  ctx.fillRect(r * 0.35, r * 0.18, r * 0.18, r * 0.22);
  ctx.restore();

  if(p.hurtFlash > 0){
    ctx.fillStyle = "rgba(255,40,40," + (p.hurtFlash / 10 * 0.6) + ")";
    rr(p.x - r - 2, p.y - r - 2, p.size + 4, p.size + 4, 8);
    ctx.fill();
  }

  // cooldown bars under the player (only while recharging)
  const bx = p.x - 17;
  let by = p.y + p.size / 2 + 8;
  if(p.dash.cdTimer > 0){
    drawCooldownBar(bx, by, 1 - p.dash.cdTimer / p.dash.cooldown, "deepskyblue");
    by += 6;
  }
  if(p.sword.cdTimer > 0){
    drawCooldownBar(bx, by, 1 - p.sword.cdTimer / p.sword.cooldown, SWORD_TIERS[p.sword.tier].color);
  }
}

function drawMeteors(){
  for(const m of meteors){
    const prog = 1 - m.timer / m.max;

    ctx.fillStyle = "rgba(255,0,0,.15)";
    ctx.beginPath();
    ctx.arc(m.x, m.y, 80, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255,120,0,.35)";      // fills up as impact nears
    ctx.beginPath();
    ctx.arc(m.x, m.y, 80 * prog, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "red";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(m.x, m.y, 80, 0, Math.PI * 2);
    ctx.stroke();

    if(prog > 0.6){                               // the rock falling in
      const f = (prog - 0.6) / 0.4;
      const rx = m.x + (1 - f) * 160, ry = m.y - (1 - f) * 320;
      ctx.strokeStyle = "rgba(255,150,40,.5)";
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(rx + 40, ry - 80); ctx.lineTo(rx, ry); ctx.stroke();
      ctx.fillStyle = "#5a3a2a";
      ctx.beginPath(); ctx.arc(rx, ry, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff8a2a";
      ctx.beginPath(); ctx.arc(rx - 4, ry + 4, 7, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawCoins(){
  const t = performance.now() / 200;
  for(const c of coins){
    const frame = Math.floor(((t + c.spin) % Math.PI) / Math.PI * 8);   // 8 spin frames
    const spr = makeSprite("coin|" + c.r + "|" + frame, c.r * 2 + 8, (x, y) => {
      const r = c.r;
      const sx = Math.abs(Math.cos(frame / 8 * Math.PI)) * 0.75 + 0.25;
      ctx.fillStyle = "rgba(0,0,0,.25)";
      ctx.beginPath(); ctx.ellipse(x, y + r * 0.9, r * 0.8, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#b07d10";
      ctx.beginPath(); ctx.ellipse(x, y, r * sx, r, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffd24a";
      ctx.beginPath(); ctx.ellipse(x, y, r * sx * 0.75, r * 0.75, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.6)";
      ctx.beginPath(); ctx.ellipse(x - r * 0.25 * sx, y - r * 0.3, r * 0.2 * sx, r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    });
    stamp(spr, c.x, c.y);
  }
}

function drawBullets(){
  if(!bullets.length) return;
  // all trails in ONE path, then one pre-rendered glowing dot per bullet
  ctx.strokeStyle = "rgba(255,230,128,.5)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for(const b of bullets){
    ctx.moveTo(b.x - b.vx * 1.6, b.y - b.vy * 1.6);
    ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();
  const dot = makeSprite("bullet", 34, (x, y) => {
    ctx.shadowColor = "#ffe680";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "#fffbe0";
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  });
  for(const b of bullets) stamp(dot, b.x, b.y);
}

function drawFloaters(){
  for(const f of floaters){
    ctx.globalAlpha = clamp(f.life / f.max * 1.5, 0, 1);
    stamp(textSprite(f.text, f.color, f.size), f.x, f.y - f.size * 0.35);
  }
  ctx.globalAlpha = 1;
}

function drawParticles(){
  // only touch canvas state when the color / alpha actually changes
  let color = "", alpha = -1;
  for(const p of particles){
    const a = Math.ceil(p.life / p.max * 8) / 8;        // 8 alpha steps are plenty
    if(a !== alpha){ ctx.globalAlpha = a; alpha = a; }
    if(p.color !== color){ ctx.fillStyle = p.color; color = p.color; }
    const h = p.size / 2;
    ctx.fillRect(p.x - h, p.y - h, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function draw(){
  if(!groundCanvas || groundCanvas.width !== canvas.width || groundCanvas.height !== canvas.height) buildGround();

  // world coordinates -> (possibly smaller) pixel buffer, plus screen shake (whole device pixels)
  devOX = devOY = 0;
  if(shake > 0.3 && !paused){
    devOX = Math.round((Math.random() - 0.5) * shake * renderScale);
    devOY = Math.round((Math.random() - 0.5) * shake * renderScale);
  }
  ctx.setTransform(renderScale, 0, 0, renderScale, devOX, devOY);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);   // ground shows through from the CSS background
  ctx.setTransform(renderScale, 0, 0, renderScale, devOX, devOY);

  drawCoins();

  // warnings under everything else
  drawMeteors();
  drawBossEffects();
  drawEnemyTelegraphs();
  drawBossDashPaths();
  drawSquadTelegraph();

  for(const g of goblins) drawGoblin(g);
  drawEBullets();

  drawPlayer();
  drawBullets();

  drawParticles();
  drawFloaters();
  ctx.restore();
  devOX = devOY = 0;                              // HUD doesn't shake
  ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);

  drawVignette();
  drawHud();
  drawBossBar();
  drawWaveBreak();

  if(shopOpen) drawShop();
  else if(statsOpen) drawStatsMenu();
  else if(paused) drawPauseScreen();
}
