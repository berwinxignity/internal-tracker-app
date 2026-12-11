import { useRef } from 'react'
import { IMAGE_LIMIT_BYTES, readImage } from '../readImage'
import { Button } from './Button'

interface UploadButtonProps {
  label: string
  /** Allowed file types, for example ['image/png']. */
  types: readonly string[]
  errorText: string
  onPick: (picture: string) => void
  onError: (message: string) => void
}

/** Button that lets the user choose a picture of up to 1 MB. */
export function UploadButton({ label, types, errorText, onPick, onError }: UploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleFile(file: File) {
    if (!types.includes(file.type) || file.size > IMAGE_LIMIT_BYTES) return onError(errorText)
    const picture = await readImage(file)
    if (picture) onPick(picture)
    else onError(errorText)
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={types.join(',')}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = '' // So the same file can be chosen again.
          if (file) void handleFile(file)
        }}
      />
      <Button variant="secondary" size="bar" onClick={() => inputRef.current?.click()}>
        {label}
      </Button>
    </>
  )
}
