"use strict";

/* =========================
   2D RPG (mobile-ready)
   - Camera + Map bigger than screen
   - Biomes, visible hostile mobs
   - Trees (obstacles), Water (rivers/lakes), Bridges
   - Village + villagers + golem guard
   - Peaceful mobs (cow/sheep/horse), flee AI
   - Horse mount + Sprint (Shift / mobile button / hard joystick push)
   - Fishing at lake (Action) -> loot items
   - Inventory UI, Equip, Skills, Shop + Exit button
   - Turn-based battle + save/load
   ========================= */

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const VIEW_W = canvas.width;
const VIEW_H = canvas.height;
const TILE = 32;
const MAP_W = 60;
const MAP_H = 40;

/* ---------- UI ---------- */
const UI = {
  name: document.getElementById("uiName"),
  lvl: document.getElementById("uiLvl"),
  hpBar: document.getElementById("uiHpBar"),
  mpBar: document.getElementById("uiMpBar"),
  hpText: document.getElementById("uiHpText"),
  mpText: document.getElementById("uiMpText"),
  gold: document.getElementById("uiGold"),
  exp: document.getElementById("uiExp"),
  expNext: document.getElementById("uiExpNext"),
};

const dialogEl = document.getElementById("dialog");
const dialogNameEl = document.getElementById("dialogName");
const dialogTextEl = document.getElementById("dialogText");

const invEl = document.getElementById("inv");
const invGridEl = document.getElementById("invGrid");
const invHintEl = document.getElementById("invHint");

const equipEl = document.getElementById("equip");
const equipBoxEl = document.getElementById("equipBox");

const skillsEl = document.getElementById("skills");
const skillsBoxEl = document.getElementById("skillsBox");

const shopEl = document.getElementById("shop");
const shopTitleEl = document.getElementById("shopTitle");
const shopBoxEl = document.getElementById("shopBox");
const shopExitBtn = document.getElementById("shopExit");

const battleEl = document.getElementById("battle");
const bEnemyNameEl = document.getElementById("bEnemyName");
const bEnemyLvlEl = document.getElementById("bEnemyLvl");
const bEnemyHpEl = document.getElementById("bEnemyHp");
const bEnemyHpMaxEl = document.getElementById("bEnemyHpMax");
const bLogEl = document.getElementById("bLog");
const bSubEl = document.getElementById("bSub");
const btnAtk = document.getElementById("btnAtk");
const btnSkills = document.getElementById("btnSkills");
const btnItems = document.getElementById("btnItems");
const btnRun = document.getElementById("btnRun");

/* Mobile buttons */
const mAction = document.getElementById("mAction");
const mInv = document.getElementById("mInv");
const mEquip = document.getElementById("mEquip");
const mSkills = document.getElementById("mSkills");
const mSprint = document.getElementById("mSprint");

/* Joystick */
const stickEl = document.getElementById("stick");
const knobEl = document.getElementById("knob");
const joy = { active:false, baseX:0, baseY:0, dx:0, dy:0, dead:0.12, mag:0 };

/* ---------- Helpers ---------- */
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function rnd(a, b) { return a + Math.random() * (b - a); }
function irnd(a, b) { return Math.floor(rnd(a, b + 1)); }
function chance(p) { return Math.random() < p; }
function rectIntersects(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}
function dist(ax, ay, bx, by){ return Math.hypot(ax-bx, ay-by); }

/* =========================
   RPG CONTENT
   ========================= */
const RPG = {
  playerBase: {
    name: "Путник",
    level: 1,
    exp: 0,
    expToNext: 40,
    gold: 30,
    stats: { hpMax: 100, mpMax: 30, atk: 10, def: 6, mag: 6, res: 4, spd: 170, crit: 5, eva: 3 },
    hp: 100,
    mp: 30,
    equipment: { weapon: null, armor: null, accessory: null },
    skillsKnown: ["strike", "guard"],
  },

  weapons: {
    stick: { id:"stick", name:"Палка", type:"equip", slot:"weapon", price:10, stats:{ atk:+2 } },
    knife: { id:"knife", name:"Нож", type:"equip", slot:"weapon", price:35, stats:{ atk:+5, crit:+2 } },
    saber: { id:"saber", name:"Сабля", type:"equip", slot:"weapon", price:80, stats:{ atk:+9, spd:+10 } },
    staff: { id:"staff", name:"Посох", type:"equip", slot:"weapon", price:60, stats:{ mag:+8, mpMax:+10 } },
    bow:   { id:"bow",   name:"Лук",   type:"equip", slot:"weapon", price:75, stats:{ atk:+7, eva:+3 } },
  },
  armor: {
    cloth:   { id:"cloth",   name:"Тканевая броня", type:"equip", slot:"armor", price:12, stats:{ def:+2, res:+1 } },
    leather: { id:"leather", name:"Кожаная броня",  type:"equip", slot:"armor", price:45, stats:{ def:+5, eva:+2 } },
    chain:   { id:"chain",   name:"Кольчуга",       type:"equip", slot:"armor", price:90, stats:{ def:+9, spd:-10 } },
    mage:    { id:"mage",    name:"Мантия мага",    type:"equip", slot:"armor", price:85, stats:{ res:+7, mpMax:+15, def:+2 } },
  },
  accessories: {
    ring_hp: { id:"ring_hp", name:"Кольцо жизни", type:"equip", slot:"accessory", price:70, stats:{ hpMax:+20 } },
    ring_mp: { id:"ring_mp", name:"Кольцо маны",  type:"equip", slot:"accessory", price:70, stats:{ mpMax:+15 } },
    charm:   { id:"charm",   name:"Талисман удачи",type:"equip", slot:"accessory", price:120, stats:{ crit:+5, eva:+3 } },
  },
  items: {
    potion_s: { id:"potion_s", name:"Зелье лечения (мал.)", type:"consumable", price:12, effect:{ heal:25 } },
    potion_m: { id:"potion_m", name:"Зелье лечения (сред.)", type:"consumable", price:30, effect:{ heal:60 } },
    ether_s:  { id:"ether_s",  name:"Эфир (мал.)", type:"consumable", price:18, effect:{ mana:20 } },
    bomb:     { id:"bomb",     name:"Бомба", type:"consumable", price:40, effect:{ dmg:35 } },

    // quest / loot
    amulet:   { id:"amulet",   name:"Амулет", type:"quest", price:0 },
    fish_s:   { id:"fish_s",   name:"Рыба (мал.)", type:"loot", price:0 },
    fish_b:   { id:"fish_b",   name:"Рыба (крупная)", type:"loot", price:0 },
    old_boot: { id:"old_boot", name:"Старый ботинок", type:"loot", price:0 },
    pearl:    { id:"pearl",    name:"Жемчужина", type:"loot", price:0 },
  },

  skills: {
    strike: { id:"strike", name:"Удар", cost:{ mp:0 }, kind:"attack", power:1.0, desc:"Обычная атака." },
    guard:  { id:"guard",  name:"Защита", cost:{ mp:0 }, kind:"buff", buff:{ defMult:1.4, turns:2 }, desc:"Снижает урон 2 хода." },
    firebolt:{ id:"firebolt",name:"Огненная стрела",cost:{ mp:6 },kind:"magic",power:1.2, desc:"Маг-урон. Шанс ожога." },
    heal:   { id:"heal",   name:"Лечение", cost:{ mp:8 }, kind:"heal", effect:{ heal:35 }, desc:"Восстанавливает HP." },
  },

  // биомы по x-полосам карты
  biomes: {
    meadow:  { id:"meadow",  name:"Луга",   danger:1, mobs:["slime","bee"] },
    forest:  { id:"forest",  name:"Лес",    danger:2, mobs:["wolf","goblin"] },
    swamp:   { id:"swamp",   name:"Болото", danger:3, mobs:["slime_toxic","leech"] },
    ruins:   { id:"ruins",   name:"Руины",  danger:4, mobs:["skeleton","shade"] },
    volcano: { id:"volcano", name:"Вулкан", danger:5, mobs:["imp","lava_golem"] },
  },

  mobs: {
    slime:{ id:"slime", name:"Слизень", level:1, stats:{ hpMax:35, atk:6, def:1, mag:0, res:0, crit:0, eva:1 }, drops:[{id:"potion_s",ch:0.15},{gold:[2,6],ch:1}]},
    bee:{ id:"bee", name:"Пчела", level:1, stats:{ hpMax:25, atk:7, def:0, mag:0, res:0, crit:4, eva:6 }, drops:[{gold:[3,8],ch:1}]},
    wolf:{ id:"wolf", name:"Волк", level:2, stats:{ hpMax:55, atk:10, def:2, mag:0, res:1, crit:6, eva:4 }, drops:[{id:"potion_s",ch:0.10},{gold:[6,14],ch:1}]},
    goblin:{ id:"goblin", name:"Гоблин", level:2, stats:{ hpMax:60, atk:9, def:3, mag:0, res:1, crit:4, eva:3 }, drops:[{id:"knife",ch:0.03},{gold:[8,18],ch:1}]},
    slime_toxic:{ id:"slime_toxic", name:"Ядовитый слизень", level:3, stats:{ hpMax:70, atk:11, def:3, mag:0, res:2, crit:2, eva:2 }, drops:[{id:"ether_s",ch:0.12},{gold:[10,22],ch:1}]},
    leech:{ id:"leech", name:"Пиявка", level:3, stats:{ hpMax:65, atk:12, def:2, mag:0, res:2, crit:3, eva:2 }, drops:[{gold:[10,20],ch:1}]},
    skeleton:{ id:"skeleton", name:"Скелет", level:4, stats:{ hpMax:90, atk:14, def:6, mag:0, res:3, crit:4, eva:2 }, drops:[{id:"chain",ch:0.02},{gold:[18,35],ch:1}]},
    shade:{ id:"shade", name:"Тень", level:4, stats:{ hpMax:80, atk:10, def:3, mag:12, res:6, crit:6, eva:6 }, drops:[{id:"ring_mp",ch:0.02},{gold:[16,30],ch:1}]},
    imp:{ id:"imp", name:"Бес", level:5, stats:{ hpMax:95, atk:15, def:5, mag:8, res:5, crit:7, eva:6 }, drops:[{id:"bomb",ch:0.18},{gold:[22,45],ch:1}]},
    lava_golem:{ id:"lava_golem", name:"Лавовый голем", level:6, stats:{ hpMax:160, atk:18, def:12, mag:0, res:8, crit:2, eva:0 }, drops:[{id:"saber",ch:0.02},{gold:[35,70],ch:1}]},
  },

  merchants: {
    mila: { id:"mila", name:"Мила (Торговка)", shop:["potion_s","potion_m","ether_s","cloth","leather","stick","knife"],
      dialog:["Путник, хочешь что-то купить?","Зелья спасают жизнь."] },
    arden:{ id:"arden", name:"Арден (Маг)", shop:["staff","mage","ring_mp","charm","ether_s"],
      dialog:["Магия — дисциплина. И золото тоже."] },
  },
};

