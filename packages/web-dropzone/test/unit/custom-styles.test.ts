import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, mount, resetPageState } from '@keenmate/web-components-core/testing';
import '../../src/index'; // registers <web-dropzone> + the satellites

/**
 * Custom CSS on store-mounted satellites (SPEC Q24, core `createCustomStyles({ getOwner })`):
 * a satellite the store mounts itself takes the store's page + instance layers between its own
 * (satellite page → store page → store instance → satellite instance); a `for=`-bound satellite
 * doesn't.
 */

afterEach(() => {
    cleanup();
    resetPageState(); // incl. window.components[<tag>].customStyles
});

/** `<class>: <css>` for every custom-styles slot in a root, in DOM order. */
const styles = (root: ShadowRoot): string[] =>
    [...root.querySelectorAll('style[class^="dz-custom-styles"]')]
        .filter((s) => s.textContent)
        .map((s) => `${s.className}: ${s.textContent}`);

describe('satellite custom CSS (getOwner)', () => {
    it('a store-mounted satellite takes the store layers between its own', async () => {
        (window as any).components['web-dropzone'].customStyles = '.store-page {}';
        (window as any).components['web-dropzone-picker'].customStyles = '.picker-page {}';
        const dz: any = await mount('web-dropzone', {
            attrs: { 'display-mode': 'list' }, // bulk: the store mounts its satellites
            props: { customStyles: '.store-inst {}' },
        });
        const picker: any = dz.shadowRoot.querySelector('web-dropzone-picker');
        expect(picker).toBeTruthy();
        picker.customStyles = '.picker-inst {}';
        await picker.whenSettled();
        expect(styles(picker.shadowRoot)).toEqual([
            'dz-custom-styles--page: .picker-page {}',
            'dz-custom-styles--owner-page: .store-page {}',
            'dz-custom-styles--owner: .store-inst {}',
            'dz-custom-styles: .picker-inst {}',
        ]);

        dz.customStyles = '.store-inst-2 {}';
        await dz.whenSettled();
        expect(styles(picker.shadowRoot)).toContain('dz-custom-styles--owner: .store-inst-2 {}');
    });

    it('a for=-bound satellite gets no store layers', async () => {
        await mount('web-dropzone', { attrs: { id: 'dz-cs-store' }, props: { customStyles: '.store-inst {}' } });
        const picker: any = await mount('web-dropzone-picker', { attrs: { for: 'dz-cs-store' }, props: { customStyles: '.picker-inst {}' } });
        expect(styles(picker.shadowRoot)).toEqual(['dz-custom-styles: .picker-inst {}']);
    });

    it('bindToStore() without an owner gets no store layers', async () => {
        const dz = await mount('web-dropzone', { props: { customStyles: '.store-inst {}' } });
        const picker: any = document.createElement('web-dropzone-picker');
        picker.bindToStore(dz);
        await mount(picker, { props: { customStyles: '.picker-inst {}' } });
        expect(styles(picker.shadowRoot)).toEqual(['dz-custom-styles: .picker-inst {}']);
    });

    it("the indicator's drawer list takes the indicator's layers (not the store's)", async () => {
        await mount('web-dropzone', { attrs: { id: 'dz-cs-ind' }, props: { customStyles: '.store-inst {}' } });
        const indicator: any = await mount('web-dropzone-indicator', {
            attrs: { for: 'dz-cs-ind', drawer: 'auto' },
            props: { customStyles: '.ind-inst {}' },
        });
        const list: any = indicator.shadowRoot.querySelector('web-dropzone-list');
        expect(list).toBeTruthy();
        await list.whenReady();
        expect(styles(list.shadowRoot)).toEqual(['dz-custom-styles--owner: .ind-inst {}']);
    });
});
