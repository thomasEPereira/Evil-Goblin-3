"use strict";
/* ===== Shop =====
<<<<<<< HEAD:js/shop.js
   Every upgrade has a LIMITED number of levels and a price that grows each purchase
   (price = base * growth^level). Nothing is infinite any more, so your power has a ceiling
   while the goblins keep getting tougher - the late game stays a real fight.

   Roughly 26k gold maxes everything; you'll earn far less than that by wave 20,
   so you have to pick a build.
=======
   Every upgrade now scales in BOTH price and power:
     price(level)  - base price of the next purchase (grows linearly with every purchase;
                     after PRICE_KNEE purchases of an item it also compounds exponentially, see itemCost)
     eff(level)    - how strong the next purchase is (also grows with every purchase)
   The shop always shows the effect of the NEXT purchase, so you can see it ramping up.

   Hard caps:  max HP 1000 | armor 40 (each point = -1.75% damage from EVERYTHING, so max -70%)
               speed 20 | dash speed 44 | sword cooldown 8 frames | dash cooldown 15 frames
>>>>>>> 0fa71e55d3256c3d1f6272f7f4b402a6cfdac884:evil-goblin-3/js/shop.js

   Item fields:
     tag, name(eff,lvl), desc(eff,lvl), eff(lvl) = strength of the NEXT purchase,
     price(lvl), max (levels) and/or maxed() (custom cap), apply(eff,lvl),
     consumable (optional), stock() (optional: purchases left this wave)
*/

const geo = (base, growth) => lvl => Math.round(base * Math.pow(growth, lvl));
const r1 = n => Math.round(n * 10) / 10;

<<<<<<< HEAD:js/shop.js
const SWORD_MIN_CD = 14;
const DASH_MIN_CD = 35;
const GUN_MIN_CD = 10;
const SPEED_CAP = 6.4;
const DASH_SPEED_CAP = 30;
const POTIONS_PER_WAVE = 2;
const SCROLLS_PER_WAVE = 1;
=======
const SWORD_MIN_CD = 8;
const DASH_MIN_CD = 15;
const SPEED_CAP = 20;

/* After this many purchases of an item, its price starts compounding by PRICE_GROWTH per extra purchase */
const PRICE_KNEE = 10;
const PRICE_GROWTH = 1.15;
const DASH_SPEED_CAP = 44;
>>>>>>> 0fa71e55d3256c3d1f6272f7f4b402a6cfdac884:evil-goblin-3/js/shop.js

const shopNote = { text: "", until: 0 };
function setShopNote(text){
  shopNote.text = text;
  shopNote.until = performance.now() + 1500;
}

/* per-wave stock for consumables */
const shopStock = { wave: 0, potions: 0, scrolls: 0 };
function refreshStock(){
  if(shopStock.wave !== wave){
    shopStock.wave = wave;
    shopStock.potions = POTIONS_PER_WAVE;
    shopStock.scrolls = SCROLLS_PER_WAVE;
  }
}

