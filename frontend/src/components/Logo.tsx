import { usePlatformSettings } from '../hooks/usePlatformSettings'
import { BrandTile } from './BrandTile'

export function Logo() {
  const { settings } = usePlatformSettings()

  return (
    <div className="flex items-center gap-3 text-18 font-bold">
      <BrandTile iconSize={20} className="size-9 rounded-logo" />
      {settings.name}
    </div>
  )
}
