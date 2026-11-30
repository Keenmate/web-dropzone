import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, listen, resetPageState } from '@keenmate/web-components-core/testing';
import { DropzoneEngine, createLabelFn } from '@keenmate/web-dropzone-core';

/**
 * `translateCallback` — the instance twin of the page-wide
 * `window.components.locale.translateCallback` (core `/locale`, rulebook C-CA-33).
 * A standalone engine (no `<web-dropzone>`) asks its config's hook too; the
 * element + satellites in a real browser: `e2e/labels.spec.ts`.
 */
afterEach(() => {
    cleanup();
    resetPageState();
});

describe('translateCallback (instance)', () => {
    it('a standalone engine asks config.translateCallback before the page-wide one; null passes on', () => {
        (window as any).components.locale = { translateCallback: ({ key }: any) => (key.endsWith('buttons.selectFiles') ? 'PAGE select' : null) };
        const engine = new DropzoneEngine(document.createElement('div'), {
            translateCallback: ({ key }) => (key === 'web-dropzone.labels.prompt' ? 'OWN prompt' : null),
            labels: { 'labels.hint': 'Instance hint' },
        });
        expect(engine.label('labels.prompt')).toBe('OWN prompt');
        expect(engine.label('buttons.selectFiles')).toBe('PAGE select');
        expect(engine.label('labels.hint')).toBe('Instance hint');
    });

    it('createLabelFn: instance labels beat the own hook; the own hook beats the page one', () => {
        (window as any).components.locale = { translateCallback: () => 'PAGE' };
        const label = createLabelFn(() => ({ 'labels.hint': 'Mine' }), () => null, () => () => 'OWN');
        expect(label('labels.hint')).toBe('Mine');
        expect(label('labels.prompt')).toBe('OWN');
    });

    it('a rejected file validation error goes through the own + page-wide translateCallback', async () => {
        (window as any).components.locale = { translateCallback: ({ key }: any) => (key === 'web-dropzone.errors.fileType' ? 'PAGE type' : null) };
        const element = document.createElement('div');
        const engine = new DropzoneEngine(element, {
            maxFileSize: 10,
            accept: '.png',
            translateCallback: ({ key, params }: any) => (key === 'web-dropzone.errors.maxFileSize' ? `OWN too big (${params?.size})` : null),
        });
        const rejects = listen(element, 'file-reject');
        await engine.addFiles([
            new File(['x'.repeat(50)], 'big.png', { type: 'image/png' }),
            new File(['x'], 'doc.txt', { type: 'text/plain' }),
        ]);
        const errors = rejects.details.flatMap((d: any) => d.rejectedFiles.map((r: any) => r.validation.error));
        expect(errors).toEqual([expect.stringMatching(/^OWN too big \(.+\)$/), 'PAGE type']);
    });
});
