import { common } from '../text/common'

/** While the backend is asked who is signed in. */
export function Loading() {
  return (
    <div role="status" className="grid min-h-dvh place-items-center bg-page text-14 text-muted">
      <div className="grid justify-items-center gap-3.5">
        <span
          aria-hidden="true"
          className="size-7 animate-spin rounded-full border-[3px] border-current border-t-transparent opacity-60 motion-reduce:animate-none"
        />
        {common.loading}
      </div>
    </div>
  )
}
