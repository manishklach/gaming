(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const hud = document.getElementById("hud");
  const overlay = document.getElementById("overlay");

  const BASE_W = canvas.width;
  const BASE_H = canvas.height;
  const W = BASE_W;
  const H = BASE_H;
  const FOV = Math.PI / 3;
  const MAX_DIST = 20;
  const MOVE_SPEED = 2.8;
  const TURN_SPEED = 2.4;
  const MOUSE_SENS = 0.0023;
  const FIXED_DT = 1 / 60;
  const VIEW_W = 320;
  const VIEW_H = 200;
  const TEX = 64;

  const searchParams = new URLSearchParams(window.location.search);
  const requestedStartLevelRaw = parseInt(searchParams.get("level") || "1", 10) || 1;
  const debugStartX = searchParams.has("x") ? parseFloat(searchParams.get("x")) : null;
  const debugStartY = searchParams.has("y") ? parseFloat(searchParams.get("y")) : null;
  const debugStartAngle = searchParams.has("angle") ? parseFloat(searchParams.get("angle")) : null;
  const debugStartKeys = searchParams.has("keys") ? Math.max(0, parseInt(searchParams.get("keys"), 10) || 0) : null;
  const debugAutoStart = searchParams.get("autostart") === "1";

  const viewCanvas = document.createElement("canvas");
  viewCanvas.width = VIEW_W;
  viewCanvas.height = VIEW_H;
  const vctx = viewCanvas.getContext("2d");
  function resizeDisplay() {
    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    canvas.width = Math.round(BASE_W * dpr);
    canvas.height = Math.round(BASE_H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
  }
  resizeDisplay();
  vctx.imageSmoothingEnabled = false;

  const frameImg = vctx.createImageData(VIEW_W, VIEW_H);
  const frameData = frameImg.data;

  const keys = new Set();
  const mouse = { down: false };

  const WEAPONS = {
    pistol: {
      name: "Pistol", damage: 22, pellets: 1, spread: 0.01, fireRate: 0.32, range: 12, ammoCost: 1, reloadTime: 0.75, clipSize: 12,
      alt: { name: "Fan Burst", damage: 18, pellets: 3, spread: 0.08, fireRate: 0.68, range: 11, ammoCost: 3, soundFreq: 260, shake: 4 }
    },
    shotgun: {
      name: "Shotgun", damage: 11, pellets: 7, spread: 0.12, fireRate: 0.75, range: 9, ammoCost: 2, reloadTime: 1.0, clipSize: 8,
      alt: { name: "Slug", damage: 58, pellets: 1, spread: 0.01, fireRate: 1.1, range: 13, ammoCost: 3, soundFreq: 120, shake: 7 }
    },
    chaingun: {
      name: "Chaingun", damage: 9, pellets: 1, spread: 0.03, fireRate: 0.1, range: 11, ammoCost: 1, reloadTime: 0.9, clipSize: 24,
      alt: { name: "Burst", damage: 8, pellets: 4, spread: 0.05, fireRate: 0.42, range: 11, ammoCost: 4, soundFreq: 280, shake: 5 }
    }
  };

  const ENEMY_TYPES = {
    g: { hp: 42, speed: 1.3, damage: 8, attackRate: 1.0, score: 120, color: "#d94b4b" },
    h: { hp: 84, speed: 1.0, damage: 12, attackRate: 1.3, score: 220, color: "#c9782a" },
    b: { hp: 360, speed: 0.8, damage: 18, attackRate: 0.7, score: 1200, color: "#ab53ff" }
  };

  const LEVEL_SPECS = [
    {
      player: [2, 2], exit: [21, 13],
      walls: [[6, 1, 6, 8], [6, 8, 14, 8], [14, 4, 14, 12], [9, 3, 12, 3]],
      enemies: [["g", 18, 4], ["g", 17, 10]],
      pickups: [["a", 10, 11], ["m", 4, 12]]
    },
    {
      player: [2, 2], exit: [21, 2],
      walls: [[8, 1, 8, 6], [8, 9, 8, 14], [8, 7, 15, 7], [15, 3, 15, 12]],
      doors: [[15, 7]],
      enemies: [["g", 18, 4], ["g", 18, 11], ["h", 11, 12]],
      pickups: [["K", 4, 12], ["a", 11, 3], ["m", 19, 13]]
    },
    {
      player: [2, 13], exit: [21, 2],
      walls: [[5, 4, 18, 4], [5, 11, 9, 11], [13, 11, 18, 11], [5, 4, 5, 11], [18, 4, 18, 11], [11, 4, 11, 8]],
      enemies: [["g", 8, 7], ["h", 15, 7]],
      pickups: [["a", 3, 7], ["m", 20, 7], ["m", 11, 13]]
    },
    {
      player: [2, 2], exit: [21, 13],
      walls: [[4, 5, 19, 5], [4, 10, 19, 10], [10, 1, 10, 5], [13, 10, 13, 14]],
      enemies: [["g", 7, 8], ["h", 17, 8]],
      pickups: [["s", 11, 8], ["m", 4, 13], ["a", 19, 2]]
    },
    {
      player: [2, 7], exit: [21, 7],
      walls: [[7, 1, 7, 5], [7, 9, 7, 14], [16, 1, 16, 5], [16, 9, 16, 14], [10, 7, 13, 7]],
      enemies: [["g", 10, 3], ["h", 13, 12], ["g", 20, 7]],
      pickups: [["K", 12, 12], ["a", 4, 3], ["m", 4, 12]]
    },
    {
      player: [2, 2], exit: [21, 13],
      walls: [[5, 3, 18, 3], [5, 12, 10, 12], [13, 12, 18, 12], [5, 3, 5, 12], [18, 3, 18, 12], [11, 6, 11, 9]],
      enemies: [["g", 8, 8], ["h", 15, 8], ["h", 11, 10]],
      pickups: [["a", 20, 3], ["c", 11, 2], ["m", 20, 13], ["m", 11, 13]]
    },
    {
      player: [2, 13], exit: [21, 2],
      walls: [[4, 4, 19, 4], [4, 11, 19, 11], [8, 4, 8, 11], [15, 4, 15, 11]],
      enemies: [["h", 6, 7], ["h", 17, 7], ["g", 11, 2], ["g", 11, 13]],
      pickups: [["a", 11, 7], ["m", 3, 2], ["c", 20, 13]]
    },
    {
      player: [2, 2], exit: [21, 13],
      walls: [[6, 1, 6, 6], [6, 9, 6, 14], [17, 1, 17, 6], [17, 9, 17, 14], [9, 7, 14, 7]],
      doors: [[12, 7]],
      enemies: [["h", 10, 4], ["g", 13, 10], ["h", 20, 8]],
      pickups: [["K", 3, 12], ["a", 12, 2], ["m", 12, 12], ["c", 20, 3]]
    },
    {
      player: [2, 7], exit: [21, 7],
      walls: [[4, 3, 19, 3], [4, 11, 19, 11], [4, 3, 4, 11], [19, 3, 19, 11], [9, 5, 14, 5], [9, 9, 14, 9]],
      enemies: [["h", 7, 7], ["h", 16, 7], ["g", 11, 2], ["g", 11, 12], ["h", 21, 3]],
      pickups: [["a", 11, 7], ["m", 3, 13], ["c", 20, 13], ["K", 20, 2]]
    },
    {
      player: [2, 13], exit: [21, 2],
      walls: [[5, 2, 18, 2], [5, 13, 18, 13], [5, 2, 5, 13], [18, 2, 18, 13], [9, 6, 14, 6], [9, 9, 14, 9]],
      doors: [[11, 6], [12, 9]],
      enemies: [["h", 8, 4], ["h", 15, 4], ["b", 12, 11], ["g", 10, 8], ["g", 14, 8]],
      pickups: [["K", 3, 2], ["a", 20, 13], ["m", 3, 13], ["c", 20, 2]]
    },
    {
      player: [2, 2], exit: [21, 13],
      walls: [[6, 1, 6, 5], [6, 9, 6, 14], [17, 1, 17, 5], [17, 9, 17, 14], [9, 7, 14, 7], [11, 4, 11, 10], [13, 4, 13, 10]],
      enemies: [["h", 9, 3], ["h", 14, 11], ["g", 20, 4], ["g", 20, 10], ["g", 11, 12]],
      pickups: [["a", 3, 12], ["m", 4, 3], ["m", 19, 13], ["s", 20, 2]]
    },
    {
      player: [2, 7], exit: [21, 7],
      walls: [[4, 3, 19, 3], [4, 11, 19, 11], [4, 3, 4, 11], [19, 3, 19, 11], [8, 3, 8, 7], [15, 7, 15, 11], [11, 5, 12, 9]],
      enemies: [["h", 6, 7], ["h", 17, 7], ["g", 10, 2], ["g", 13, 12], ["g", 21, 4], ["g", 21, 10]],
      pickups: [["a", 11, 7], ["m", 3, 13], ["m", 20, 2], ["c", 20, 13]]
    },
    {
      player: [2, 13], exit: [21, 2],
      walls: [[5, 2, 18, 2], [5, 13, 18, 13], [5, 2, 5, 13], [18, 2, 18, 13], [9, 5, 14, 5], [9, 10, 14, 10], [11, 5, 11, 10], [14, 5, 14, 10]],
      enemies: [["b", 12, 7], ["h", 8, 8], ["h", 16, 8], ["g", 9, 3], ["g", 15, 12]],
      pickups: [["a", 3, 2], ["m", 3, 13], ["m", 20, 13], ["c", 20, 2]]
    },
    {
      player: [2, 2], exit: [21, 13],
      walls: [[5, 4, 18, 4], [5, 11, 18, 11], [5, 4, 5, 11], [18, 4, 18, 11], [8, 6, 15, 6], [8, 9, 15, 9], [11, 1, 11, 4], [12, 11, 12, 14]],
      enemies: [["h", 7, 8], ["h", 16, 7], ["h", 11, 2], ["g", 3, 12], ["g", 20, 4], ["g", 20, 10]],
      pickups: [["a", 10, 8], ["m", 4, 13], ["m", 19, 2], ["s", 20, 13]]
    },
    {
      player: [2, 7], exit: [21, 7],
      walls: [[6, 1, 6, 6], [6, 9, 6, 14], [17, 1, 17, 6], [17, 9, 17, 14], [9, 3, 14, 3], [9, 12, 14, 12], [11, 6, 11, 9], [14, 6, 14, 9]],
      enemies: [["b", 11, 4], ["h", 14, 10], ["h", 20, 7], ["g", 9, 13], ["g", 20, 3], ["g", 20, 11]],
      pickups: [["a", 3, 3], ["m", 3, 12], ["m", 20, 13], ["c", 12, 7]]
    },
    {
      player: [2, 13], exit: [21, 2],
      walls: [[4, 4, 19, 4], [4, 11, 19, 11], [4, 4, 4, 11], [19, 4, 19, 11], [8, 4, 8, 8], [15, 7, 15, 11], [11, 6, 12, 9]],
      enemies: [["h", 6, 7], ["h", 17, 7], ["h", 11, 2], ["h", 11, 13], ["g", 20, 5], ["g", 20, 9]],
      pickups: [["a", 11, 7], ["m", 3, 2], ["m", 20, 13], ["s", 20, 2], ["c", 3, 13]]
    },
    {
      player: [2, 2], exit: [21, 13],
      walls: [[5, 2, 18, 2], [5, 13, 18, 13], [5, 2, 5, 13], [18, 2, 18, 13], [9, 5, 14, 5], [9, 10, 14, 10], [9, 5, 9, 10], [14, 5, 14, 10]],
      enemies: [["b", 11, 7], ["b", 13, 7], ["h", 7, 7], ["h", 16, 7], ["g", 3, 12], ["g", 20, 3]],
      pickups: [["a", 3, 3], ["m", 3, 13], ["m", 20, 13], ["c", 20, 2]]
    },
    {
      player: [2, 7], exit: [21, 7],
      walls: [[4, 3, 19, 3], [4, 11, 19, 11], [4, 3, 4, 11], [19, 3, 19, 11], [8, 3, 8, 6], [8, 8, 8, 11], [15, 3, 15, 6], [15, 8, 15, 11], [10, 7, 13, 7]],
      enemies: [["b", 11, 4], ["b", 12, 10], ["h", 6, 7], ["h", 17, 7], ["g", 20, 4], ["g", 20, 10], ["g", 11, 13]],
      pickups: [["a", 3, 7], ["m", 3, 12], ["m", 20, 2], ["s", 11, 2], ["c", 20, 13]]
    },
    {
      player: [2, 13], exit: [21, 2],
      walls: [[5, 2, 18, 2], [5, 13, 18, 13], [5, 2, 5, 13], [18, 2, 18, 13], [8, 4, 15, 4], [8, 11, 15, 11], [8, 4, 8, 11], [15, 4, 15, 11], [11, 6, 12, 9]],
      enemies: [["b", 10, 5], ["b", 13, 10], ["h", 7, 7], ["h", 16, 7], ["h", 11, 2], ["h", 11, 13], ["g", 20, 7]],
      pickups: [["a", 3, 2], ["m", 3, 13], ["m", 20, 13], ["s", 20, 2], ["c", 11, 7]]
    },
    {
      player: [2, 7], exit: [21, 7],
      walls: [[4, 2, 19, 2], [4, 13, 19, 13], [4, 2, 4, 13], [19, 2, 19, 13], [8, 4, 15, 4], [8, 11, 15, 11], [8, 4, 8, 11], [15, 4, 15, 11], [11, 6, 12, 9]],
      enemies: [["b", 9, 5], ["b", 14, 10], ["b", 12, 7], ["h", 6, 7], ["h", 17, 7], ["h", 11, 2], ["h", 11, 13], ["g", 20, 4], ["g", 20, 10]],
      pickups: [["a", 3, 7], ["m", 3, 3], ["m", 3, 12], ["m", 20, 2], ["m", 20, 13], ["s", 10, 7], ["c", 14, 7]]
    }
  ];

  function buildLevel(spec) {
    const width = 24;
    const height = 16;
    const grid = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => (x === 0 || y === 0 || x === width - 1 || y === height - 1 ? "#" : ".")));
    const drawLine = (x1, y1, x2, y2, value) => {
      const dx = Math.sign(x2 - x1);
      const dy = Math.sign(y2 - y1);
      let x = x1;
      let y = y1;
      while (true) {
        grid[y][x] = value;
        if (x === x2 && y === y2) break;
        x += dx;
        y += dy;
      }
    };

    for (const wall of spec.walls || []) drawLine(wall[0], wall[1], wall[2], wall[3], "#");
    for (const door of spec.doors || []) grid[door[1]][door[0]] = "D";
    for (const [kind, x, y] of spec.enemies || []) grid[y][x] = kind;
    for (const [kind, x, y] of spec.pickups || []) grid[y][x] = kind;
    grid[spec.player[1]][spec.player[0]] = "P";
    grid[spec.exit[1]][spec.exit[0]] = "E";
    return grid.map((row) => row.join(""));
  }

  const LEVELS = LEVEL_SPECS.map(buildLevel);
  const TOTAL_LEVELS = LEVELS.length;
  const requestedStartLevel = Math.max(1, Math.min(TOTAL_LEVELS, requestedStartLevelRaw));

  function mkTexStone() {
    const t = new Uint8Array(TEX * TEX * 3);
    for (let y = 0; y < TEX; y++) {
      for (let x = 0; x < TEX; x++) {
        const i = (y * TEX + x) * 3;
        const brick = ((Math.floor(x / 16) + Math.floor(y / 8)) % 2) * 12;
        const mortar = y % 8 === 0 || x % 16 === 0 ? -34 : 0;
        const vent = (x > 26 && x < 38 && y > 18 && y < 28) || (x > 8 && x < 18 && y > 42 && y < 50) ? 18 : 0;
        const grime = Math.sin(x * 0.35) * 6 + Math.cos(y * 0.28) * 4;
        const noise = Math.floor(Math.random() * 16) - 8;
        const base = 114 + brick + mortar + vent + grime + noise;
        t[i] = Math.max(52, base);
        t[i + 1] = Math.max(62, base + 16);
        t[i + 2] = Math.max(78, base + 30);
      }
    }
    return t;
  }

  function mkTexDoor() {
    const t = new Uint8Array(TEX * TEX * 3);
    for (let y = 0; y < TEX; y++) {
      for (let x = 0; x < TEX; x++) {
        const i = (y * TEX + x) * 3;
        const bars = (x % 8 < 2 || y % 8 < 2) ? 24 : 0;
        const panel = (x > 20 && x < 44 && y > 12 && y < 52) ? 18 : 0;
        const base = 152 + bars + panel + (Math.random() * 10 - 5);
        t[i] = base;
        t[i + 1] = 72 + panel;
        t[i + 2] = 58;
      }
    }
    return t;
  }

  const TEX_STONE = mkTexStone();
  const TEX_DOOR = mkTexDoor();

  const state = {
    level: 1,
    running: true,
    paused: false,
    win: false,
    map: [],
    mapW: 0,
    mapH: 0,
    enemies: [],
    projectiles: [],
    pickups: [],
    player: null,
    score: 0,
    startedAt: performance.now() / 1000,
    showMinimap: true,
    now: performance.now() / 1000,
    overlayUntil: 0,
    started: false,
    briefingTag: "WELCOME TO MINI DOOM",
    briefingTitle: "LEVEL 1",
    briefingHint: "Press Enter or click to deploy.",
    effects: [],
    corpses: [],
    combo: 0,
    comboUntil: 0,
    lastHitAt: -10,
    lastShotAt: -10,
    lastShotResult: "",
    shake: 0,
    audioCtx: null,
    audioReady: false
  };

  function setOverlay(message, duration = 1.2) {
    overlay.textContent = message;
    state.overlayUntil = duration > 0 ? state.now + duration : Infinity;
  }

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function parseLevel(level) {
    const src = LEVELS[level - 1];
    const map = [];
    const enemies = [];
    const pickups = [];
    let player = null;

    for (let y = 0; y < src.length; y++) {
      const row = src[y].split("");
      for (let x = 0; x < row.length; x++) {
        const c = row[x];
        if (c === "P") {
          player = {
            x: x + 0.5,
            y: y + 0.5,
            angle: -Math.PI / 2,
            health: Math.min(100, (state.player?.health ?? 100) + 10),
            ammoReserve: Math.min(320, (state.player?.ammoReserve ?? 72) + 24),
            weapon: state.player?.weapon ?? "pistol",
            unlocked: state.player?.unlocked ?? { pistol: true, shotgun: false, chaingun: false },
            clips: state.player?.clips ?? { pistol: WEAPONS.pistol.clipSize, shotgun: WEAPONS.shotgun.clipSize, chaingun: WEAPONS.chaingun.clipSize },
            clip: 0,
            keys: 0,
            fireAt: 0,
            reloadAt: 0,
            pendingReload: false,
            hurtAt: 0,
            weaponHeat: 0,
            barrelSpin: 0
          };
          player.clip = player.clips[player.weapon] ?? WEAPONS[player.weapon].clipSize;
          row[x] = ".";
        }
        if (ENEMY_TYPES[c]) {
          const t = ENEMY_TYPES[c];
          enemies.push({
            x: x + 0.5,
            y: y + 0.5,
            type: c,
            hp: t.hp,
            maxHp: t.hp,
            speed: t.speed,
            damage: t.damage,
            attackRate: t.attackRate,
            score: t.score,
            nextAttack: 0,
            chargeUntil: 0,
            pendingShot: null,
            hurtAt: 0,
            animOffset: Math.random() * Math.PI * 2
          });
          row[x] = ".";
        }
        if (c === "a" || c === "m" || c === "s" || c === "c" || c === "K") {
          pickups.push({ x: x + 0.5, y: y + 0.5, kind: c });
          row[x] = ".";
        }
      }
      map.push(row);
    }
    return { map, enemies, pickups, player };
  }

  function loadLevel(level, resetRun = false) {
    if (resetRun) {
      state.score = 0;
      state.startedAt = performance.now() / 1000;
    }
    const parsed = parseLevel(level);
    state.level = level;
    state.map = parsed.map;
    state.mapH = parsed.map.length;
    state.mapW = parsed.map[0].length;
    state.enemies = parsed.enemies;
    state.projectiles = [];
    state.effects = [];
    state.corpses = [];
    state.pickups = parsed.pickups;
    state.player = parsed.player;
    if (debugStartX !== null && debugStartY !== null) {
      state.player.x = debugStartX;
      state.player.y = debugStartY;
    }
    if (debugStartAngle !== null) state.player.angle = debugStartAngle;
    if (debugStartKeys !== null) state.player.keys = debugStartKeys;
    state.running = true;
    state.win = false;
    state.paused = false;
    state.combo = 0;
    state.comboUntil = 0;
    state.shake = 0;
    state.lastHitAt = -10;
    state.lastShotAt = -10;
    state.lastShotResult = "";
    state.started = false;
    state.briefingTag = level === 1 ? "WELCOME TO MINI DOOM" : "NEW SECTOR";
    state.briefingTitle = `LEVEL ${level}`;
    state.briefingHint = level === 1 ? "Press Enter or click to deploy." : level === 3 ? "The lower breach is open. Push through the gap into the arena." : "Press Enter or click to breach the next arena.";
    overlay.textContent = "";
  }

  function initAudio() {
    if (state.audioReady) return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    state.audioCtx = new AudioCtor();
    state.audioReady = true;
  }

  function playSound(freq, duration = 0.08, type = "square", volume = 0.03, sweep = 0) {
    const ctx = state.audioCtx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (sweep) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + sweep), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function addShake(amount) {
    state.shake = Math.max(state.shake, amount);
  }

  function startMission() {
    if (state.started) return;
    initAudio();
    state.audioCtx?.resume?.();
    state.started = true;
    state.startedAt = state.level === 1 && state.score === 0 ? state.now : state.startedAt;
    playSound(220, 0.18, "sawtooth", 0.028, 120);
    setOverlay(`${state.briefingTitle} live. Clear hostiles and reach the exit.`, 2.6);
  }

  function cell(x, y) {
    if (x < 0 || y < 0 || x >= state.mapW || y >= state.mapH) return "#";
    return state.map[y][x];
  }

  function solidAt(x, y) {
    const c = cell(Math.floor(x), Math.floor(y));
    return c === "#" || c === "D";
  }

  function openDoorAt(tx, ty) {
    if (cell(tx, ty) !== "D") return false;
    if (state.player.keys <= 0) {
      setOverlay("Door locked: key required", 1.1);
      return false;
    }
    state.map[ty][tx] = ".";
    state.player.keys -= 1;
    state.score += 100;
    playSound(360, 0.12, "square", 0.025, -120);
    setOverlay("Door unlocked", 0.9);
    return true;
  }

  function openNearestDoor(radius = 1.35) {
    const p = state.player;
    let best = null;
    let bestDist = Infinity;
    for (let y = 0; y < state.mapH; y++) {
      for (let x = 0; x < state.mapW; x++) {
        if (state.map[y][x] !== "D") continue;
        const d = Math.hypot(p.x - (x + 0.5), p.y - (y + 0.5));
        if (d > radius || d >= bestDist) continue;
        bestDist = d;
        best = { x, y };
      }
    }
    return best ? openDoorAt(best.x, best.y) : false;
  }

  function unlockAllDoors() {
    let unlocked = 0;
    for (let y = 0; y < state.mapH; y++) {
      for (let x = 0; x < state.mapW; x++) {
        if (state.map[y][x] !== "D") continue;
        state.map[y][x] = ".";
        unlocked += 1;
      }
    }
    return unlocked;
  }

  function hasLOS(ax, ay, bx, by) {
    const d = Math.hypot(bx - ax, by - ay);
    const steps = Math.ceil(d * 12);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (solidAt(ax + (bx - ax) * t, ay + (by - ay) * t)) return false;
    }
    return true;
  }

  function moveBody(body, dx, dy, dt, radius = 0.22) {
    const nx = body.x + dx * dt;
    const ny = body.y + dy * dt;
    const tryDoor = (x, y) => openDoorAt(Math.floor(x), Math.floor(y));

    if (!solidAt(nx - radius, body.y) && !solidAt(nx + radius, body.y) && !solidAt(nx, body.y - radius) && !solidAt(nx, body.y + radius)) {
      body.x = nx;
    } else {
      tryDoor(nx, body.y);
    }
    if (!solidAt(body.x - radius, ny) && !solidAt(body.x + radius, ny) && !solidAt(body.x, ny - radius) && !solidAt(body.x, ny + radius)) {
      body.y = ny;
    } else {
      tryDoor(body.x, ny);
    }
  }

  function tryOpenDoor() {
    const p = state.player;
    if (!state.running) return;
    if (collectNearbyKey()) return;
    if (p.keys <= 0) return;
    if (openDoorAt(Math.floor(p.x + Math.cos(p.angle) * 0.9), Math.floor(p.y + Math.sin(p.angle) * 0.9))) return;
    if (openNearestDoor()) return;
    const target = findObjective();
    if (target && target.label.includes("DOOR") && Math.hypot(target.x - p.x, target.y - p.y) < 1.6) {
      openDoorAt(Math.floor(target.x), Math.floor(target.y));
    }
  }


  function collectPickupAt(index) {
    const p = state.player;
    const pu = state.pickups[index];
    if (pu.kind === "a") { p.ammoReserve = Math.min(320, p.ammoReserve + 30); state.score += 30; playSound(520, 0.07, "square", 0.02, 110); }
    if (pu.kind === "m") { p.health = Math.min(100, p.health + 30); state.score += 25; playSound(300, 0.1, "triangle", 0.02, 80); }
    if (pu.kind === "K") { p.keys += 1; state.score += 100; playSound(660, 0.14, "triangle", 0.025, 140); const unlocked = unlockAllDoors(); setOverlay(unlocked ? "Key acquired. Door unlocked." : "Key acquired", 1.0); }
    if (pu.kind === "s") { p.unlocked.shotgun = true; p.weapon = "shotgun"; state.score += 120; playSound(180, 0.18, "sawtooth", 0.03, 40); }
    if (pu.kind === "c") { p.unlocked.chaingun = true; p.weapon = "chaingun"; state.score += 160; playSound(240, 0.18, "square", 0.028, 60); }
    state.pickups.splice(index, 1);
    return true;
  }

  function collectNearbyKey() {
    const p = state.player;
    for (let i = state.pickups.length - 1; i >= 0; i--) {
      const pu = state.pickups[i];
      if (pu.kind !== "K") continue;
      if (Math.hypot(p.x - pu.x, p.y - pu.y) > 1.2) continue;
      return collectPickupAt(i);
    }
    return false;
  }

  function switchWeapon(next) {
    const p = state.player;
    if (!p.unlocked[next]) return;
    p.clips[p.weapon] = p.clip;
    p.weapon = next;
    p.clip = p.clips[next] ?? WEAPONS[next].clipSize;
    p.pendingReload = false;
    p.weaponHeat = 0;
    p.barrelSpin = 0;
  }

  function hexToRgb(hex) {
    return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  }

  function rgba(hex, alpha = 1) {
    const [r, g, b] = hexToRgb(hex);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function projectToView(x, y) {
    const dx = x - state.player.x;
    const dy = y - state.player.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.05) return null;
    const ang = wrapAngle(Math.atan2(dy, dx) - state.player.angle);
    if (Math.abs(ang) > FOV * 0.8) return null;
    return {
      x: (0.5 + ang / FOV) * VIEW_W,
      y: VIEW_H * 0.52,
      d,
      size: Math.min(VIEW_H * 0.75, (VIEW_H * 0.72) / d),
      ang
    };
  }

  function addEffect(effect) {
    state.effects.push(effect);
  }

  function weaponMuzzleOffset(weapon) {
    if (weapon === "shotgun") return { sx: VIEW_W / 2 + 20, sy: VIEW_H - 60, size: 28 };
    if (weapon === "chaingun") return { sx: VIEW_W / 2 + 16, sy: VIEW_H - 58, size: 22 };
    return { sx: VIEW_W / 2 + 14, sy: VIEW_H - 56, size: 16 };
  }

  function spawnWeaponFx(weapon, mode) {
    const muzzle = weaponMuzzleOffset(weapon);
    const tint = mode === "alt" ? "#7fd8ff" : weapon === "shotgun" ? "#ffd27a" : weapon === "chaingun" ? "#fff1a6" : "#ffe2a8";
    addEffect({ kind: "muzzle", ttl: 0.08, maxTtl: 0.08, color: tint, sx: muzzle.sx, sy: muzzle.sy, size: muzzle.size });

    const smokeCount = weapon === "shotgun" ? 6 : weapon === "chaingun" ? 2 : 4;
    for (let i = 0; i < smokeCount; i++) {
      addEffect({
        kind: "smoke",
        x: muzzle.sx + (Math.random() * 10 - 5),
        y: muzzle.sy + (Math.random() * 8 - 4),
        vx: (weapon === "shotgun" ? 10 : 6) + Math.random() * 12,
        vy: -10 - Math.random() * 16,
        size: (weapon === "shotgun" ? 8 : 5) + Math.random() * 7,
        ttl: 0.2 + Math.random() * 0.18,
        maxTtl: 0.38
      });
    }

    const casingCount = weapon === "shotgun" ? 1 : weapon === "chaingun" ? 2 : 1;
    for (let i = 0; i < casingCount; i++) {
      addEffect({
        kind: "casing",
        x: weapon === "shotgun" ? VIEW_W / 2 + 20 : VIEW_W / 2 + 12,
        y: VIEW_H - (weapon === "shotgun" ? 64 : 72),
        vx: 40 + Math.random() * 30,
        vy: -60 - Math.random() * 35,
        size: weapon === "shotgun" ? 6 : 4,
        rot: Math.random() * Math.PI,
        spin: (Math.random() * 2 - 1) * 16,
        ttl: weapon === "shotgun" ? 0.48 : 0.4,
        maxTtl: weapon === "shotgun" ? 0.48 : 0.4
      });
    }
  }
  function spawnImpact(x, y, color, count = 5, speed = 2.2) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.9);
      addEffect({
        kind: "particle",
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        ttl: 0.18 + Math.random() * 0.18,
        maxTtl: 0.36,
        size: 0.4 + Math.random() * 0.7,
        color
      });
    }
  }

  function registerKill(enemy, now) {
    state.combo = now < state.comboUntil ? state.combo + 1 : 1;
    state.comboUntil = now + 2.6;
    const bonus = Math.max(0, state.combo - 1) * 35;
    state.score += enemy.score + bonus;
    state.corpses.push({ x: enemy.x, y: enemy.y, type: enemy.type, createdAt: now });
    spawnImpact(enemy.x, enemy.y, ENEMY_TYPES[enemy.type].color, enemy.type === "b" ? 16 : 10, enemy.type === "b" ? 3.1 : 2.2);
    playSound(enemy.type === "b" ? 90 : enemy.type === "h" ? 110 : 140, 0.2, "sawtooth", 0.035, -55);
    addShake(enemy.type === "b" ? 8 : 4);
    setOverlay(state.combo > 1 ? `Combo x${state.combo} +${bonus}` : `Target down +${enemy.score}`, 0.85);
  }

  function acquireShotTarget(rayAng, range, assist = 0) {
    let best = null;
    let bestScore = Infinity;
    for (const e of state.enemies) {
      const dx = e.x - state.player.x;
      const dy = e.y - state.player.y;
      const d = Math.hypot(dx, dy);
      if (d > range || !hasLOS(state.player.x, state.player.y, e.x, e.y)) continue;
      const da = Math.abs(wrapAngle(Math.atan2(dy, dx) - rayAng));
      const bodyRadius = e.type === "b" ? 0.34 : e.type === "h" ? 0.28 : 0.24;
      const hitCone = Math.max(0.08 + assist, (0.28 + assist * 2.4) / Math.max(1, d) + bodyRadius * 0.18);
      if (da > hitCone) continue;
      const score = da * 3.1 + d * 0.035;
      if (score < bestScore) {
        best = e;
        bestScore = score;
      }
    }
    return best;
  }

  function findAimTarget(range = WEAPONS[state.player.weapon].range) {
    return acquireShotTarget(state.player.angle, range, 0.03);
  }

  function startReload(now) {
    const p = state.player;
    const weapon = WEAPONS[p.weapon];
    if (!state.started || now < p.reloadAt || now < p.fireAt || p.clip >= weapon.clipSize || p.ammoReserve <= 0) return;
    p.pendingReload = true;
    p.reloadAt = now + weapon.reloadTime;
    playSound(weapon.name === "Shotgun" ? 140 : 190, 0.16, "triangle", 0.024, -20);
    setOverlay(`${weapon.name} reload`, 0.5);
  }

  function fireWeaponProfile(profile, now, mode = "primary") {
    const p = state.player;
    if (p.clip < profile.ammoCost) {
      state.lastShotAt = now;
      state.lastShotResult = "EMPTY";
      setOverlay("Magazine empty. Press R to reload.", 0.55);
      return 0;
    }
    p.clip -= profile.ammoCost;
    p.clips[p.weapon] = p.clip;
    p.fireAt = now + profile.fireRate;
    p.weaponHeat = Math.min(1, p.weaponHeat + (p.weapon === "chaingun" ? 0.15 : p.weapon === "shotgun" ? 0.32 : 0.22));
    p.barrelSpin = p.weapon === "chaingun" ? Math.min(20, p.barrelSpin + (mode === "alt" ? 10 : 6)) : 0;
    const freq = profile.soundFreq || (p.weapon === "shotgun" ? 160 : p.weapon === "chaingun" ? 240 : 220);
    playSound(freq, p.weapon === "shotgun" ? 0.11 : 0.07, p.weapon === "chaingun" ? "square" : "sawtooth", p.weapon === "shotgun" ? 0.045 : 0.03, -80);
    addShake(profile.shake || (p.weapon === "shotgun" ? 5 : p.weapon === "chaingun" ? 2.5 : 3));
    spawnWeaponFx(p.weapon, mode);
    state.lastShotAt = now;
    state.lastShotResult = "MISS";
    let hits = 0;
    let kills = 0;
    const assist = mode === "alt" ? 0.035 : p.weapon === "shotgun" ? 0.055 : p.weapon === "chaingun" ? 0.04 : 0.03;
    const damageScale = p.weapon === "pistol" ? 1.12 : p.weapon === "shotgun" ? 1.06 : 1;
    for (let pellet = 0; pellet < profile.pellets; pellet++) {
      const rayAng = p.angle + (Math.random() * 2 - 1) * profile.spread;
      const best = acquireShotTarget(rayAng, profile.range, assist);
      const tracerColor = mode === "alt" ? "#80d8ff" : p.weapon === "shotgun" ? "#ffd27a" : p.weapon === "chaingun" ? "#fff2ad" : "#ffe0a3";
      if (best) {
        best.hp -= profile.damage * damageScale * (0.92 + Math.random() * 0.18);
        best.hurtAt = now;
        hits += 1;
        state.lastHitAt = now;
        playSound(420, 0.04, "triangle", 0.012, 90);
        addEffect({ kind: "tracer", x1: p.x, y1: p.y, x2: best.x, y2: best.y, ttl: p.weapon === "chaingun" ? 0.05 : 0.08, maxTtl: 0.08, color: tracerColor });
        spawnImpact(best.x, best.y, tracerColor, p.weapon === "shotgun" ? 7 : 4, p.weapon === "shotgun" ? 2.8 : 1.8);
      } else {
        addEffect({
          kind: "tracer",
          x1: p.x,
          y1: p.y,
          x2: p.x + Math.cos(rayAng) * profile.range,
          y2: p.y + Math.sin(rayAng) * profile.range,
          ttl: p.weapon === "chaingun" ? 0.05 : 0.08,
          maxTtl: 0.08,
          color: tracerColor
        });
      }
    }

    for (let i = state.enemies.length - 1; i >= 0; i--) {
      if (state.enemies[i].hp <= 0) {
        registerKill(state.enemies[i], now);
        state.enemies.splice(i, 1);
        kills += 1;
      }
    }

    if (kills > 0) {
      state.lastShotResult = kills > 1 ? `MULTI-KILL x${kills}` : "KILL";
      setOverlay(kills > 1 ? `Multi-kill x${kills}` : "Target down", 0.5);
    } else if (hits > 0) {
      state.lastShotResult = hits > 1 ? `HIT x${hits}` : "HIT";
      setOverlay(mode === "alt" ? `${profile.name} connected` : hits > 1 ? `${hits} hits landed` : "Target hit", 0.4);
    } else {
      setOverlay("Missed. Center the crosshair and hold the lane.", 0.35);
    }
    return hits;
  }

  function shoot(now) {
    const p = state.player;
    const w = WEAPONS[p.weapon];
    if (now < p.fireAt || !state.running || state.paused || !state.started) return;
    if (now < p.reloadAt) {
      state.lastShotAt = now;
      state.lastShotResult = "RELOAD";
      setOverlay("Reloading. Hold cover.", 0.35);
      return;
    }
    fireWeaponProfile(w, now, "primary");
  }

  function altFire(now) {
    const p = state.player;
    const w = WEAPONS[p.weapon];
    if (!w.alt || now < p.fireAt || !state.running || state.paused || !state.started) return;
    if (now < p.reloadAt) {
      state.lastShotAt = now;
      state.lastShotResult = "RELOAD";
      setOverlay("Reloading. Hold cover.", 0.35);
      return;
    }
    if (p.clip < w.alt.ammoCost) {
      state.lastShotAt = now;
      state.lastShotResult = "EMPTY";
      setOverlay(`Need ${w.alt.ammoCost} rounds in mag for ${w.alt.name}`, 0.6);
      return;
    }
    fireWeaponProfile(w.alt, now, "alt");
  }

  function collectPickups() {
    const p = state.player;
    for (let i = state.pickups.length - 1; i >= 0; i--) {
      const pu = state.pickups[i];
      const pickupRadius = pu.kind === "K" ? 1.15 : 0.6;
      if (Math.hypot(p.x - pu.x, p.y - pu.y) > pickupRadius) continue;
      collectPickupAt(i);
    }
  }


  function autoOpenObjectiveDoor() {
    const p = state.player;
    if (!state.running || p.keys <= 0) return false;
    const target = findObjective();
    if (!target || !target.label.includes("DOOR")) return false;
    if (Math.hypot(target.x - p.x, target.y - p.y) > 1.2) return false;
    return openDoorAt(Math.floor(target.x), Math.floor(target.y));
  }
  function updatePlayer(dt, now) {
    const p = state.player;
    let move = 0;
    let strafe = 0;
    let turn = 0;

    if (keys.has("KeyW") || keys.has("ArrowUp")) move += 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) move -= 1;
    if (keys.has("KeyA")) strafe -= 1;
    if (keys.has("KeyD")) strafe += 1;
    if (keys.has("ArrowLeft")) turn -= 1;
    if (keys.has("ArrowRight")) turn += 1;

    p.angle = wrapAngle(p.angle + turn * TURN_SPEED * dt);

    const runMul = keys.has("ShiftLeft") || keys.has("ShiftRight") ? 1.3 : 1;
    const fx = Math.cos(p.angle);
    const fy = Math.sin(p.angle);
    const rx = Math.cos(p.angle + Math.PI / 2);
    const ry = Math.sin(p.angle + Math.PI / 2);
    const speed = MOVE_SPEED * runMul;
    const mag = Math.hypot(move, strafe) || 1;

    move /= mag;
    strafe /= mag;
    p.weaponHeat = Math.max(0, p.weaponHeat - dt * (p.weapon === "chaingun" ? 0.45 : 0.8));
    p.barrelSpin *= p.weapon === "chaingun" ? 0.9 : 0.72;
    if (p.pendingReload && now >= p.reloadAt) {
      const weapon = WEAPONS[p.weapon];
      const needed = Math.max(0, weapon.clipSize - p.clip);
      const refill = Math.min(needed, p.ammoReserve);
      p.clip += refill;
      p.ammoReserve -= refill;
      p.clips[p.weapon] = p.clip;
      p.pendingReload = false;
      playSound(weapon.name === "Shotgun" ? 200 : 260, 0.08, "triangle", 0.02, 80);
    }

    moveBody(p, (fx * move + rx * strafe) * speed, (fy * move + ry * strafe) * speed, dt);
    autoOpenObjectiveDoor();
    if (mouse.down || keys.has("Space")) shoot(now);
    if (keys.has("KeyQ")) altFire(now);
    collectPickups();
  }

  function enemySeparation(enemy, index) {
    let px = 0;
    let py = 0;
    for (let i = 0; i < state.enemies.length; i++) {
      if (i === index) continue;
      const o = state.enemies[i];
      const dx = enemy.x - o.x;
      const dy = enemy.y - o.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.5 && d > 0.001) {
        px += (dx / d) * (0.5 - d);
        py += (dy / d) * (0.5 - d);
      }
    }
    return { px, py };
  }

  function updateEnemies(dt, now) {
    const p = state.player;
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.hypot(dx, dy);
      if (d >= 12) continue;

      const los = hasLOS(e.x, e.y, p.x, p.y);
      if (los && d > 1.4 && !e.pendingShot) {
        const nx = dx / (d || 1);
        const ny = dy / (d || 1);
        const sep = enemySeparation(e, i);
        moveBody(e, nx * e.speed + sep.px, ny * e.speed + sep.py, dt, 0.22);
      }

      if (e.pendingShot && now >= e.chargeUntil) {
        if (e.type === "b") {
          const baseAng = Math.atan2(e.pendingShot.vy, e.pendingShot.vx);
          for (const spread of [-0.24, -0.08, 0.08, 0.24]) {
            state.projectiles.push({ ...e.pendingShot, vx: Math.cos(baseAng + spread) * 3.4, vy: Math.sin(baseAng + spread) * 3.4, damage: Math.max(10, e.pendingShot.damage - 2) });
          }
          addShake(4);
        } else {
          state.projectiles.push(e.pendingShot);
        }
        e.pendingShot = null;
      }

      if (los && d < 7 && now >= e.nextAttack && !e.pendingShot) {
        const aim = Math.atan2(dy, dx) + (Math.random() * 2 - 1) * (0.05 + d * 0.015);
        const speed = 3.2 + (e.type === "b" ? 0.3 : 0.9);
        const telegraph = e.type === "b" ? 0.68 : e.type === "h" ? 0.5 : 0.36;
        e.chargeUntil = now + telegraph;
        e.nextAttack = e.chargeUntil + e.attackRate;
        e.pendingShot = {
          x: e.x,
          y: e.y,
          vx: Math.cos(aim) * speed,
          vy: Math.sin(aim) * speed,
          damage: e.damage,
          radius: e.type === "b" ? 0.16 : 0.12,
          ttl: 2.4,
          color: e.type === "g" ? "#ff8a4a" : e.type === "h" ? "#9ee86f" : "#d77cff"
        };
        playSound(e.type === "b" ? 120 : e.type === "h" ? 180 : 220, telegraph, "sawtooth", 0.015, 80);
      }
    }
  }

  function updateProjectiles(dt, now) {
    const p = state.player;
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const proj = state.projectiles[i];
      proj.ttl -= dt;
      if (proj.ttl <= 0) {
        state.projectiles.splice(i, 1);
        continue;
      }

      const nx = proj.x + proj.vx * dt;
      const ny = proj.y + proj.vy * dt;
      if (solidAt(nx, ny)) {
        spawnImpact(nx, ny, proj.color, 4, 1.2);
        state.projectiles.splice(i, 1);
        continue;
      }

      proj.x = nx;
      proj.y = ny;
      if (Math.hypot(p.x - proj.x, p.y - proj.y) <= 0.28 + proj.radius) {
        p.health -= proj.damage;
        p.hurtAt = now;
        playSound(110, 0.12, "sawtooth", 0.03, -40);
        addShake(6);
        spawnImpact(proj.x, proj.y, proj.color, 7, 1.8);
        state.projectiles.splice(i, 1);
      }
    }
  }

  function updateEffects(dt, now) {
    for (let i = state.effects.length - 1; i >= 0; i--) {
      const fx = state.effects[i];
      fx.ttl -= dt;
      if (fx.kind === "particle") {
        fx.x += fx.vx * dt;
        fx.y += fx.vy * dt;
        fx.vx *= 0.96;
        fx.vy *= 0.96;
      } else if (fx.kind === "smoke") {
        fx.x += fx.vx * dt;
        fx.y += fx.vy * dt;
        fx.vx *= 0.92;
        fx.vy *= 0.88;
        fx.size += dt * 14;
      } else if (fx.kind === "casing") {
        fx.x += fx.vx * dt;
        fx.y += fx.vy * dt;
        fx.vy += 180 * dt;
        fx.vx *= 0.98;
        fx.rot += fx.spin * dt;
      }
            if (fx.ttl <= 0) state.effects.splice(i, 1);
    }
    if (state.combo > 0 && now >= state.comboUntil) state.combo = 0;
    state.shake *= 0.84;
  }

  function castRay(rayAngle) {
    const ox = state.player.x;
    const oy = state.player.y;
    const sin = Math.sin(rayAngle);
    const cos = Math.cos(rayAngle);
    let dist = 0;
    let hit = "#";
    let hitX = ox;
    let hitY = oy;

    while (dist < MAX_DIST) {
      dist += 0.02;
      const x = ox + cos * dist;
      const y = oy + sin * dist;
      const c = cell(Math.floor(x), Math.floor(y));
      if (c === "#" || c === "D") {
        hit = c;
        hitX = x;
        hitY = y;
        break;
      }
    }

    const fx = hitX - Math.floor(hitX);
    const fy = hitY - Math.floor(hitY);
    const side = Math.min(fx, 1 - fx) < Math.min(fy, 1 - fy) ? "v" : "h";
    return { dist, hit, side, hitOffset: side === "v" ? fy : fx };
  }

  function putPixel(x, y, r, g, b) {
    if (x < 0 || y < 0 || x >= VIEW_W || y >= VIEW_H) return;
    const i = (y * VIEW_W + x) * 4;
    frameData[i] = r;
    frameData[i + 1] = g;
    frameData[i + 2] = b;
    frameData[i + 3] = 255;
  }

  function texSample(tex, u, v) {
    const tx = (u | 0) & (TEX - 1);
    const ty = (v | 0) & (TEX - 1);
    const i = (ty * TEX + tx) * 3;
    return [tex[i], tex[i + 1], tex[i + 2]];
  }

  function gridKey(x, y) {
    return x + "," + y;
  }

  function navNeighbors(x, y) {
    const out = [];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      const c = cell(nx, ny);
      if (c === "#" || c === "D") continue;
      out.push({ x: nx, y: ny });
    }
    return out;
  }

  function buildPathTo(tx, ty) {
    const start = { x: Math.floor(state.player.x), y: Math.floor(state.player.y) };
    const goal = { x: Math.floor(tx), y: Math.floor(ty) };
    const open = [{ x: start.x, y: start.y, g: 0, f: Math.abs(goal.x - start.x) + Math.abs(goal.y - start.y) }];
    const came = new Map();
    const best = new Map([[gridKey(start.x, start.y), 0]]);
    const seen = new Set();

    while (open.length) {
      open.sort((a, b) => a.f - b.f);
      const cur = open.shift();
      const key = gridKey(cur.x, cur.y);
      if (seen.has(key)) continue;
      seen.add(key);
      if (cur.x === goal.x && cur.y === goal.y) {
        const path = [{ x: cur.x + 0.5, y: cur.y + 0.5 }];
        let walk = key;
        while (came.has(walk)) {
          const prev = came.get(walk);
          path.push({ x: prev.x + 0.5, y: prev.y + 0.5 });
          walk = gridKey(prev.x, prev.y);
        }
        path.reverse();
        return path;
      }
      for (const n of navNeighbors(cur.x, cur.y)) {
        const nKey = gridKey(n.x, n.y);
        const tentative = cur.g + 1;
        if (tentative >= (best.get(nKey) ?? Infinity)) continue;
        best.set(nKey, tentative);
        came.set(nKey, { x: cur.x, y: cur.y });
        open.push({ x: n.x, y: n.y, g: tentative, f: tentative + Math.abs(goal.x - n.x) + Math.abs(goal.y - n.y) });
      }
    }
    return null;
  }

  function findObjective() {
    const p = state.player;
    const d = (x, y) => Math.hypot(x - p.x, y - p.y);
    const nearest = (arr) => {
      if (!arr.length) return null;
      let best = null;
      let bestDist = Infinity;
      for (const item of arr) {
        const route = buildPathTo(item.x, item.y);
        const routeDistance = route && route.length > 1 ? route.length - 1 : d(item.x, item.y);
        if (routeDistance < bestDist) {
          bestDist = routeDistance;
          best = {
            ...item,
            distance: d(item.x, item.y),
            routeDistance,
            path: route,
            waypoint: route && route.length > 1 ? route[Math.min(2, route.length - 1)] : { x: item.x, y: item.y }
          };
        }
      }
      return best;
    };

    const keyItems = state.pickups.filter((pu) => pu.kind === "K").map((pu) => ({
      x: pu.x,
      y: pu.y,
      label: state.level === 3 ? "KEY FIRST" : "KEY"
    }));
    if (p.keys <= 0 && keyItems.length) return nearest(keyItems);

    const doors = [];
    for (let y = 0; y < state.mapH; y++) for (let x = 0; x < state.mapW; x++) if (state.map[y][x] === "D") doors.push({ x: x + 0.5, y: y + 0.5, label: state.level === 3 ? "LOWER DOOR" : "DOOR" });
    if (doors.length && p.keys > 0) return nearest(doors);
    if (state.enemies.length) return nearest(state.enemies.map((e) => ({ x: e.x, y: e.y, label: "ENEMY" })));

    for (let y = 0; y < state.mapH; y++) {
      for (let x = 0; x < state.mapW; x++) {
        if (state.map[y][x] === "E") return nearest([{ x: x + 0.5, y: y + 0.5, label: "EXIT" }]);
      }
    }
    return null;
  }
  function drawObjectiveArrow(target) {
    if (!target) return;
    const p = state.player;
    const navTarget = target.waypoint || target;
    const rel = wrapAngle(Math.atan2(navTarget.y - p.y, navTarget.x - p.x) - p.angle);
    const cx = W * 0.5;
    const cy = 54;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rel);
    ctx.fillStyle = "rgba(255,220,120,0.9)";
    ctx.beginPath();
    ctx.moveTo(40, 0);
    ctx.lineTo(10, -9);
    ctx.lineTo(10, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#ffdca2";
    ctx.font = "bold 19px Trebuchet MS";
    ctx.textAlign = "center";
    const routeText = typeof target.routeDistance === "number" ? " | Route " + target.routeDistance.toFixed(0) + " tiles" : "";
    ctx.fillText(`${target.label} ${target.distance.toFixed(1)}m${routeText}`, cx, 88);
  }


  function getInteractionPrompt(target) {
    if (!target || !state.started || !state.running) return "";
    const p = state.player;
    if (target.label.includes("KEY")) {
      return hasLOS(state.player.x, state.player.y, target.x, target.y) && target.distance < 1.15 ? "WALK OVER THE KEY" : hasLOS(state.player.x, state.player.y, target.x, target.y) ? "MOVE ONTO THE KEY" : "FOLLOW THE BLUE PATH MARKER";
    }
    if (target.label.includes("DOOR")) {
      const nearDoor = Math.hypot(target.x - p.x, target.y - p.y) < 1.2;
      return nearDoor ? "PRESS E TO OPEN THE DOOR" : "FOLLOW THE GOLD DOOR MARKER";
    }
    return "";
  }

  function drawMinimap(target) {
    if (!state.showMinimap) return;
    const scale = 7;
    const mw = state.mapW * scale;
    const mh = state.mapH * scale;
    const ox = W - mw - 14;
    const oy = 14;

    ctx.fillStyle = "rgba(8,10,15,0.65)";
    ctx.fillRect(ox - 6, oy - 6, mw + 12, mh + 12);

    for (let y = 0; y < state.mapH; y++) {
      for (let x = 0; x < state.mapW; x++) {
        const c = state.map[y][x];
        ctx.fillStyle = c === "#" ? "#5f6d82" : c === "D" ? "#b54e42" : c === "E" ? "#3eb376" : "#1f2734";
        ctx.fillRect(ox + x * scale, oy + y * scale, scale - 1, scale - 1);
      }
    }

    for (const pu of state.pickups) {
      const px = ox + pu.x * scale;
      const py = oy + pu.y * scale;
      if (pu.kind === "K") {
        const pulse = 6 + Math.sin(state.now * 5.5) * 2;
        ctx.strokeStyle = "#dff8ff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "#7fd0ff";
        ctx.lineWidth = 2;
        ctx.strokeRect(px - 5, py - 5, 10, 10);
        ctx.fillStyle = "#7fd0ff";
        ctx.fillRect(px - 3, py - 3, 6, 6);
        continue;
      }
      ctx.fillStyle = pu.kind === "m" ? "#73f0be" : "#ffd37e";
      ctx.fillRect(px - 2, py - 2, 4, 4);
    }
    for (const e of state.enemies) {
      ctx.fillStyle = "#ff6565";
      ctx.fillRect(ox + e.x * scale - 2, oy + e.y * scale - 2, 4, 4);
      if (e.pendingShot && e.chargeUntil > state.now) {
        ctx.strokeStyle = e.type === "b" ? "#d77cff" : e.type === "h" ? "#9ee86f" : "#ff8a4a";
        ctx.beginPath();
        ctx.arc(ox + e.x * scale, oy + e.y * scale, e.type === "b" ? 5 : 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    if (target) {
      ctx.strokeStyle = "rgba(255,230,150,0.7)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ox + state.player.x * scale, oy + state.player.y * scale);
      ctx.lineTo(ox + target.x * scale, oy + target.y * scale);
      ctx.stroke();
      const isDoorTarget = target.label.includes("DOOR");
      const pulse = isDoorTarget ? 8 + Math.sin(state.now * 6) * 2 : 7;
      ctx.strokeStyle = isDoorTarget ? "#ffe6a3" : "#7fd8ff";
      ctx.lineWidth = isDoorTarget ? 3 : 2;
      ctx.beginPath();
      ctx.arc(ox + target.x * scale, oy + target.y * scale, pulse, 0, Math.PI * 2);
      ctx.stroke();
      if (isDoorTarget) {
        ctx.strokeStyle = "#ffb347";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ox + target.x * scale, oy + target.y * scale, pulse + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = "#fff4cf";
      ctx.font = isDoorTarget ? "bold 12px Trebuchet MS" : "bold 10px Trebuchet MS";
      if (isDoorTarget) ctx.fillText("DOOR HERE", ox + target.x * scale - 24, oy + target.y * scale - 10);
    }

    ctx.fillStyle = "#8cc8ff";
    ctx.beginPath();
    ctx.arc(ox + state.player.x * scale, oy + state.player.y * scale, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d7efff";
    ctx.beginPath();
    ctx.moveTo(ox + state.player.x * scale, oy + state.player.y * scale);
    ctx.lineTo(ox + (state.player.x + Math.cos(state.player.angle) * 1.2) * scale, oy + (state.player.y + Math.sin(state.player.angle) * 1.2) * scale);
    ctx.stroke();
  }

  function drawWeaponViewLow(now) {
    const p = state.player;
    const moving = keys.has("KeyW") || keys.has("KeyA") || keys.has("KeyS") || keys.has("KeyD") || keys.has("ArrowUp") || keys.has("ArrowDown");
    const sway = Math.sin(now * 8) * (moving ? 2.3 : 0.8);
    const drift = Math.cos(now * 6) * (moving ? 1.8 : 0.5);
    const recoil = Math.max(0, p.fireAt - now) * (p.weapon === "shotgun" ? 24 : p.weapon === "chaingun" ? 10 : 16);
    const reloadT = p.pendingReload && p.reloadAt > now ? 1 - Math.max(0, p.reloadAt - now) / WEAPONS[p.weapon].reloadTime : 0;
    const reloadDrop = p.pendingReload ? Math.sin(reloadT * Math.PI) * 34 : 0;
    const heatGlow = p.weaponHeat;
    const anchorX = p.weapon === "pistol" ? VIEW_W * 0.56 + drift : VIEW_W * 0.67 + drift;
    const anchorY = VIEW_H - 42 + sway + recoil + reloadDrop;

    const plate = (x, y, w, h, color) => {
      vctx.fillStyle = color;
      vctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const line = (x1, y1, x2, y2, color, width = 1) => {
      vctx.strokeStyle = color;
      vctx.lineWidth = width;
      vctx.beginPath();
      vctx.moveTo(x1, y1);
      vctx.lineTo(x2, y2);
      vctx.stroke();
    };

    if (p.weapon === "pistol") {
      const slideKick = Math.max(0, p.fireAt - now) / WEAPONS.pistol.fireRate;
      const slide = slideKick * 10;
      plate(anchorX - 12, anchorY + 8, 24, 36, "#232a36");
      plate(anchorX - 18, anchorY - 2 + slide, 42, 15, "#7d879d");
      plate(anchorX - 14, anchorY + 2 + slide, 34, 6, "#95a2bb");
      plate(anchorX + 18, anchorY + 2 + slide, 12, 5, "#5f6a82");
      plate(anchorX - 7, anchorY + 16, 14, 18, "#9aa7c1");
      plate(anchorX - 10, anchorY + 28, 20, 16, "#3c4558");
      plate(anchorX - 3, anchorY - 6 + slide, 6, 5, "#dde7f8");
      line(anchorX - 11, anchorY + 10, anchorX - 5, anchorY + 39, "#161b25", 2);
      line(anchorX + 11, anchorY + 10, anchorX + 5, anchorY + 39, "#161b25", 2);
      if (heatGlow > 0.04) plate(anchorX + 22, anchorY + 4 + slide, 7, 2, rgba("#ffcc78", 0.35 + heatGlow * 0.4));
    } else if (p.weapon === "shotgun") {
      const pump = p.pendingReload ? Math.sin(reloadT * Math.PI) * 18 : Math.max(0, p.fireAt - now) / WEAPONS.shotgun.fireRate * 10;
      plate(anchorX - 108, anchorY + 10, 96, 6, "#a6b1c5");
      plate(anchorX - 102, anchorY + 16, 82, 5, "#4b5565");
      plate(anchorX - 28, anchorY + 12, 64, 14, "#858fa2");
      plate(anchorX + 30, anchorY + 16, 34, 12, "#6a4d31");
      plate(anchorX + 56, anchorY + 18, 18, 9, "#8d6a46");
      plate(anchorX - 78 - pump, anchorY + 20, 42, 8, "#332d27");
      plate(anchorX - 18, anchorY + 18, 18, 24, "#5d4025");
      plate(anchorX - 6, anchorY + 22, 14, 16, "#2a303a");
      line(anchorX - 94, anchorY + 13, anchorX + 24, anchorY + 13, "#d5dde9");
      line(anchorX + 38, anchorY + 19, anchorX + 70, anchorY + 24, "#3f2b18", 2);
      if (heatGlow > 0.04) {
        plate(anchorX - 100, anchorY + 11, 18, 3, rgba("#ffc96a", 0.28 + heatGlow * 0.45));
        plate(anchorX - 78, anchorY + 12, 26, 2, rgba("#ffd88b", 0.18 + heatGlow * 0.28));
      }
    } else {
      const spin = p.barrelSpin * now * 0.22;
      plate(anchorX - 96, anchorY + 10, 78, 8, "#8694ab");
      plate(anchorX - 82, anchorY + 18, 92, 16, "#384253");
      plate(anchorX + 8, anchorY + 20, 26, 18, "#202733");
      plate(anchorX + 24, anchorY + 24, 18, 22, "#59647a");
      plate(anchorX + 32, anchorY + 16, 28, 12, "#505c72");
      plate(anchorX + 56, anchorY + 18, 22, 8, "#9aa6bc");
      for (let i = 0; i < 4; i++) {
        const ox = -98 + i * 8;
        const phase = spin + i * 0.8;
        const barrelY = Math.sin(phase) * 2;
        plate(anchorX + ox, anchorY + 8 + barrelY, 5, 24, "#161c25");
        plate(anchorX + ox + 1, anchorY + 12 + barrelY, 3, 7, "#a4b0c7");
      }
      for (let i = 0; i < 5; i++) plate(anchorX - 18 + i * 7, anchorY + 22, 4, 10, i % 2 ? "#87724e" : "#d6b56c");
      line(anchorX - 62, anchorY + 14, anchorX + 14, anchorY + 14, "#d0d8e6");
      line(anchorX + 38, anchorY + 18, anchorX + 70, anchorY + 20, "#2a3038", 2);
      if (heatGlow > 0.04) {
        for (let i = 0; i < 4; i++) plate(anchorX - 98 + i * 8, anchorY + 18, 5, 4, rgba("#ffcb72", 0.25 + heatGlow * 0.5));
      }
    }

    const clipRatio = p.clip / WEAPONS[p.weapon].clipSize;
    vctx.fillStyle = "rgba(8,12,18,0.8)";
    vctx.fillRect(12, VIEW_H - 18, 88, 8);
    vctx.fillStyle = clipRatio > 0.4 ? "#72e39d" : clipRatio > 0.15 ? "#ffd36b" : "#ff7272";
    vctx.fillRect(12, VIEW_H - 18, 88 * clipRatio, 8);
  }

  function drawEnemyDetails(left, top, size, enemy, shade, now) {
    const hurt = now - enemy.hurtAt < 0.12;
    const base = ENEMY_TYPES[enemy.type].color;
    const body = hurt ? "#fff4f4" : base;
    const bob = Math.sin(now * 5 + enemy.animOffset) * Math.max(1, size * 0.03);
    const sway = Math.sin(now * 7 + enemy.animOffset) * Math.max(1, size * 0.025);
    const hpRatio = Math.max(0, enemy.hp / enemy.maxHp);

    if (enemy.type === "g") {
      vctx.fillStyle = rgba(body, 0.28 + shade * 0.68);
      vctx.fillRect(left + size * 0.28 + sway * 0.5, top + size * 0.18 + bob, size * 0.44, size * 0.52);
      vctx.fillRect(left + size * 0.16 - sway * 0.1, top + size * 0.28 + bob, size * 0.14, size * 0.24);
      vctx.fillRect(left + size * 0.70 + sway * 0.1, top + size * 0.28 + bob, size * 0.14, size * 0.24);
      vctx.fillStyle = rgba("#70231d", 0.9);
      vctx.fillRect(left + size * 0.30 + sway, top + size * 0.06 + bob, size * 0.40, size * 0.20);
      vctx.fillStyle = rgba("#ffcab9", 0.92);
      vctx.fillRect(left + size * 0.39 + sway, top + size * 0.14 + bob, size * 0.08, size * 0.04);
      vctx.fillRect(left + size * 0.53 + sway, top + size * 0.14 + bob, size * 0.08, size * 0.04);
      vctx.fillStyle = rgba("#a83b2f", 0.95);
      vctx.fillRect(left + size * 0.26 + sway * 0.8, top + size * 0.02 + bob, size * 0.08, size * 0.10);
      vctx.fillRect(left + size * 0.66 + sway * 0.8, top + size * 0.02 + bob, size * 0.08, size * 0.10);
      vctx.fillStyle = rgba("#3b0f0a", 0.8);
      vctx.fillRect(left + size * 0.37 + sway, top + size * 0.24 + bob, size * 0.26, size * 0.06);
    } else if (enemy.type === "h") {
      vctx.fillStyle = rgba(body, 0.3 + shade * 0.72);
      vctx.fillRect(left + size * 0.24 + sway * 0.4, top + size * 0.16 + bob, size * 0.52, size * 0.6);
      vctx.fillRect(left + size * 0.14 - sway * 0.2, top + size * 0.30 + bob, size * 0.12, size * 0.28);
      vctx.fillRect(left + size * 0.74 + sway * 0.2, top + size * 0.30 + bob, size * 0.12, size * 0.28);
      vctx.fillStyle = rgba("#724114", 0.95);
      vctx.fillRect(left + size * 0.30 + sway, top + size * 0.04 + bob, size * 0.40, size * 0.18);
      vctx.fillStyle = rgba("#ffd69a", 0.92);
      vctx.fillRect(left + size * 0.39 + sway, top + size * 0.12 + bob, size * 0.07, size * 0.04);
      vctx.fillRect(left + size * 0.54 + sway, top + size * 0.12 + bob, size * 0.07, size * 0.04);
      vctx.fillStyle = rgba("#b06c1e", 0.95);
      vctx.fillRect(left + size * 0.24 + sway * 0.6, top + size * 0.0 + bob, size * 0.08, size * 0.12);
      vctx.fillRect(left + size * 0.68 + sway * 0.6, top + size * 0.0 + bob, size * 0.08, size * 0.12);
      vctx.fillStyle = rgba("#553114", 0.86);
      vctx.fillRect(left + size * 0.36 + sway, top + size * 0.26 + bob, size * 0.28, size * 0.08);
      vctx.fillRect(left + size * 0.30 + sway, top + size * 0.72 + bob, size * 0.12, size * 0.16);
      vctx.fillRect(left + size * 0.58 + sway, top + size * 0.72 + bob, size * 0.12, size * 0.16);
    } else {
      vctx.fillStyle = rgba(body, 0.32 + shade * 0.74);
      vctx.fillRect(left + size * 0.20 + sway * 0.3, top + size * 0.18 + bob, size * 0.56, size * 0.62);
      vctx.fillStyle = rgba("#918aa3", 0.95);
      vctx.fillRect(left + size * 0.22 + sway * 0.4, top + size * 0.22 + bob, size * 0.16, size * 0.30);
      vctx.fillRect(left + size * 0.62 + sway * 0.2, top + size * 0.28 + bob, size * 0.22, size * 0.18);
      vctx.fillStyle = rgba("#4a3a56", 0.95);
      vctx.fillRect(left + size * 0.28 + sway, top + size * 0.02 + bob, size * 0.38, size * 0.20);
      vctx.fillStyle = rgba("#f8d6ff", 0.92);
      vctx.fillRect(left + size * 0.38 + sway, top + size * 0.11 + bob, size * 0.07, size * 0.04);
      vctx.fillRect(left + size * 0.53 + sway, top + size * 0.11 + bob, size * 0.07, size * 0.04);
      vctx.fillStyle = rgba("#765f8c", 0.96);
      vctx.fillRect(left + size * 0.22 + sway * 0.5, top + size * 0.0 + bob, size * 0.08, size * 0.12);
      vctx.fillRect(left + size * 0.68 + sway * 0.5, top + size * 0.0 + bob, size * 0.08, size * 0.12);
      vctx.fillStyle = rgba("#c3b9cf", 0.9);
      vctx.fillRect(left + size * 0.28 + sway, top + size * 0.74 + bob, size * 0.10, size * 0.18);
      vctx.fillRect(left + size * 0.60 + sway, top + size * 0.74 + bob, size * 0.10, size * 0.18);
    }

    if (enemy.pendingShot && enemy.chargeUntil > now) {
      const charge = 1 - (enemy.chargeUntil - now) / (enemy.type === "b" ? 0.68 : enemy.type === "h" ? 0.5 : 0.36);
      vctx.strokeStyle = rgba(enemy.type === "b" ? "#d77cff" : enemy.type === "h" ? "#9ee86f" : "#ff8a4a", 0.35 + charge * 0.5);
      vctx.lineWidth = 2;
      vctx.beginPath();
      vctx.arc(left + size * 0.5, top + size * 0.46, size * (0.14 + charge * 0.08), 0, Math.PI * 2);
      vctx.stroke();
    }
    vctx.fillStyle = "rgba(10,14,22,0.75)";
    vctx.fillRect(left + size * 0.16, top - 6, size * 0.68, 4);
    vctx.fillStyle = hpRatio > 0.55 ? "#71e394" : hpRatio > 0.25 ? "#f5c96b" : "#ff6f6f";
    vctx.fillRect(left + size * 0.16, top - 6, size * 0.68 * hpRatio, 4);
  }

  function drawCorpseDetails(left, top, size, corpse, shade, now) {
    const base = ENEMY_TYPES[corpse.type].color;
    const age = Math.min(1, (now - corpse.createdAt) / 6);
    const alpha = 0.45 * (1 - age * 0.4);
    vctx.fillStyle = rgba(base, alpha);
    vctx.fillRect(left + size * 0.18, top + size * 0.58, size * 0.64, size * 0.18);
    vctx.fillRect(left + size * 0.32, top + size * 0.48, size * 0.22, size * 0.12);
    vctx.fillStyle = rgba("#0c1218", 0.24 + shade * 0.2);
    vctx.fillRect(left + size * 0.24, top + size * 0.72, size * 0.5, size * 0.05);
  }

  function drawPickupDetails(left, top, size, pickup, shade, now) {
    const pulse = 0.78 + Math.sin(now * 6) * 0.12;
    const base = pickup.kind === "m" ? "#79f0c0" : pickup.kind === "a" ? "#ffd26a" : pickup.kind === "K" ? "#7fd8ff" : "#ffcf9a";
    vctx.fillStyle = rgba(base, 0.35 + shade * 0.5 * pulse);
    vctx.fillRect(left + size * 0.22, top + size * 0.22, size * 0.56, size * 0.56);
    vctx.fillStyle = rgba("#ffffff", 0.28 + shade * 0.35);
    if (pickup.kind === "m") vctx.fillRect(left + size * 0.43, top + size * 0.28, size * 0.14, size * 0.44);
    if (pickup.kind === "m") vctx.fillRect(left + size * 0.29, top + size * 0.42, size * 0.42, size * 0.14);
    if (pickup.kind === "a") {
      vctx.fillRect(left + size * 0.34, top + size * 0.28, size * 0.32, size * 0.16);
      vctx.fillRect(left + size * 0.28, top + size * 0.48, size * 0.44, size * 0.12);
    }
    if (pickup.kind === "K") {
      vctx.fillStyle = rgba("#dff7ff", 0.65 + shade * 0.2);
      vctx.fillRect(left + size * 0.2, top + size * 0.2, size * 0.6, size * 0.6);
      vctx.fillStyle = rgba("#7fd8ff", 0.95);
      vctx.fillRect(left + size * 0.32, top + size * 0.3, size * 0.18, size * 0.36);
      vctx.fillRect(left + size * 0.48, top + size * 0.42, size * 0.16, size * 0.12);
      vctx.fillRect(left + size * 0.58, top + size * 0.5, size * 0.12, size * 0.08);
      vctx.strokeStyle = rgba("#f4fdff", 0.85);
      vctx.lineWidth = 2;
      vctx.strokeRect(left + size * 0.2, top + size * 0.2, size * 0.6, size * 0.6);
    }
    if (pickup.kind === "s" || pickup.kind === "c") {
      vctx.fillRect(left + size * 0.28, top + size * 0.44, size * 0.44, size * 0.12);
      vctx.fillRect(left + size * 0.46, top + size * 0.28, size * 0.2, size * 0.12);
    }
  }
  function drawWorldEffects(now) {
    for (const fx of state.effects) {
      if (fx.kind === "muzzle") {
        const alpha = Math.max(0, fx.ttl / fx.maxTtl) * 0.85;
        vctx.fillStyle = rgba(fx.color, alpha);
        vctx.beginPath();
        vctx.moveTo(fx.sx - fx.size * 0.2, fx.sy + fx.size * 0.16);
        vctx.lineTo(fx.sx + fx.size, fx.sy);
        vctx.lineTo(fx.sx - fx.size * 0.18, fx.sy - fx.size * 0.24);
        vctx.closePath();
        vctx.fill();
      } else if (fx.kind === "smoke") {
        const alpha = Math.max(0, fx.ttl / fx.maxTtl) * 0.45;
        vctx.fillStyle = `rgba(210,220,235,${alpha})`;
        vctx.beginPath();
        vctx.arc(fx.x, fx.y, fx.size, 0, Math.PI * 2);
        vctx.fill();
      } else if (fx.kind === "casing") {
        const alpha = Math.max(0, fx.ttl / fx.maxTtl) * 0.9;
        vctx.save();
        vctx.translate(fx.x, fx.y);
        vctx.rotate(fx.rot);
        vctx.fillStyle = `rgba(214,184,96,${alpha})`;
        vctx.fillRect(-fx.size * 0.6, -fx.size * 0.25, fx.size * 1.2, fx.size * 0.5);
        vctx.fillStyle = `rgba(255,234,170,${alpha})`;
        vctx.fillRect(fx.size * 0.18, -fx.size * 0.2, fx.size * 0.24, fx.size * 0.4);
        vctx.restore();
      } else if (fx.kind === "tracer") {
        const end = projectToView(fx.x2, fx.y2);
        if (!end) continue;
        const alpha = Math.max(0, fx.ttl / fx.maxTtl) * 0.8;
        vctx.strokeStyle = rgba(fx.color, alpha);
        vctx.lineWidth = 1 + alpha * 1.6;
        vctx.beginPath();
        vctx.moveTo(VIEW_W / 2, VIEW_H - 46);
        vctx.lineTo(end.x, Math.min(VIEW_H - 20, end.y + end.size * 0.08));
        vctx.stroke();
      } else if (fx.kind === "particle") {
        const pt = projectToView(fx.x, fx.y);
        if (!pt) continue;
        const alpha = Math.max(0, fx.ttl / fx.maxTtl);
        const size = Math.max(1, pt.size * 0.05 * fx.size);
        vctx.fillStyle = rgba(fx.color, alpha);
        vctx.fillRect(pt.x - size * 0.5, pt.y - pt.size * 0.06 - size * 0.5, size, size);
      }
    }
  }
  function renderWorld(now) {
    const p = state.player;
    const depth = new Array(VIEW_W);

    for (let y = 0; y < VIEW_H; y++) {
      const t = y / VIEW_H;
      const ceil = y < VIEW_H / 2;
      for (let x = 0; x < VIEW_W; x++) {
        const i = (y * VIEW_W + x) * 4;
        if (ceil) {
          const band = Math.sin((x / VIEW_W) * Math.PI * 6 + t * 5) * 8;
          frameData[i] = 34 + t * 44 + band;
          frameData[i + 1] = 56 + t * 34 + band * 0.65;
          frameData[i + 2] = 96 + t * 46 + band * 0.55;
        } else {
          const k = (y - VIEW_H / 2) / (VIEW_H / 2);
          const strip = ((Math.floor(x / 20) + Math.floor(y / 16)) % 2) * 10;
          frameData[i] = 58 - k * 16 + strip;
          frameData[i + 1] = 44 - k * 10 + strip * 0.8;
          frameData[i + 2] = 28 - k * 8 + strip * 0.45;
        }
        frameData[i + 3] = 255;
      }
    }

    for (let x = 0; x < VIEW_W; x++) {
      const cam = (x / VIEW_W - 0.5) * FOV;
      const ray = castRay(p.angle + cam);
      const corrected = ray.dist * Math.cos(cam);
      depth[x] = corrected;

      const wallH = Math.min(VIEW_H, Math.floor((VIEW_H * 0.92) / Math.max(0.0001, corrected)));
      const top = Math.max(0, Math.floor(VIEW_H / 2 - wallH / 2));
      const bottom = Math.min(VIEW_H - 1, top + wallH);
      const tex = ray.hit === "D" ? TEX_DOOR : TEX_STONE;
      const tx = Math.floor(ray.hitOffset * TEX);

      for (let y = top; y <= bottom; y++) {
        const ty = Math.floor(((y - top) / Math.max(1, wallH)) * TEX);
        const pix = texSample(tex, tx, ty);
        const distShade = Math.max(0.28, 1.08 - corrected / MAX_DIST);
        const sideShade = ray.side === "v" ? 0.93 : 1.08;
        const shade = distShade * sideShade;
        putPixel(x, y, Math.floor(pix[0] * shade), Math.floor(pix[1] * shade), Math.floor(pix[2] * shade));
      }
    }

    vctx.putImageData(frameImg, 0, 0);

    const sprites = [];
    for (const pu of state.pickups) {
      const dx = pu.x - p.x;
      const dy = pu.y - p.y;
      const d = Math.hypot(dx, dy);
      const ang = wrapAngle(Math.atan2(dy, dx) - p.angle);
      if (Math.abs(ang) <= FOV * 0.7) sprites.push({ kind: "pickup", data: pu, d, ang });
    }
    for (const e of state.enemies) {
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy);
      const ang = wrapAngle(Math.atan2(dy, dx) - p.angle);
      if (Math.abs(ang) <= FOV * 0.7) sprites.push({ kind: "enemy", data: e, d, ang });
    }
    for (const corpse of state.corpses) {
      const dx = corpse.x - p.x;
      const dy = corpse.y - p.y;
      const d = Math.hypot(dx, dy);
      const ang = wrapAngle(Math.atan2(dy, dx) - p.angle);
      if (Math.abs(ang) <= FOV * 0.75) sprites.push({ kind: "corpse", data: corpse, d, ang });
    }
    for (const proj of state.projectiles) {
      const dx = proj.x - p.x;
      const dy = proj.y - p.y;
      const d = Math.hypot(dx, dy);
      const ang = wrapAngle(Math.atan2(dy, dx) - p.angle);
      if (Math.abs(ang) <= FOV * 0.8) sprites.push({ kind: "projectile", data: proj, d, ang });
    }
    sprites.sort((a, b) => b.d - a.d);

    for (const s of sprites) {
      const screenX = Math.floor((0.5 + s.ang / FOV) * VIEW_W);
      const scaleBoost = s.kind === "enemy" ? (s.data.type === "b" ? 1.36 : s.data.type === "h" ? 1.24 : 1.18) : s.kind === "corpse" ? 1.08 : 1;
      const size = Math.min(VIEW_H * 0.84, ((VIEW_H * 0.72) / s.d) * scaleBoost);
      const top = Math.floor(VIEW_H / 2 - size * 0.5);
      const left = Math.floor(screenX - size * 0.5);
      const right = Math.floor(screenX + size * 0.5);
      const shade = Math.max(0.2, 1 - s.d / MAX_DIST);
      const visibleSpans = [];
      let spanStart = null;

      for (let sx = left; sx <= right; sx++) {
        if (sx < 0 || sx >= VIEW_W) continue;
        if (depth[sx] < s.d) {
          if (spanStart !== null) {
            visibleSpans.push([spanStart, sx - 1]);
            spanStart = null;
          }
          continue;
        }
        if (spanStart === null) spanStart = sx;
        const tx = (sx - left) / Math.max(1, right - left);

        for (let sy = 0; sy < size; sy++) {
          const y = top + sy;
          if (y < 0 || y >= VIEW_H) continue;
          const ty = sy / Math.max(1, size);
          let rgb;

          if (s.kind === "enemy") {
            const hurt = now - s.data.hurtAt < 0.12;
            if (hurt) rgb = [255, 240, 240];
            else {
              const base = ENEMY_TYPES[s.data.type].color;
              rgb = hexToRgb(base);
            }
            const vignette = 0.82 + (1 - Math.abs(tx - 0.5) * 1.8) * 0.18;
            const contour = 0.85 + (1 - Math.abs(ty - 0.55) * 1.5) * 0.15;
            vctx.fillStyle = `rgb(${Math.floor(rgb[0] * shade * vignette * contour)},${Math.floor(rgb[1] * shade * vignette * contour)},${Math.floor(rgb[2] * shade * vignette * contour)})`;
          } else if (s.kind === "corpse") {
            rgb = hexToRgb(ENEMY_TYPES[s.data.type].color);
            const fade = 0.35 + (1 - ty) * 0.12;
            vctx.fillStyle = `rgb(${Math.floor(rgb[0] * shade * fade)},${Math.floor(rgb[1] * shade * fade)},${Math.floor(rgb[2] * shade * fade)})`;
          } else if (s.kind === "projectile") {
            const base = s.data.color;
            rgb = hexToRgb(base);
            const glow = Math.max(0, 1 - Math.hypot(tx - 0.5, ty - 0.5) * 1.7);
            if (glow <= 0) continue;
            vctx.fillStyle = `rgb(${Math.floor(rgb[0] * shade * glow)},${Math.floor(rgb[1] * shade * glow)},${Math.floor(rgb[2] * shade * glow)})`;
          } else {
            rgb = s.data.kind === "m" ? [94, 230, 178] : s.data.kind === "a" ? [242, 194, 76] : s.data.kind === "K" ? [119, 195, 255] : [255, 213, 141];
            const pulse = 0.8 + Math.sin(now * 7 + tx * 10) * 0.2;
            vctx.fillStyle = `rgb(${Math.floor(rgb[0] * shade * pulse)},${Math.floor(rgb[1] * shade * pulse)},${Math.floor(rgb[2] * shade * pulse)})`;
          }
          vctx.fillRect(sx, y, 1, 1);
        }
      }
      if (spanStart !== null) visibleSpans.push([spanStart, Math.min(right, VIEW_W - 1)]);

      if (visibleSpans.length && (s.kind === "enemy" || s.kind === "corpse" || s.kind === "pickup")) {
        vctx.save();
        vctx.beginPath();
        for (const [start, end] of visibleSpans) {
          vctx.rect(start, Math.max(0, top), Math.max(1, end - start + 1), Math.min(VIEW_H, Math.ceil(size)));
        }
        vctx.clip();
        if (s.kind === "enemy") drawEnemyDetails(left, top, size, s.data, shade, now);
        if (s.kind === "corpse") drawCorpseDetails(left, top, size, s.data, shade, now);
        if (s.kind === "pickup") drawPickupDetails(left, top, size, s.data, shade, now);
        vctx.restore();
      }
    }
    drawWorldEffects(now);
    drawWeaponViewLow(now);

    if (now < p.fireAt) {
      const flash = Math.max(0, (p.fireAt - now) / WEAPONS[p.weapon].fireRate);
      vctx.fillStyle = `rgba(255,220,140,${Math.min(0.24, flash * 0.24)})`;
      vctx.fillRect(VIEW_W / 2 - 18, VIEW_H - 88, 36, 30);
    }

    if (now - p.hurtAt < 0.12) {
      vctx.fillStyle = "rgba(220,20,40,0.24)";
      vctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  function composeMain(now) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    const shakeX = state.shake ? (Math.random() * 2 - 1) * state.shake : 0;
    const shakeY = state.shake ? (Math.random() * 2 - 1) * state.shake * 0.6 : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    ctx.drawImage(viewCanvas, 0, 0, W, H);
    ctx.restore();

    const aimTarget = findAimTarget();
    ctx.strokeStyle = aimTarget ? "rgba(255,120,120,0.95)" : "rgba(255,255,255,0.85)";
    ctx.lineWidth = aimTarget ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 8, H / 2);
    ctx.lineTo(W / 2 + 8, H / 2);
    ctx.moveTo(W / 2, H / 2 - 8);
    ctx.lineTo(W / 2, H / 2 + 8);
    ctx.stroke();

    if (now - state.lastHitAt < 0.16) {
      ctx.strokeStyle = "rgba(255,240,180,0.95)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 18, H / 2 - 18);
      ctx.lineTo(W / 2 - 10, H / 2 - 10);
      ctx.moveTo(W / 2 + 18, H / 2 - 18);
      ctx.lineTo(W / 2 + 10, H / 2 - 10);
      ctx.moveTo(W / 2 - 18, H / 2 + 18);
      ctx.lineTo(W / 2 - 10, H / 2 + 10);
      ctx.moveTo(W / 2 + 18, H / 2 + 18);
      ctx.lineTo(W / 2 + 10, H / 2 + 10);
      ctx.stroke();
    }

    if (now - state.lastShotAt < 0.55 && state.lastShotResult) {
      const positive = state.lastShotResult.includes("HIT") || state.lastShotResult.includes("KILL");
      const warning = state.lastShotResult === "RELOAD" || state.lastShotResult === "EMPTY";
      ctx.fillStyle = positive ? "rgba(255,228,162,0.96)" : warning ? "rgba(255,210,120,0.96)" : "rgba(255,140,140,0.96)";
      ctx.font = "bold 24px Trebuchet MS";
      ctx.textAlign = "center";
      ctx.fillText(state.lastShotResult, W / 2, H / 2 + 44);
      ctx.textAlign = "left";
    }

    const objective = state.started ? findObjective() : null;
    if (state.started) {
      drawObjectiveArrow(objective);
      drawMinimap(objective);
    }
    const prompt = getInteractionPrompt(objective);
    if (prompt) {
      ctx.fillStyle = "rgba(8,12,18,0.72)";
      ctx.fillRect(W / 2 - 170, H - 132, 340, 30);
      ctx.strokeStyle = objective && objective.label.includes("DOOR") ? "rgba(255,210,122,0.8)" : "rgba(127,216,255,0.8)";
      ctx.strokeRect(W / 2 - 170, H - 132, 340, 30);
      ctx.fillStyle = "#f6f1de";
      ctx.font = "bold 18px Trebuchet MS";
      ctx.textAlign = "center";
      ctx.fillText(prompt, W / 2, H - 112);
      ctx.textAlign = "left";
    }
    if (state.combo > 1) {
      ctx.fillStyle = "rgba(12,18,26,0.78)";
      ctx.fillRect(16, 16, 154, 42);
      ctx.strokeStyle = "rgba(255,210,120,0.8)";
      ctx.strokeRect(16, 16, 154, 42);
      ctx.fillStyle = "#ffd77a";
      ctx.font = "bold 28px Trebuchet MS";
      ctx.fillText(`COMBO x${state.combo}`, 28, 44);
    }

    if (!state.started) {
      ctx.fillStyle = "rgba(6,10,18,0.78)";
      ctx.fillRect(74, 84, W - 148, H - 168);
      ctx.strokeStyle = "rgba(255,212,120,0.65)";
      ctx.lineWidth = 2;
      ctx.strokeRect(74, 84, W - 148, H - 168);
      ctx.textAlign = "left";
      ctx.fillStyle = "#ffd77a";
      ctx.font = "bold 28px Trebuchet MS";
      ctx.fillText(state.briefingTag, 118, 138);
      ctx.fillStyle = "#f7efe1";
      ctx.font = "bold 56px Trebuchet MS";
      ctx.fillText(state.briefingTitle, 118, 192);
      ctx.font = "23px Trebuchet MS";
      ctx.fillStyle = "#d5dfef";
      ctx.fillText("Push through the arena, clear hostiles, collect keys, and keep moving.", 118, 236);
      ctx.fillText("WASD or arrows move, mouse/arrow keys turn, Space/click fires, E uses, F fullscreen.", 118, 266);
      ctx.fillStyle = "#f2e3b2";
      ctx.fillText(state.briefingHint, 118, 308);
      ctx.fillStyle = "#9fb6d8";
      ctx.fillText(`Arsenal: ${WEAPONS[state.player.weapon].name} ready | Target sector ${state.level}/${TOTAL_LEVELS}`, 118, 350);
    }
  }

  function checkState(now) {
    const p = state.player;
    if (p.health <= 0) {
      state.running = false;
      setOverlay("You died. Press Enter to retry level.", 0);
      return;
    }

    const tx = Math.floor(p.x);
    const ty = Math.floor(p.y);
    if (cell(tx, ty) === "E") {
      if (state.enemies.length > 0) {
        setOverlay(`Exit sealed: ${state.enemies.length} enemies left`, 1);
      } else if (state.level < TOTAL_LEVELS) {
        loadLevel(state.level + 1);
      } else {
        state.running = false;
        state.win = true;
        setOverlay(`You beat all ${TOTAL_LEVELS} levels. Score ${state.score}. Time ${Math.floor(now - state.startedAt)}s. Press Enter to restart.`, 0);
      }
    }
  }
  function updateHud(now) {
    const p = state.player;
    const objective = findObjective();
    const objText = objective ? `${objective.label} ${objective.distance.toFixed(1)}m` : "NONE";
    const telegraphs = state.enemies.filter((e) => e.pendingShot && e.chargeUntil > now).length;
    const status = !state.started ? "Briefing" : p.pendingReload && now < p.reloadAt ? "Reloading" : state.paused ? "Paused" : state.running ? "Live" : state.win ? "Victory" : "Dead";
    const comboText = state.combo > 1 ? ` | Combo x${state.combo}` : "";
    const shotText = now - state.lastShotAt < 0.9 && state.lastShotResult ? ` | Shot ${state.lastShotResult}` : "";
    hud.textContent = `Level ${state.level}/${TOTAL_LEVELS} | HP ${Math.max(0, Math.ceil(p.health))} | Mag ${p.clip}/${WEAPONS[p.weapon].clipSize} | Reserve ${p.ammoReserve} | Weapon ${WEAPONS[p.weapon].name} | Keys ${p.keys} | Enemies ${state.enemies.length} | Threat ${telegraphs} | Target ${objText} | Score ${state.score} | Time ${Math.max(0, Math.floor(now - state.startedAt))}s | ${status}${comboText}${shotText}`;
  }

  function tick(dt, now) {
    state.now = now;
    if (state.started && state.running && !state.paused) {
      updatePlayer(dt, now);
      updateEnemies(dt, now);
      updateProjectiles(dt, now);
      updateEffects(dt, now);
      checkState(now);
    } else {
      updateEffects(dt, now);
    }
    if (overlay.textContent && state.overlayUntil !== Infinity && now >= state.overlayUntil) overlay.textContent = "";

    renderWorld(now);
    composeMain(now);
    updateHud(now);
  }

  let last = performance.now();
  function frame(nowMs) {
    const now = nowMs / 1000;
    const dt = Math.min(0.033, now - last / 1000);
    last = nowMs;
    tick(dt, now);
    requestAnimationFrame(frame);
  }

  document.addEventListener("keydown", (e) => {
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyF"].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if ((e.code === "Enter" || e.code === "Space") && !state.started) {
      startMission();
      return;
    }
    if (e.code === "KeyE") tryOpenDoor();
    if (e.code === "Digit1") switchWeapon("pistol");
    if (e.code === "Digit2") switchWeapon("shotgun");
    if (e.code === "Digit3") switchWeapon("chaingun");
    if (e.code === "KeyR") startReload(state.now);
    if (e.code === "KeyM") state.showMinimap = !state.showMinimap;
    if (e.code === "KeyF") {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen?.();
    }
    if (e.code === "KeyP" && state.running && state.started) {
      state.paused = !state.paused;
      overlay.textContent = state.paused ? "Paused. Press P to continue." : "";
      state.overlayUntil = state.paused ? Infinity : 0;
    }
    if (e.code === "Enter" && !state.running) {
      initAudio();
      state.audioCtx?.resume?.();
      loadLevel(state.win ? 1 : state.level, state.win);
      state.started = true;
      setOverlay(state.win ? "New run live. Clear the sector." : "Retry live. Push forward.", 1.8);
    }
  });

  document.addEventListener("keyup", (e) => keys.delete(e.code));

  window.addEventListener("resize", resizeDisplay);

  canvas.addEventListener("mousedown", () => {
    if (!state.started) startMission();
    mouse.down = true;
    if (document.pointerLockElement !== canvas) canvas.requestPointerLock();
  });

  document.addEventListener("mouseup", () => { mouse.down = false; });

  document.addEventListener("mousemove", (e) => {
    if (document.pointerLockElement === canvas && state.running && !state.paused) {
      state.player.angle = wrapAngle(state.player.angle + e.movementX * MOUSE_SENS);
    }
  });

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  window.render_game_to_text = () => JSON.stringify({
    coordinateSystem: "origin top-left; x increases right; y increases down; angle in radians",
    mode: !state.started ? "briefing" : state.paused ? "paused" : state.running ? "live" : state.win ? "victory" : "dead",
    level: state.level,
    player: {
      x: Number(state.player.x.toFixed(2)),
      y: Number(state.player.y.toFixed(2)),
      angle: Number(state.player.angle.toFixed(3)),
      health: Number(state.player.health.toFixed(1)),
      clip: state.player.clip,
      reserve: state.player.ammoReserve,
      weapon: state.player.weapon,
      reloading: state.player.pendingReload && state.now < state.player.reloadAt,
      keys: state.player.keys
    },
    objective: (() => {
      const target = findObjective();
      return target ? { label: target.label, x: Number(target.x.toFixed(2)), y: Number(target.y.toFixed(2)), distance: Number(target.distance.toFixed(2)), routeDistance: typeof target.routeDistance === "number" ? Number(target.routeDistance.toFixed(2)) : null, waypoint: target.waypoint ? { x: Number(target.waypoint.x.toFixed(2)), y: Number(target.waypoint.y.toFixed(2)) } : null } : null;
    })(),
    enemies: state.enemies.map((e) => ({
      type: e.type,
      x: Number(e.x.toFixed(2)),
      y: Number(e.y.toFixed(2)),
      hp: Number(e.hp.toFixed(1))
    })),
    projectiles: state.projectiles.map((p) => ({
      x: Number(p.x.toFixed(2)),
      y: Number(p.y.toFixed(2)),
      damage: p.damage,
      ttl: Number(p.ttl.toFixed(2))
    })),
    pickups: state.pickups.map((pu) => ({ kind: pu.kind, x: Number(pu.x.toFixed(2)), y: Number(pu.y.toFixed(2)) })),
    combo: state.combo,
    effects: state.effects.length,
    overlay: overlay.textContent,
    lastShotResult: state.lastShotResult
  });

  window.__route_debug = () => ({
    mode: !state.started ? "briefing" : state.paused ? "paused" : state.running ? "live" : state.win ? "victory" : "dead",
    level: state.level,
    started: state.started,
    player: {
      x: state.player.x,
      y: state.player.y,
      angle: state.player.angle,
      health: state.player.health,
      clip: state.player.clip,
      reserve: state.player.ammoReserve,
      weapon: state.player.weapon,
      keys: state.player.keys
    },
    objective: (() => {
      const target = findObjective();
      return target ? { label: target.label, x: target.x, y: target.y, distance: target.distance, routeDistance: target.routeDistance ?? null, waypoint: target.waypoint ? { x: target.waypoint.x, y: target.waypoint.y } : null } : null;
    })(),
    aimTarget: (() => {
      const target = findAimTarget();
      return target ? { type: target.type, x: target.x, y: target.y, hp: target.hp } : null;
    })(),
    enemies: state.enemies.map((e) => ({ type: e.type, x: e.x, y: e.y, hp: e.hp })),
    pickups: state.pickups.map((pu) => ({ kind: pu.kind, x: pu.x, y: pu.y })),
    map: state.map.map((row) => row.join(""))
  });

  window.advanceTime = (ms) => {
    const steps = Math.max(1, Math.round(ms / (FIXED_DT * 1000)));
    for (let i = 0; i < steps; i++) tick(FIXED_DT, state.now + FIXED_DT);
  };

  loadLevel(requestedStartLevel, true);
  overlay.textContent = "";
  if (debugAutoStart) startMission();
  state.started = false;
  requestAnimationFrame(frame);
})();


