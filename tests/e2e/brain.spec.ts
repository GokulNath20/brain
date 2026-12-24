import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const { stats } = JSON.parse(readFileSync('src/generated/graph.json', 'utf8')) as { stats: { projects: number } };

interface Point { x: number; y: number; r: number; visible: boolean }
interface Probe {
  node(id: string): Point; edge(id: string, t?: number): Point; level(id: string): number;
  pick(x: number, y: number): { node: number; edge: number };
  state(): { selected: string | null; selectedEdge: string | null; hover: string | null; hoverEdge: string | null; mode: string };
}
declare global { interface Window { __brain: Probe } }

const problems = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const list: string[] = [];
  problems.set(page, list);
  page.on('pageerror', (e) => list.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') list.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) list.push(`${r.status()} ${r.url()}`); });
});
test.afterEach(({ page }) => { expect(problems.get(page)).toEqual([]); });

const open = async (page: Page, query = '') => {
  await page.goto(`/?quality=low&debug${query}`);
  await page.waitForFunction(() => window.__brain && window.__brain.node('react-native').visible);
  await expect(page.getByRole('status')).toHaveCount(0);
};
/** Waits until a neuron stops moving on screen, then returns where it is. */
const settled = async (page: Page, id: string) => {
  let last = { x: -1, y: -1 };
  for (let i = 0; i < 60; i++) {
    const p = await page.evaluate((n) => { const { x, y } = window.__brain.node(n); return { x, y }; }, id);
    if (Math.hypot(p.x - last.x, p.y - last.y) < 1.5) return p;
    last = p;
    await page.waitForTimeout(350);
  }
  throw new Error(`${id} never settled`);
};
const state = (page: Page) => page.evaluate(() => { const { selected, selectedEdge, hover, mode } = window.__brain.state(); return { selected, selectedEdge, hover, mode }; });

test('opens on the brain with counted statistics', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle(/Gokul Nath Vina/);
  await expect(page.getByTestId('stats')).toContainText(`Projects${stats.projects}`);
  expect((await state(page)).mode).toBe('brain');
});

test('hovering lights a neuron, clicking opens it', async ({ page }) => {
  await open(page, '&mode=projects');
  const p = await settled(page, 'mobile-maths');
  await page.mouse.move(p.x, p.y);
  await expect.poll(async () => (await state(page)).hover).toBe('mobile-maths');
  await expect.poll(() => page.evaluate(() => window.__brain.level('cloud-functions'))).toBeGreaterThan(0.8);
  await expect.poll(() => page.evaluate(() => window.__brain.level('blender'))).toBeLessThan(0.2);
  await page.mouse.click(p.x, p.y);
  const panel = page.getByTestId('panel');
  await expect(panel.getByRole('heading', { level: 2 })).toHaveText('Mobile Maths');
  await expect(panel).toContainText('Projects with the most in common');
  await expect(page).toHaveURL(/node=mobile-maths/);
  // Moving on through a related neuron.
  await panel.getByRole('button', { name: 'Zustand' }).click();
  await expect(panel.getByRole('heading', { level: 2 })).toHaveText('Zustand');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
});

test('clicking a connection explains it', async ({ page }) => {
  await open(page, '&mode=projects');
  await settled(page, 'fintellium');
  const id = 'fintellium~offline-first';
  const spot = await page.evaluate((e) => {
    const names = [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7];
    for (const t of names) {
      const p = window.__brain.edge(e, t), hit = window.__brain.pick(p.x, p.y);
      if (hit.node < 0 && hit.edge >= 0) return { x: p.x, y: p.y };
    }
    return null;
  }, id);
  expect(spot).not.toBeNull();
  await page.mouse.move(spot!.x, spot!.y);
  await page.mouse.click(spot!.x, spot!.y);
  await expect.poll(async () => (await state(page)).selectedEdge).not.toBeNull();
  await expect(page.getByTestId('panel')).toContainText('The website says');
});

test('search finds a neuron and flies to it', async ({ page }) => {
  await open(page);
  await page.keyboard.press('/');
  const box = page.getByPlaceholder('Explore my brain...');
  await expect(box).toBeFocused();
  await box.fill('three');
  await expect(page.getByRole('option').first()).toContainText('three.js');
  await box.press('Enter');
  await expect(page.getByTestId('panel').getByRole('heading', { level: 2 })).toHaveText('three.js');
  const p = await settled(page, 'threejs');
  // Centred in the space between the two side panels.
  expect(Math.abs(p.x - 575)).toBeLessThan(90);
  expect(Math.abs(p.y - 400)).toBeLessThan(90);
  await box.fill('zzqx');
  await expect(page.getByText('Nothing matches')).toBeVisible();
});