const shopItems = [

  /* ---------------- SWORD (left click) ---------------- */
  {
    tag:"SWORD", level:0, eff:() => 0,
    name:() => {
      const s = player.sword;
      return s.tier >= SWORD_TIERS.length - 1
        ? "Forge Sword: " + SWORD_TIERS[s.tier].name
        : "Forge Sword → " + SWORD_TIERS[s.tier + 1].name;
    },
    desc:() => {
      const s = player.sword;
      if(s.tier >= SWORD_TIERS.length - 1) return "Your sword is fully reforged.";
      const c = SWORD_TIERS[s.tier], n = SWORD_TIERS[s.tier + 1];
      return "Base damage " + c.dmg + " → " + n.dmg + ", range " + c.range + " → " + n.range + ". The biggest upgrade in the shop.";
    },
    price:() => SWORD_UPGRADE_COSTS[player.sword.tier] || 0,
    max: SWORD_TIERS.length - 1,
    apply(){ player.sword.tier++; }
  },
  {
<<<<<<< HEAD:js/shop.js
    tag:"SWORD", level:0, eff:() => 8,
    name: () => "Sharpening Stone (+8% sword damage)",
    desc: () => "Sword damage per swing: " + fmt(swordDamage()) + " → " +
      fmt(SWORD_TIERS[player.sword.tier].dmg * (1 + 0.08 * (player.sword.sharpen + 1))) + ".",
    price: geo(40, 1.35),
    max: 10,
    apply: () => { player.sword.sharpen++; }
=======
    tag:"SWORD", level:0,
    eff: lvl => Math.round(25 * (1 + 0.12 * lvl)),
    name: e => "Sharpening Stone +" + e + " Sword Damage",
    desc: () => "Permanent sword damage. Each stone adds more than the last. Price +5g per stone, then exponential after " + PRICE_KNEE + ".",
    price: lin(25, 0.2),
    max: null,
    apply: e => { player.sword.extraDmg += e; }
>>>>>>> 0fa71e55d3256c3d1f6272f7f4b402a6cfdac884:evil-goblin-3/js/shop.js
  },
  {
    tag:"SWORD", level:0, eff:() => 2,
    name: () => "Quick Hands (faster swings)",
    desc: () => "Swing cooldown " + player.sword.cooldown + " → " + Math.max(SWORD_MIN_CD, player.sword.cooldown - 2) +
      " frames (" + r1(60 / player.sword.cooldown) + " → " + r1(60 / Math.max(SWORD_MIN_CD, player.sword.cooldown - 2)) + " swings/sec).",
    price: geo(60, 1.4),
    maxed: () => player.sword.cooldown <= SWORD_MIN_CD,
    max: 7,
    apply: () => { player.sword.cooldown = Math.max(SWORD_MIN_CD, player.sword.cooldown - 2); }
  },
  {
    tag:"SWORD", level:0, eff:() => 12,
    name: () => "Long Reach (+12 sword range)",
    desc: () => "Reach " + swordRange() + " → " + (swordRange() + 12) + " px. Hit them before they hit you.",
    price: geo(50, 1.4),
    max: 5,
    apply: e => { player.sword.extraRange += e; }
  },
  {
    tag:"SWORD", level:0, eff:() => 0,
    name: () => "Whirlwind Blade (360° swing)",
    desc: () => "Your sword hits everything around you instead of a 160° arc, at 70% damage. Great vs crowds, weaker vs bosses.",
    price: () => 900,
    max: 1,
    apply: () => { player.sword.whirlwind = true; }
  },
  {
    tag:"SWORD", level:0, eff:() => 1,
    name: () => "Vampiric Edge (+1 HP per sword kill)",
    desc: () => "Heal when your sword kills a goblin (max 4 kills count per swing). Now " + player.sword.lifesteal + " HP per kill.",
    price: geo(90, 1.5),
    max: 5,
    apply: e => { player.sword.lifesteal += e; }
  },

  /* ---------------- DASH (space) ---------------- */
  {
    tag:"DASH", level:0, eff:() => 7,
    name: () => "Dash Boots (-7 frames cooldown)",
    desc: () => "Dash cooldown " + r1(player.dash.cooldown / 60) + "s → " + r1(Math.max(DASH_MIN_CD, player.dash.cooldown - 7) / 60) +
      "s. Dashing gives i-frames: dash THROUGH attacks.",
    price: geo(50, 1.45),
    maxed: () => player.dash.cooldown <= DASH_MIN_CD,
    max: 5,
    apply: e => { player.dash.cooldown = Math.max(DASH_MIN_CD, player.dash.cooldown - e); }
  },
  {
    tag:"DASH", level:0, eff:() => 2,
    name: () => "Long Dash (+2 dash speed)",
    desc: () => "Dash distance " + Math.round(player.dash.speed * player.dash.duration) + " → " +
      Math.round(Math.min(DASH_SPEED_CAP, player.dash.speed + 2) * player.dash.duration) + " px.",
    price: geo(40, 1.4),
    maxed: () => player.dash.speed >= DASH_SPEED_CAP,
    max: 5,
    apply: e => { player.dash.speed = Math.min(DASH_SPEED_CAP, player.dash.speed + e); }
  },
  {
    tag:"DASH", level:0,
    eff: lvl => 0.5 + 0.15 * lvl,
    name: (e, lvl) => lvl === 0
      ? "Shockwave Dash (dash damages goblins)"
      : "Shockwave Dash → " + Math.round(e * 100) + "% sword damage",
    desc: (e, lvl) => lvl === 0
      ? "Unlock: dashing through goblins deals 50% of your sword damage."
      : "Dash damage " + Math.round(player.dash.shockMult * 100) + "% → " + Math.round(e * 100) + "% of sword damage.",
    price: geo(150, 1.5),
    max: 5,
    apply: e => { player.dash.shockwave = true; player.dash.shockMult = e; }
  },

  /* ---------------- GUN (right click) ---------------- */
  {
    tag:"GUN", level:0,
    eff: lvl => 5 + 2 * lvl,
    name: e => "Bigger Caliber (+" + e + " gun damage)",
    desc: e => "Gun damage " + player.damage + " → " + (player.damage + e) + ". Hold right click to keep firing.",
    price: geo(30, 1.25),
    max: 15,
    apply: e => { player.damage += e; }
  },
  {
    tag:"GUN", level:0, eff:() => 3,
    name: () => "Hair Trigger (faster fire rate)",
    desc: () => "Shots per second " + r1(60 / player.gunCd) + " → " + r1(60 / Math.max(GUN_MIN_CD, player.gunCd - 3)) + ".",
    price: geo(80, 1.5),
    maxed: () => player.gunCd <= GUN_MIN_CD,
    max: 4,
    apply: e => { player.gunCd = Math.max(GUN_MIN_CD, player.gunCd - e); }
  },
  {
    tag:"GUN", level:0, eff:() => 1,
    name: () => "Spread Shot (+1 projectile)",
    desc: () => "Fire an extra bullet in a spread. Now " + player.multishot + " → " + (player.multishot + 1) + ".",
    price: geo(150, 1.8),
    max: 3,
    apply: () => { player.multishot += 1; }
  },
  {
    tag:"GUN", level:0, eff:() => 1,
    name: () => "Piercing Rounds (+1 pierce)",
    desc: () => "Bullets pass through extra goblins. Now " + player.pierce + " → " + (player.pierce + 1) + ".",
    price: geo(120, 1.7),
    max: 3,
    apply: () => { player.pierce += 1; }
  },

  /* ---------------- DEFENSE ---------------- */
  {
    tag:"DEF", level:0, eff:() => 5,
    name: () => "Armor Plating (+5 armor)",
    desc: () => "Damage taken -" + Math.round(armorReduction(player.armor) * 100) + "% → -" +
      Math.round(armorReduction(Math.min(ARMOR_CAP, player.armor + 5)) * 100) + "%. Diminishing returns, max -50%.",
    price: geo(40, 1.32),
    maxed: () => player.armor >= ARMOR_CAP,
    max: 10,
    apply: e => { player.armor = Math.min(ARMOR_CAP, player.armor + e); }
  },
  {
    tag:"DEF", level:0,
    eff: lvl => 30 + 5 * lvl,
    name: e => "Heart Container (+" + e + " max HP)",
    desc: e => "Max HP " + player.maxHp + " → " + Math.min(MAX_HP_CAP, player.maxHp + e) + " (cap " + MAX_HP_CAP + "). Also heals what it adds.",
    price: geo(40, 1.3),
    maxed: () => player.maxHp >= MAX_HP_CAP,
    max: 10,
    apply: e => {
      const add = Math.min(e, MAX_HP_CAP - player.maxHp);
      player.maxHp += add;
      player.hp += add;
    }
  },
  {
    tag:"DEF", level:0, eff:() => 0.6,
    name: () => "Regeneration (+0.6 HP/sec)",
    desc: () => "Heal over time: " + r1(player.regen * 60) + " → " + r1(player.regen * 60 + 0.6) +
      " HP/sec. Pauses for 2.5s after you get hit.",
    price: geo(80, 1.5),
    max: 5,
    apply: e => { player.regen += e / 60; }
  },
  {
    tag:"DEF", level:0, consumable:true, eff: () => 0,
    name: () => "Healing Potion (heal 50%)",
    desc: () => "Restore half your max HP. Only " + POTIONS_PER_WAVE + " per wave - " + shopStock.potions + " left this wave.",
    price: () => 25 + 12 * wave,
    stock: () => shopStock.potions,
    apply: () => {
      shopStock.potions--;
      player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.5);
    }
  },

  /* ---------------- UTILITY ---------------- */
  {
    tag:"UTIL", level:0, eff:() => 0.4,
    name: () => "Swift Boots (+0.4 speed)",
    desc: () => "Move speed " + r1(player.speed) + " → " + r1(Math.min(SPEED_CAP, player.speed + 0.4)) + ".",
    price: geo(30, 1.4),
    maxed: () => player.speed >= SPEED_CAP - 0.01,
    max: 6,
    apply: e => { player.speed = Math.min(SPEED_CAP, player.speed + e); }
  },
  {
    tag:"UTIL", level:0, eff:() => 25,
    name: () => "Lucky Magnet (+25 pickup range)",
    desc: () => "Coin pickup range " + Math.round(player.magnet) + " → " + Math.round(player.magnet + 25) + ".",
    price: geo(30, 1.4),
    max: 5,
    apply: e => { player.magnet += e; }
  },
  {
    tag:"UTIL", level:0, eff:() => 0.15,
    name: () => "Goblin Greed (+15% gold)",
    desc: () => "All gold from coins and bosses x" + r1(player.goldMult) + " → x" + r1(player.goldMult + 0.15) + ". Pays off if you buy it early.",
    price: geo(120, 1.55),
    max: 5,
    apply: e => { player.goldMult += e; }
  },
  {
    tag:"UTIL", level:0, consumable:true,
    eff: () => Math.round(goblinHp(dWave()) * 1.2),
    name: e => "Thunder Scroll (" + fmt(e) + " dmg to ALL)",
    desc: () => "Zaps every goblin on screen (the boss too). Strong enough to wipe a normal pack. 1 per wave.",
    price: () => 60 + 15 * wave,
    stock: () => shopStock.scrolls,
    apply: e => {
      shopStock.scrolls--;
      shake = 12;
      for(const g of goblins){
        damageGoblin(g, e);
        explode(g.x, g.y, "#ffff66");
      }
      reapDead();
    }
  }
];

