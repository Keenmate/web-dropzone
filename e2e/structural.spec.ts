import { test, expect, dz, addNamed, loadFixture, expectUnchanged } from './fixtures';

/**
 * Section 9 — structural mode (render-mode="structural").
 *
 * Fixture: test/structural.html. Five dropzones cover the four
 * render callbacks plus the hard-switch contract (callbacks are
 * ignored when mode != "structural").
 */

const PAGE = 'structural';

test.beforeEach(async ({ page }) => {
    await loadFixture(page, PAGE);
    await page.waitForFunction(() => typeof (window as any).fixture.addNamed === 'function');
});

test.describe('renderPromptCallback', () => {
    test('replaces the card prompt with the callback HTML', async ({ page }) => {
        await expect(dz(page, 'prompt-cb').locator('.custom-prompt')).toBeVisible();
        await expect(dz(page, 'prompt-cb').locator('.custom-prompt')).toHaveText('CUSTOM PROMPT');
    });
});

test.describe('renderFileItemCallback (string return)', () => {
    test('renders the callback markup per file', async ({ page }) => {
        await addNamed(page, 'item-str', ['a.txt', 'b.txt']);
        const rows = dz(page, 'item-str').locator('.my-row');
        await expect(rows).toHaveCount(2);
        await expect(rows.first()).toHaveText('STR:a.txt');
    });
});

test.describe('renderFileItemCallback (HTMLElement return)', () => {
    test('renders the returned element directly', async ({ page }) => {
        await addNamed(page, 'item-el', ['x.txt']);
        const rows = dz(page, 'item-el').locator('.my-row-el');
        await expect(rows).toHaveCount(1);
        await expect(rows.first()).toContainText('EL:x.txt');
    });

    test('file-row-update fires on the cached element (listener survives)', async ({ page }) => {
        await addNamed(page, 'item-el', ['y.txt']);
        // Trigger something that re-emits a row update: setting status via
        // a force-progress flush works. For now we just nudge progress.
        await dz(page, 'item-el').evaluate((el: any) => {
            const f = el.files[0];
            el.updateFileProgress(f.id, 50);
        });
        const updates = await page.evaluate(() =>
            Array.from((window as any).fixture.updateCounts.values()).reduce((a: any, b: any) => a + b, 0)
        );
        expect(updates).toBeGreaterThanOrEqual(1);
    });
});

test.describe('renderFileItemCallback isInPopover', () => {
    test('popover rows run the callback with isInPopover: true, list rows with false', async ({ page }) => {
        await addNamed(page, 'list-item', ['l.txt']);
        const list = dz(page, 'list-item');
        await expect(list.locator('.list-row')).toHaveText('LIST:l.txt');
        await expect(list.locator('.pop-row')).toHaveCount(0);

        await addNamed(page, 'pop-item', ['a.txt', 'b.txt']);
        const pop = dz(page, 'pop-item');
        await pop.locator('.dz__summary-line').click();
        const popover = pop.locator('.dz__popover');
        await expect(popover).toBeVisible();
        const rows = popover.locator('.dz__popover-table tr.dz__popover-row--custom');
        await expect(rows).toHaveCount(2);
        // The custom markup sits in a full-width cell of the table row.
        await expect(rows.first().locator('td.dz__popover-cell--custom > .pop-row')).toContainText('POP:a.txt:0');
        await expect(popover.locator('.list-row')).toHaveCount(0);
        await expect(popover.locator('.dz__popover-cell--name')).toHaveCount(0);
    });

    test('a progress tick re-runs the popover row in place; the row remove button works', async ({ page }) => {
        await addNamed(page, 'pop-item', ['a.txt', 'b.txt']);
        const pop = dz(page, 'pop-item');
        await pop.locator('.dz__summary-line').click();
        const popover = pop.locator('.dz__popover');
        await expect(popover.locator('.pop-row')).toHaveCount(2);

        await pop.evaluate((el: any) => el.updateFileProgress(el.files[0].id, 40));
        await expect(popover.locator('tr.dz__popover-row--custom').first()).toContainText('POP:a.txt:40');

        // The row's data-dz-action="remove" button is bound like the built-in ✕
        // (a real mouse click): the file goes, the popover stays open.
        await popover.locator('.pop-row', { hasText: 'b.txt' }).locator('.pop-remove').click();
        await expect.poll(() => pop.evaluate((el: any) => el.files.map((f: any) => f.name))).toEqual(['a.txt']);
        await expect(popover.locator('.pop-row')).toHaveCount(1);
        // Stays open past the next placement (the anchor check runs there).
        expect(await expectUnchanged(() => popover.isVisible())).toBe(true);
    });

    test('the built-in row ✕ (real mouse click) keeps the popover open; the last remove closes it', async ({ page }) => {
        const pop = dz(page, 'pop-item');
        await pop.evaluate((el: any) => { el.renderFileItemCallback = null; });
        await addNamed(page, 'pop-item', ['a.txt', 'b.txt']);
        const line = pop.locator('.dz__summary-line');
        await line.click();
        const popover = pop.locator('.dz__popover');
        await expect(popover.locator('.dz__popover-remove')).toHaveCount(2);
        const lineBefore = await line.elementHandle();

        await popover.locator('tr', { hasText: 'b.txt' }).locator('.dz__popover-remove').click();
        await expect(popover.locator('.dz__popover-remove')).toHaveCount(1);
        expect(await expectUnchanged(() => popover.isVisible())).toBe(true);
        // The summary line (the popover's anchor) is patched in place, not rebuilt.
        expect(await lineBefore!.evaluate((el) => el.isConnected)).toBe(true);
        await expect(line).toContainText('1');

        await popover.locator('.dz__popover-remove').click();
        await expect(popover).toHaveCount(0);
    });

    test('a re-rendered custom summary line takes the open popover along', async ({ page }) => {
        const pop = dz(page, 'pop-item');
        await pop.evaluate((el: any) => {
            el.renderSummaryCallback = ({ files }: any) => `<div class="dz__summary-line" role="button" tabindex="0">CUSTOM ${files.length}</div>`;
        });
        await addNamed(page, 'pop-item', ['a.txt', 'b.txt']);
        await pop.locator('.dz__summary-line').click();
        const popover = pop.locator('.dz__popover');
        await expect(popover.locator('.pop-row')).toHaveCount(2);

        await popover.locator('.pop-row', { hasText: 'b.txt' }).locator('.pop-remove').click();
        await expect(pop.locator('.dz__summary-line')).toHaveText('CUSTOM 1');
        expect(await expectUnchanged(() => popover.isVisible())).toBe(true);
        await expect(popover.locator('.pop-row')).toHaveCount(1);
    });
});