test('every mode opens and shows its own list', async ({ page }) => {
  await open(page);
  const go = (name: string) => page.getByRole('navigation', { name: 'Ways to explore' }).getByRole('button', { name }).click();
  const list = page.getByRole('complementary', { name: 'Browse' });
  await go('Projects');
  await expect(list.getByRole('listitem')).toHaveCount(stats.projects);
  await go('Skills');
  await expect(list).toContainText('Agentic development');
  await go('Timeline');
  await expect(list).toContainText('Jun 2023 to Dec 2026');
  await expect(list).toContainText('No date on the website');
  await list.getByRole('button', { name: /Frontend internship/ }).click();
  await expect(page.getByTestId('panel')).toContainText('Oct 2022 to Apr 2023');
  await go('Brain');
  await expect(list).toContainText('Knowledge areas');
});

test('filters and collapsing areas', async ({ page }) => {
  await open(page);
  const areas = page.getByRole('complementary', { name: 'Browse' });
  await areas.getByRole('button', { name: /^AI & Agents/ }).click();
  await expect.poll(() => page.evaluate(() => window.__brain.level('react'))).toBeLessThan(0.15);
  await expect.poll(() => page.evaluate(() => window.__brain.level('mcp'))).toBeGreaterThan(0.45);
  await areas.getByRole('button', { name: 'Show all' }).click();
  await areas.getByRole('button', { name: 'Collapse Cloud & Backend' }).click();
  await expect.poll(() => page.evaluate(() => window.__brain.node('firebase').visible)).toBe(false);
  await areas.getByRole('button', { name: 'Expand Cloud & Backend' }).click();
  await expect.poll(() => page.evaluate(() => window.__brain.node('firebase').visible)).toBe(true);
});

test('dragging rotates, zooming moves closer, reset returns', async ({ page }) => {
  await open(page, '&mode=skills');
  const start = await settled(page, 'mcp'), hub = await settled(page, 'cluster:web');
  await page.mouse.move(640, 470);
  await page.mouse.down();
  await page.mouse.move(820, 520, { steps: 8 });
  await page.mouse.up();
  const turned = await settled(page, 'cluster:web');
  expect(Math.hypot(turned.x - hub.x, turned.y - hub.y)).toBeGreaterThan(25);
  expect((await state(page)).selected).toBeNull();
  const before = await page.evaluate(() => window.__brain.node('cluster:ai').r);
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect.poll(() => page.evaluate(() => window.__brain.node('cluster:ai').r)).toBeGreaterThan(before * 1.15);
  await page.getByRole('button', { name: 'Reset the view' }).click();
  await page.waitForTimeout(2500);
  const end = await settled(page, 'mcp');
  expect(Math.hypot(end.x - start.x, end.y - start.y)).toBeLessThan(12);
});

test('finds a path between two neurons', async ({ page }) => {
  await open(page, '&node=taste-of-tamil-nadu');
  const path = page.getByTestId('path');
  await path.getByRole('combobox').fill('mobile maths');
  await path.getByRole('combobox').press('Enter');
  await expect(path.getByRole('listitem')).toHaveCount(3);
  await path.getByRole('button', { name: 'Clear path' }).click();
  await expect(path.getByRole('combobox')).toBeVisible();
});

test('the tour runs from start to finish', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Take the tour' }).click();
  const card = page.getByTestId('tour');
  for (let i = 1; i < 7; i++) {
    await expect(card).toContainText(`${i} of 7`);
    await card.getByRole('button', { name: 'Next' }).click();
  }
  await card.getByRole('button', { name: 'Start exploring' }).click();
  await expect(card).toHaveCount(0);
});

test('without WebGL everything is still there as a list', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith('webgl') ? null : (real as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof real;
  });
  await page.goto('/');
  const list = page.getByTestId('list-view');
  await expect(list).toContainText('can’t draw the 3D brain');
  await list.getByRole('button', { name: 'HAVEN' }).click();
  await expect(page.getByTestId('panel')).toContainText('A countryside');
});

for (const [name, width, height] of [['phone', 390, 844], ['tablet', 820, 1180], ['small laptop', 1024, 700]] as const) {
  test(`fits a ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const id of ['cluster:mobile', 'cluster:cloud', 'cluster:ai', 'cluster:workflow']) {
      const p = await settled(page, id);
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(width);
      expect(p.y).toBeGreaterThan(60);
      expect(p.y).toBeLessThan(height - 60);
    }
    // Nothing may cover the header buttons.
    await page.getByRole('button', { name: 'Take the tour' }).click({ trial: true, timeout: 5000 });
    await page.getByRole('button', { name: 'Show as a list' }).click({ trial: true, timeout: 5000 });
    if (width < 900) {
      await page.getByRole('button', { name: 'Areas' }).click();
      await expect(page.getByRole('complementary', { name: 'Browse' })).toContainText('Knowledge areas');
      await page.getByRole('button', { name: 'Close' }).click();
    }
    await page.getByPlaceholder('Explore my brain...').fill('kapcai');
    await page.getByRole('option').first().click();
    await expect(page.getByTestId('panel').getByRole('heading', { level: 2 })).toHaveText('Kapcai Rush');
    const p = await settled(page, 'kapcai-rush'), box = (await page.getByTestId('panel').boundingBox())!;
    expect(p.x > box.x && p.x < box.x + box.width && p.y > box.y).toBe(false);
  });
}