function getAnyItem(id){
  return RPG.items[id] || RPG.weapons[id] || RPG.armor[id] || RPG.accessories[id] || null;
}

/* =========================
   WORLD MAP
   tile: 0 land, 1 wall, 2 water
   bridges: list overlay on top of water but passable (tile==0)
   ========================= */
const bridgeTiles = new Set();
const LAKE = { cx:18, cy:16, rx:4, ry:3 }; // for fishing

const map = (() => {
  const m = Array.from({ length: MAP_H }, () => Array(MAP_W).fill(0));
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    if (y===0 || x===0 || y===MAP_H-1 || x===MAP_W-1) m[y][x]=1;
  }

  // walls/rooms
  for (let x=8; x<52; x++) m[10][x]=1;
  for (let y=6; y<32; y++) m[y][22]=1;
  for (let x=12; x<35; x++) m[26][x]=1;
  for (let y=14; y<28; y++) m[y][44]=1;
  m[10][18]=0; m[10][38]=0; m[18][22]=0; m[24][44]=0;

  // ===== WATER: river + lake =====
  // river
  for (let y=2; y<MAP_H-2; y++){
    const baseX = 28 + Math.round(Math.sin(y*0.35)*2);
    for (let w=0; w<2; w++){
      const x = baseX + w;
      if (m[y][x]===0) m[y][x]=2;
    }
  }

  // lake (oval)
  for (let y=LAKE.cy-LAKE.ry-1; y<=LAKE.cy+LAKE.ry+1; y++){
    for (let x=LAKE.cx-LAKE.rx-1; x<=LAKE.cx+LAKE.rx+1; x++){
      const dx = (x-LAKE.cx)/LAKE.rx, dy = (y-LAKE.cy)/LAKE.ry;
      if (dx*dx + dy*dy <= 1.0){
        if (m[y] && m[y][x]===0) m[y][x]=2;
      }
    }
  }

  // ===== BRIDGES across river =====
  function addBridge(tx, ty){
    // make passable ground, but mark overlay
    if (m[ty] && m[ty][tx] === 2) m[ty][tx] = 0;
    bridgeTiles.add(`${tx},${ty}`);
  }

  // Put bridges around y=12 and y=28 where river passes
  for (let dx=-2; dx<=3; dx++){
    const y1=12, y2=28;
    const x1 = 28 + Math.round(Math.sin(y1*0.35)*2) + dx;
    const x2 = 28 + Math.round(Math.sin(y2*0.35)*2) + dx;
    addBridge(x1, y1);
    addBridge(x2, y2);
  }

  return m;
})();

function tileAt(px, py){
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  if (tx<0 || ty<0 || tx>=MAP_W || ty>=MAP_H) return 1;
  return map[ty][tx];
}

function biomeAt(px, py){
  const tx = Math.floor(px / TILE);
  if (tx < 12) return "meadow";
  if (tx < 26) return "forest";
  if (tx < 40) return "swamp";
  if (tx < 52) return "ruins";
  return "volcano";
}

/* =========================
   TREES (obstacles)
   ========================= */
const trees = [];
function addTree(tx, ty) {
  if (tx <= 0 || ty <= 0 || tx >= MAP_W-1 || ty >= MAP_H-1) return;
  if (map[ty][tx] !== 0) return; // only on land
  trees.push({ x: tx*TILE + 6, y: ty*TILE + 6, w: 20, h: 20 });
}
// forest band trees
for (let i = 0; i < 70; i++) addTree(irnd(13, 25), irnd(2, 36));

/* =========================
   VILLAGE + NPC
   ========================= */
const village = {
  id: "village",
  name: "Деревня Рассвета",
  x: 3*TILE, y: 22*TILE, w: 14*TILE, h: 10*TILE
};
function inVillage(px, py, w=1, h=1){
  return rectIntersects(px, py, w, h, village.x, village.y, village.w, village.h);
}
// trees near village
for (let i=0;i<20;i++) addTree(irnd(2, 18), irnd(20, 33));

const villagers = [
  { id:"elder", name:"Староста", x: 6*TILE+6, y: 25*TILE+6, w:20, h:20,
    dialog:[
      "Добро пожаловать в Деревню Рассвета.",
      "Если враги подойдут близко — Голем их остановит."
    ]
  },
  { id:"kid", name:"Ребёнок", x: 10*TILE+6, y: 28*TILE+6, w:20, h:20,
    dialog:[
      "Я слышал всплески у озера…",
      "Если будешь рыбачить — принеси самую большую рыбу!"
    ]
  },
  { id:"farmer", name:"Фермер", x: 12*TILE+6, y: 24*TILE+6, w:20, h:20,
    dialog:[
      "Коровы и овцы пугливые — не гони их к реке.",
      "Лошадь — лучший друг путника."
    ]
  },
];

const golem = {
  id:"golem",
  name:"Голем-страж",
  x: 9*TILE+6, y: 26*TILE+6, w: 22, h: 22,
  patrolPoints: [
    { x: 7*TILE+6,  y: 24*TILE+6 },
    { x: 14*TILE+6, y: 24*TILE+6 },
    { x: 14*TILE+6, y: 30*TILE+6 },
    { x: 7*TILE+6,  y: 30*TILE+6 },
  ],
  patrolIdx: 0,
  speed: 90,
  aggroRadius: 140,
  protectRadius: 240,
};

