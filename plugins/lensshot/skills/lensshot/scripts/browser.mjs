// The headless browser the scripts share. playwright-core is the one
// dependency, so a missing install says how
// to fix it rather than failing on the import. Chrome is the installed one
// (CHROME_PATH overrides), found on macOS, Windows and Linux alike.
export async function launch() {
  let chromium
  try {
    ;({ chromium } = await import('playwright-core'))
  } catch {
    console.error('Lensshot needs playwright-core: run `npm install` in the lensshot folder (or `npm i -D playwright-core` where you copied scripts/), then try again.')
    process.exit(2)
  }
  const path = process.env.CHROME_PATH
  // The lens is a WebGL2 shader, and headless Chrome starts without a GPU
  // context unless asked. Use the machine's GPU where there is one; the
  // software renderer is the fallback (slower, and capped at 8192px textures).
  const args = ['--use-angle=default', '--enable-gpu', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  try {
    return await chromium.launch(path ? { executablePath: path, args } : { channel: 'chrome', args })
  } catch {
    console.error(`Couldn't start Chrome${path ? ` at ${path}` : ''}. Install Google Chrome, or set CHROME_PATH to a Chrome or Chromium binary.`)
    process.exit(2)
  }
}
