"use strict";
/* ===== Shared game state, constants and small helpers ===== */

const canvas = document.getElementById("game");
<<<<<<< HEAD:js/state.js
/* "let" so sprites can be pre-rendered by temporarily pointing ctx at an offscreen canvas.
   The canvas is transparent: the static grass ground is the canvas's CSS background, so the
   browser shows it for free instead of us copying a full-screen image every frame. */
let ctx = canvas.getContext("2d");
=======
const ctx = canvas.getContext("2d");
>>>>>>> 0fa71e55d3256c3d1f6272f7f4b402a6cfdac884:evil-goblin-3/js/state.js
const msgEl = document.getElementById("message");

/* ===== Render resolution =====
   The game WORLD is always the window size (view.width x view.height, in CSS pixels).
   The canvas PIXEL BUFFER can be smaller and is stretched by the browser to fill the window.
   Q cycles graphics quality: HIGH (100%, default) -> MEDIUM (70%) -> LOW (50%). */
const view = { width: innerWidth, height: innerHeight };
const MAX_PIXELS = 1920 * 1080;          // never render more than ~1080p worth of pixels
let qualityMode = "high";                // "high" | "medium" | "low"
let renderScale = 1;

function targetScale(){
  const s = qualityMode === "low" ? 0.5 : (qualityMode === "medium" ? 0.7 : 1);
  // cap for huge windows (or a zoomed-out browser, which reports a giant window)
  const cap = Math.sqrt(MAX_PIXELS / (innerWidth * innerHeight));
  return Math.min(s, cap, 1);
}

function resize(){
  view.width = innerWidth;
  view.height = innerHeight;
  renderScale = targetScale();
  canvas.width = Math.max(1, Math.round(innerWidth * renderScale));
  canvas.height = Math.max(1, Math.round(innerHeight * renderScale));
  canvas.style.width = innerWidth + "px";
  canvas.style.height = innerHeight + "px";
}
resize();
addEventListener("resize", resize);

/* low quality also trims particles */
function lowQuality(){ return renderScale < 0.65; }

function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }

function angleDiff(a, b){
  let d = a - b;
  while(d > Math.PI) d -= Math.PI * 2;
  while(d < -Math.PI) d += Math.PI * 2;
  return d;
}

/* Sword tiers: buy "Forge Sword" in the shop to climb them */
const SWORD_TIERS = [
  { name:"Wooden Sword",     color:"#c8a165", dmg:30,  range:85  },
  { name:"Iron Sword",       color:"#c0c7d1", dmg:55,  range:95  },
  { name:"Steel Sword",      color:"#9fd4ff", dmg:95,  range:105 },
  { name:"Mythril Sword",    color:"#5cf2c4", dmg:160, range:115 },
  { name:"Dragonfang Blade", color:"#ff6a3d", dmg:260, range:125 },
  { name:"Excalibur",        color:"#ffe14d", dmg:420, range:140 }
];
const SWORD_UPGRADE_COSTS = [80, 220, 500, 1000, 2000];
const SWORD_ARC = Math.PI * 0.9;

/* Hard caps */
const MAX_HP_CAP = 600;
const ARMOR_CAP = 50;
/* Armor has diminishing returns: reduction = armor / (armor + ARMOR_K).
   50 armor (the cap) = -50% damage. You can never become unkillable. */
const ARMOR_K = 50;
function armorReduction(a){ return a / (a + ARMOR_K); }

/* i-frames after taking ANY hit. This is what stops damage from happening every frame:
   a hit lands, you flash for a moment, then the next hit can land. */
const HIT_IFRAMES = 24;
const REGEN_DELAY = 150;    // regeneration pauses this many frames after you get hit

/* ===== Difficulty curves =====
   dWave() is the "difficulty wave": the real wave, plus extra steps in the Emperor^2 challenge.
   Goblin HP grows ~17% per wave (exponential) and enemy damage grows linearly, so the
   capped shop upgrades eventually can't outscale them - the late game stays a fight. */