function updateGolem(dt){
  if (State.mode !== "overworld") return;

  let target = null;
  let bestD = 1e9;

  for (const e of roaming.enemies){
    if (!e.alive) continue;
    const nearVillage = dist(e.x, e.y, village.x + village.w/2, village.y + village.h/2) < golem.protectRadius;
    const nearGolem = dist(e.x, e.y, golem.x, golem.y) < golem.aggroRadius;
    if (!(nearVillage || nearGolem)) continue;

    const d = dist(e.x, e.y, golem.x, golem.y);
    if (d < bestD){ bestD = d; target = e; }
  }

  if (target){
    const dx = target.x - golem.x;
    const dy = target.y - golem.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const vx = dx/len, vy = dy/len;
    const nx = golem.x + vx*golem.speed*dt;
    const ny = golem.y + vy*golem.speed*dt;
    if (tileAt(nx, golem.y) !== 1 && tileAt(nx, golem.y) !== 2) golem.x = nx;
    if (tileAt(golem.x, ny) !== 1 && tileAt(golem.x, ny) !== 2) golem.y = ny;

    if (dist(target.x, target.y, golem.x, golem.y) < 20){
      target.alive = false;
    }
    return;
  }

  const p = golem.patrolPoints[golem.patrolIdx];
  const dx = p.x - golem.x;
  const dy = p.y - golem.y;
  const d = Math.hypot(dx, dy);

  if (d < 8){
    golem.patrolIdx = (golem.patrolIdx + 1) % golem.patrolPoints.length;
  } else {
    const vx = dx/Math.max(1,d);
    const vy = dy/Math.max(1,d);
    const nx = golem.x + vx*golem.speed*dt;
    const ny = golem.y + vy*golem.speed*dt;
    if (tileAt(nx, golem.y) !== 1 && tileAt(nx, golem.y) !== 2) golem.x = nx;
    if (tileAt(golem.x, ny) !== 1 && tileAt(golem.x, ny) !== 2) golem.y = ny;
  }
}

/* =========================
   QUEST NPC + ITEM
   ========================= */
const npcQuest = {
  x: 12*TILE+6, y: 8*TILE+6, w: 20, h: 20,
  name: "Мастер Квестов",
  questState: "not_started",
};
const questItem = { id:"amulet", name:"Амулет", x: 40*TILE+6, y: 20*TILE+6, w:20, h:20, picked:false };

/* =========================
   MERCHANTS
   ========================= */
const merchants = [
  { ...RPG.merchants.mila,  x: 6*TILE+6,  y: 14*TILE+6, w:20, h:20 },
  { ...RPG.merchants.arden, x: 30*TILE+6, y: 6*TILE+6,  w:20, h:20 },
];

/* =========================
   PLAYER + INVENTORY
   ========================= */
const player = {
  x: 3*TILE+6, y: 3*TILE+6, w: 20, h: 20,
  facing: "down",
  mounted: false,
  ...JSON.parse(JSON.stringify(RPG.playerBase))
};

const inventory = {
  size: 18,
  slots: Array.from({ length: 18 }, () => null)
};

function addToInventory(id, qty=1){
  const item = getAnyItem(id);
  if (!item) return false;

  for (let k=0; k<qty; k++){
    let merged = false;
    for (const s of inventory.slots){
      if (s && s.id === id && (item.type === "consumable" || item.type === "loot" || item.type === "quest")) {
        s.qty += 1; merged = true; break;
      }
    }
    if (merged) continue;

    const idx = inventory.slots.findIndex(s => s === null);
    if (idx === -1) return false;
    inventory.slots[idx] = { id, name: item.name, qty: 1 };
  }
  return true;
}

function removeFromInventory(id, qty=1){
  for (let k=0; k<qty; k++){
    const idx = inventory.slots.findIndex(s => s && s.id === id);
    if (idx === -1) return false;
    const s = inventory.slots[idx];
    if (s.qty > 1) s.qty -= 1;
    else inventory.slots[idx] = null;
  }
  return true;
}
function hasItem(id){
  return inventory.slots.some(s => s && s.id === id);
}

addToInventory("potion_s", 2);
addToInventory("ether_s", 1);

function computeStats(){
  const base = RPG.playerBase.stats;
  const cur = JSON.parse(JSON.stringify(base));
  const eqIds = [player.equipment.weapon, player.equipment.armor, player.equipment.accessory].filter(Boolean);
  for (const id of eqIds){
    const it = getAnyItem(id);
    if (!it?.stats) continue;
    for (const [k,v] of Object.entries(it.stats)){
      cur[k] = (cur[k] ?? 0) + v;
    }
  }
  cur.spd = Math.max(80, cur.spd);
  cur.hpMax = Math.max(1, cur.hpMax);
  cur.mpMax = Math.max(0, cur.mpMax);

  player.stats = cur;
  player.hp = clamp(player.hp, 0, cur.hpMax);
  player.mp = clamp(player.mp, 0, cur.mpMax);
}
computeStats();

/* =========================
   STATE
   ========================= */
const State = {
  mode: "overworld", // overworld | dialog | battle | panel
  dialog: { open:false, name:"", lines:[], idx:0, onFinish:null },
  panel: { open:null },
  battle: { open:false, enemy:null, buffs:{ guardTurns:0 }, isBoss:false },
  fishing: { cooldown: 0 },
};

function openDialog(name, lines, onFinish=null){
  State.mode = "dialog";
  State.dialog = { open:true, name, lines:lines.slice(), idx:0, onFinish };
  dialogNameEl.textContent = name;
  dialogTextEl.textContent = State.dialog.lines[0] ?? "";
  dialogEl.classList.remove("hidden");
}
function closeDialog(){
  dialogEl.classList.add("hidden");
  const cb = State.dialog.onFinish;
  State.dialog = { open:false, name:"", lines:[], idx:0, onFinish:null };
  State.mode = "overworld";
  if (cb) cb();
}
function nextDialog(){
  if (!State.dialog.open) return;
  State.dialog.idx++;
  if (State.dialog.idx >= State.dialog.lines.length) { closeDialog(); return; }
  dialogTextEl.textContent = State.dialog.lines[State.dialog.idx];
}

function closeAllPanels(){
  invEl.classList.add("hidden");
  equipEl.classList.add("hidden");
  skillsEl.classList.add("hidden");
  shopEl.classList.add("hidden");
  State.panel.open = null;
}
function openPanel(which){
  closeAllPanels();
  State.mode = "panel";
  State.panel.open = which;
  if (which === "inv"){ invEl.classList.remove("hidden"); renderInventory(); renderEquip(); }
  if (which === "equip"){ equipEl.classList.remove("hidden"); renderEquip(); }
  if (which === "skills"){ skillsEl.classList.remove("hidden"); renderSkills(); }
  if (which === "shop"){ shopEl.classList.remove("hidden"); }
}
function closePanel(){
  closeAllPanels();
  State.mode = "overworld";
}

/* =========================
   HUD / UI RENDER
   ========================= */
function updateHud(){
  UI.name.textContent = player.name + (player.mounted ? " (на лошади)" : "");
  UI.lvl.textContent = player.level;
  UI.gold.textContent = player.gold;
  UI.exp.textContent = player.exp;
  UI.expNext.textContent = player.expToNext;

  const hpPct = player.stats.hpMax ? (player.hp / player.stats.hpMax) : 0;
  const mpPct = player.stats.mpMax ? (player.mp / player.stats.mpMax) : 0;

  UI.hpBar.style.width = `${Math.round(hpPct*100)}%`;
  UI.mpBar.style.width = `${Math.round(mpPct*100)}%`;

  UI.hpText.textContent = `${player.hp}/${player.stats.hpMax}`;
  UI.mpText.textContent = `${player.mp}/${player.stats.mpMax}`;
}

function renderInventory(){
  invGridEl.innerHTML = "";
  for (let i=0;i<inventory.size;i++){
    const slot = document.createElement("div");
    slot.className = "slot";
    const s = inventory.slots[i];
    if (!s){
      slot.innerHTML = "<strong>Пусто</strong>";
    } else {
      slot.innerHTML = `<strong>${s.name}</strong>x${s.qty}`;
      slot.addEventListener("click", () => onInventoryClick(s.id));
    }
    invGridEl.appendChild(slot);
  }

  invHintEl.textContent =
    npcQuest.questState === "need_item" ? "Квест: найти Амулет (болото/руины)" :
    npcQuest.questState === "ready_to_turnin" ? "Квест: вернуться к Мастеру Квестов и отдать Амулет" :
    npcQuest.questState === "done" ? "Квест выполнен. Можно рыбачить у озера." :
    "Клик: использовать/надеть. Лут (рыба/жемчуг) — просто собирается.";
}

