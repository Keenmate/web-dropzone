import { test, expect, dz, dragFiles, loadFixture, attachEventRecorder, getRecordedEvents } from './fixtures';

/**
 * Section 1 — selector-appearance.
 *
 * Fixture: test/display.html. Five dropzones, one per appearance variant
 * (plus a localized native to verify labels.noFileChosen + buttons.selectFiles).
 */

const PAGE = 'display';

test.beforeEach(async ({ page }) => {
    await loadFixture(page, PAGE);
});

test.describe('selector-appearance="card" (default)', () => {
    test('renders the bordered drop-zone card', async ({ page }) => {
        const card = dz(page, 'card');
        await expect(card.locator('.dz__dropzone--card')).toBeVisible();
    });

    test('exposes a hidden <input type="file"> for the click fallback', async ({ page }) => {
        const card = dz(page, 'card');
        await expect(card.locator('input[type="file"].dz__dropzone-input')).toHaveCount(1);
    });
});

test.describe('selector-appearance="button"', () => {
    test('renders the accent button with the buttons.selectFiles label', async ({ page }) => {
        const btn = dz(page, 'button');
        await expect(btn.locator('.dz__button')).toBeVisible();
        await expect(btn.locator('.dz__button-label')).toHaveText('Pick files');
    });

    test('does NOT render the card drop-zone surface', async ({ page }) => {
        const btn = dz(page, 'button');
        await expect(btn.locator('.dz__dropzone--card')).toHaveCount(0);
    });
});

test.describe('selector-appearance="minimal"', () => {
    test('renders the icon-only button', async ({ page }) => {
        const min = dz(page, 'minimal');
        await expect(min.locator('.dz__minimal')).toBeVisible();
        await expect(min.locator('.dz__minimal-icon')).toHaveText('📎');
    });

    test('badge is hidden when no files', async ({ page }) => {
        const min = dz(page, 'minimal');
        await expect(min.locator('.dz__minimal-badge')).toHaveCount(0);
    });
});

test.describe('selector-appearance="native"', () => {
    test('renders button + plain-text label', async ({ page }) => {
        const nat = dz(page, 'native');
        await expect(nat.locator('.dz__dropzone--native')).toBeVisible();
        await expect(nat.locator('.dz__native-button')).toHaveText('Choose Files');
        await expect(nat.locator('.dz__native-label')).toHaveText('No file chosen');
    });

    test('label updates after programmatic add', async ({ page }) => {
        const nat = dz(page, 'native');
        await nat.evaluate((el: any) => {
            el.addFiles([new File(['x'], 'report.pdf', { type: 'application/pdf' })]);
        });
        await expect(nat.locator('.dz__native-label')).toHaveText('report.pdf');
    });

    test('multi-file label uses "Files chosen: N"', async ({ page }) => {
        const nat = dz(page, 'native');
        await nat.evaluate((el: any) => {
            el.addFiles([
                new File(['x'], 'a.txt'),
                new File(['y'], 'b.txt'),
                new File(['z'], 'c.txt')
            ]);
        });
        await expect(nat.locator('.dz__native-label')).toHaveText('Files chosen: 3');
    });
});

test.describe('native + labels.noFileChosen', () => {
    test('renders the localized empty-state label', async ({ page }) => {
        const i18n = dz(page, 'native-i18n');
        await expect(i18n.locator('.dz__native-button')).toHaveText('Vybrat soubory');
        await expect(i18n.locator('.dz__native-label')).toHaveText('Žádný soubor');
    });
});

test.describe('multiple', () => {
    const input = (page: import('@playwright/test').Page, id: string) => dz(page, id).locator('input[type="file"]');

    test('default: the native input allows multiple files and el.isMultiple is true', async ({ page }) => {
        await expect(input(page, 'multi-default')).toHaveAttribute('multiple', '');
        expect(await dz(page, 'multi-default').evaluate((el: any) => el.isMultiple)).toBe(true);
    });

    test('multiple="false": single-file input; the file dialog is single-select', async ({ page }) => {
        await expect(input(page, 'single')).not.toHaveAttribute('multiple');
        expect(await dz(page, 'single').evaluate((el: any) => el.isMultiple)).toBe(false);
        const chooser = page.waitForEvent('filechooser');
        await dz(page, 'single').locator('.dz__dropzone').click();
        expect((await chooser).isMultiple()).toBe(false);
    });

    test('el.isMultiple toggles the native input live', async ({ page }) => {
        await dz(page, 'multi-default').evaluate(async (el: any) => { el.isMultiple = false; await el.whenSettled(); });
        await expect(input(page, 'multi-default')).not.toHaveAttribute('multiple');
        await dz(page, 'single').evaluate(async (el: any) => { el.isMultiple = true; await el.whenSettled(); });
        await expect(input(page, 'single')).toHaveAttribute('multiple', '');
    });
});

