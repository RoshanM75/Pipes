// Only rasterize the selected page. Keep the original file in this tab.
export async function preview(file: File, page: number, maxMB = 25, photo = false) {
  if (file.size > maxMB * 1024 ** 2) throw Error('Choose a file smaller than ' + maxMB + ' MB.')
  if (!file.size) throw Error('This file is empty. Choose another file.')
  const canvas = document.createElement('canvas')
  let pages = 1
  if (
    photo &&
    (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || /\.pdf$/i.test(file.name))
  )
    throw Error('Choose a JPEG, PNG or WebP photo.')
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    const [pdf, worker] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ])
    pdf.GlobalWorkerOptions.workerSrc = worker.default
    const task = pdf.getDocument({
      data: await file.arrayBuffer(),
      useWasm: false,
      useSystemFonts: true,
    })
    try {
      const doc = await task.promise
      pages = doc.numPages
      const selected = await doc.getPage(page)
      const natural = selected.getViewport({ scale: 1 })
      const viewport = selected.getViewport({
        scale: Math.min(3, 1800 / Math.max(natural.width, natural.height)),
      })
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      await selected.render({ canvas, viewport }).promise
    } finally {
      await task.destroy()
    }
  } else {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
      throw Error('Supported inputs are JPEG, PNG, WebP and PDF.')
    const header = new Uint8Array(await file.slice(0, 12).arrayBuffer())
    const signature = String.fromCharCode(...header)
    if (!(
      (file.type === 'image/jpeg' && header[0] === 255 && header[1] === 216 && header[2] === 255) ||
      (file.type === 'image/png' && signature.startsWith('\x89PNG\r\n\x1a\n')) ||
      (file.type === 'image/webp' && signature.startsWith('RIFF') && signature.slice(8) === 'WEBP')
    ))
      throw Error('Image format does not match its type. Choose a valid photo or drawing.')
    const image = await createImageBitmap(file).catch(() => {
      throw Error('Unreadable image. Try another JPEG, PNG or WebP.')
    })
    if (
      photo &&
      (!image.width ||
        !image.height ||
        Math.max(image.width, image.height) > 8192 ||
        image.width * image.height > 32000000)
    ) {
      image.close()
      throw Error('Use a photo up to 32 megapixels and 8,192 pixels per side.')
    }
    const scale = Math.min(1, 1800 / Math.max(image.width, image.height))
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    image.close()
  }
  return { pages, image: canvas.toDataURL('image/jpeg', 0.92) }
}
