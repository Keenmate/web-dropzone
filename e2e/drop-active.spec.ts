import { test, expect, loadFixture, expectUnchanged } from './fixtures';

/**
 * `highlight-on-page-drag` — the "drop-active" state: while FILES are dragged
 * anywhere over the page, every opted-in drop target gets the `drop-active`
 * attribute + `:state(drop-active)` and its card takes `--dz-dropzone-bg-drop-active`
 * (chains `--base-drop-target-bg`). Off by default.
 *
 * Fixture: test/drop-active.html. Drags are synthetic, dispatched on `#outside`
 * (not a drop target); `__startDrag()` also runs a `dragover` pulse, as a
 * live native drag does (the tracker's heartbeat ends a silent drag).
 */

const PAGE = 'drop-active';

const isDropActive = (page: import('@playwright/test').Page, id: string) =>
    page.evaluate((id) => document.getElementById(id)!.hasAttribute('drop-active'), id);

const dropActiveState = (page: import('@playwright/test').Page, id: string) =>
    page.evaluate((id) => (document.getElementById(id) as any).matches(':state(drop-active)'), id);

const managedPickerDropActive = (page: import('@playwright/test').Page, id: string) =>
    page.evaluate((id) => document.getElementById(id)!.shadowRoot!.querySelector('web-dropzone-picker')!.hasAttribute('drop-active'), id);

const cardBg = (page: import('@playwright/test').Page, id: string) =>
    page.evaluate((id) => getComputedStyle((window as any).fixture.card(id)).backgroundColor, id);

test.beforeEach(async ({ page }) => {
    await loadFixture(page, PAGE);
    await page.evaluate(() => {
        document.documentElement.style.setProperty('--base-drop-target-bg', 'rgb(7, 8, 9)');
    });
});

test.afterEach(async ({ page }) => {
    await page.evaluate(() => (window as any).fixture.stopPulse?.());
});

test('off by default: a file drag over the page never activates a dropzone without the attribute', async ({ page }) => {
    expect(await page.evaluate(() => (document.getElementById('plain') as any).shouldHighlightOnPageDrag)).toBe(false);
    await page.evaluate(() => (window as any).fixture.startDrag());
    await expect(page.locator('#bulk')).toHaveAttribute('drop-active', '');
    expect(await isDropActive(page, 'plain')).toBe(false);
    expect(await page.evaluate(() => (document.getElementById('plain') as any).isDropActive)).toBe(false);
    await expect.poll(() => cardBg(page, 'plain')).not.toBe('rgb(7, 8, 9)');
});

test('on: a file drag anywhere over the page activates every opted-in target (attribute, :state, isDropActive, bg)', async ({ page }) => {
    for (const id of ['bulk', 'structural', 'picker']) expect(await isDropActive(page, id)).toBe(false);

    await page.evaluate(() => (window as any).fixture.startDrag());
    await expect(page.locator('#bulk')).toHaveAttribute('drop-active', '');
    await expect(page.locator('#structural')).toHaveAttribute('drop-active', '');
    await expect(page.locator('#picker')).toHaveAttribute('drop-active', '');
    expect(await dropActiveState(page, 'bulk')).toBe(true);
    expect(await dropActiveState(page, 'picker')).toBe(true);
    expect(await page.evaluate(() => (document.getElementById('bulk') as any).isDropActive)).toBe(true);
    // Bulk mode: the managed picker inherits the store's setting and tints its card.
    expect(await managedPickerDropActive(page, 'bulk')).toBe(true);
    await expect.poll(() => cardBg(page, 'bulk')).toBe('rgb(7, 8, 9)');
    await expect.poll(() => cardBg(page, 'structural')).toBe('rgb(7, 8, 9)');
    await expect.poll(() => cardBg(page, 'picker')).toBe('rgb(7, 8, 9)');
});

test('the card under the pointer keeps -bg-active over the drop-active tint', async ({ page }) => {
    await page.evaluate(() => {
        document.documentElement.style.setProperty('--base-drop-target-bg-active', 'rgb(1, 2, 3)');
        (window as any).fixture.startDrag();
    });
    await expect(page.locator('#bulk')).toHaveAttribute('drop-active', '');
    await page.evaluate(() => {
        const card = (window as any).fixture.card('bulk') as HTMLElement;
        const dt = new DataTransfer();
        dt.items.add(new File([new Uint8Array(8)], 'a.txt', { type: 'text/plain' }));
        card.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, composed: true, dataTransfer: dt }));
    });
    await expect.poll(() => cardBg(page, 'bulk')).toBe('rgb(1, 2, 3)');
    await expect.poll(() => cardBg(page, 'structural')).toBe('rgb(7, 8, 9)');
});

test('disabled targets never activate', async ({ page }) => {
    await page.evaluate(() => (window as any).fixture.startDrag());
    await expect(page.locator('#bulk')).toHaveAttribute('drop-active', '');
    expect(await isDropActive(page, 'disabled')).toBe(false);
    expect(await managedPickerDropActive(page, 'disabled')).toBe(false);
});

