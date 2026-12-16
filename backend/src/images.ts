// A comment picture must really be the kind of picture it says it is: the first bytes of the file show it.
const starts = (bytes: Buffer, at: number, text: string) => bytes.toString('latin1', at, at + text.length) === text

const SIGNATURES: Record<string, (bytes: Buffer) => boolean> = {
  'image/png': (bytes) => starts(bytes, 0, '\x89PNG\r\n\x1a\n'),
  'image/jpeg': (bytes) => starts(bytes, 0, '\xff\xd8\xff'),
  'image/gif': (bytes) => starts(bytes, 0, 'GIF87a') || starts(bytes, 0, 'GIF89a'),
  'image/webp': (bytes) => starts(bytes, 0, 'RIFF') && starts(bytes, 8, 'WEBP'),
}

/** Never SVG: it can carry scripts. */
export const isPicture = (type: string, bytes: Buffer) => Object.hasOwn(SIGNATURES, type) && SIGNATURES[type]!(bytes)