/* ---------- helpers used by the shop UI ---------- */
function itemMaxed(it){
  if(it.stock) return it.stock() <= 0;
  if(it.maxed && it.maxed()) return true;
  return it.max !== null && it.max !== undefined && it.level >= it.max;
}
function itemEff(it){ return it.eff(it.level); }
function itemCost(it){
  const over = Math.max(0, it.level - PRICE_KNEE);          // purchases past the knee
  return Math.round(it.price(it.level) * Math.pow(PRICE_GROWTH, over));
}
function itemName(it){ return it.name(itemEff(it), it.level); }
function itemDesc(it){ return it.desc(itemEff(it), it.level); }
function itemLevelText(it){
  if(it.stock) return it.stock() + " left";
  if(it.max > 1) return it.level + "/" + it.max;
  return "";
}

function buySelected(){
  refreshStock();
  const it = shopItems[selected];
  if(itemMaxed(it)){ setShopNote(it.stock ? "Sold out this wave!" : "Already maxed!"); return; }

  const cost = itemCost(it);
  if(player.gold < cost){ setShopNote("Not enough gold!"); return; }

  const e = itemEff(it);
  player.gold -= cost;
  it.apply(e, it.level);
  it.level++;
  setShopNote("Bought!");
}

function shopLayout(){
  const w = Math.min(820, view.width - 40);
  const h = Math.min(700, view.height - 40);
  const listTop = 104, footer = 124, rowH = 34;
  return {
    x: (view.width - w) / 2,
    y: (view.height - h) / 2,
    w, h, listTop, rowH,
    visible: Math.max(3, Math.floor((h - listTop - footer) / rowH))
  };
}

