import { describe, it, expect } from 'vitest';
import type { FileState } from '@keenmate/web-dropzone-core';
import { renderGridItem, renderPlaceholderInner } from '../../src/row-templates';

/**
 * `previewUrl` can come from an `uploadFileCallback` result (a server URL), so it
 * is an attribute value, never markup: a `"` must not break out of `src="…"`.
 */
const HOSTILE = 'x.png" onerror="window.__dzXss=1';

function imageFile(previewUrl: string): FileState {
    return {
        id: 'f1',
        file: new File(['x'], 'a.png', { type: 'image/png' }),
        name: 'a.png',
        size: 1,
        type: 'image/png',
        status: 'complete',
        progress: 100,
        previewUrl,
    } as FileState;
}

function parseImg(html: string): HTMLImageElement {
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    const img = tpl.content.querySelector('img');
    expect(img).not.toBeNull();
    return img!;
}

describe('previewUrl escaping', () => {
    it('thumbnail slot: the URL stays one src value, no injected attribute', () => {
        const img = parseImg(renderPlaceholderInner(imageFile(HOSTILE), true));
        expect(img.getAttribute('src')).toBe(HOSTILE);
        expect(img.hasAttribute('onerror')).toBe(false);
    });

    it('grid item: the URL stays one src value, no injected attribute', () => {
        const img = parseImg(renderGridItem(imageFile(HOSTILE), { useThumbnail: true }));
        expect(img.getAttribute('src')).toBe(HOSTILE);
        expect(img.hasAttribute('onerror')).toBe(false);
    });

    it('a data URL renders unchanged', () => {
        const url = 'data:image/png;base64,AAAA';
        expect(parseImg(renderPlaceholderInner(imageFile(url), true)).getAttribute('src')).toBe(url);
    });
});
