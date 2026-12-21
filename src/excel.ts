import { zipSync, unzipSync, strToU8 } from 'fflate'
import { limits, parseCSV, type Kind, type Table } from './exchange.ts'
const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const pkg = 'http://schemas.openxmlformats.org/package/2006/'
const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.'
const literal = (s: string) =>
  s
    .replace(/[\0-\x08\x0b\x0c\x0e-\x1f]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
function column(n: number): string {
  return (n >= 26 ? column(Math.floor(n / 26) - 1) : '') + String.fromCharCode(65 + (n % 26))
}
function worksheet(rows: Table) {
  const width = rows[1]
    .map((name, i) => {
      const w = Math.max(
        14,
        Math.min(46, ...rows.slice(1, 100).map((r) => String(r[i] ?? name).length + 3)),
      )
      return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'
    })
    .join('')
  const data = rows
    .map(
      (row, i) =>
        '<row r="' +
        (i + 1) +
        '">' +
        row
          .map((value, k) => {
            const start =
              '<c r="' + column(k) + (i + 1) + '" s="' + (i === 0 ? 1 : i === 1 ? 2 : 0) + '"'
            if (typeof value === 'number') return start + '><v>' + value + '</v></c>'
            return (
              start +
              ' t="inlineStr"><is><t xml:space="preserve">' +
              literal(value) +
              '</t></is></c>'
            )
          })
          .join('') +
        '</row>',
    )
    .join('')
  return (
    '<worksheet xmlns="' +
    main +
    '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' +
    width +
    '</cols><sheetData>' +
    data +
    '</sheetData></worksheet>'
  )
}
export function workbook(tables: Record<string, Table>) {
  const parts: Record<string, Uint8Array> = {}
  const put = (path: string, xml: string) =>
    (parts[path] = strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + xml))
  const links = (list: string[][]) =>
    '<Relationships xmlns="' +
    pkg +
    'relationships">' +
    list
      .map(
        ([type, path], i) =>
          '<Relationship Id="rId' +
          (i + 1) +
          '" Type="' +
          office +
          '/' +
          type +
          '" Target="' +
          path +
          '"/>',
      )
      .join('') +
    '</Relationships>'
  const refs: string[][] = [],
    names: string[] = []
  for (const [name, rows] of Object.entries(tables)) {
    const id = refs.length + 1,
      path = 'worksheets/sheet' + id + '.xml'
    refs.push(['worksheet', path])
    names.push('<sheet name="' + literal(name) + '" sheetId="' + id + '" r:id="rId' + id + '"/>')
    put('xl/' + path, worksheet(rows))
  }
  refs.push(['styles', 'styles.xml'])
  put('_rels/.rels', links([['officeDocument', 'xl/workbook.xml']]))
  put('xl/_rels/workbook.xml.rels', links(refs))
  put(
    '[Content_Types].xml',
    '<Types xmlns="' +
      pkg +
      'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      [...refs, ['sheet.main', 'workbook.xml']]
        .map(
          ([type, path]) =>
            '<Override PartName="/xl/' + path + '" ContentType="' + mime + type + '+xml"/>',
        )
        .join('') +
      '</Types>',
  )
  put(
    'xl/workbook.xml',
    '<workbook xmlns="' +
      main +
      '" xmlns:r="' +
      office +
      '"><sheets>' +
      names.join('') +
      '</sheets></workbook>',
  )
  put(
    'xl/styles.xml',
    '<styleSheet xmlns="' +
      main +
      '"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF193150"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF145AD5"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/><xf numFmtId="0" fontId="1" fillId="3" borderId="0" xfId="0" applyFill="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
  )
  return zipSync(parts, { level: 5 })
}
const decode = (bytes: Uint8Array) => new TextDecoder('utf-8', { fatal: true }).decode(bytes)
const tags = (node: Document | Element, name: string) =>
  Array.from(node.getElementsByTagNameNS('*', name))
const rich = (node: Element) =>
  tags(node, 't')
    .map((e) => e.textContent ?? '')
    .join('')