function renderEquip(){
  equipBoxEl.innerHTML = "";
  const rows = [
    ["weapon","Оружие", player.equipment.weapon],
    ["armor","Броня", player.equipment.armor],
    ["accessory","Аксессуар", player.equipment.accessory],
  ];
  for (const [slot,label,id] of rows){
    const r = document.createElement("div");
    r.className = "equip__row";
    r.innerHTML = `<div><strong>${label}</strong></div><div>${id ? getAnyItem(id).name : "—"}</div>`;
    r.addEventListener("click", () => {
      if (id) {
        addToInventory(id, 1);
        player.equipment[slot] = null;
        computeStats();
        updateHud();
        renderInventory(); renderEquip();
      }
    });
    equipBoxEl.appendChild(r);
  }
  const s = player.stats;
  const statLine = document.createElement("div");
  statLine.className = "equip__row";
  statLine.innerHTML = `<div><strong>Статы</strong></div>
    <div>ATK ${s.atk} · DEF ${s.def} · MAG ${s.mag} · RES ${s.res} · CRIT ${s.crit}% · EVA ${s.eva}%</div>`;
  equipBoxEl.appendChild(statLine);
}

function renderSkills(){
  skillsBoxEl.innerHTML = "";
  for (const id of player.skillsKnown){
    const sk = RPG.skills[id];
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `<div><strong>${sk.name}</strong><br><small>${sk.desc}</small></div>
                     <div><small>MP ${sk.cost.mp}</small></div>`;
    skillsBoxEl.appendChild(row);
  }
}

function openShop(merchant){
  openPanel("shop");
  shopTitleEl.textContent = `Магазин — ${merchant.name}`;
  shopBoxEl.innerHTML = "";
  for (const id of merchant.shop){
    const it = getAnyItem(id);
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `<div><strong>${it.name}</strong><br><small>${it.slot ? "Экипировка" : "Предмет"}</small></div>
                     <div><small>${it.price}💰</small></div>`;
    row.addEventListener("click", () => {
      if (player.gold < it.price){ openDialog("Система", ["Не хватает золота."], null); return; }
      const ok = addToInventory(it.id, 1);
      if (!ok){ openDialog("Система", ["Инвентарь полный."], null); return; }
      player.gold -= it.price;
      updateHud();
      renderInventory();
    });
    shopBoxEl.appendChild(row);
  }
}

/* Shop Exit */
shopExitBtn?.addEventListener("click", () => {
  if (State.mode === "panel" && State.panel.open === "shop") closePanel();
});

/* =========================
   Inventory click (use/equip)
   ========================= */
function onInventoryClick(id){
  const it = getAnyItem(id);
  if (!it) return;

  if (it.type === "consumable"){
    if (it.effect?.heal){
      const before = player.hp;
      player.hp = clamp(player.hp + it.effect.heal, 0, player.stats.hpMax);
      removeFromInventory(id, 1);
      updateHud(); renderInventory();
      openDialog("Система", [`HP: ${before} → ${player.hp}`], null);
      return;
    }
    if (it.effect?.mana){
      const before = player.mp;
      player.mp = clamp(player.mp + it.effect.mana, 0, player.stats.mpMax);
      removeFromInventory(id, 1);
      updateHud(); renderInventory();
      openDialog("Система", [`MP: ${before} → ${player.mp}`], null);
      return;
    }
    return;
  }

  if (it.type === "equip"){
    const slot = it.slot;
    const prev = player.equipment[slot];
    if (prev) addToInventory(prev, 1);
    player.equipment[slot] = it.id;
    removeFromInventory(it.id, 1);
    computeStats();
    updateHud(); renderInventory(); renderEquip();
    return;
  }

  // loot/quest: не используется кликом
}

/* =========================
   Collisions (walls + water + trees)
   ========================= */
function hitsAnyObstacle(px, py){
  const left=px, right=px+player.w-1, top=py, bottom=py+player.h-1;

  const t1 = tileAt(left, top), t2 = tileAt(right, top), t3 = tileAt(left, bottom), t4 = tileAt(right, bottom);
  const wallOrWater = [t1,t2,t3,t4].some(t => t===1 || t===2);
  if (wallOrWater) return true;

  for (const t of trees){
    if (rectIntersects(px, py, player.w, player.h, t.x, t.y, t.w, t.h)) return true;
  }
  return false;
}

function moveWithCollisions(dx, dy){
  if (dx!==0){
    const nx = player.x + dx;
    if (!hitsAnyObstacle(nx, player.y)) player.x = nx;
  }
  if (dy!==0){
    const ny = player.y + dy;
    if (!hitsAnyObstacle(player.x, ny)) player.y = ny;
  }
}

/* =========================
   INTERACTION + FISHING + MOUNT
   ========================= */
function near(a, b, pad=12){
  return rectIntersects(a.x-pad, a.y-pad, a.w+pad*2, a.h+pad*2, b.x, b.y, b.w, b.h);
}

function isNearLakeForFishing(){
  // close to lake center AND adjacent to water tile
  const cx = (LAKE.cx + 0.5) * TILE;
  const cy = (LAKE.cy + 0.5) * TILE;
  if (dist(player.x, player.y, cx, cy) > 220) return false;

  const px = player.x + player.w/2;
  const py = player.y + player.h/2;
  const offsets = [
    [0, -18],[0, 18],[-18,0],[18,0],
    [-18,-18],[18,-18],[-18,18],[18,18]
  ];
  return offsets.some(([ox,oy]) => tileAt(px+ox, py+oy) === 2);
}

function doFishing(){
  if (State.fishing.cooldown > 0) {
    openDialog("Система", ["Подожди немного перед следующей попыткой."], null);
    return;
  }
  State.fishing.cooldown = 1.4;

  // loot table
  const roll = Math.random();
  let got = null;

  if (roll < 0.55) got = "fish_s";
  else if (roll < 0.82) got = "fish_b";
  else if (roll < 0.95) got = "old_boot";
  else got = "pearl";

  const ok = addToInventory(got, 1);
  if (!ok){
    openDialog("Система", ["Инвентарь полный. Рыба сорвалась..."], null);
    return;
  }
  openDialog("Рыбалка", [`Ты поймал(а): ${getAnyItem(got).name}`], null);
  renderInventory();
}

function interactOverworld(){
  // Mount: если на лошади — Action слезть
  if (player.mounted){
    const horse = peaceful.mobs.find(m => m.alive && m.typeId==="horse" && m.mounted);
    if (horse){
      horse.mounted = false;
      horse.x = player.x + 26;
      horse.y = player.y;
    }
    player.mounted = false;
    openDialog("Система", ["Ты слез(ла) с лошади."], null);
    return;
  }

  // Mount: если рядом с лошадью — оседлать
  for (const m of peaceful.mobs){
    if (!m.alive) continue;
    if (m.typeId==="horse" && near(player, m, 14)){
      m.mounted = true;
      player.mounted = true;
      openDialog("Система", ["Ты оседлал(а) лошадь! Теперь можно Sprint."], null);
      return;
    }
  }

  // Fishing near lake
  if (isNearLakeForFishing()){
    doFishing();
    return;
  }

  // pick quest item
  if (!questItem.picked && near(player, questItem, 12)){
    addToInventory("amulet", 1);
    questItem.picked = true;
    if (npcQuest.questState === "need_item") npcQuest.questState = "ready_to_turnin";
    renderInventory();
    openDialog("Система", ["Ты получил(а) Амулет!"], null);
    return;
  }

  // villagers
  for (const v of villagers){
    if (near(player, v, 12)){ openDialog(v.name, v.dialog, null); return; }
  }

  // golem
  if (near(player, golem, 12)){
    openDialog(golem.name, ["Я защищаю деревню.", "Враги не пройдут."], null);
    return;
  }

  // quest NPC
  if (near(player, npcQuest, 12)){
    const lines =
      npcQuest.questState === "not_started" ? ["Привет! Хочешь квест?","Найди Амулет и принеси мне."] :
      npcQuest.questState === "need_item" ? ["Ты ещё не нашёл Амулет."] :
      npcQuest.questState === "ready_to_turnin" ? ["О! Амулет у тебя? Я приму его."] :
      ["Спасибо. Ты справился(лась)."];

    openDialog(npcQuest.name, lines, () => {
      if (npcQuest.questState === "not_started") npcQuest.questState = "need_item";
      else if (npcQuest.questState === "ready_to_turnin" && hasItem("amulet")){
        removeFromInventory("amulet", 1);
        npcQuest.questState = "done";
        player.gold += 60;
        player.exp += 30;
        tryLevelUp();
        updateHud(); renderInventory();
        openDialog("Система", ["Квест завершён! Награда: 60💰 и 30 EXP."], null);
      }
    });
    return;
  }

  // merchants
  for (const m of merchants){
    if (near(player, m, 12)){
      openDialog(m.name, m.dialog, () => openShop(m));
      return;
    }
  }
}

