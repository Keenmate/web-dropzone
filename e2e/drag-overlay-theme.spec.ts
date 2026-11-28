import { test, expect, dragFiles, type Page, loadFixture } from './fixtures';

/**
 * Drag overlay light / dark. Fixture: test/drag-overlay-theme.html.
 *
 * The overlay renders in a core layer outside the host (overlay container), so it
 * must carry the HOST's resolved color-scheme — not the page's. The page sets a
 * scheme-dependent accent (`light-dark(blue, red)`), so the overlay background
 * proves which branch resolved: blue-ish = light, red-ish = dark.
 */

const PAGE = 'drag-overlay-theme';
const overlay = (page: Page) => page.locator('.dz__overlay');

async function overlayScheme(page: Page): Promise<{ scheme: string; bg: string }> {
    return overlay(page).evaluate((el) => {
        const cs = getComputedStyle(el);
        return { scheme: cs.colorScheme, bg: cs.backgroundColor };
    });
}

/** [r, g, b] of a computed color (rgb()/rgba() or color(srgb …)). */
function channels(color: string): number[] {
    const nums = color.match(/[\d.]+/g)!.map(Number);
    return color.startsWith('color(') ? nums.slice(0, 3).map((n) => n * 255) : nums.slice(0, 3);
}

test.beforeEach(async ({ page }) => {
    await loadFixture(page, PAGE);
    await page.locator('#dz').evaluate((el: any) => el.whenSettled());
});

test('dark dropzone on a light page → the overlay is dark', async ({ page }) => {
    await dragFiles(page.locator('body'), 'dragenter');
    await expect(overlay(page)).toHaveCount(1);
    const { scheme, bg } = await overlayScheme(page);
    expect(scheme).toBe('dark');
    const [r, , b] = channels(bg);
    expect(r).toBeGreaterThan(200);
    expect(b).toBeLessThan(50);
});

test('light dropzone on a dark page → the overlay is light', async ({ page }) => {
    await page.evaluate(() => {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.getElementById('dz')!.setAttribute('data-theme', 'light');
    });
    await expect(page.locator('#dz')).toHaveAttribute('data-context-theme', 'dark');
    await dragFiles(page.locator('body'), 'dragenter');
    await expect(overlay(page)).toHaveCount(1);
    const { scheme, bg } = await overlayScheme(page);
    expect(scheme).toBe('light');
    const [r, , b] = channels(bg);
    expect(b).toBeGreaterThan(200);
    expect(r).toBeLessThan(50);
});

test('no per-instance theme → the overlay follows the host context', async ({ page }) => {
    await page.evaluate(() => {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.getElementById('dz')!.removeAttribute('data-theme');
    });
    await expect(page.locator('#dz')).toHaveAttribute('data-context-theme', 'dark');
    await dragFiles(page.locator('body'), 'dragenter');
    await expect(overlay(page)).toHaveCount(1);
    expect((await overlayScheme(page)).scheme).toBe('dark');
});

// A layer takes the host's theme when it is created (core createLayer, like every component's
// layer): a theme flip reaches the next drag's overlay, not one already shown.
test('a host theme change reaches the next drag overlay', async ({ page }) => {
    await dragFiles(page.locator('body'), 'dragenter');
    await expect(overlay(page)).toHaveCount(1);
    expect((await overlayScheme(page)).scheme).toBe('dark');
    await page.keyboard.press('Escape');
    await expect(overlay(page)).toHaveCount(0);
    await page.locator('#dz').evaluate((el) => el.setAttribute('data-theme', 'light'));
    await dragFiles(page.locator('body'), 'dragenter');
    await expect(overlay(page)).toHaveCount(1);
    expect((await overlayScheme(page)).scheme).toBe('light');
});

test('a per-instance --dz-overlay-* token set on the host reaches the overlay layer', async ({ page }) => {
    await page.locator('#dz').evaluate((el: HTMLElement) => el.style.setProperty('--dz-overlay-bg', 'rgb(0, 128, 0)'));
    await dragFiles(page.locator('body'), 'dragenter');
    await expect(overlay(page)).toHaveCount(1);
    expect((await overlayScheme(page)).bg).toBe('rgb(0, 128, 0)');
});

// The overlay is a core layer (its own shadow root): page CSS can't reach `.dz__overlay`,
// the component's customStyles (page-wide + instance) do.

test('page CSS for .dz__overlay does not reach the layer', async ({ page }) => {
    await page.addStyleTag({ content: '.dz__overlay { outline: 7px solid rgb(1, 2, 3) !important; }' });
    await dragFiles(page.locator('body'), 'dragenter');
    await expect(overlay(page)).toHaveCount(1);
    expect(await overlay(page).evaluate((el) => getComputedStyle(el).outlineWidth)).not.toBe('7px');
});

test('instance customStyles targeting .dz__overlay styles the overlay (live while open)', async ({ page }) => {
    await page.locator('#dz').evaluate((el: any) => { el.customStyles = '.dz__overlay { outline: 7px solid rgb(1, 2, 3); }'; });
    await dragFiles(page.locator('body'), 'dragenter');
    await expect(overlay(page)).toHaveCount(1);
    expect(await overlay(page).evaluate((el) => getComputedStyle(el).outlineWidth)).toBe('7px');
    // a change while the overlay is open refreshes the layer's copy
    await page.locator('#dz').evaluate((el: any) => { el.customStyles = '.dz__overlay { outline: 3px solid rgb(1, 2, 3); }'; });
    await expect.poll(() => overlay(page).evaluate((el) => getComputedStyle(el).outlineWidth)).toBe('3px');
});

test('page-wide window.components customStyles styles the overlay; closing removes the layer', async ({ page }) => {
    await page.evaluate(() => { (window as any).components['web-dropzone'].customStyles = '.dz__overlay { outline: 5px solid rgb(1, 2, 3); }'; });
    await dragFiles(page.locator('body'), 'dragenter');
    await expect(overlay(page)).toHaveCount(1);
    expect(await overlay(page).evaluate((el) => getComputedStyle(el).outlineWidth)).toBe('5px');
    await page.evaluate(() => { (window as any).components['web-dropzone'].getCustomStylesCallback = () => '.dz__overlay { outline: 9px solid rgb(1, 2, 3); }'; });
    await expect.poll(() => overlay(page).evaluate((el) => getComputedStyle(el).outlineWidth)).toBe('9px');
    await page.keyboard.press('Escape');
    await expect(overlay(page)).toHaveCount(0);
    await expect(page.locator('.km-layer')).toHaveCount(0);
});
