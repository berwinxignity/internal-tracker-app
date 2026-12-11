/** Short message at the bottom of the screen. Always on the page, so screen readers notice new messages. */
export function ShortMessage({ children }: { children: string }) {
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-7 z-[80] flex justify-center">
      {children && <span className="rounded-box bg-tooltip px-[18px] py-3 text-14 text-on-tooltip">{children}</span>}
    </div>
  )
}
