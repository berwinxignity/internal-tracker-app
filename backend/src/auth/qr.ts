import QRCode from 'qrcode'

/** The QR code as one SVG path, so the front end draws it in its own colours. */
export function qrAsPath(text: string): { qrPath: string; qrSize: number } {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' })
  let path = ''
  for (let y = 0; y < modules.size; y++) {
    let x = 0
    while (x < modules.size) {
      if (!modules.get(y, x)) {
        x++
        continue
      }
      const start = x
      while (x < modules.size && modules.get(y, x)) x++
      path += `M${start} ${y}h${x - start}v1h-${x - start}z`
    }
  }
  return { qrPath: path, qrSize: modules.size }
}

/** The setup key in groups of four, easier to type. */
export const groupKey = (secret: string) => secret.match(/.{1,4}/g)?.join(' ') ?? secret
