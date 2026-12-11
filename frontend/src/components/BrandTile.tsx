import { usePlatformSettings } from '../hooks/usePlatformSettings'
import { CheckIcon } from './icons'

interface BrandTileProps {
  iconSize: number
  /** Size and rounded corners. */
  className: string
  /** Shows this logo instead of the saved one. */
  logo?: string | null
}

/** The square platform logo: the uploaded picture, or the standard check mark. */
export function BrandTile({ iconSize, className, logo }: BrandTileProps) {
  const { settings } = usePlatformSettings()
  const picture = logo === undefined ? settings.logo : logo

  if (picture) return <img src={picture} alt="" className={`flex-none object-contain ${className}`} />
  return (
    <span className={`grid flex-none place-items-center bg-primary text-on-primary ${className}`}>
      <CheckIcon size={iconSize} />
    </span>
  )
}