test.describe('text inputs', () => {
    const card = (page: import('@playwright/test').Page) => dz(page, 'texts').locator('.dz__dropzone--card');
    const setAttr = (page: import('@playwright/test').Page, id: string, name: string, value: string) =>
        dz(page, id).evaluate(async (el: any, { name, value }) => { el.setAttribute(name, value); await el.whenSettled(); }, { name, value });

    test('labels.prompt / labels.hint render in the card; live changes re-render', async ({ page }) => {
        await expect(card(page).locator('.dz__dropzone-text')).toHaveText('Drag reports here');
        await expect(card(page).locator('.dz__dropzone-hint')).toHaveText('Max 10 MB');
        await setAttr(page, 'texts', 'labels', JSON.stringify({ 'labels.prompt': 'Drop invoices', 'labels.hint': 'PDF only' }));
        await expect(card(page).locator('.dz__dropzone-text')).toHaveText('Drop invoices');
        await expect(card(page).locator('.dz__dropzone-hint')).toHaveText('PDF only');
    });

    test('messages.noData renders while empty; a live change re-renders', async ({ page }) => {
        await expect(dz(page, 'texts').locator('.dz__empty')).toHaveText('Nothing uploaded yet');
        await dz(page, 'texts').evaluate(async (el: any) => { el.labels = { ...el.labels, 'messages.noData': 'Still empty' }; await el.whenSettled(); });
        await expect(dz(page, 'texts').locator('.dz__empty')).toHaveText('Still empty');
    });

    test("messages.noData '' renders no empty-state element at all", async ({ page }) => {
        await dz(page, 'texts').evaluate(async (el: any) => { el.labels = { ...el.labels, 'messages.noData': '' }; await el.whenSettled(); });
        await expect(dz(page, 'texts').locator('.dz__empty')).toHaveCount(0);
    });

    test('labels.overlay / overlay-icon render in the overlay; live changes apply to the next drag', async ({ page }) => {
        await dragFiles(page.locator('body'), 'dragenter');
        await expect(page.locator('.dz__overlay-text')).toHaveText('Drop to attach');
        await expect(page.locator('.dz__overlay-icon')).toHaveText('📥');
        await page.keyboard.press('Escape');
        await expect(page.locator('.dz__overlay')).toHaveCount(0);

        await dz(page, 'ov').evaluate(async (el: any) => { el.labels = { 'labels.overlay': 'Release!' }; await el.whenSettled(); });
        await dragFiles(page.locator('body'), 'dragenter');
        await expect(page.locator('.dz__overlay-text')).toHaveText('Release!');
    });
});

test.describe('labels — validation messages', () => {
    test('rejections carry the labelled message ({ctx.count} / {ctx.name} read the spot context)', async ({ page }) => {
        await page.evaluate(async () => {
            const el = document.createElement('web-dropzone') as any;
            el.id = 'labelled-errors';
            el.setAttribute('max-file-count', '1');
            el.setAttribute('display-mode', 'list');
            el.labels = { 'errors.maxFileCount': 'Jen {ctx.count} soubor', 'errors.duplicate': 'Dvojitý: {ctx.name}' };
            document.body.append(el);
            await el.whenReady();
        });
        const created = page.locator('#labelled-errors');
        await attachEventRecorder(created, ['file-reject'], {
            mapDetail: (detail) => detail.rejectedFiles.map((r: any) => r.validation.error),
            shouldPrintToLog: false,
        });
        await created.evaluate(async (el: any) => {
            await el.addFiles([new File(['a'], 'a.txt'), new File(['b'], 'b.txt')]);
            el.remove();
        });
        const errors = (await getRecordedEvents<string[]>(page, 'file-reject')).flatMap((e) => e.detail);
        expect(errors).toEqual(['Jen 1 soubor']);
    });
});
