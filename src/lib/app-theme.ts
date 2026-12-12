/** The signed-in app's theme (next-themes). The public site keeps its own, under SITE_THEME_KEY. */
export const APP_THEME_KEY = 'clasync-app-theme'

export const APP_THEMES = ['light', 'dark', 'system'] as const
export type AppTheme = (typeof APP_THEMES)[number]
