export const IMAGE_LIMIT_BYTES = 1024 * 1024

/** Turns a chosen picture into a data address, or returns null if the file cannot be read. */
export function readImage(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null)
    reader.onerror = () => resolve(null)
    reader.readAsDataURL(file)
  })
}
