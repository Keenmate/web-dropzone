/**
 * Demo renderBodyCallback for a floating <web-dropzone-indicator> (examples-architecture.html AR08):
 * a dark chip with the overall percentage and a pause / resume / retry button; hovering the
 * percentage expands it to the state, the file count, a progress bar, an ETA and Cancel all.
 *
 * The callback returns the SAME cached element on every tick — the indicator's identity-checked
 * memoization then skips the DOM swap and the bar's `transition: width` animates between updates.
 * Styles are inline because light-DOM CSS can't reach into the chip's shadow root.
 *
 *     indicator.renderBodyCallback = createProgressChipCallback(indicator);
 */
import { ACTION_ICONS, resolveLabel } from '/packages/web-dropzone/src/index.ts';

export function createProgressChipCallback(indicator) {
    // Cached element so the memoized indicator skips DOM swaps and
    // the bar's `transition: width` animates between ticks.
    let chipRoot = null;
    let stateDot, stateLabel, countSpan, barFill, etaSpan;
    // Primary action button — swaps icon + handler based on
    // overallStatus: uploading → pause, paused → resume, error →
    // retry. Hidden via the `--hidden` opacity pattern when there's
    // nothing actionable (pending / completing). The cancel button
    // is always visible while the chip is up.
    let primaryBtn, cancelBtn;
    // The action currently mapped to primaryBtn — tracked so we
    // only rewrite innerHTML / aria when the binding actually
    // changes (otherwise WAAPI / focus would churn each tick).
    let primaryAction = null;
    // Cached `args.controller` — re-set on every callback tick so the
    // click handlers (attached once in buildChipRoot) always reach
    // the live store. `args.controller` is the store's public
    // `DropzoneController` (same object as the store's `el.controller`).
    let currentStore = null;
    // Active-time accumulator — only advances while overallStatus is
    // 'uploading', so the ETA doesn't inflate during paused / error
    // periods when no bytes are flowing.
    let activeMs = 0;
    let lastUploadingTickAt = null;
    // Monotonic clamp on the displayed ETA — once we show "11s left"
    // we never bounce back up. Resets per batch.
    let lastShownSec = null;

    // Per-state palette + label. `overallStatus` is computed by the
    // store with priority: error > uploading > paused > pending > complete.
    const STATE_COLORS = {
        uploading: '#a5b4fc',
        paused:    '#fbbf24',
        error:     '#f87171',
        pending:   '#94a3b8',
        complete:  '#86efac',
        cancelled: '#94a3b8',
        idle:      '#94a3b8'
    };
    const STATE_LABELS = {
        uploading: 'Uploading',
        paused:    'Paused',
        error:     'Failed',
        pending:   'Queued',
        complete:  'Done',
        cancelled: 'Cancelled',
        idle:      'Idle'
    };

    const resetBatch = () => {
        activeMs = 0;
        lastUploadingTickAt = null;
        lastShownSec = null;
    };

    // Shared style for the round icon buttons. Pause / resume / retry
    // icons inherit size from the button's `font-size` (the SVGs use
    // `width: 1em`). Both button and icon shrink together so the
    // proportions stay consistent — 20% smaller than the first cut.
    const ICON_BTN_STYLE =
        'display:inline-flex;align-items:center;justify-content:center;' +
        'width:1.45rem;height:1.45rem;border-radius:999px;border:none;' +
        'background:rgba(255,255,255,0.10);color:inherit;cursor:pointer;' +
        'font-size:0.78rem;line-height:1;transition:background 120ms ease, opacity 120ms ease;' +
        'flex-shrink:0;padding:0;';

    // Library ACTION_ICONS have no explicit width/height attrs so they
    // default to 100% of the button. Force them to 1em so font-size
    // controls the glyph size.
    const sizeSvgIn = (el) => {
        const svg = el.querySelector('svg');
        if (svg) {
            svg.setAttribute('width', '1em');
            svg.setAttribute('height', '1em');
        }
    };

    const makeIconBtn = (label) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.style.cssText = ICON_BTN_STYLE;
        btn.setAttribute('aria-label', label);
        btn.title = label;
        btn.addEventListener('mouseenter', () => {
            btn.style.background = 'rgba(255,255,255,0.22)';
        });
        btn.addEventListener('mouseleave', () => {
            btn.style.background = 'rgba(255,255,255,0.10)';
        });
        return btn;
    };

    // Tracks the current view so we only swap visibility when it
    // actually changes (avoids per-tick layout work).
    let isExpanded = false;
    // Compact-view nodes — built once, populated each tick.
    let compactView, expandedView, compactPctSpan, compactPrimaryBtn;

    // Single click handler for both primary buttons (compact + expanded)
    // — they always trigger whatever the current overallStatus maps to.
    const triggerPrimary = () => {
        if (!currentStore) return;
        if (primaryAction === 'pause')  currentStore.pauseAll();
        if (primaryAction === 'resume') currentStore.resumeAll();
        if (primaryAction === 'retry')  currentStore.retryAll();
    };

    const buildChipRoot = () => {
        const root = document.createElement('span');
        root.style.cssText = 'display:flex;align-items:center;gap:0.8rem;flex:1 1 auto;';

        // ---- Compact view: big percentage + primary action ----
        compactView = document.createElement('span');
        compactView.style.cssText = 'display:flex;align-items:center;gap:0.6rem;flex:1 1 auto;';

        compactPctSpan = document.createElement('span');
        // `line-height: 1` flattens the percentage's rendered box to
        // exactly its font-size. Without it the percentage's normal
        // line-height (~1.4×) makes the compact view ~4px TALLER than
        // the expanded view (where the 1.45rem button is the tallest
        // child). When the chip shrinks vertically on hover, a cursor
        // near the bottom edge falls outside → collapse → cursor back
        // inside → expand → infinite loop.
        compactPctSpan.style.cssText = 'font-size:1.15rem;line-height:1;font-weight:700;font-variant-numeric:tabular-nums;flex:1 1 auto;';

        compactPrimaryBtn = makeIconBtn('Pause');
        compactPrimaryBtn.addEventListener('click', triggerPrimary);

        compactView.appendChild(compactPctSpan);
        compactView.appendChild(compactPrimaryBtn);

        // ---- Expanded view: full status + controls ----
        expandedView = document.createElement('span');
        expandedView.style.cssText = 'display:none;align-items:center;gap:0.8rem;flex:1 1 auto;';

        // State pill — coloured dot + uppercase label.
        const stateWrap = document.createElement('span');
        stateWrap.style.cssText = 'display:inline-flex;align-items:center;gap:0.4rem;font-size:0.78em;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;';
        stateDot = document.createElement('span');
        stateDot.style.cssText = 'width:0.55rem;height:0.55rem;border-radius:999px;background:#a5b4fc;flex-shrink:0;';
        stateLabel = document.createElement('span');
        stateWrap.appendChild(stateDot);
        stateWrap.appendChild(stateLabel);

        countSpan = document.createElement('span');
        countSpan.style.cssText = 'font-weight:600;white-space:nowrap;';

        const bar = document.createElement('span');
        bar.style.cssText = 'position:relative;flex:1 1 auto;min-width:4rem;height:0.5rem;border-radius:999px;background:rgba(255,255,255,0.18);overflow:hidden;';
        barFill = document.createElement('span');
        barFill.style.cssText = 'position:absolute;inset:0 auto 0 0;width:0%;background:#a5b4fc;transition:width 200ms linear, background 200ms ease;';
        bar.appendChild(barFill);

        etaSpan = document.createElement('span');
        etaSpan.style.cssText = 'font-variant-numeric:tabular-nums;opacity:0.85;white-space:nowrap;font-size:0.9em;';

        primaryBtn = makeIconBtn('Pause');
        primaryBtn.addEventListener('click', triggerPrimary);

        cancelBtn = makeIconBtn('Cancel all');
        cancelBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="1em" height="1em" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
        cancelBtn.addEventListener('click', () => {
            currentStore?.clear();
        });

        expandedView.appendChild(stateWrap);
        expandedView.appendChild(countSpan);
        expandedView.appendChild(bar);
        expandedView.appendChild(etaSpan);
        expandedView.appendChild(primaryBtn);
        expandedView.appendChild(cancelBtn);

        root.appendChild(compactView);
        root.appendChild(expandedView);

        // Expand trigger is the percentage label only — NOT the chip
        // as a whole. Hovering the compact pause/resume button keeps
        // the chip compact so the click can land. Collapse listens
        // on the chip root so the cursor is free to roam the
        // expanded view's controls without the chip snapping shut.
        //
        // The chip's `min-width` is also JS-driven here (not via a
        // `::part(chip):hover` CSS rule) so it only grows when we've
        // actually swapped to the expanded view — hovering the
        // compact button must not widen the chip.
        const getChip = () =>
            indicator.shadowRoot?.querySelector('.dz__indicator-chip');
        compactPctSpan.addEventListener('mouseenter', () => {
            if (isExpanded) return;
            isExpanded = true;
            compactView.style.display = 'none';
            expandedView.style.display = 'flex';
            const chip = getChip();
            if (chip) chip.style.minWidth = '30rem';
        });
        root.addEventListener('mouseleave', () => {
            if (!isExpanded) return;
            isExpanded = false;
            compactView.style.display = 'flex';
            expandedView.style.display = 'none';
            const chip = getChip();
            if (chip) chip.style.minWidth = '';
        });

        return root;
    };

    // Map overallStatus → primary action. `null` means the primary
    // button has no useful action and should be hidden via opacity.
    const PRIMARY_FOR_STATUS = {
        uploading: 'pause',
        paused:    'resume',
        error:     'retry',
        pending:   null,
        complete:  null,
        cancelled: null,
        idle:      null
    };

    // Apply a primary-action binding to one button — used for both
    // the compact and expanded primary buttons so they stay in sync.
    const applyPrimaryToBtn = (btn, next) => {
        if (next === null) {
            btn.style.opacity = '0';
            btn.style.pointerEvents = 'none';
            btn.setAttribute('aria-hidden', 'true');
            btn.tabIndex = -1;
            btn.innerHTML = '';
        } else {
            btn.style.opacity = '1';
            btn.style.pointerEvents = 'auto';
            btn.removeAttribute('aria-hidden');
            btn.removeAttribute('tabindex');
            btn.innerHTML = ACTION_ICONS[next];
            sizeSvgIn(btn);
            const lbl = resolveLabel(null, `${next}All`);
            btn.setAttribute('aria-label', lbl);
            btn.title = lbl;
        }
    };

    const syncPrimaryAction = (overallStatus) => {
        const next = PRIMARY_FOR_STATUS[overallStatus] ?? null;
        if (next === primaryAction) return;
        primaryAction = next;
        applyPrimaryToBtn(primaryBtn, next);
        applyPrimaryToBtn(compactPrimaryBtn, next);
    };

    const formatEta = (overallPercent) => {
        if (overallPercent < 1 || activeMs < 200) return 'estimating…';
        const totalEstMs = activeMs / (overallPercent / 100);
        const remainingMs = Math.max(0, totalEstMs - activeMs);
        const rawSec = Math.ceil(remainingMs / 1000);
        const sec = lastShownSec === null ? rawSec : Math.min(lastShownSec, rawSec);
        lastShownSec = sec;
        if (sec < 1) return 'finishing…';
        if (sec < 60) return `~${sec}s left`;
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `~${m}m ${s}s left`;
    };

    return ({ aggregate, overallPercent, overallStatus, controller }) => {
        // Cache the controller so click handlers (attached once below)
        // always dispatch to the live store, even if the satellite
        // gets re-attached to a different element later.
        currentStore = controller;

        // Show while ANY file is still incomplete — pending, uploading,
        // paused, or errored. Hidden only when nothing remains to act on.
        const incomplete = aggregate.pending + aggregate.uploading
            + aggregate.paused + aggregate.error;
        if (incomplete === 0) {
            resetBatch();
            return false;
        }
        if (chipRoot === null) chipRoot = buildChipRoot();

        // Active-time clock — runs only while bytes are flowing.
        const now = performance.now();
        const isUploading = overallStatus === 'uploading';
        if (isUploading && lastUploadingTickAt !== null) {
            activeMs += now - lastUploadingTickAt;
        }
        lastUploadingTickAt = isUploading ? now : null;
        // Re-baseline the monotonic ETA clamp on every state exit
        // from `uploading`. Without this, a lastShownSec that dropped
        // to 0 right before pause would lock the display at
        // "finishing…" forever — `min(0, anything) === 0`. Pause →
        // resume now produces a fresh estimate.
        if (!isUploading) lastShownSec = null;

        const color = STATE_COLORS[overallStatus] ?? STATE_COLORS.uploading;
        stateDot.style.background = color;
        barFill.style.background = color;
        stateLabel.textContent = STATE_LABELS[overallStatus] ?? overallStatus;

        countSpan.textContent = `${aggregate.complete} / ${aggregate.total} files`;
        barFill.style.width = `${overallPercent}%`;
        compactPctSpan.textContent = `${overallPercent.toFixed(1)}%`;
        compactPctSpan.style.color = color;
        syncPrimaryAction(overallStatus);

        if (overallStatus === 'paused') {
            etaSpan.textContent = `${aggregate.paused} paused`;
        } else if (overallStatus === 'error') {
            etaSpan.textContent = `${aggregate.error} failed`;
        } else if (overallStatus === 'pending') {
            etaSpan.textContent = 'waiting…';
        } else {
            etaSpan.textContent = formatEta(overallPercent);
        }

        return chipRoot;
    };
}
