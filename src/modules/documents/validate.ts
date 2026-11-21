/**
 * Server-side file validation (Doc 05 §4.8): the browser-declared MIME type is not trusted;
 * the stored object's leading bytes must match the declared type.
 */
export function sniffMatches(mime: string, head: Uint8Array): boolean {
  const starts = (...sig: number[]) => sig.every((b, i) => head[i] === b);
  switch (mime) {
    case "application/pdf":
      return starts(0x25, 0x50, 0x44, 0x46); // %PDF
    case "image/png":
      return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case "image/jpeg":
      return starts(0xff, 0xd8, 0xff);
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      return starts(0x50, 0x4b, 0x03, 0x04); // ZIP container
    case "text/plain": {
      // Reject binary content (NUL bytes) in the first 4 KB.
      for (let i = 0; i < Math.min(head.length, 4096); i++) if (head[i] === 0) return false;
      return true;
    }
    default:
      return false;
  }
}

/** Display name: strip path components and control characters; never used as a storage key. */
export function safeDisplayName(name: string): string {
  return (name.split(/[\\/]/).pop() ?? "file")
    .replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "")
    .trim()
    .slice(0, 200) || "file";
}
