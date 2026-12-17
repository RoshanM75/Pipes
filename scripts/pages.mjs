import { copyFile, cp, rm } from 'node:fs/promises'

// Pages publishes main at /Pipes/. Only replace the generated entry and assets.
// Vite reads src/index.html, so the published entry never becomes a build input.
await rm('site', { recursive: true, force: true })
await cp('dist/site', 'site', { recursive: true })
await copyFile('dist/index.html', 'index.html')
