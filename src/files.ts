import type { Attachment } from './workspace.ts'
// Each write gets a new immutable key. Duplicates can safely share a read-only blob.
export function binary(ref: Attachment, file?: File) {
  return new Promise<File>((resolve, reject) => {
    if (ref.missing && !file) return reject(Error('Reattach ' + ref.name))
    const db = indexedDB.open('pipes.files.v1', 1)
    db.onupgradeneeded = () => db.result.createObjectStore('files')
    db.onerror = () => reject(Error('Browser file storage unavailable'))
    db.onsuccess = () => {
      const tx = db.result.transaction('files', file ? 'readwrite' : 'readonly'),
        store = tx.objectStore('files')
      const req = file ? store.put(file, ref.id) : store.get(ref.id)
      tx.onabort = () => {
        db.result.close()
        reject(Error('Could not access local attachments'))
      }
      tx.oncomplete = () => {
        db.result.close()
        const data = file ?? req.result
        if (data instanceof File) resolve(data)
        else reject(Error('Reattach ' + ref.name))
      }
    }
  })
}
export function download(name: string, data: string | Blob, type = 'text/csv') {
  const href = URL.createObjectURL(typeof data === 'string' ? new Blob([data], { type }) : data)
  const link = document.createElement('a')
  link.href = href
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(href), 60000)
}