/* =========================
   HOSTILE mobs (visible roaming)
   ========================= */
const roaming = { enemies: [], respawnTimer: 0 };

function spawnEnemyNearPlayerBiome() {
  const biomeId = biomeAt(player.x, player.y);
  const biome = RPG.biomes[biomeId];
  const mobId = biome.mobs[irnd(0, biome.mobs.length - 1)];

  for (let tries = 0; tries < 60; tries++) {
    const px = player.x + irnd(-16, 16) * TILE;
    const py = player.y + irnd(-12, 12) * TILE;

    const t = tileAt(px, py);
    if (t===1 || t===2) continue;
    if (inVillage(px, py, 20, 20)) continue;
    if (dist(px, py, player.x, player.y) < 90) continue;

    // not on tree
    let onTree = false;
    for (const tr of trees){
      if (rectIntersects(px, py, 20, 20, tr.x, tr.y, tr.w, tr.h)) { onTree = true; break; }
    }
    if (onTree) continue;

    roaming.enemies.push({
      uid: (crypto.randomUUID ? crypto.randomUUID() : String(Math.random())),
      mobId,
      x: px, y: py, w: 20, h: 20,
      vx: 0, vy: 0,
      wanderT: rnd(0.4, 1.4),
      alive: true,
    });
    return true;
  }
  return false;
}

function maintainEnemies(dt) {
  roaming.respawnTimer -= dt;
  if (roaming.respawnTimer > 0) return;
  roaming.respawnTimer = 1.0;

  roaming.enemies = roaming.enemies.filter(e => e.alive);

  const biome = RPG.biomes[biomeAt(player.x, player.y)];
  const targetMax = clamp(4 + biome.danger * 2, 6, 14);

  while (roaming.enemies.length < targetMax) {
    if (!spawnEnemyNearPlayerBiome()) break;
  }
}

function enemyHitsObstacle(e, nx, ny){
  const tl = tileAt(nx, ny);
  const tr = tileAt(nx+e.w, ny);
  const bl = tileAt(nx, ny+e.h);
  const br = tileAt(nx+e.w, ny+e.h);
  if ([tl,tr,bl,br].some(v => v===1 || v===2)) return true;

  for (const t of trees){
    if (rectIntersects(nx, ny, e.w, e.h, t.x, t.y, t.w, t.h)) return true;
  }
  if (inVillage(nx, ny, e.w, e.h)) return true;
  return false;
}

function updateEnemies(dt) {
  for (const e of roaming.enemies) {
    if (!e.alive) continue;

    e.wanderT -= dt;
    if (e.wanderT <= 0) {
      e.wanderT = rnd(0.5, 1.6);
      const ang = rnd(0, Math.PI * 2);
      e.vx = Math.cos(ang);
      e.vy = Math.sin(ang);
    }

    const spd = 75;
    let dx = e.vx * spd * dt;
    let dy = e.vy * spd * dt;

    if (dx !== 0) {
      const nx = e.x + dx;
      if (!enemyHitsObstacle(e, nx, e.y)) e.x = nx;
      else e.vx *= -1;
    }
    if (dy !== 0) {
      const ny = e.y + dy;
      if (!enemyHitsObstacle(e, e.x, ny)) e.y = ny;
      else e.vy *= -1;
    }

    if (State.mode === "overworld" && rectIntersects(player.x, player.y, player.w, player.h, e.x, e.y, e.w, e.h)) {
      e.alive = false;
      startBattle(makeMob(e.mobId), false);
      return;
    }
  }
}

/* =========================
   PEACEFUL mobs (cow/sheep/horse) + flee AI + mount
   ========================= */
const peaceful = { mobs: [], max: 10, respawnTimer: 0 };

const peacefulTypes = {
  cow:   { id:"cow",   name:"Корова",  color:"#c9c0b3", speed: 45, flee:true },
  sheep: { id:"sheep", name:"Овца",    color:"#e6e6e6", speed: 40, flee:true },
  horse: { id:"horse", name:"Лошадь",  color:"#b0845a", speed: 55, mountable:true, flee:false },
};

function spawnPeaceful(){
  const choices = ["cow","sheep","horse"];
  const typeId = choices[irnd(0, choices.length-1)];

  for (let tries=0; tries<80; tries++){
    const px = village.x + irnd(-18, 18)*TILE;
    const py = village.y + irnd(-14, 14)*TILE;

    const t = tileAt(px, py);
    if (t===1 || t===2) continue;
    if (dist(px, py, player.x, player.y) < 80) continue;

    // avoid trees
    let bad=false;
    for (const tr of trees){
      if (rectIntersects(px, py, 20, 20, tr.x, tr.y, tr.w, tr.h)) { bad=true; break; }
    }
    if (bad) continue;

    peaceful.mobs.push({
      uid: (crypto.randomUUID ? crypto.randomUUID() : String(Math.random())),
      typeId,
      x:px, y:py, w:20, h:20,
      vx:0, vy:0,
      wanderT: rnd(0.4, 1.5),
      alive:true,
      mounted:false,
    });
    return true;
  }
  return false;
}

function maintainPeaceful(dt){
  peaceful.respawnTimer -= dt;
  if (peaceful.respawnTimer > 0) return;
  peaceful.respawnTimer = 1.4;

  peaceful.mobs = peaceful.mobs.filter(m => m.alive);

  while (peaceful.mobs.length < peaceful.max){
    if (!spawnPeaceful()) break;
  }
}

function peacefulHitsObstacle(m, nx, ny){
  const tl = tileAt(nx, ny);
  const tr = tileAt(nx+m.w, ny);
  const bl = tileAt(nx, ny+m.h);
  const br = tileAt(nx+m.w, ny+m.h);
  if ([tl,tr,bl,br].some(v => v===1 || v===2)) return true;

  for (const t of trees){
    if (rectIntersects(nx, ny, m.w, m.h, t.x, t.y, t.w, t.h)) return true;
  }
  return false;
}

function updatePeaceful(dt){
  for (const m of peaceful.mobs){
    if (!m.alive) continue;

    if (m.mounted){
      m.x = player.x;
      m.y = player.y;
      continue;
    }

    const type = peacefulTypes[m.typeId];
    const px = player.x + player.w/2;
    const py = player.y + player.h/2;
    const mx = m.x + m.w/2;
    const my = m.y + m.h/2;

    // flee behavior (cow/sheep)
    const fleeRadius = 130;
    if (type.flee && dist(px, py, mx, my) < fleeRadius){
      // run away from player
      const dx = mx - px;
      const dy = my - py;
      const len = Math.max(1, Math.hypot(dx, dy));
      const ax = dx/len;
      const ay = dy/len;
      m.vx = ax;
      m.vy = ay;
      m.wanderT = 0.4; // keep direction a bit
    } else {
      // normal wandering
      m.wanderT -= dt;
      if (m.wanderT <= 0){
        m.wanderT = rnd(0.6, 2.0);
        const ang = rnd(0, Math.PI*2);
        m.vx = Math.cos(ang);
        m.vy = Math.sin(ang);
      }
    }

    const spd = type.flee && dist(px, py, mx, my) < fleeRadius ? (type.speed + 55) : type.speed;

    let dx = m.vx * spd * dt;
    let dy = m.vy * spd * dt;

    if (dx !== 0){
      const nx = m.x + dx;
      if (!peacefulHitsObstacle(m, nx, m.y)) m.x = nx;
      else m.vx *= -1;
    }
    if (dy !== 0){
      const ny = m.y + dy;
      if (!peacefulHitsObstacle(m, m.x, ny)) m.y = ny;
      else m.vy *= -1;
    }
  }
}

