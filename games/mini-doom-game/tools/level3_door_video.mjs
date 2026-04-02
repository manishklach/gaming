import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

function parseArgs(argv) {
  const args = {
    url: "http://127.0.0.1:8000/?level=3",
    width: 1600,
    height: 900,
    outDir: "output/web-game",
    videoName: "level3-door-entry.webm",
    screenshotName: "level3-door-entry.png",
    stateName: "level3-door-entry.json",
    headless: true,
    maxSteps: 420,
  };
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === "--url" && next) {
      args.url = next;
      i++;
    } else if (arg === "--width" && next) {
      args.width = parseInt(next, 10);
      i++;
    } else if (arg === "--height" && next) {
      args.height = parseInt(next, 10);
      i++;
    } else if (arg === "--out-dir" && next) {
      args.outDir = next;
      i++;
    } else if (arg === "--video-name" && next) {
      args.videoName = next;
      i++;
    } else if (arg === "--screenshot-name" && next) {
      args.screenshotName = next;
      i++;
    } else if (arg === "--state-name" && next) {
      args.stateName = next;
      i++;
    } else if (arg === "--headless" && next) {
      args.headless = next !== "0" && next !== "false";
      i++;
    } else if (arg === "--max-steps" && next) {
      args.maxSteps = parseInt(next, 10);
      i++;
    }
  }
  return args;
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function gridKey(x, y) {
  return `${x},${y}`;
}

function neighbors(map, x, y) {
  const out = [];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [dx, dy] of dirs) {
    const nx = x + dx;
    const ny = y + dy;
    if (ny < 0 || ny >= map.length || nx < 0 || nx >= map[0].length) continue;
    const c = map[ny][nx];
    if (c === "#" || c === "D") continue;
    out.push([nx, ny]);
  }
  return out;
}

function heuristic(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

function findPath(mapRows, start, goal) {
  const open = [{ x: start.x, y: start.y, g: 0, f: heuristic(start.x, start.y, goal.x, goal.y) }];
  const came = new Map();
  const gScore = new Map([[gridKey(start.x, start.y), 0]]);
  const seen = new Set();

  while (open.length) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift();
    const key = gridKey(cur.x, cur.y);
    if (seen.has(key)) continue;
    seen.add(key);

    if (cur.x === goal.x && cur.y === goal.y) {
      const path = [{ x: cur.x, y: cur.y }];
      let walk = key;
      while (came.has(walk)) {
        const prev = came.get(walk);
        path.push(prev);
        walk = gridKey(prev.x, prev.y);
      }
      path.reverse();
      return path;
    }

    for (const [nx, ny] of neighbors(mapRows, cur.x, cur.y)) {
      const nKey = gridKey(nx, ny);
      const tentative = cur.g + 1;
      if (tentative >= (gScore.get(nKey) ?? Infinity)) continue;
      came.set(nKey, { x: cur.x, y: cur.y });
      gScore.set(nKey, tentative);
      open.push({ x: nx, y: ny, g: tentative, f: tentative + heuristic(nx, ny, goal.x, goal.y) });
    }
  }
  return null;
}

async function advance(page, frames) {
  await page.evaluate(async (count) => {
    if (typeof window.advanceTime !== "function") return;
    await window.advanceTime((1000 / 60) * count);
  }, frames);
}

async function tapKey(page, key, frames = 2) {
  await page.keyboard.down(key);
  await advance(page, frames);
  await page.keyboard.up(key);
}

async function holdForward(page, frames = 5) {
  await page.keyboard.down("ArrowUp");
  await advance(page, frames);
  await page.keyboard.up("ArrowUp");
}

async function getDebug(page) {
  return page.evaluate(() => window.__route_debug ? window.__route_debug() : null);
}

function objectiveWaypoint(debug) {
  if (!debug?.objective) return null;
  const start = { x: Math.floor(debug.player.x), y: Math.floor(debug.player.y) };
  const goal = { x: Math.floor(debug.objective.x), y: Math.floor(debug.objective.y) };
  const path = findPath(debug.map, start, goal);
  if (!path || path.length < 2) {
    return { x: debug.objective.x, y: debug.objective.y };
  }
  const next = path[Math.min(2, path.length - 1)];
  return { x: next.x + 0.5, y: next.y + 0.5 };
}

async function steerTowards(page, debug, target) {
  const dx = target.x - debug.player.x;
  const dy = target.y - debug.player.y;
  const desired = Math.atan2(dy, dx);
  const diff = wrapAngle(desired - debug.player.angle);
  if (Math.abs(diff) > 0.09) {
    await tapKey(page, diff > 0 ? "ArrowRight" : "ArrowLeft", Math.min(6, Math.max(1, Math.ceil(Math.abs(diff) / 0.12))));
    return false;
  }
  await holdForward(page, 5);
  return true;
}

