export function ErrorMessage({ children }: { children: string }) {
  return (
    <p
      role="alert"
      className="rounded-box border border-danger-border bg-danger-soft px-3.5 py-3 text-14 font-medium text-danger"
    >
      {children}
    </p>
  )
}