/* =========================
   CAMERA
   ========================= */
const camera = { x:0, y:0 };
function updateCamera(){
  const targetX = (player.x + player.w/2) - VIEW_W/2;
  const targetY = (player.y + player.h/2) - VIEW_H/2;
  const worldW = MAP_W*TILE, worldH = MAP_H*TILE;
  camera.x = clamp(targetX, 0, Math.max(0, worldW - VIEW_W));
  camera.y = clamp(targetY, 0, Math.max(0, worldH - VIEW_H));
}

/* =========================
   DRAW
   ========================= */
function drawTile(x,y,v){
  // 0 land, 1 wall, 2 water
  if (v===1) ctx.fillStyle = "#2c4a7a";
  else if (v===2) ctx.fillStyle = "#1b6fbf";
  else ctx.fillStyle = "#1b2a4a";
  ctx.fillRect(x*TILE, y*TILE, TILE, TILE);
}

function drawPseudo(kind, x,y,w,h){
  ctx.fillStyle = "rgba(0,0,0,.25)";
  ctx.fillRect(x+2, y+3, w, h);

  ctx.fillStyle =
    kind==="player" ? "#f2d16b" :
    kind==="npc" ? "#7af2c4" :
    kind==="villager" ? "#ffd36b" :
    kind==="merchant" ? "#9bb6ff" :
    kind==="item" ? "#ff8bd4" :
    kind==="enemy" ? "#ff6b6b" :
    kind==="tree" ? "#38c172" :
    kind==="golem" ? "#b9b9b9" : "#fff";

  ctx.fillRect(x, y, w, h);
}

function drawBridgeOverlays(){
  // simple brown planks on marked bridge tiles
  ctx.save();
  ctx.globalAlpha = 0.9;
  for (const key of bridgeTiles){
    const [tx,ty] = key.split(",").map(Number);
    const x = tx*TILE, y = ty*TILE;
    ctx.fillStyle = "#7a5a2c";
    ctx.fillRect(x+2, y+10, TILE-4, 12);
    ctx.fillStyle = "rgba(0,0,0,.25)";
    ctx.fillRect(x+4, y+12, TILE-8, 2);
    ctx.fillRect(x+4, y+18, TILE-8, 2);
  }
  ctx.restore();
}

function drawMap(){
  const sx = Math.floor(camera.x / TILE);
  const sy = Math.floor(camera.y / TILE);
  const ex = Math.ceil((camera.x + VIEW_W) / TILE);
  const ey = Math.ceil((camera.y + VIEW_H) / TILE);
  for (let y=sy; y<ey; y++){
    for (let x=sx; x<ex; x++){
      if (x<0||y<0||x>=MAP_W||y>=MAP_H) continue;
      drawTile(x,y,map[y][x]);
    }
  }
  drawBridgeOverlays();
}

function drawHint(text, x, y){
  ctx.font = "14px system-ui";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  const w = ctx.measureText(text).width + 20;
  const h = 24;
  ctx.fillStyle = "rgba(0,0,0,.55)";
  ctx.fillRect(x - w/2, y - h, w, h);
  ctx.fillStyle = "#fff";
  ctx.fillText(text, x, y - 6);
}

function render(){
  ctx.clearRect(0,0,VIEW_W,VIEW_H);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  ctx.fillStyle="#0f1730";
  ctx.fillRect(camera.x, camera.y, VIEW_W, VIEW_H);

  drawMap();

  // village zone highlight
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  ctx.fillRect(village.x, village.y, village.w, village.h);
  ctx.strokeStyle = "rgba(255,255,255,0.15)";
  ctx.strokeRect(village.x, village.y, village.w, village.h);

  // trees
  for (const t of trees) drawPseudo("tree", t.x, t.y, t.w, t.h);

  // quest item
  if (!questItem.picked) drawPseudo("item", questItem.x, questItem.y, questItem.w, questItem.h);

  // quest npc
  drawPseudo("npc", npcQuest.x, npcQuest.y, npcQuest.w, npcQuest.h);

  // villagers
  for (const v of villagers) drawPseudo("villager", v.x, v.y, v.w, v.h);

  // merchants
  for (const m of merchants) drawPseudo("merchant", m.x, m.y, m.w, m.h);

  // golem
  drawPseudo("golem", golem.x, golem.y, golem.w, golem.h);

  // roaming enemies
  for (const e of roaming.enemies) if (e.alive) drawPseudo("enemy", e.x, e.y, e.w, e.h);

  // peaceful mobs
  for (const m of peaceful.mobs){
    if (!m.alive) continue;
    const type = peacefulTypes[m.typeId];

    ctx.fillStyle = "rgba(0,0,0,.25)";
    ctx.fillRect(m.x+2, m.y+3, m.w, m.h);

    ctx.fillStyle = type.color;
    ctx.fillRect(m.x, m.y, m.w, m.h);
  }

  // player
  drawPseudo("player", player.x, player.y, player.w, player.h);

  // hints
  if (State.mode==="overworld"){
    if (isNearLakeForFishing() && !player.mounted) drawHint("Action — рыбачить", player.x+player.w/2, player.y-8);

    else if (!questItem.picked && near(player, questItem, 12)) drawHint("Action — подобрать", questItem.x+questItem.w/2, questItem.y-8);
    else if (near(player, npcQuest, 12)) drawHint("Action — поговорить", npcQuest.x+npcQuest.w/2, npcQuest.y-8);
    else if (near(player, golem, 12)) drawHint("Action — поговорить", golem.x+golem.w/2, golem.y-8);
    else {
      // horse hint
      for (const m of peaceful.mobs){
        if (m.alive && m.typeId==="horse" && near(player, m, 14) && !player.mounted){
          drawHint("Action — оседлать", m.x+m.w/2, m.y-8);
          break;
        }
      }
      for (const v of villagers){
        if (near(player, v, 12)) { drawHint("Action — поговорить", v.x+v.w/2, v.y-8); break; }
      }
      for (const m of merchants){
        if (near(player, m, 12)) { drawHint("Action — магазин", m.x+m.w/2, m.y-8); break; }
      }
    }
  }

  ctx.restore();
}

/* =========================
   BATTLE SYSTEM (turn-based)
   ========================= */
function makeMob(id){
  const m = RPG.mobs[id];
  return {
    kind:"mob", id:m.id, name:m.name, level:m.level,
    stats:{...m.stats},
    hp:m.stats.hpMax, mp:0,
    drops:m.drops,
    exp: 8 + m.level*6,
    gold: 5 + m.level*5
  };
}

function startBattle(enemy, isBoss){
  State.mode = "battle";
  State.battle.open = true;
  State.battle.enemy = enemy;
  State.battle.buffs = { guardTurns: 0 };
  State.battle.isBoss = !!isBoss;
  battleEl.classList.remove("hidden");
  bSubEl.classList.add("hidden");
  bSubEl.innerHTML = "";
  bLogEl.innerHTML = "";
  logBattle(`Враг: ${enemy.name} (Lv.${enemy.level})`);
  updateBattleUI();
}

function endBattle(victory, escaped=false){
  battleEl.classList.add("hidden");
  State.battle.open = false;

  if (!victory){
    player.hp = Math.max(1, Math.floor(player.stats.hpMax*0.4));
    openDialog("Система", ["Ты проиграл(а)… Очнулся(лась) с частью сил."], null);
    State.mode = "overworld";
    updateHud();
    return;
  }

  if (!escaped){
    const e = State.battle.enemy;
    player.exp += e.exp;
    player.gold += e.gold;

    if (e.drops){
      for (const d of e.drops){
        if (!chance(d.ch)) continue;
        if (d.gold) player.gold += irnd(d.gold[0], d.gold[1]);
        else if (d.id) addToInventory(d.id, 1);
      }
    }
    tryLevelUp();
    computeStats();
    updateHud();
    renderInventory();
    openDialog("Система", [`Победа! +${e.exp} EXP, +${e.gold}💰`], null);
  } else {
    openDialog("Система", ["Ты сбежал(а)."], null);
  }

  State.mode = "overworld";
}