function findDoorTile(debug) {
  for (let y = 0; y < debug.map.length; y++) {
    for (let x = 0; x < debug.map[y].length; x++) {
      if (debug.map[y][x] === "D") return { x: x + 0.5, y: y + 0.5, tx: x, ty: y };
    }
  }
  return null;
}

function findDoorApproach(debug, door) {
  const options = [
    { x: door.tx - 1, y: door.ty },
    { x: door.tx + 1, y: door.ty },
    { x: door.tx, y: door.ty - 1 },
    { x: door.tx, y: door.ty + 1 },
  ];
  const start = { x: Math.floor(debug.player.x), y: Math.floor(debug.player.y) };
  let best = null;
  let bestLen = Infinity;
  for (const opt of options) {
    if (opt.y < 0 || opt.y >= debug.map.length || opt.x < 0 || opt.x >= debug.map[0].length) continue;
    if (debug.map[opt.y][opt.x] !== ".") continue;
    const path = findPath(debug.map, start, opt);
    if (!path) continue;
    if (path.length < bestLen) {
      bestLen = path.length;
      best = { x: opt.x + 0.5, y: opt.y + 0.5 };
    }
  }
  return best;
}

async function orientAndUseDoor(page, debug, door) {
  const dx = door.x - debug.player.x;
  const dy = door.y - debug.player.y;
  const desired = Math.atan2(dy, dx);
  const diff = wrapAngle(desired - debug.player.angle);
  if (Math.abs(diff) > 0.08) {
    await tapKey(page, diff > 0 ? "ArrowRight" : "ArrowLeft", Math.min(7, Math.max(1, Math.ceil(Math.abs(diff) / 0.1))));
    return false;
  }
  await page.keyboard.press("KeyE");
  await advance(page, 10);
  return true;
}

async function main() {
  const args = parseArgs(process.argv);
  const outDir = path.resolve(args.outDir);
  const tmpVideoDir = path.join(outDir, "video-temp");
  ensureDir(outDir);
  ensureDir(tmpVideoDir);

  const browser = await chromium.launch({ headless: args.headless });
  const context = await browser.newContext({
    viewport: { width: args.width, height: args.height },
    recordVideo: { dir: tmpVideoDir, size: { width: args.width, height: args.height } },
  });
  const page = await context.newPage();
  await page.goto(args.url, { waitUntil: "networkidle" });

  const canvas = page.locator("canvas").first();
  await canvas.click();
  await advance(page, 6);

  let phase = "start";
  let lastDoorState = true;
  let doorOpenFrames = 0;

  for (let step = 0; step < args.maxSteps; step++) {
    const debug = await getDebug(page);
    if (!debug) throw new Error("window.__route_debug is unavailable");

    if (!debug.started) {
      await page.keyboard.press("Enter");
      await advance(page, 8);
      continue;
    }
    if (debug.mode !== "live") break;

    const door = findDoorTile(debug);
    if (!door) {
      phase = "inside";
      doorOpenFrames += 1;
      await holdForward(page, 6);
      if (doorOpenFrames > 20) break;
      continue;
    }

    if (debug.player.keys <= 0) {
      phase = "key";
      const target = objectiveWaypoint(debug);
      if (!target) break;
      await steerTowards(page, debug, target);
      continue;
    }

    phase = "door";
    const dist = Math.hypot(debug.player.x - door.x, debug.player.y - door.y);
    if (dist > 1.1) {
      const approach = objectiveWaypoint(debug) || door;
      await steerTowards(page, debug, approach);
      continue;
    }

    const used = await orientAndUseDoor(page, debug, door);
    if (!used) continue;

    const after = await getDebug(page);
    if (findDoorTile(after)) {
      await holdForward(page, 8);
      await page.keyboard.press("KeyE");
      await advance(page, 10);
    }
  }

  const finalDebug = await getDebug(page);
  const screenshotPath = path.join(outDir, args.screenshotName);
  const statePath = path.join(outDir, args.stateName);
  await canvas.screenshot({ path: screenshotPath, type: "png" });
  fs.writeFileSync(statePath, JSON.stringify(finalDebug, null, 2));

  const video = page.video();
  await page.close();
  await context.close();
  const rawVideoPath = await video.path();
  const finalVideoPath = path.join(outDir, args.videoName);
  fs.copyFileSync(rawVideoPath, finalVideoPath);
  await browser.close();

  console.log(JSON.stringify({ videoPath: finalVideoPath, screenshotPath, statePath, final: finalDebug }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

