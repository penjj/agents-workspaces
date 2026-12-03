import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { spawn, type ChildProcess } from "node:child_process";
import { chromium, type Browser } from "playwright-core";

const PORT = 3200;
const BASE = `http://127.0.0.1:${PORT}`;
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

let backend: ChildProcess;
let browser: Browser;

beforeAll(async () => {
  backend = spawn("bun", ["run", "src/server.ts"], {
    cwd: new URL("../backend", import.meta.url).pathname,
    env: { ...process.env, PORT: String(PORT) },
    stdio: "ignore",
  });
  // 轮询健康接口，等到后端真正在服务（最多 5 秒）。
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) break;
    } catch {
      // 端口还没起来，继续等。
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  browser = await chromium.launch({ executablePath: CHROME, headless: true });
});

afterAll(async () => {
  await browser?.close();
  backend?.kill();
});

beforeEach(async () => {
  // 每条用例独立：清掉后端残留任务，避免相互污染。
  await fetch(`${BASE}/api/tasks`, { method: "DELETE" });
});
describe("端到端：浏览器界面创建任务", () => {
  test("打开页面 → 输入标题 → 点击创建 → 列表出现该任务", async () => {
    const page = await browser.newPage();
    await page.goto(BASE);

    expect(await page.locator("h1").textContent()).toBe("任务管理");
    expect(await page.locator('[data-testid="task-item"]').count()).toBe(0);

    await page.locator("#task-input").fill("通过浏览器创建");
    await page.locator("#task-form button").click();

    await page.locator('[data-testid="task-item"]').first().waitFor();
    const items = page.locator('[data-testid="task-item"]');
    expect(await items.count()).toBe(1);
    expect(await items.first().textContent()).toContain("通过浏览器创建");

    // 刷新后仍在：数据确实进了后端，而不是前端临时状态。
    await page.reload();
    await page.locator('[data-testid="task-item"]').first().waitFor();
    expect(await page.locator('[data-testid="task-item"]').count()).toBe(1);

    await page.close();
  }, 20000);

  test("空标题提交时界面显示后端错误且列表不变", async () => {
    const page = await browser.newPage();
    await page.goto(BASE);
    await page.locator("#task-input").fill("   ");
    await page.locator("#task-form button").click();
    await page.waitForFunction(() =>
      (document.querySelector("#task-error")?.textContent ?? "").includes("title 不能为空"),
    );
    expect(await page.locator("#task-error").textContent()).toContain("title 不能为空");
    expect(await page.locator('[data-testid="task-item"]').count()).toBe(0);
    await page.close();
  }, 20000);
});
