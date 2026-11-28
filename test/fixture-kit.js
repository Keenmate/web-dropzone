/**
 * Shared page-side helpers for the e2e fixture pages (test/*.html).
 * Import from a page's module script:  import { ... } from './fixture-kit.js';
 *
 * Window hooks installed (consumed by e2e/helpers.ts):
 *   __addNamed(id, names, opts?)  add 64-byte text/plain files by name
 *   __pendingNames()              names parked in the synthetic upload pump
 *   __resolve(name, outcome?)     'ok' (default) resolves, 'fail' rejects,
 *                                 any other value resolves WITH that value
 *   __progress(name, pct)         ctx.setProgress for a parked upload
 *   __setMeta(name, patch)        ctx.setMetadata for a parked upload
 *   (the handler's calls are recorded as 'uploadFileCallback' — devkit createCallRecorder —
 *    one per invocation: [{ name, startPercent, metadata, uploadMetadata }])
 *   (synthetic drags: e2e/helpers.ts dragFiles — no page hook needed)
 */
import { attachEventRecorder, createCallRecorder, ensureFixtureHooks } from '@keenmate/web-components-devkit/fixtures';

ensureFixtureHooks();

export function installAddNamed() {
    window.fixture.addNamed = (id, names, opts) => {
        const el = document.getElementById(id);
        const files = names.map((n) => new File([new Uint8Array(64)], n, { type: 'text/plain' }));
        return el.addFiles(files, opts);
    };
}

/** Install the upload pump; returns the `uploadFileCallback` to assign. */
export function installPump() {
    const pending = new Map(); // name -> { resolve, reject, setProgress, setMetadata }
    window.fixture.pending = pending;
    window.fixture.pendingNames = () => Array.from(pending.keys());
    window.fixture.resolve = (name, outcome = 'ok') => {
        const e = pending.get(name);
        if (!e) throw new Error(`No pending: ${name}`);
        pending.delete(name);
        if (outcome === 'fail') e.reject(new Error('simulated'));
        else e.resolve(outcome === 'ok' ? undefined : outcome);
    };
    window.fixture.progress = (name, pct) => {
        const e = pending.get(name);
        if (!e) throw new Error(`No pending: ${name}`);
        e.setProgress(pct);
    };
    window.fixture.setMeta = (name, patch) => pending.get(name).setMetadata(patch);

    const handler = ({ file, signal, setProgress, setMetadata }) => {
        return new Promise((resolve, reject) => {
            pending.set(file.name, { resolve, reject, setProgress, setMetadata });
            signal?.addEventListener('abort', () => {
                pending.delete(file.name);
                reject(new DOMException('Aborted', 'AbortError'));
            });
        });
    };
    return createCallRecorder('uploadFileCallback', handler, {
        shouldPrintToLog: false,
        mapArgs: ({ file, startPercent, metadata, uploadMetadata }) =>
            [{ name: file.name, startPercent, metadata: metadata ?? null, uploadMetadata: uploadMetadata ?? null }]
    });
}

/**
 * Record `types` on `el` (devkit attachEventRecorder → window.fixture.events) and print one
 * `type:summary` line per event into `pre` (file events log the name) — the format the specs read.
 */
export function logEvents(el, types, pre) {
    attachEventRecorder(el, types, {
        logTestId: pre.dataset.testid,
        mapDetail: (detail) => {
            const d = detail ?? {};
            if (d.file) return d.file.name;
            if (d.rejectedFiles) return d.rejectedFiles.map((r) => `${r.file.name}=${r.validation.code}`).join(',');
            if (d.files) return String(d.files.length);
            return '';
        },
        renderLogLine: (type, summary) => `${type}:${summary}`
    });
}