test.describe('renderListWrapperCallback', () => {
    test('wraps rows in the callback markup (table layout)', async ({ page }) => {
        await addNamed(page, 'wrapper', ['p.txt', 'q.txt']);
        const wrap = dz(page, 'wrapper');
        await expect(wrap.locator('table.my-table')).toBeVisible();
        await expect(wrap.locator('table.my-table tbody tr')).toHaveCount(2);
        await expect(wrap.locator('table.my-table tbody tr').first()).toContainText('WRAP:p.txt');
    });
});

test.describe('callbacks ignored when mode != "structural"', () => {
    test('renderFileItemCallback set on a non-structural dropzone is a no-op', async ({ page }) => {
        await addNamed(page, 'ignored', ['z.txt']);
        const ig = dz(page, 'ignored');
        // The custom .should-be-ignored class must not exist
        await expect(ig.locator('.should-be-ignored')).toHaveCount(0);
        // The framework default rendering produces .dz__file-item--list rows
        await expect(ig.locator('.dz__file-item--list')).toHaveCount(1);
    });
});

test.describe('structural + badges + show-thumbnails (built-in inline template)', () => {
    test('previewUrl swaps the badge icon to an <img> via the inline patch path', async ({ page }) => {
        await page.waitForFunction(() => typeof (window as any).fixture.addPng === 'function');
        await page.evaluate(() => (window as any).fixture.addPng('str-badge-thumb', 2));
        const d = dz(page, 'str-badge-thumb');
        await expect(d.locator('.dz__badge')).toHaveCount(2);
        // Regression: the structural inline path (patchInlineRowInPlace) must
        // swap the badge icon slot to a real <img> when the async previewUrl
        // lands — not leave the file-type icon fallback.
        const imgs = d.locator('.dz__badge-icon img');
        await expect(imgs).toHaveCount(2);
        await expect(imgs.first()).toHaveAttribute('src', /^data:image\//);
    });
});

test.describe('selector markup', () => {
    test('an `accept` value containing a quote is escaped into the file input', async ({ page }) => {
        const accept = '.txt" data-injected="1';
        const result = await page.evaluate(async (accept) => {
            const el = document.createElement('web-dropzone') as any;
            el.id = 'accept-quote';
            el.setAttribute('render-mode', 'structural');
            el.setAttribute('display-mode', 'list');
            el.setAttribute('accept', accept);
            document.body.append(el);
            await el.whenSettled();
            const input = el.shadowRoot.querySelector('input[type="file"]');
            return { accept: input?.getAttribute('accept'), isInjected: input?.hasAttribute('data-injected') };
        }, accept);
        expect(result).toEqual({ accept, isInjected: false });
    });

    test('the picker satellite (bulk mode) escapes a quote in `accept` and `labels.prompt` too', async ({ page }) => {
        const value = 'x" data-injected="1';
        const result = await page.evaluate(async (value) => {
            const el = document.createElement('web-dropzone') as any;
            el.id = 'accept-quote-bulk';
            el.setAttribute('display-mode', 'list');
            el.setAttribute('accept', value);
            el.labels = { 'labels.prompt': value };
            document.body.append(el);
            await el.whenSettled();
            await new Promise((r) => requestAnimationFrame(r));
            const picker = el.shadowRoot.querySelector('web-dropzone-picker');
            const input = picker?.shadowRoot?.querySelector('input[type="file"]');
            return {
                accept: input?.getAttribute('accept'),
                label: picker?.shadowRoot?.getElementById(input?.getAttribute('aria-labelledby') ?? '')?.textContent,
                isInjected: input?.hasAttribute('data-injected')
            };
        }, value);
        expect(result).toEqual({ accept: value, label: value, isInjected: false });
    });
});
