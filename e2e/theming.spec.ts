import { test, expect, type Page, dz, loadFixture } from './fixtures';

/**
 * Section 12 — CSS variable theming.
 *
 * Fixture: test/theming.html. Each dropzone applies a different theming
 * vector — --dz-rem scaling, individual --dz-* overrides, --base-*
 * integration, disabled state, RTL. Specs assert via getComputedStyle
 * on the shadow-DOM nodes rather than poking at internal class names.
 */

const PAGE = 'theming';

async function cssvar(page: Page, id: string, name: string): Promise<string> {
    return page.evaluate(
        ({ id, name }) => (window as any).fixture.cssvar(id, name),
        { id, name }
    );
}

test.beforeEach(async ({ page }) => {
    await loadFixture(page, PAGE);
    await page.waitForFunction(() => typeof (window as any).fixture.cssvar === 'function');
});

test.describe('--dz-rem scaling', () => {
    test('small / default / big set --dz-rem to 8 / 10 / 14 px', async ({ page }) => {
        expect(await cssvar(page, 'scaled-small', '--dz-rem')).toBe('8px');
        // Default leaves it unset on the host (resolves via :host default rule)
        // — we just verify it's NOT 8 or 14.
        const def = await cssvar(page, 'scaled-default', '--dz-rem');
        expect(['', '10px']).toContain(def);
        expect(await cssvar(page, 'scaled-big', '--dz-rem')).toBe('14px');
    });

    test('icon size scales with --dz-rem through the satellite shadow', async ({ page }) => {
        // The icon font-size is `calc(4 * var(--dz-rem, 10px))` after the
        // CSS-var inheritance fix — values set on the parent <web-dropzone>
        // now reach the picker satellite instead of being masked by its
        // :host rule.
        async function iconFontSize(id: string): Promise<number> {
            return dz(page, id).locator('.dz__dropzone-icon').evaluate((el) =>
                parseFloat(getComputedStyle(el).fontSize)
            );
        }
        const small = await iconFontSize('scaled-small');
        const def = await iconFontSize('scaled-default');
        const big = await iconFontSize('scaled-big');
        expect(small).toBeLessThan(def);
        expect(def).toBeLessThan(big);
    });
});

test.describe('individual --dz-* override', () => {
    test('overrides apply to the host element', async ({ page }) => {
        expect(await cssvar(page, 'dz-override', '--dz-dropzone-padding')).toBe('48px');
        expect(await cssvar(page, 'dz-override', '--dz-dropzone-icon-size')).toBe('64px');
    });
});

test.describe('--base-* integration', () => {
    test('base-* variables are readable on the host', async ({ page }) => {
        expect(await cssvar(page, 'base-themed', '--base-primary-color')).toBe('rgb(20, 184, 166)');
        expect(await cssvar(page, 'base-themed', '--base-text-color-1')).toBe('rgb(15, 23, 42)');
        expect(await cssvar(page, 'base-themed', '--base-border-color')).toBe('rgb(125, 211, 252)');
        expect(await cssvar(page, 'base-themed', '--base-input-background')).toBe('rgb(240, 253, 250)');
    });
});

test.describe('disabled state', () => {
    test('disabled host renders the dz__dropzone--disabled modifier class', async ({ page }) => {
        // The class lives in the picker satellite's shadow root; Playwright's
        // locator auto-pierces both shadow boundaries.
        await expect(dz(page, 'disabled-dz').locator('.dz__dropzone--disabled')).toHaveCount(1);
    });

    test('disabled element ignores programmatic addFiles? No — programmatic still works (disabled blocks UI only)', async ({ page }) => {
        // Verifying the documented behavior: `disabled` is a UI gate, not a
        // store gate. addFiles called from JS still populates the queue.
        await dz(page, 'disabled-dz').evaluate((el: any) =>
            el.addFiles([new File(['x'], 'p.txt')])
        );
        const count = await dz(page, 'disabled-dz').evaluate((el: any) => el.files.length);
        expect(count).toBe(1);
    });
});

test.describe('RTL layout', () => {
    test('host inside dir="rtl" parent inherits the direction', async ({ page }) => {
        const dir = await dz(page, 'rtl-dz').evaluate((el: any) =>
            getComputedStyle(el).direction
        );
        expect(dir).toBe('rtl');
    });

    test('a row follows the inherited direction: the icon at the inline start (right), remove at the end (left)', async ({ page }) => {
        await dz(page, 'rtl-dz').evaluate((el: any) => el.addFiles([new File([new Uint8Array(16)], 'report.pdf', { type: 'application/pdf' })]));
        const row = dz(page, 'rtl-dz').locator('.dz__file-item').first();
        const icon = await row.locator('.dz__file-item-icon').boundingBox();
        const remove = await row.locator('.dz__file-item-remove').boundingBox();
        expect(icon!.x).toBeGreaterThan(remove!.x);
        // dir on the host itself: the same order (the old rtl.css row-reverse flipped it back to LTR).
        await dz(page, 'rtl-dz').evaluate((el) => { el.parentElement!.removeAttribute('dir'); el.setAttribute('dir', 'rtl'); });
        const icon2 = await row.locator('.dz__file-item-icon').boundingBox();
        const remove2 = await row.locator('.dz__file-item-remove').boundingBox();
        expect(icon2!.x).toBeGreaterThan(remove2!.x);
    });
});