for (const end of ['drop', 'dragleave', 'dragend', 'Escape'] as const) {
    test(`cleared on ${end}`, async ({ page }) => {
        await page.evaluate(() => (window as any).fixture.startDrag());
        await expect(page.locator('#bulk')).toHaveAttribute('drop-active', '');
        // Synchronous: cleared by the event itself, not by the heartbeat.
        expect(await page.evaluate((t) => (window as any).fixture.endDrag(t), end)).toBe(false);
        for (const id of ['structural', 'picker']) expect(await isDropActive(page, id)).toBe(false);
        expect(await managedPickerDropActive(page, 'bulk')).toBe(false);
        expect(await dropActiveState(page, 'bulk')).toBe(false);
    });
}

test('enter/leave across elements is counted: only the leave out of the window clears it', async ({ page }) => {
    const dropActiveAfter = await page.evaluate(() => {
        const w = window as any;
        w.fixture.startDrag();
        const fire = (el: Element, type: string) => {
            const dt = new DataTransfer();
            dt.items.add(new File([new Uint8Array(8)], 'a.txt', { type: 'text/plain' }));
            el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, composed: true, dataTransfer: dt }));
        };
        const bulk = document.getElementById('bulk')!;
        fire(document.body, 'dragenter');             // pointer moves to <body> (depth 2)
        fire(document.getElementById('outside')!, 'dragleave'); // ... leaving #outside (depth 1)
        const midway = bulk.hasAttribute('drop-active');
        w.fixture.stopPulse();
        fire(document.body, 'dragleave');              // out of the window (depth 0)
        return { midway, after: bulk.hasAttribute('drop-active') };
    });
    expect(dropActiveAfter).toEqual({ midway: true, after: false });
});

test('a silent drag (no dragover pulse — Esc on an external drag) clears it via the heartbeat', async ({ page }) => {
    await page.evaluate(() => (window as any).fixture.startDrag());
    await expect(page.locator('#bulk')).toHaveAttribute('drop-active', '');
    await page.evaluate(() => (window as any).fixture.stopPulse());
    await expect(page.locator('#bulk')).not.toHaveAttribute('drop-active', '', { timeout: 2000 });
});

test('a text drag never activates', async ({ page }) => {
    await page.evaluate(() => (window as any).fixture.startDrag('text'));
    const states = await expectUnchanged(() => Promise.all(['bulk', 'structural', 'picker'].map((id) => isDropActive(page, id))));
    expect(states).toEqual([false, false, false]);
});

test('disconnect clears the drop-active state; the other instances stay drop-active', async ({ page }) => {
    await page.evaluate(() => (window as any).fixture.startDrag());
    await expect(page.locator('#bulk')).toHaveAttribute('drop-active', '');
    const result = await page.evaluate(() => {
        const bulk = document.getElementById('bulk')!;
        bulk.remove();
        return { bulk: bulk.hasAttribute('drop-active'), structural: document.getElementById('structural')!.hasAttribute('drop-active') };
    });
    expect(result).toEqual({ bulk: false, structural: true });
});

test('toggling the input live subscribes / unsubscribes (reactive)', async ({ page }) => {
    await page.evaluate(() => (window as any).fixture.startDrag());
    await expect(page.locator('#structural')).toHaveAttribute('drop-active', '');
    await page.evaluate(() => document.getElementById('structural')!.removeAttribute('highlight-on-page-drag'));
    await expect(page.locator('#structural')).not.toHaveAttribute('drop-active', '');
    await page.evaluate(() => { (document.getElementById('plain') as any).shouldHighlightOnPageDrag = true; });
    await expect(page.locator('#plain')).toHaveAttribute('drop-active', '');
});

test('all instances share ONE page listener set (added once, removed with the last)', async ({ page }) => {
    // bulk + its managed picker, structural, disabled + its managed picker, standalone picker.
    expect(await page.evaluate(() => (window as any).fixture.dragenterCaptureAdds)).toBe(1);
    expect(await page.evaluate(() => (window as any).fixture.dragenterCaptureRemoves)).toBe(0);

    // Removing some of them keeps the shared set...
    await page.evaluate(() => {
        document.getElementById('bulk')!.remove();
        document.getElementById('structural')!.remove();
    });
    expect(await page.evaluate(() => (window as any).fixture.dragenterCaptureRemoves)).toBe(0);
    await page.evaluate(() => (window as any).fixture.startDrag());
    await expect(page.locator('#picker')).toHaveAttribute('drop-active', '');
    await page.evaluate(() => (window as any).fixture.endDrag('drop'));

    // ...the last one out removes it; a new opt-in adds it again (once).
    await page.evaluate(() => {
        document.getElementById('disabled')!.remove();
        document.getElementById('picker')!.remove();
    });
    expect(await page.evaluate(() => (window as any).fixture.dragenterCaptureRemoves)).toBe(1);
    await page.evaluate(() => { (document.getElementById('plain') as any).shouldHighlightOnPageDrag = true; });
    await expect.poll(() => page.evaluate(() => (window as any).fixture.dragenterCaptureAdds)).toBe(2);
});