function dWave(){ return wave + (challenge ? 3 * emperorKills : 0); }
function goblinHp(w){
  if(w <= 1) return 25;
  return Math.round(45 * Math.pow(1.17, w - 1) * (1 + 0.06 * Math.max(0, w - 10)));   // extra ramp after wave 10
}
function enemyDmgScale(w){ return 0.55 + 0.09 * w; }           // wave 5 = x1, wave 10 = x1.45, wave 20 = x2.35
function coinValue(w){ return 4 + w; }

const player = {
  x: view.width / 2,
  y: view.height / 2,
  size: 25,
  hp: 100,
  maxHp: 100,
  gold: 0,
  damage: 12,        // gun (right click) damage
  gunCd: 22,         // frames between shots (hold right click)
  gunTimer: 0,
  armor: 0,
  speed: 4,
  kills: 0,
  level: 1,
  regen: 0,          // hp per frame
  regenWait: 0,      // frames until regen resumes
  magnet: 40,        // coin pickup radius
  goldMult: 1,
  multishot: 1,
  pierce: 0,
  invuln: 0,         // i-frames (frames left)
  hurtFlash: 0,
  vx: 0, vy: 0,      // smoothed velocity (the goblin pack uses it to predict you)
  face: 0,           // facing angle (for drawing)

  dash: {            // Space
    cooldown: 70,
    cdTimer: 0,
    speed: 20,       // px per frame while dashing
    duration: 8,     // frames
    timer: 0,
    dx: 1, dy: 0,
    shockwave: false,
    shockMult: 0.5,        // dash damage as a fraction of sword damage
    hit: null
  },

  sword: {           // Left click
    tier: 0,
    sharpen: 0,      // +8% damage per level
    extraRange: 0,
    cooldown: 28,
    cdTimer: 0,
    swingTime: 10,
    swing: 0,
    angle: 0,
    arc: SWORD_ARC,
    whirlwind: false,
    lifesteal: 0     // HP healed per sword KILL
  }
};

const goblins = [];
const bullets = [];
const coins = [];
const particles = [];
const meteors = [];
const eBullets = [];      // enemy projectiles (Emperor)

let wave = 1;
let gameOver = false;
let paused = false;
let shopOpen = false;
let selected = 0;
let shopScroll = 0;
let statsOpen = false;   // Stats menu (Tab / I)

/* Emperor^2 challenge */
let emperorKills = 0;    // total Emperor kills (the next Emperor's power = 2^kills)
let challenge = false;   // true once Emperor^2 mode is active (G key, or automatically at wave 20)
let spawnDelay = 0;      // frames until the next challenge Emperor appears

/* Wave flow: enemies trickle in from a queue, and there's a short break between waves */
let spawnQueue = [];     // enemy types still waiting to enter this wave
let spawnTimer = 0;
let waveBreak = 0;       // frames left in the between-wave break
let shake = 0;           // screen shake strength
const floaters = [];     // floating damage numbers

/* Centered big message (phase announcements, game over) */
let msgTimer = null;
function showMessage(html, ms){
  clearTimeout(msgTimer);
  msgEl.innerHTML = html;
  msgEl.style.display = "block";
  if(ms){
    msgTimer = setTimeout(() => {
      if(!gameOver) msgEl.style.display = "none";
    }, ms);
  }
}

/* Particles (capped so big fights stay smooth) */
function explode(x, y, color){
  if(particles.length > (lowQuality() ? 150 : 400)) return;
  for(let i = 0, n = lowQuality() ? 4 : 7; i < n; i++){
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 8,
      vy: (Math.random() - 0.5) * 8,
      life: 30, max: 30, size: 3,
      color
    });
  }
}

function floatText(x, y, text, color, size){
  if(floaters.length > 40) floaters.shift();
  floaters.push({ x: x + (Math.random() - 0.5) * 20, y, text, color, size: size || 14, life: 45, max: 45 });
}

function trailPuff(x, y, color, size, life){
  if(particles.length > (lowQuality() ? 150 : 400)) return;
  particles.push({ x, y, vx:0, vy:0, life, max:life, size, color });
}
