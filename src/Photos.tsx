import { useRef, useState, useEffect } from 'react'
import { Camera, ImagePlus } from 'lucide-react'
import { binary } from './files'
import { uid, type Attachment } from './workspace'
import { type Edit } from './Records'
import { preview } from './preview'
import { endpoint, parsePipingDiagram } from './parsePipingDiagram'
import { requireTarget, saveFile, targetName, targets, type Target, type Match } from './evidence'
import { amount } from './purchasing'

const accept = 'image/jpeg,image/png,image/webp'
const photoImage = async (file: File) => (await preview(file, 1, 10, true)).image
function Attached({ p, save, f, gallery = false }: Edit & { f: Attachment; gallery?: boolean }) {
  const [image, show] = useState(''),
    [error, tell] = useState(''),
    [missing, need] = useState(f.missing)
  const m = f.photo!
  const name = targetName(p, m)
  async function open() {
    if (image) {
      show('')
      return
    }
    try {
      const file = await binary(f)
      show(await photoImage(file))
      tell('')
    } catch (e) {
      tell((e as Error).message)
      need(true)
    }
  }
  async function reattach(file: File) {
    try {
      const image = await photoImage(file)
      if (!window.confirm('Reattach ' + file.name + ' as the local file for ' + f.name + '?'))
        return
      const ref = { ...f, id: uid(), name: file.name, missing: false }
      await binary(ref, file)
      if (save(saveFile(p, ref, f)) !== false) {
        show(image)
        need(false)
        tell('')
      }
    } catch (e) {
      tell((e as Error).message)
    }
  }
  const options = gallery ? targets(p) : []
  return (
    <div className="evidence-item">
      {gallery && (
        <strong>
          {name ? (m.kind === 'map' ? 'Map · ' : 'Stock · ') + name : 'Unlinked photo'}
        </strong>
      )}
      <small>
        {f.name} · {new Date(m.created).toLocaleString()}
      </small>
      {m.caption && <span>{m.caption}</span>}
      {m.match && (
        <span>
          Reviewed · {m.match.label} · {m.match.size} × {m.match.count}
        </span>
      )}
      {missing ? (
        <label>
          Reattach photo
          <input
            type="file"
            accept={accept}
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void reattach(file)
            }}
          />
        </label>
      ) : (
        <button className="text-link" onClick={open}>
          {image ? 'Hide photo' : 'View photo'}
        </button>
      )}
      {image && (
        <a href={image} download={f.name + '.jpg'}>
          <img src={image} alt={m.caption || f.name} />
        </a>
      )}
      {gallery && (
        <select
          aria-label={'Relink ' + f.name}
          value=""
          onChange={(e) => {
            if (!e.target.value) return
            const next = options[Number(e.target.value)]
            try {
              if (confirm('Link this photo to ' + targetName(p, next) + '?'))
                save(saveFile(p, { ...f, photo: { ...m, ...next } }, f))
            } catch (e) {
              tell((e as Error).message)
            }
          }}
        >
          <option value="">Relink to current layout or stock…</option>
          {options.map((o, i) => (
            <option key={i} value={i}>
              {o.kind} · {targetName(p, o)} · {o.target.slice(0, 10)}
            </option>
          ))}
        </select>
      )}
      {error && <span role="alert">{error}</span>}
    </div>
  )
}
export function PhotoGallery({ p, save }: Edit) {
  const files = p.job.files.filter((f) => f.photo)
  if (!files.length) return null
  return (
    <div className="photos">
      <h3>Field photos · {files.length}</h3>
      <p>Backup includes links and notes only. Keep the original images to reattach on restore.</p>
      {files.map((f) => (
        <Attached key={f.id} p={p} save={save} f={f} gallery />
      ))}
    </div>
  )
}
type Draft = { image: string; file: File; created: string }
export function Photos({ p, save, link }: Edit & { link: Target }) {
  const capture = useRef<HTMLInputElement>(null),
    picker = useRef<HTMLInputElement>(null)
  const [photo, set] = useState<Draft>(),
    [caption, note] = useState(''),
    [busy, wait] = useState(false),
    [message, tell] = useState('')
  const [draft, suggest] = useState<Match[]>([]),
    [match, acceptMatch] = useState<Match>()
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  function discard() {
    controller.current?.abort()
    set(undefined)
    note('')
    tell('')
    suggest([])
    acceptMatch(undefined)
  }
  async function choose(file: File) {
    wait(true)
    tell('')
    try {
      const image = await photoImage(file)
      discard()
      set({ file, image, created: new Date().toISOString() })
    } catch (e) {
      tell((e as Error).message)
    } finally {
      wait(false)
    }
  }
  async function submit() {
    if (!photo) return
    wait(true)
    try {
      requireTarget(p, link)
      const f: Attachment = {
        id: uid(),
        name: photo.file.name,
        photo: { ...link, project: p.id, created: photo.created, caption, match },
      }
      const next = saveFile(p, f)
      await binary(f, photo.file)
      if (save(next) !== false) {
        discard()
        tell('Photo saved locally.')
      } else tell('Photo not linked. Check the target and try again.')
    } catch (e) {
      tell((e as Error).message)
    } finally {
      wait(false)
    }
  }
  async function parse() {
    if (
      !photo ||
      !endpoint ||
      !window.confirm(
        'Send the JPEG preview of ' +
          photo.file.name +
          ' to ' +
          endpoint +
          ' for catalog suggestions? Only this preview is sent. You can review the draft before accepting it.',
      )
    )
      return
    wait(true)
    tell('')
    const abort = new AbortController()
    controller.current = abort
    try {
      const plan = await parsePipingDiagram({ image: photo.image, page: 1 }, abort.signal)
      const options: Match[] = []
      for (const row of plan.rows) {
        const size = row.rawSize || row.size
        const seen = options.find((v) => v.label === row.name && v.size === size)
        if (seen) seen.count++
        else options.push({ label: row.name, size, count: 1 })
      }
      suggest(options)
      acceptMatch(undefined)
      if (!options.length) tell('No matches found. Add a note instead.')
    } catch (e) {
      if (!abort.signal.aborted) tell((e as Error).message)
    } finally {
      wait(false)
    }
  }
  const input = (camera: boolean) => (
    <input
      hidden
      ref={camera ? capture : picker}
      type="file"
      accept={accept}
      capture={camera ? 'environment' : undefined}
      aria-label={camera ? 'Rear camera' : 'Image file'}
      onChange={(e) => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) void choose(file)
      }}
    />
  )
  const files = p.job.files.filter(
    ({ photo: m }) =>
      m?.kind === link.kind && m.container === link.container && m.target === link.target,
  )
  return (
    <div className="photos">
      {input(true)}
      {input(false)}
      <div className="photo-tools">
        <button className="text-link" disabled={busy} onClick={() => capture.current?.click()}>
          <Camera size={14} />
          {photo ? 'Retake' : 'Take photo'}
        </button>
        <button className="text-link" disabled={busy} onClick={() => picker.current?.click()}>
          <ImagePlus size={14} />
          {photo ? 'Replace image' : 'Choose image'}
        </button>
      </div>
      {photo && (
        <div className="photo-preview">
          <img src={photo.image} alt="Field photo preview" />
          <small>{photo.file.name} · Local preview</small>
          <label>
            Photo note
            <textarea
              rows={2}
              maxLength={1000}
              value={caption}
              onChange={(e) => note(e.target.value)}
            />
          </label>
          {endpoint && (
            <button className="secondary" disabled={busy} onClick={parse}>
              Suggest catalog match
            </button>
          )}
          {!!draft.length && (
            <div>
              <p>
                Draft observations · review one to save with the photo. Counts and orders stay
                unchanged.
              </p>
              {draft.map((v, i) => {
                const patch = (change: Partial<Match>) =>
                  suggest(draft.map((m, k) => (k === i ? { ...m, ...change } : m)))
                return (
                  <div key={i}>
                    <input
                      aria-label="Suggested label"
                      value={v.label}
                      onChange={(e) => patch({ label: e.target.value })}
                    />
                    <input
                      aria-label="Suggested size"
                      value={v.size}
                      onChange={(e) => patch({ size: e.target.value })}
                    />
                    <input
                      type="number"
                      aria-label="Suggested count"
                      value={v.count || ''}
                      min={1}
                      onChange={(e) => patch({ count: Number(e.target.value) })}
                    />
                    <button
                      className="secondary"
                      disabled={!v.label.trim() || !v.size.trim() || !amount(v.count, 'pcs', true)}
                      onClick={() => {
                        acceptMatch(v)
                        suggest([])
                      }}
                    >
                      Accept observation
                    </button>
                  </div>
                )
              })}
            </div>
          )}
          {match && (
            <p>
              Accepted · {match.label} · {match.size} × {match.count}
            </p>
          )}
          <div className="photo-tools">
            <button className="primary" disabled={busy} onClick={submit}>
              Save photo
            </button>
            <button className="secondary" disabled={busy} onClick={discard}>
              Discard
            </button>
          </div>
        </div>
      )}
      {message && <span role="status">{message}</span>}
      {files.map((f) => (
        <Attached key={f.id} f={f} p={p} save={save} />
      ))}
    </div>
  )
}
