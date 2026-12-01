import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, listen, mount, resetPageState } from '@keenmate/web-components-core/testing';
import '../../src/index'; // registers <web-dropzone> (core registerComponent)

/**
 * Interaction-model wiring on the element (SPEC §12.5): `el.controller` is the
 * one public facade (no `getStore()`), it answers with empty defaults before
 * the store is built and reaches the live store after; the `on*` twins
 * receive the event detail with `controller` / `element` attached
 * (non-enumerable); events are not composed. Behaviour in a real browser is
 * covered by `e2e/interaction-model.spec.ts`.
 */

let el: any;

afterEach(() => {
    cleanup();
    resetPageState();
});

describe('<web-dropzone> interaction model', () => {
    it('exposes el.controller (not getStore) with defaults before the first build', async () => {
        el = document.createElement('web-dropzone');
        expect(el.getStore).toBeUndefined();
        const controller = el.controller;
        expect(controller.isReady).toBe(false);
        expect(controller.getFiles()).toEqual([]);
        expect(controller.getOverallProgress().percent).toBe(0);
        await expect(controller.addFiles([])).resolves.toBeUndefined();
        expect(el.controller).toBe(controller); // built once
    });

    it('fires ready with the context on connect (core: on the next microtask); the twin gets the same detail first', async () => {
        el = document.createElement('web-dropzone');
        const spy = listen(el, 'ready', { shouldRecordOnHandlers: true });
        const mounted = mount(el); // appends synchronously; ready is a microtask later
        expect(spy.log).toEqual([]);
        await mounted;
        expect(spy.log.map((e) => e.kind)).toEqual(['twin', 'event']);
        const twinDetail: any = spy.log[0].detail;
        expect(spy.events[0].composed).toBe(false);
        expect(spy.log[1].detail).toBe(twinDetail);
        expect(twinDetail.controller).toBe(el.controller);
        expect(twinDetail.element).toBe(el);
        expect(Object.keys(twinDetail)).toEqual([]);
        expect(el.controller.isReady).toBe(true);
    });

    it('routes add / change through the twins with typed details', async () => {
        el = await mount('web-dropzone');
        const spy = listen(el, ['file-add', 'change'], { shouldRecordOnHandlers: true });
        await el.controller.addFiles([new File(['x'], 'a.txt')]);
        const names = spy.log.filter((e) => e.kind === 'twin').map(({ name, detail: d }: any) =>
            name === 'file-add' ? `add:${d.file.name}` : `change:${d.files.length}:${d.controller === el.controller}`);
        expect(names).toEqual(['add:a.txt', 'change:1:true']);
    });
});
