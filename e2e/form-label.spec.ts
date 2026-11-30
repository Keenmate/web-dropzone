import { test, expect, type Page, loadFixture } from './fixtures';

/**
 * A `<label>` reaches the dropzone's selector (core SPEC §6.6 "Labels"): a label click on the form-associated host
 * focuses the selector — the `<button>` (button / minimal / native appearance) or, on a card (its `<div>` can't take
 * focus), the card's file input — and activates it, so the file picker opens like a native `<input type="file">` label
 * click; the host's name (label / aria-label) becomes that control's accessible name.
 *
 * Fixture: test/form.html, the "labels" block (`#lbl-*`).
 */

const PAGE = 'form';

/** The deep active element (through shadow roots) as `TAG.class`. */
async function deepFocus(page: Page): Promise<string | null> {
    return page.evaluate(() => {
        let a: Element | null = document.activeElement;
        while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
        return a ? `${a.tagName}.${a.classList[0] ?? ''}` : null;
    });
}

/** Click `label` and report whether a file chooser opened. */
async function clickLabel(page: Page, selector: string): Promise<boolean> {
    let hasChooser = false;
    const onChooser = (): void => { hasChooser = true; };
    page.on('filechooser', onChooser);
    // The label's own text (top-left corner) — never the control inside a wrapping label.
    await page.locator(selector).click({ position: { x: 3, y: 3 } });
    await page.waitForTimeout(300);
    page.off('filechooser', onChooser);
    return hasChooser;
}

test.beforeEach(async ({ page }) => {
    await loadFixture(page, PAGE);
});

test.describe('a <label> reaches the selector', () => {
    test('<label for> click focuses the native-appearance button and opens the file picker', async ({ page }) => {
        expect(await clickLabel(page, 'label[for="lbl-native"]')).toBe(true);
        expect(await deepFocus(page)).toBe('BUTTON.dz__native-button');
    });

    test('a wrapping <label> click focuses the button and opens the file picker', async ({ page }) => {
        expect(await clickLabel(page, '#lbl-button-label')).toBe(true);
        expect(await deepFocus(page)).toBe('BUTTON.dz__button');
    });

    test('the button is named after the label / the host aria-label; unlabelled keeps its own name', async ({ page }) => {
        await expect(page.getByRole('button', { name: 'Native attachments', exact: true })).toHaveCount(1);
        await expect(page.getByRole('button', { name: 'Button attachments', exact: true })).toHaveCount(1);
        await expect(page.getByRole('button', { name: 'Aria attachments', exact: true })).toHaveCount(1);
        // Unlabelled minimal: its own aria-label (`ariaLabels.prompt`).
        await expect(page.locator('#lbl-none').getByRole('button', { name: 'Drop files here or click to browse', exact: true })).toHaveCount(1);
    });

    test('a removed host aria-label gives the button its own name back', async ({ page }) => {
        await page.evaluate(async () => {
            const el = document.getElementById('lbl-aria') as HTMLElement & { whenSettled(): Promise<void> };
            el.removeAttribute('aria-label');
            el.setAttribute('labels', '{}');   // any input write → a flush (core re-reads the name after every flush)
            await el.whenSettled();
        });
        await expect(page.locator('#lbl-aria').getByRole('button', { name: 'Drop files here or click to browse', exact: true })).toHaveCount(1);
        await expect(page.getByRole('button', { name: 'Aria attachments', exact: true })).toHaveCount(0);
    });

    test('a button the picker re-rendered (a file added) is re-named when it takes focus', async ({ page }) => {
        await page.evaluate(() => (window as any).fixture.stage('lbl-button', ['a.txt']));
        // The picker rebuilt its button (count badge) outside a host flush → the new button carries only its own
        // text until core re-reads the name on focus (SPEC §6.6: after a flush, on connect, on anchor focus).
        await page.locator('#lbl-button').evaluate((el: any) => el.whenSettled());
        await page.locator('#lbl-button').getByRole('button').first().focus();
        await expect(page.getByRole('button', { name: 'Button attachments', exact: true })).toHaveCount(1);
    });

    test('a disabled host ignores the label click', async ({ page }) => {
        expect(await clickLabel(page, 'label[for="lbl-disabled"]')).toBe(false);
        expect(await deepFocus(page)).toBe('BODY.');
    });

    // Card (the default appearance): the card <div> anchors the bubble but can't take focus → core targets the first
    // focusable control inside it, the hidden <input type="file"> (activated like a button → the picker opens). Its own
    // `aria-labelledby` (the prompt text) is set aside while the host is labelled.
    test('<label for> click on a card dropzone focuses its file input and opens the picker; the input is named after the label', async ({ page }) => {
        expect(await clickLabel(page, 'label[for="lbl-card"]')).toBe(true);
        expect(await deepFocus(page)).toBe('INPUT.dz__dropzone-input');
        await expect(page.getByRole('button', { name: 'Card attachments', exact: true })).toHaveCount(1);
    });

    test('an unlabelled card input gets its prompt aria-labelledby back', async ({ page }) => {
        const input = () => page.locator('#lbl-card').locator('input.dz__dropzone-input');
        await expect(input()).not.toHaveAttribute('aria-labelledby', /./);
        await page.evaluate(async () => {
            document.getElementById('lbl-card-label')!.remove();
            const el = document.getElementById('lbl-card') as HTMLElement & { whenSettled(): Promise<void> };
            el.setAttribute('labels', '{}');   // any input write → a flush (core re-reads the name after every flush)
            await el.whenSettled();
        });
        await expect(input()).toHaveAttribute('aria-labelledby', /./);
        await expect(input()).not.toHaveAttribute('aria-label', /./);
        await expect(page.locator('#lbl-card').getByRole('button', { name: 'Drop files here or click to browse', exact: true })).toHaveCount(1);
    });
});