export async function readFile(file: File, kind: Kind) {
  if (!file.size || file.size > limits.bytes)
    throw Error('Choose a nonempty CSV or XLSX up to 4 MiB.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (/\.csv$/i.test(file.name)) return parseCSV(decode(bytes))
  if (!/\.xlsx$/i.test(file.name) || bytes[0] !== 80 || bytes[1] !== 75)
    throw Error('Choose a CSV or XLSX file.')
  return readWorkbook(bytes, kind)
}
function readWorkbook(bytes: Uint8Array, kind: Kind) {
  let size = 0
  const paths = new Set<string>()
  const parts = unzipSync(bytes, {
    filter: (f) => {
      size += f.originalSize
      if (
        size > 16 * 1024 ** 2 ||
        paths.size >= 128 ||
        paths.has(f.name) ||
        /\\|(^|\/)\.\.?(\/|$)|^\/|vbaProject|externalLinks|activeX|embeddings|\.bin$/i.test(f.name)
      )
        throw Error('Unsupported, duplicate or oversized workbook content.')
      paths.add(f.name)
      return /^(?:\[Content_Types\]\.xml|xl\/(?:workbook|sharedStrings|worksheets\/[^/]+)\.xml)$|\.rels$/i.test(
        f.name,
      )
    },
  })
  function xml(path: string) {
    if (!Object.hasOwn(parts, path)) throw Error('Missing workbook part ' + path)
    const raw = decode(parts[path])
    if (/<!DOCTYPE|<!ENTITY|macroEnabled/i.test(raw))
      throw Error('Only plain XLSX files are supported.')
    const doc = new DOMParser().parseFromString(raw, 'application/xml')
    if (tags(doc, 'parsererror').length) throw Error('Invalid worksheet XML')
    return doc
  }
  if (
    !tags(xml('[Content_Types].xml'), 'Override').some(
      (n) => n.getAttribute('ContentType') === mime + 'sheet.main+xml',
    )
  )
    throw Error('Invalid workbook type')
  for (const path of Object.keys(parts).filter((x) => x.endsWith('.rels'))) {
    if (
      tags(xml(path), 'Relationship').some(
        (r) =>
          r.getAttribute('TargetMode')?.toLowerCase() === 'external' ||
          /^\w+:|^\/\//.test(r.getAttribute('Target') ?? ''),
      )
    )
      throw Error('Remove external links from the workbook.')
  }
  const book = xml('xl/workbook.xml')
  const sheets = tags(book, 'sheet')
  const sheet =
    sheets.find((x) => x.getAttribute('name') === kind) ?? (sheets.length === 1 ? sheets[0] : null)
  if (!sheet) throw Error('Choose a workbook with a ' + kind + ' sheet.')
  const id = sheet.getAttributeNS(office, 'id')
  const ref = tags(xml('xl/_rels/workbook.xml.rels'), 'Relationship').find(
    (x) => id && x.getAttribute('Id') === id && x.getAttribute('Type') === office + '/worksheet',
  )
  const path = ref?.getAttribute('Target')?.replace(/^\/xl\//, '')
  if (!path || !/^worksheets\/[\w.-]+\.xml$/.test(path)) throw Error('Invalid worksheet reference')
  const strings = parts['xl/sharedStrings.xml']
    ? tags(xml('xl/sharedStrings.xml'), 'si').map(rich)
    : []
  const tab = xml('xl/' + path)
  if (tab.documentElement.localName !== 'worksheet' || tags(tab, 'f').length)
    throw Error('Use literal values. Formulas are not supported.')
  const out: string[][] = []
  const date1904 = ['1', 'true'].includes(
    tags(book, 'workbookPr')[0]?.getAttribute('date1904') ?? '',
  )
  let dateColumn = -1,
    lastRow = 0
  for (const entry of tags(tab, 'row')) {
    const n = Number(entry.getAttribute('r') ?? lastRow + 1)
    if (!Number.isInteger(n) || n <= lastRow || n > limits.rows + 2)
      throw Error('Invalid or oversized worksheet')
    lastRow = n
    const row: string[] = []
    for (const cell of tags(entry, 'c')) {
      const ref = /^([A-Z]{1,2})(\d+)$/.exec(cell.getAttribute('r') ?? '')
      if (!ref || Number(ref[2]) !== n) throw Error('Invalid cell address')
      const index = [...ref[1]].reduce((k, ch) => k * 26 + ch.charCodeAt(0) - 64, 0) - 1
      if (index >= limits.columns || index < row.length)
        throw Error('Too many columns or repeated cells')
      while (row.length < index) row.push('')
      const t = cell.getAttribute('t') ?? 'n'
      let value = tags(cell, 'v')[0]?.textContent ?? ''
      if (t === 'inlineStr') value = rich(cell)
      else if (t === 's') {
        if (!/^\d+$/.test(value) || Number(value) >= strings.length)
          throw Error('Invalid shared string')
        value = strings[Number(value)]
      } else if (
        t === 'n' &&
        index === dateColumn &&
        /^\d+$/.test(value) &&
        Number(value) > 60 &&
        Number(value) < 2957000
      ) {
        value = new Date((Number(value) - (date1904 ? 24107 : 25569)) * 86400000)
          .toISOString()
          .slice(0, 10)
      } else if (t === 'd') value = value.replace(/T00:00:00(?:\.0+)?Z?$/, '')
      else if (!['n', 'str'].includes(t)) throw Error('Use literal text or numeric cells.')
      if (value.length > limits.cell) throw Error('Cell text is too long')
      row.push(value)
    }
    if (!row.some((s) => s.trim())) continue
    if (!out.length || (out.length === 1 && out[0][0] === 'Pipes v1'))
      dateColumn = row.findIndex((c) => c.toLowerCase() === 'quote date')
    out.push(row)
  }
  return out
}
