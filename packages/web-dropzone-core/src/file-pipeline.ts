/**
 * Pure helpers for the add-files pipeline.
 *
 * Everything in here is stateless — no `this`, no DOM, no event dispatch.
 * `dropzone.ts`'s `processFiles` orchestrates the stateful bits (running
 * totals, dedupe set, emit events, re-render); these functions answer the
 * one-shot "should this file pass / what's its dedupe key / what does its
 * FileState look like" questions that the orchestration needs to ask.
 *
 * Pulled out of the class so they can be unit-tested without standing up
 * a store: pass a config + a file in, assert the result. The shapes
 * deliberately don't reach back into `WebDropzone` — anything they need
 * arrives as an argument.
 */

import { formatFileSize } from './dropzone-shared';
import type {
    AddFilesOptions,
    DedupeMode,
    FileState,
    SizeLimitLabelContext,
    ValidationResult
} from './types';
import type { ValidateContext } from './interaction';
import { resolveLabel, type DropzoneLabelOverrides, type LabelFn } from './labels';

/**
 * Subset of `DropzoneEngineOptions` that the per-file validator actually reads.
 * Declared structurally so callers can hand in either the full config or
 * a minimal stub in tests.
 */
export interface ValidationConfig {
    maxFileSize?: number;
    minFileSize?: number;
    accept?: string;
    validateCallback?: ((ctx: ValidateContext) => ValidationResult) | null;
    /** UI strings — the validation messages come from `labels` (`error*` keys). */
    labels?: DropzoneLabelOverrides | null;
    /** The `locale` setting — the sizes in the size messages (unset → page → browser). */
    locale?: string | null;
}

/**
 * Stable key for "is this file the same one we've already seen?". Mode
 * `'name-size'` separates files with the same name but different sizes
 * (common after `Save as…`); `'name'` collapses them. Mode `'none'` is
 * handled at the call site (no key needed when dedup is off).
 */
export function dedupeKeyFor(file: File, mode: DedupeMode): string {
    if (mode === 'name-size') return `${file.name}|${file.size}`;
    return file.name;
}

/**
 * Does the file pass the `accept=` filter? Mirrors the platform's own
 * matching rules: extension (e.g. .pdf), MIME family (e.g. image/...),
 * exact MIME (e.g. image/png), and the universal wildcard. An empty or
 * whitespace-only filter accepts everything.
 */
export function isFileTypeAccepted(file: File, accept: string): boolean {
    const acceptTypes = accept.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
    if (acceptTypes.length === 0) return true;

    const fileType = file.type.toLowerCase();
    const fileName = file.name.toLowerCase();

    return acceptTypes.some(token => {
        // Universal wildcard — accept anything. Without this branch, '*/*'
        // would fall into the '/*' MIME-wildcard rule below and compare
        // against the bogus prefix '*/', rejecting every real file.
        if (token === '*' || token === '*/*') return true;

        // Extension match (e.g., .pdf)
        if (token.startsWith('.')) {
            return fileName.endsWith(token);
        }

        // MIME type wildcard (e.g., image/*)
        if (token.endsWith('/*')) {
            const category = token.replace('/*', '/');
            return fileType.startsWith(category);
        }

        // Exact MIME type match
        return fileType === token;
    });
}

/**
 * Per-file validation gate. Stateless — count and total-size caps are
 * stateful and stay in `processFiles` where the running totals live.
 * Returns `{ isValid: true }` on accept, `{ isValid: false, error, code }` on
 * reject. A custom `validateCallback` runs last and can override accept
 * but can't override reject (the standard checks short-circuit first).
 * `contextBase` (the engine's context prototype) supplies the ctx's
 * inherited `controller` / `element` / `labels`. `label` is the element's bound label
 * lookup (the engine's `label`: instance labels → page dictionary → the
 * element's `translateCallback` → the page one → English); omitted, the
 * messages resolve from `config.labels` + the page dictionary only.
 */
export function validateFile(
    file: File,
    config: ValidationConfig,
    existingFiles: FileState[],
    contextBase?: object,
    label?: LabelFn
): ValidationResult {
    const text: LabelFn = label ?? ((key, params) => resolveLabel(config.labels, key, params));
    if (config.maxFileSize && config.maxFileSize > 0 && file.size > config.maxFileSize) {
        return {
            isValid: false,
            error: text('errors.maxFileSize', { ctx: { size: formatFileSize(config.maxFileSize, config.locale), bytes: config.maxFileSize } satisfies SizeLimitLabelContext }),
            code: 'size'
        };
    }

    if (config.minFileSize && config.minFileSize > 0 && file.size < config.minFileSize) {
        return {
            isValid: false,
            error: text('errors.minFileSize', { ctx: { size: formatFileSize(config.minFileSize, config.locale), bytes: config.minFileSize } satisfies SizeLimitLabelContext }),
            code: 'size'
        };
    }

    if (config.accept && !isFileTypeAccepted(file, config.accept)) {
        return {
            isValid: false,
            error: text('errors.fileType'),
            code: 'type'
        };
    }

    if (config.validateCallback) {
        // One ctx; `controller` / `element` / `labels` are inherited from `contextBase`
        // (the engine's context prototype) so they stay non-enumerable.
        const ctx = Object.assign(Object.create(contextBase ?? Object.prototype) as object, { file, existingFiles }) as ValidateContext;
        const customResult = config.validateCallback(ctx);
        if (!customResult.isValid) {
            return { ...customResult, code: customResult.code || 'custom' };
        }
    }

    return { isValid: true };
}

/**
 * Build a fresh `FileState` for an accepted file. `id` is injected so
 * callers can plug in any generator (the store uses a Date.now-seeded
 * one; tests can pass a deterministic value). Mode-B routing fields
 * (`uploadFileCallback`, `uploadMetadata`) come from `opts` and survive
 * through pause / resume / retry — see ARCHITECTURE.md.
 */
export function createFileState(
    file: File,
    id: string,
    opts?: AddFilesOptions
): FileState {
    const state: FileState = {
        id,
        file,
        name: file.name,
        size: file.size,
        type: file.type,
        status: 'pending',
        progress: 0
    };
    if (opts?.uploadFileCallback) state.uploadFileCallback = opts.uploadFileCallback;
    if (opts?.uploadMetadata) state.uploadMetadata = opts.uploadMetadata;
    return state;
}