function updateBattleUI(){
  const e = State.battle.enemy;
  bEnemyNameEl.textContent = e.name;
  bEnemyLvlEl.textContent = e.level;
  bEnemyHpEl.textContent = e.hp;
  bEnemyHpMaxEl.textContent = e.stats.hpMax;
  updateHud();
}

function logBattle(text){
  const p = document.createElement("div");
  p.textContent = text;
  bLogEl.appendChild(p);
  bLogEl.scrollTop = bLogEl.scrollHeight;
}

function calcPhysicalDamage(att, def){
  const raw = att * rnd(0.85, 1.15) - def * 0.55;
  return Math.max(1, Math.floor(raw));
}
function calcMagicDamage(mag, res){
  const raw = mag * rnd(0.9, 1.2) - res * 0.45;
  return Math.max(1, Math.floor(raw));
}

function playerTurnAttack(){
  const e = State.battle.enemy;
  let dmg = calcPhysicalDamage(player.stats.atk, e.stats.def);
  if (chance(player.stats.crit / 100)){
    dmg = Math.floor(dmg * 1.6);
    logBattle("Критический удар!");
  }
  e.hp = Math.max(0, e.hp - dmg);
  logBattle(`${player.name} атакует → ${dmg} урона.`);
  updateBattleUI();

  if (e.hp <= 0) return endBattle(true);
  enemyTurn();
}

function playerUseSkill(id){
  const sk = RPG.skills[id];
  const e = State.battle.enemy;

  if (player.mp < sk.cost.mp){ logBattle("Недостаточно MP."); return; }
  player.mp -= sk.cost.mp;

  if (sk.kind === "attack"){
    let dmg = Math.floor(calcPhysicalDamage(player.stats.atk, e.stats.def) * sk.power);
    if (chance(player.stats.crit / 100)) { dmg = Math.floor(dmg * 1.6); logBattle("Крит!"); }
    e.hp = Math.max(0, e.hp - dmg);
    logBattle(`${sk.name} → ${dmg} урона.`);
  }

  if (sk.kind === "magic"){
    let dmg = Math.floor(calcMagicDamage(player.stats.mag, e.stats.res) * sk.power);
    e.hp = Math.max(0, e.hp - dmg);
    logBattle(`${sk.name} → ${dmg} маг.урона.`);
    if (id === "firebolt" && chance(0.25)){
      const burn = Math.max(3, Math.floor(player.stats.mag * 0.35));
      e.hp = Math.max(0, e.hp - burn);
      logBattle(`Ожог! +${burn} урона.`);
    }
  }

  if (sk.kind === "heal"){
    const before = player.hp;
    player.hp = clamp(player.hp + sk.effect.heal, 0, player.stats.hpMax);
    logBattle(`${sk.name}: HP ${before} → ${player.hp}`);
  }

  if (sk.kind === "buff"){
    State.battle.buffs.guardTurns = sk.buff.turns;
    logBattle(`${sk.name}: защита на ${sk.buff.turns} хода.`);
  }

  updateBattleUI();
  if (e.hp <= 0) return endBattle(true);
  enemyTurn();
}

function playerUseItemInBattle(id){
  const it = RPG.items[id];
  if (!it) return;
  if (!hasItem(id)){ logBattle("Нет предмета."); return; }

  if (it.effect?.heal){
    const before = player.hp;
    player.hp = clamp(player.hp + it.effect.heal, 0, player.stats.hpMax);
    removeFromInventory(id, 1);
    logBattle(`${it.name}: HP ${before} → ${player.hp}`);
  } else if (it.effect?.mana){
    const before = player.mp;
    player.mp = clamp(player.mp + it.effect.mana, 0, player.stats.mpMax);
    removeFromInventory(id, 1);
    logBattle(`${it.name}: MP ${before} → ${player.mp}`);
  } else if (it.effect?.dmg){
    const e = State.battle.enemy;
    e.hp = Math.max(0, e.hp - it.effect.dmg);
    removeFromInventory(id, 1);
    logBattle(`${it.name}: враг получает ${it.effect.dmg} урона.`);
  }

  renderInventory();
  updateBattleUI();
  if (State.battle.enemy.hp <= 0) return endBattle(true);
  enemyTurn();
}

function enemyTurn(){
  const e = State.battle.enemy;
  let dmg = calcPhysicalDamage(e.stats.atk, player.stats.def);

  if (State.battle.buffs.guardTurns > 0){
    dmg = Math.max(1, Math.floor(dmg * 0.65));
    State.battle.buffs.guardTurns -= 1;
    logBattle("Защита снижает урон.");
  }

  if (chance(player.stats.eva / 100)){
    logBattle(`${player.name} уклонился(лась)!`);
    updateBattleUI();
    return;
  }

  player.hp = Math.max(0, player.hp - dmg);
  logBattle(`${e.name} атакует → ${dmg} урона.`);
  updateBattleUI();

  if (player.hp <= 0) endBattle(false);
}

/* battle buttons */
btnAtk.onclick = () => { if (State.mode==="battle"){ bSubEl.classList.add("hidden"); playerTurnAttack(); } };
btnSkills.onclick = () => {
  if (State.mode !== "battle") return;
  bSubEl.classList.remove("hidden");
  bSubEl.innerHTML = "<strong>Выбери навык</strong><br>";
  for (const id of player.skillsKnown){
    const sk = RPG.skills[id];
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `<div><strong>${sk.name}</strong><br><small>${sk.desc}</small></div><div><small>MP ${sk.cost.mp}</small></div>`;
    row.onclick = () => { bSubEl.classList.add("hidden"); playerUseSkill(id); };
    bSubEl.appendChild(row);
  }
};
btnItems.onclick = () => {
  if (State.mode !== "battle") return;
  bSubEl.classList.remove("hidden");
  bSubEl.innerHTML = "<strong>Предметы</strong><br>";
  const cons = inventory.slots.filter(s => s && (RPG.items[s.id]?.type === "consumable"));
  if (cons.length === 0){ bSubEl.appendChild(Object.assign(document.createElement("div"),{textContent:"Нет предметов."})); return; }
  for (const s of cons){
    const it = RPG.items[s.id];
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `<div><strong>${it.name}</strong><br><small>x${s.qty}</small></div><div><small>Use</small></div>`;
    row.onclick = () => { bSubEl.classList.add("hidden"); playerUseItemInBattle(s.id); };
    bSubEl.appendChild(row);
  }
};
btnRun.onclick = () => {
  if (State.mode !== "battle") return;
  if (chance(0.55)) endBattle(true, true);
  else { logBattle("Побег не удался!"); enemyTurn(); }
};

/* =========================
   LEVEL UP
   ========================= */
function tryLevelUp(){
  while (player.exp >= player.expToNext){
    player.exp -= player.expToNext;
    player.level += 1;
    player.expToNext = Math.floor(player.expToNext * 1.25 + 8);

    player.stats.hpMax += 12;
    player.stats.mpMax += 4;
    player.stats.atk += 2;
    player.stats.def += 2;
    player.stats.mag += 1;
    player.stats.res += 1;
    player.hp = player.stats.hpMax;
    player.mp = player.stats.mpMax;

    if (player.level === 3 && !player.skillsKnown.includes("firebolt")) player.skillsKnown.push("firebolt");
    if (player.level === 4 && !player.skillsKnown.includes("heal")) player.skillsKnown.push("heal");

    openDialog("Система", [`Level Up! Теперь Lv.${player.level}`], null);
  }
}

/* =========================
   SAVE / LOAD
   ========================= */
