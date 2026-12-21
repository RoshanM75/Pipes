import { useState } from 'react'
import { FileSpreadsheet, FileUp } from 'lucide-react'
import { download } from './files'
import { Grid, type Edit } from './Records'
import { active, csv, type Work } from './workspace'
import { currency, products } from './purchasing'
import { headers, inspect, applyRows, sheets, type Kind } from './exchange'

export function ExportWorkbook({ p }: { p: Work }) {
  const [error, tell] = useState('')
  return (
    <>
      <button
        className="secondary"
        onClick={async () => {
          try {
            const { workbook } = await import('./excel')
            const data = workbook(sheets(p))
            download(
              'Pipes-R' + active(p).rev + '.xlsx',
              new Blob([new Uint8Array(data)], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
              }),
            )
            tell('')
          } catch (e) {
            tell((e as Error).message)
          }
        }}
      >
        <FileSpreadsheet size={16} />
        Export workbook
      </button>
      {error && <span role="alert">{error}</span>}
    </>
  )
}

type Batch = { file: string; grid: string[][]; rows: ReturnType<typeof inspect>; from: Work }
export function Exchange({ p, save }: Edit) {
  const [open, show] = useState(false),
    [kind, set] = useState<Kind>('Stock')
  const [batch, preview] = useState<Batch>(),
    [message, tell] = useState(''),
    [busy, wait] = useState(false)
  const [selected, choose] = useState<number[]>([]),
    [confirmed, ack] = useState(false)
  const l = active(p),
    iso = currency(p)
  function clear() {
    preview(undefined)
    ack(false)
    choose([])
    tell('')
  }
  async function read(file: File) {
    clear()
    wait(true)
    try {
      const { readFile } = await import('./excel')
      const grid = await readFile(file, kind)
      const rows = inspect(p, kind, grid)
      preview({ grid, rows, from: p, file: file.name })
      choose(rows.flatMap((r, i) => (r.error || r.confirm ? [] : [i])))
    } catch (e) {
      tell('Could not import. ' + (e as Error).message)
    } finally {
      wait(false)
    }
  }
  function apply() {
    if (!batch) return
    try {
      if (p !== batch.from) throw Error('Destination changed. Preview the file again.')
      const next = applyRows(p, kind, batch.grid, batch.rows, selected, confirmed, batch.file)
      if (save(next) === false) throw Error('Check the destination and preview the file again.')
      clear()
      tell('Imported ' + selected.length + ' rows into ' + kind + '.')
    } catch (e) {
      tell((e as Error).message)
    }
  }
  function template() {
    const skus = [...products(p).values()]
    const rows = skus.map(({ sku, label, unit }) => [
      sku,
      label,
      unit,
      ...(kind === 'Stock' ? ['', ''] : ['', unit, iso, '', '', '']),
    ])
    download('Pipes-' + kind + '-template.csv', csv([headers[kind], ...rows]))
  }
  const needs = batch && selected.some((i) => batch.rows[i].confirm)
  return (
    <>
      <div className="job-row">
        <button className="secondary" onClick={() => show(true)}>
          <FileUp size={16} />
          Import spreadsheet
        </button>
        <ExportWorkbook p={p} />
      </div>
      {open && (
        <section className="box exchange">
          <h3>
            {kind} · {p.name} · {l.name} R{l.rev} · {iso}
          </h3>
          {kind === 'Stock' && (
            <p>
              {p.job.shared ? 'Shared inventory' : 'Project counts'} · {p.job.stock.id} · Selected
              counts will be confirmed. Existing count IDs update the original row.
            </p>
          )}
          <div className="job-row">
            <label>
              Import into
              <select
                aria-label="Import into"
                disabled={busy}
                value={kind}
                onChange={(e) => {
                  clear()
                  set(e.target.value as Kind)
                }}
              >
                <option>Stock</option>
                <option>Quotes</option>
              </select>
            </label>
            <button className="secondary" onClick={template}>
              {kind} CSV template
            </button>
            <label>
              CSV or XLSX
              <input
                aria-label="CSV or XLSX"
                type="file"
                disabled={busy}
                accept=".csv,.xlsx"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) void read(file)
                }}
              />
            </label>
          </div>
          <p>
            Keep the header and remove unused template rows. Use m or pcs, or specify a size for
            roll or pack. Use YYYY-MM-DD dates and literal numbers. Up to 4 MiB and 2,000 rows.
          </p>
          {batch && (
            <>
              <b>
                {batch.file} · {selected.length} of {batch.rows.length} selected
              </b>
              <Grid
                heads={['Apply', 'Row', 'SKU', 'Source label', 'Existing', 'Incoming', 'Review']}
                rows={batch.rows.map((r, i) => [
                  <input
                    type="checkbox"
                    aria-label={'Import row ' + r.index}
                    disabled={!!r.error}
                    checked={selected.includes(i)}
                    onChange={(e) => {
                      choose(e.target.checked ? [...selected, i] : selected.filter((x) => x !== i))
                      ack(false)
                    }}
                  />,
                  r.index,
                  r.sku,
                  r.label,
                  r.before || '—',
                  r.after || '—',
                  <span className={r.error ? 'cost-alert' : ''}>{r.error || r.reason}</span>,
                ])}
              />
              {needs && (
                <label>
                  <input
                    type="checkbox"
                    aria-label="Confirm import changes"
                    checked={confirmed}
                    onChange={(e) => ack(e.target.checked)}
                  />
                  {kind === 'Stock'
                    ? 'I confirm replacements and that added counts are distinct and can be combined.'
                    : 'I confirm the selected quote replacements and duplicates.'}
                </label>
              )}
            </>
          )}
          <div className="job-row">
            {batch && (
              <button
                className="primary"
                disabled={!selected.length || (needs && !confirmed)}
                onClick={apply}
              >
                Apply selected rows
              </button>
            )}
            <button
              className="secondary"
              disabled={busy}
              onClick={() => {
                clear()
                show(false)
              }}
            >
              Cancel import
            </button>
            <span role="status">{busy ? 'Reading spreadsheet…' : message}</span>
          </div>
        </section>
      )}
    </>
  )
}
