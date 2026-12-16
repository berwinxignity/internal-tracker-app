// Before the styles arrive, the browser paints a dark page for people who use the dark theme.
// A file of its own, so the security rules need not allow scripts written inside the page.
try {
  var theme = localStorage.getItem('admin-theme')
  var dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  if (dark && /^\/(t|admin)\//.test(location.pathname)) document.documentElement.style.colorScheme = 'dark'
} catch (error) {}
