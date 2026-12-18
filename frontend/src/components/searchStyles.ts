/**
 * The search of the top bar is a round button on tablets and computers. It grows into the box when it has the
 * keyboard focus (pressing it, Tab or the / key) or when something is typed in it, and shrinks back when left
 * empty. On phones it stays a full-width box.
 */
export const searchGrows =
  'tablet:w-10 tablet:flex-none tablet:transition-[width] tablet:duration-[450ms] tablet:ease-[cubic-bezier(.2,.7,.2,1)] tablet:focus-within:w-[min(420px,50vw)] tablet:has-[input:not(:placeholder-shown)]:w-[min(420px,50vw)] motion-reduce:transition-none'

/** The box itself: the round shape has no room for more than the icon. */
export const searchClips = 'tablet:overflow-hidden tablet:px-[10px]'
