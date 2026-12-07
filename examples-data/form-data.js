/**
 * Demo helper for the form page: a FormData as readable lines — the text fields as `key: value`,
 * each File as `key: [File] name (size, type)`.
 */

export function formatFormData(formData) {
    const lines = [];
    for (const [key, value] of formData.entries()) {
        if (value instanceof File) {
            lines.push(`${key}: [File] ${value.name} (${formatBytes(value.size)}, ${value.type || 'unknown'})`);
        } else {
            lines.push(`${key}: ${value}`);
        }
    }
    return lines.length ? lines.join('\n') : '(no entries)';
}

function formatBytes(byteCount) {
    if (byteCount < 1024) return `${byteCount} B`;
    if (byteCount < 1024 * 1024) return `${(byteCount / 1024).toFixed(1)} KB`;
    return `${(byteCount / (1024 * 1024)).toFixed(2)} MB`;
}