function clampShopScroll(){
  const v = shopLayout().visible;
  if(selected < shopScroll) shopScroll = selected;
  else if(selected >= shopScroll + v) shopScroll = selected - v + 1;
  shopScroll = clamp(shopScroll, 0, Math.max(0, shopItems.length - v));
}

/* which shop row is under the mouse (or -1) */
function shopRowAt(mx, my){
  const L = shopLayout();
  if(mx < L.x + 14 || mx > L.x + L.w - 26) return -1;
  const i = Math.floor((my - (L.y + L.listTop - 23)) / L.rowH);
  if(i < 0 || i >= L.visible) return -1;
  const idx = shopScroll + i;
  return idx < shopItems.length ? idx : -1;
}

function shopClick(mx, my){
  const idx = shopRowAt(mx, my);
  if(idx < 0) return;
  selected = idx;
  buySelected();
}

addEventListener("mousemove", e => {
  if(!shopOpen) return;
  const idx = shopRowAt(e.clientX, e.clientY);
  if(idx >= 0) selected = idx;
});

function handleShopKey(e){
  if(e.key === "ArrowUp" || e.key === "w" || e.key === "W"){
    selected = (selected - 1 + shopItems.length) % shopItems.length;
    clampShopScroll();
  }
  if(e.key === "ArrowDown" || e.key === "s" || e.key === "S"){
    selected = (selected + 1) % shopItems.length;
    clampShopScroll();
  }
  if(e.key === "Enter" || e.key === " ") buySelected();
  if(e.key === "Escape"){
    shopOpen = false;
    paused = false;
  }
}