test.describe('motion + disabled dimming follow the contract', () => {
    const cardTiming = (page: Page, id: string) =>
        dz(page, id).locator('.dz__dropzone').first().evaluate((el) => {
            const s = getComputedStyle(el);
            return { duration: s.transitionDuration, easing: s.transitionTimingFunction };
        });

    test('card transitions run at the normal speed (0.15s) with the standard easing', async ({ page }) => {
        const t = await cardTiming(page, 'scaled-default');
        expect(t.duration.split(', ')).toEqual(['0.15s', '0.15s']);
        expect(t.easing).toContain('cubic-bezier(0.4, 0, 0.2, 1)');
    });

    test('--base-duration-normal on the page drives it; 0s turns motion off', async ({ page }) => {
        await page.evaluate(() => document.documentElement.style.setProperty('--base-duration-normal', '0.25s'));
        expect((await cardTiming(page, 'scaled-default')).duration.split(', ')).toEqual(['0.25s', '0.25s']);
        await page.evaluate(() => document.documentElement.style.setProperty('--base-duration-normal', '0s'));
        expect((await cardTiming(page, 'scaled-default')).duration.split(', ')).toEqual(['0s', '0s']);
    });

    test('prefers-reduced-motion: reduce sets the transitions to 0s', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        expect((await cardTiming(page, 'scaled-default')).duration.split(', ')).toEqual(['0s', '0s']);
        expect(await cssvar(page, 'scaled-default', '--dz-transition-slow')).toBe('0s');
        // The uploading-row pulse is decoration — it stops (10 × the 0s speed); the loader never does.
        expect(await cssvar(page, 'scaled-default', '--dz-uploading-pulse-duration')).toMatch(/^calc\(10 \* 0s\)$/);
        expect(await cssvar(page, 'scaled-default', '--dz-loader-duration')).not.toBe('0s');
    });

    test('disabled card dims once by --base-disabled-opacity (0.65 standalone)', async ({ page }) => {
        const card = dz(page, 'disabled-dz').locator('.dz__dropzone').first();
        expect(await card.evaluate((el) => getComputedStyle(el).opacity)).toBe('0.65');
        expect(await card.locator('.dz__dropzone-content').first().evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
    });
});

test.describe('focus marks (base-css-variables 2.3.0 focus color)', () => {
    // A navy accent on a dark page: the raw accent is ~1.3:1 on the card — the focus ring must use
    // --dz-focus-color (the accent lifted just far enough for 3:1), never the raw accent.
    test('a navy accent in dark mode: the card focus ring is lifted to 3:1, 2px wide', async ({ page }) => {
        const host = page.locator('#scaled-default');
        await host.evaluate((el: HTMLElement) => {
            el.style.colorScheme = 'dark';
            el.style.setProperty('--dz-accent-color', '#1e3a8a');
        });
        const card = dz(page, 'scaled-default').locator('.dz__dropzone--card').first();
        await card.locator('input[type="file"]').focus();
        await expect(card).toHaveCSS('outline-width', '2px');
        const ratio = await card.evaluate((el: HTMLElement) => {
            // Resolve a colour on a probe next to the card (light-dark() and var() resolve there), as sRGB
            // channels 0..1 — not through a canvas: Firefox's canvas misreads `color(srgb …)` / `light-dark()`.
            const toRgb = (c: string) => {
                const probe = document.createElement('i');
                probe.style.color = `color(from ${c} srgb r g b)`;
                el.append(probe);
                const value = getComputedStyle(probe).color;
                probe.remove();
                const m = value.match(/color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)/);
                if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
                return value.match(/[\d.]+/g)!.slice(0, 3).map((v) => Number(v) / 255);
            };
            const lum = (rgb: number[]) => {
                const [r, g, b] = rgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
                return 0.2126 * r + 0.7152 * g + 0.0722 * b;
            };
            const s = getComputedStyle(el);
            const mark = lum(toRgb(s.outlineColor));
            const bg = lum(toRgb('var(--dz-main-bg)'));
            return (Math.max(mark, bg) + 0.05) / (Math.min(mark, bg) + 0.05);
        });
        expect(ratio, `card focus ring ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(3);
    });
});