function saveGame(){
  const data = {
    player: {
      x: player.x, y: player.y,
      name: player.name,
      level: player.level, exp: player.exp, expToNext: player.expToNext, gold: player.gold,
      stats: player.stats, hp: player.hp, mp: player.mp,
      equipment: player.equipment,
      skillsKnown: player.skillsKnown,
      mounted: player.mounted
    },
    inventory,
    quest: { state: npcQuest.questState, itemPicked: questItem.picked },
    golem: { x: golem.x, y: golem.y, patrolIdx: golem.patrolIdx }
  };
  localStorage.setItem("rpg_save1", JSON.stringify(data));
  openDialog("Система", ["Сохранено."], null);
}
function loadGame(){
  const raw = localStorage.getItem("rpg_save1");
  if (!raw){ openDialog("Система", ["Сохранение не найдено."], null); return; }
  const data = JSON.parse(raw);

  player.x = data.player.x; player.y = data.player.y;
  player.name = data.player.name;
  player.level = data.player.level;
  player.exp = data.player.exp;
  player.expToNext = data.player.expToNext;
  player.gold = data.player.gold;
  player.stats = data.player.stats;
  player.hp = data.player.hp;
  player.mp = data.player.mp;
  player.equipment = data.player.equipment;
  player.skillsKnown = data.player.skillsKnown;
  player.mounted = !!data.player.mounted;

  inventory.size = data.inventory.size;
  inventory.slots = data.inventory.slots;

  npcQuest.questState = data.quest.state;
  questItem.picked = data.quest.itemPicked;

  golem.x = data.golem.x;
  golem.y = data.golem.y;
  golem.patrolIdx = data.golem.patrolIdx;

  // if mounted, unmount any previous horse state safely
  for (const m of peaceful.mobs) m.mounted = false;
  player.mounted = false;

  computeStats();
  updateHud();
  renderInventory(); renderEquip(); renderSkills();
  openDialog("Система", ["Загружено."], null);
}

/* =========================
   INPUT (keyboard + mobile buttons)
   ========================= */
const keys = new Set();
let sprintHeldMobile = false;

function doAction(){
  if (State.mode === "dialog"){ nextDialog(); return; }
  if (State.mode === "panel"){ return; }
  if (State.mode === "battle"){ return; }
  if (State.mode === "overworld"){ interactOverworld(); return; }
}

mAction?.addEventListener("click", doAction);
mInv?.addEventListener("click", () => { if (State.mode!=="battle") openPanel("inv"); });
mEquip?.addEventListener("click", () => { if (State.mode!=="battle") openPanel("equip"); });
mSkills?.addEventListener("click", () => { if (State.mode!=="battle") openPanel("skills"); });

mSprint?.addEventListener("touchstart", (e) => { e.preventDefault(); sprintHeldMobile = true; }, {passive:false});
mSprint?.addEventListener("touchend",   (e) => { e.preventDefault(); sprintHeldMobile = false; }, {passive:false});
mSprint?.addEventListener("touchcancel",(e) => { e.preventDefault(); sprintHeldMobile = false; }, {passive:false});
mSprint?.addEventListener("mousedown", () => sprintHeldMobile = true);
mSprint?.addEventListener("mouseup",   () => sprintHeldMobile = false);
mSprint?.addEventListener("mouseleave",() => sprintHeldMobile = false);

window.addEventListener("keydown", (e) => {
  if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key)) e.preventDefault();
  const k = e.key.toLowerCase();

  if (e.key === "Escape"){
    if (State.mode === "dialog") { closeDialog(); return; }
    if (State.mode === "panel") { closePanel(); return; }
    if (State.mode === "battle") { bSubEl.classList.add("hidden"); return; }
  }

  if (k === "s" && State.mode !== "battle"){ saveGame(); return; }
  if (k === "l" && State.mode !== "battle"){ loadGame(); return; }

  if (k === "i" && State.mode !== "battle"){ openPanel("inv"); return; }
  if (k === "f" && State.mode !== "battle"){ openPanel("equip"); return; }
  if (k === "k" && State.mode !== "battle"){ openPanel("skills"); return; }

  if (e.key === "Enter"){ doAction(); return; }

  keys.add(k);
});

window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

/* =========================
   JOYSTICK (touch)
   ========================= */
function setKnob(dx, dy){
  const maxR = 50;
  const len = Math.hypot(dx, dy);
  const nx = len > 0 ? dx / len : 0;
  const ny = len > 0 ? dy / len : 0;
  const cl = Math.min(maxR, len);
  knobEl.style.transform = `translate(${nx*cl}px, ${ny*cl}px)`;
  joy.mag = Math.min(1, len / maxR);
  joy.dx = (len < joy.dead*maxR) ? 0 : nx;
  joy.dy = (len < joy.dead*maxR) ? 0 : ny;
}

function touchPos(e){
  const t = (e.touches && e.touches[0]) ? e.touches[0] : (e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0] : e;
  return { x: t.clientX, y: t.clientY };
}

function onStickStart(e){
  e.preventDefault();
  joy.active = true;
  const r = stickEl.getBoundingClientRect();
  joy.baseX = r.left + r.width/2;
  joy.baseY = r.top + r.height/2;
  const p = touchPos(e);
  setKnob(p.x - joy.baseX, p.y - joy.baseY);
}
function onStickMove(e){
  if (!joy.active) return;
  e.preventDefault();
  const p = touchPos(e);
  setKnob(p.x - joy.baseX, p.y - joy.baseY);
}
function onStickEnd(e){
  if (!joy.active) return;
  e.preventDefault();
  joy.active = false;
  knobEl.style.transform = `translate(0px, 0px)`;
  joy.dx = 0; joy.dy = 0; joy.mag = 0;
}

stickEl?.addEventListener("touchstart", onStickStart, { passive:false });
stickEl?.addEventListener("touchmove", onStickMove, { passive:false });
stickEl?.addEventListener("touchend", onStickEnd, { passive:false });
stickEl?.addEventListener("touchcancel", onStickEnd, { passive:false });

/* =========================
   SPRINT SYSTEM (only mounted)
   ========================= */
const Sprint = {
  stamina: 1.0,        // 0..1
  drainPerSec: 0.55,   // while sprinting
  regenPerSec: 0.28,   // while not sprinting
  speedBonus: 140,     // add to speed while sprinting (on horse)
};

/* =========================
   LOOP
   ========================= */
let last = performance.now();
function loop(now){
  const dt = (now - last)/1000;
  last = now;

  // fishing cooldown
  State.fishing.cooldown = Math.max(0, State.fishing.cooldown - dt);

  if (State.mode === "overworld"){
    let vx=0, vy=0;
    const up = keys.has("w")||keys.has("arrowup");
    const down = keys.has("s")||keys.has("arrowdown");
    const left = keys.has("a")||keys.has("arrowleft");
    const right = keys.has("d")||keys.has("arrowright");

    if (up) vy -= 1;
    if (down) vy += 1;
    if (left) vx -= 1;
    if (right) vx += 1;

    // joystick
    vx += joy.dx;
    vy += joy.dy;

    // normalize
    if (vx!==0 && vy!==0){ const inv = 1/Math.sqrt(2); vx*=inv; vy*=inv; }

    // Sprint request:
    // - desktop Shift
    // - mobile Sprint button held
    // - or joystick pushed hard to edge (mag > 0.92)
    const sprintWanted = (keys.has("shift") || sprintHeldMobile || joy.mag > 0.92);

    // mounted speed logic
    let speed = player.stats.spd;

    if (player.mounted){
      // base horse bonus
      speed = player.stats.spd + 90;

      // sprint modifies if stamina available and moving
      const moving = (vx!==0 || vy!==0);
      const canSprint = Sprint.stamina > 0.05 && moving;
      const sprinting = sprintWanted && canSprint;

      if (sprinting){
        speed += Sprint.speedBonus;
        Sprint.stamina = Math.max(0, Sprint.stamina - Sprint.drainPerSec * dt);
      } else {
        Sprint.stamina = Math.min(1, Sprint.stamina + Sprint.regenPerSec * dt);
      }
    } else {
      // regen stamina slowly even if not mounted (optional)
      Sprint.stamina = Math.min(1, Sprint.stamina + (Sprint.regenPerSec*0.6) * dt);
    }

    const dx = vx * speed * dt;
    const dy = vy * speed * dt;

    if (dx||dy){
      moveWithCollisions(dx, dy);
      const worldW=MAP_W*TILE, worldH=MAP_H*TILE;
      player.x = clamp(player.x, TILE, worldW - TILE - player.w);
      player.y = clamp(player.y, TILE, worldH - TILE - player.h);
    }

    maintainEnemies(dt);
    updateEnemies(dt);

    maintainPeaceful(dt);
    updatePeaceful(dt);

    updateGolem(dt);
  }

  updateCamera();
  updateHud();
  render();

  requestAnimationFrame(loop);
}

/* =========================
   INIT
   ========================= */
renderInventory();
renderEquip();
renderSkills();
updateHud();
updateCamera();
requestAnimationFrame(loop);
