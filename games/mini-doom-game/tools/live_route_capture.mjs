import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

function parseArgs(argv) {
  const args = {
    url: "http://127.0.0.1:8000",
    width: 1600,
    height: 900,
    screenshotDir: "output/web-game",
    imageName: "live-route-local.png",
    stateName: "live-route-local-state.json",
    headless: true,
    maxSteps: 260,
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
    } else if (arg === "--screenshot-dir" && next) {
      args.screenshotDir = next;
      i++;
    } else if (arg === "--image-name" && next) {
      args.imageName = next;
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
  const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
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
  const map = mapRows;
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

    for (const [nx, ny] of neighbors(map, cur.x, cur.y)) {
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

async function getDebug(page) {
  return page.evaluate(() => window.__route_debug ? window.__route_debug() : null);
}

async function captureCanvas(page, outPath) {
  const canvas = page.locator("canvas").first();
  await canvas.screenshot({ path: outPath, type: "png" });
}

function pickWaypoint(debug) {
  if (!debug?.objective) return null;
  const start = { x: Math.floor(debug.player.x), y: Math.floor(debug.player.y) };
  const goal = { x: Math.floor(debug.objective.x), y: Math.floor(debug.objective.y) };
  const path = findPath(debug.map, start, goal);
  if (!path || path.length < 2) {
    return { x: debug.objective.x, y: debug.objective.y, pathLen: 0 };
  }
  const next = path[Math.min(2, path.length - 1)];
  return { x: next.x + 0.5, y: next.y + 0.5, pathLen: path.length };
}

async function main() {
  const args = parseArgs(process.argv);
  const screenshotDir = path.resolve(args.screenshotDir);
  ensureDir(screenshotDir);

  const browser = await chromium.launch({ headless: args.headless });
  const page = await browser.newPage({ viewport: { width: args.width, height: args.height } });
  await page.goto(args.url, { waitUntil: "networkidle" });

  const canvas = page.locator("canvas").first();
  await canvas.click();
  await advance(page, 6);

  let lastPos = null;
  let stuckCount = 0;

  for (let step = 0; step < args.maxSteps; step++) {
    const debug = await getDebug(page);
    if (!debug) throw new Error("window.__route_debug is unavailable");

    if (!debug.started) {
      await page.keyboard.press("Enter");
      await advance(page, 8);
      continue;
    }

    if (debug.mode !== "live") break;

    const waypoint = pickWaypoint(debug);
    if (!waypoint) break;

    const dx = waypoint.x - debug.player.x;
    const dy = waypoint.y - debug.player.y;
    const desired = Math.atan2(dy, dx);
    const diff = wrapAngle(desired - debug.player.angle);

    if (debug.aimTarget && debug.player.clip > 0) {
      const adx = debug.aimTarget.x - debug.player.x;
      const ady = debug.aimTarget.y - debug.player.y;
      const aimDiff = Math.abs(wrapAngle(Math.atan2(ady, adx) - debug.player.angle));
      const dist = Math.hypot(adx, ady);
      if (dist < 9.5 && aimDiff < 0.14) {
        await tapKey(page, "Space", 2);
        await advance(page, 4);
        continue;
      }
    }

    if (Math.abs(diff) > 0.09) {
      await tapKey(page, diff > 0 ? "ArrowRight" : "ArrowLeft", Math.min(6, Math.max(1, Math.ceil(Math.abs(diff) / 0.12))));
      continue;
    }

    await page.keyboard.down("ArrowUp");
    await advance(page, 5);
    await page.keyboard.up("ArrowUp");

    const nowPos = { x: debug.player.x, y: debug.player.y };
    if (lastPos) {
      const moved = Math.hypot(nowPos.x - lastPos.x, nowPos.y - lastPos.y);
      if (moved < 0.03) {
        stuckCount += 1;
      } else {
        stuckCount = 0;
      }
    }
    lastPos = nowPos;

    if (stuckCount >= 2) {
      await tapKey(page, diff >= 0 ? "KeyD" : "KeyA", 6);
      await advance(page, 3);
      stuckCount = 0;
    }
  }

  const finalDebug = await getDebug(page);
  const imagePath = path.join(screenshotDir, args.imageName);
  const statePath = path.join(screenshotDir, args.stateName);
  await captureCanvas(page, imagePath);
  fs.writeFileSync(statePath, JSON.stringify(finalDebug, null, 2));

  console.log(JSON.stringify({ imagePath, statePath, final: finalDebug }, null, 2));
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
