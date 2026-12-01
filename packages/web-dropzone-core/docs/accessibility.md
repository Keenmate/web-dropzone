# Accessibility — `@keenmate/web-dropzone-core`

This package renders nothing, so keyboard handling, ARIA, focus and contrast are the **renderer's**
job. See [usage.md](./usage.md) for the API.

What a renderer built on the store should cover — the contract the official `<web-dropzone>` follows
([its accessibility.md](https://github.com/keenmate/web-dropzone/blob/prod/packages/web-dropzone/docs/accessibility.md)):

- **A keyboard path to the file dialog.** Drag and drop is pointer-only; a focusable control
  (a native `<input type="file">` or a `<button>` that clicks it) must open the dialog with
  <kbd>Enter</kbd> / <kbd>Space</kbd>, and feed `controller.addFiles(input.files)`.
- **Named row controls.** Remove / cancel / pause / resume / retry buttons named per file — the label
  helpers produce them: `resolveLabel` / `createLabelFn` with `ariaLabels.removeFile`, `ariaLabels.cancelFile`, … (plus `tooltips.*` for a `title`) and
  `{ name: file.name }`.
- **Status as text, not color alone.** `statusLabel()` / `fileStatusLabel()` give the localised status
  word (`ariaLabels.status` for an `aria-label` such as "Status: Uploading").
- **Progress semantics.** `role="progressbar"` with `aria-valuenow` from `file.progress` /
  `getOverallProgress().percent`; mark a row `aria-busy="true"` while its file uploads.
- **Announcements.** The store announces by itself through core `announce()` (the page's one polite
  live region): files added (one message per drop / pick), rejections (`{ctx.name}` + the localised
  `validation.error`), a finished upload batch, a user removal (`removeFile` / `clear` with
  `{ shouldConfirm: true }`) — the `ariaLabels.announce*` labels; `''` silences one. Still render rejected files
  (`file-reject`) visibly.
- **Disabled vs read-only.** If your control can be disabled, follow native semantics: disabled = not
  focusable and nothing submitted; read-only = focusable, no changes (`aria-disabled="true"`).
- **Escaping.** File names are user data — insert them as text (`textContent`) or through
  `escapeHtml()`.
