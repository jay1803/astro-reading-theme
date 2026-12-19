declare module 'virtual:continuum/config' {
  const config: import('./index.mjs').ResolvedThemeConfig;
  export default config;
}
// The id before the rename to Continuum; still resolves to the same config.
declare module 'virtual:astro-reading-theme/config' {
  const config: import('./index.mjs').ResolvedThemeConfig;
  export default config;
}
