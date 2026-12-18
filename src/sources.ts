// Verbatim cells from the supplied exports. Strings retain the printed precision.
export const layoutFile = 's2s layout (1).pdf'
export const sheet = 'Reference Excel.xlsx - Sheet1(1).pdf'
export const stockFile = 'S2S Stock Count(1).pdf'
export const stockImage = (p: number) => './site/s2s/stock-' + String(p).padStart(2, '0') + '.jpg'
export const mapImage = (p: number) => './site/s2s/map-' + p + '.webp'
export const notes =
  'Historical worksheet, pp. 1–2 · Hrequired = Hf + Htank + Hemitter. Assumed 27 m maximum pump head, target below 20 m, emitter head 10 m (1.0 bar) and tank head less than 9 m. These assumptions have not been verified.'
export const concerns = [
  'Check the printed “Flow rate, Q (m/s)” unit. No conversion to L/min has been applied.',
  'Case 5 prints Hcase 4 below the Chili Padi rows.',
  'Case 5 shows 16.9 and 52.8125 m. Visible rows sum to 6.45 and 20.15625 m.',
  'S4 prints 26 × 2 + 27 = 106. The expression gives 79. Confirm on site.',
  'Worksheet valves A–D have no assumed link to sections S1–S10.',
]
function reference(
  id: number,
  title: string,
  total: string,
  drawing: string,
  real: string,
  rows: string[][],
) {
  return {
    id,
    title,
    total,
    drawing,
    real,
    rows,
    subtotal: 'Hcase ' + (id === 5 ? 4 : id),
    file: sheet,
    page: 1,
    status: 'Historical reference',
  }
}
export const cases = [
  reference(
    1,
    'Only valve A is opened [Kacang Panjang at the most left side]',
    '0.1608328036',
    '11',
    '',
    [
      ['Shared pipe (General)', '0.6', '1.875', '63', '0.00007', '0.02099432589'],
      ['Shared pipe (Part 1)', '2', '6.25', '63', '0.00007', '0.06998108629'],
      ['Drip Line', '8.4', '26.25', '29', '0.00003222222222', '0.06985739143'],
    ],
  ),
  reference(
    2,
    'Only valve B is opened [Kacang Panjang at the upper right side]',
    '0.1067733724',
    '10.95',
    '',
    [
      ['Shared pipe (General)', '1.7', '5.3125', '39', '0.00004333333333', '0.02447217445'],
      ['Shared pipe (Part 2)', '4.45', '13.90625', '39', '0.00004333333333', '0.06405951548'],
      ['Drip Line', '4.8', '15', '19', '0.00002111111111', '0.01824168251'],
    ],
  ),
  reference(
    3,
    'Only valve C is opened [Kacang Panjang at the lower right side]',
    '0.02756524241',
    '7.35',
    '',
    [
      ['Shared pipe (General)', '1.7', '5.3125', '22', '0.00002444444444', '0.008475936855'],
      ['Shared pipe (Part 3)', '2.95', '9.21875', '22', '0.00002444444444', '0.01470824337'],
      ['Drip Line', '2.7', '8.4375', '12', '0.00001333333333', '0.00438106219'],
    ],
  ),
  reference(4, 'All valves are opened [For Kacang Panjang]', '0.3483057427', '', '', [
    ['Shared pipe (General)', '1.7', '5.3125', '124', '0.0001377777777', '0.208467265'],
    ['Shared pipe (Part 1)', '2', '6.25', '63', '0.00007', '0.06998108629'],
    ['Drip Line', '8.4', '26.25', '29', '0.00003222222222', '0.06985739143'],
  ]),
  reference(
    5,
    'Only valve D is opened [For Chili Padi] · Assume each row has 25 plants',
    '0.1498332021',
    '16.9',
    '52.8125',
    [
      ['Shared pipe (General)', '2.55', '7.96875', '150', '0.000084', '0.1250646385'],
      ['Manifold', '1', '3.125', '150', '0.000084', '0.01961798251'],
      ['Drip Line', '2.9', '9.0625', '25', '0.000014', '0.005150581146'],
    ],
  ),
]
export const stockRows: [number, string, number][] = [
  [1, 'Microdripper', 200],
  [1, 'Hansen Elbow Connector · Mini Elbow Connector', 4],
  [1, 'Hansen Tee Connector · Mini Tee Connector', 4],
  [2, 'Hansen Male Treaded Adapter · Mini 1/2" x HDPE', 14],
  [2, 'Hansen Compression Coupler · Mini HDPE x HDPE', 1],
  [2, '1” Male x 1⁄2” Female Reducing Bush', 9],
  [2, '1” Male x ¾ ” Female Reducing Bush', 13],
  [3, '¾ ” Male x 1⁄2” Female Reducing Bush', 7],
  [3, '¾ tank connector · ½’’ Male x ¾’’ Female Connector', 36],
  [3, '¾ ‘’ Male x ¾’’ Female Connector · ¾ tank connector', 8],
  [3, 'Poly Male Threaded Adaptor (3/4 inch) (¾ Male x HDPE)', 9],
  [4, 'Poly Male Threaded Adaptor (1/2 inch) (½ Male x HDPE)', 32],
  [4, 'Big Ball Valve', 56],
  [4, 'Small Ball Valve', 56],
  [5, '3/4” Male x 3/4” Male Reducing Bush', 3],
  [5, '1” Male x 3/4” Male Reducing Bush', 5],
  [6, '1” Male x 1/2” Male Reducing Bush', 2],
  [6, 'Poly Female Threaded adapter · ¾’’ Female x HDPE Connector', 22],
  [7, '1/2’’ Female x HDPE Connector', 6],
  [7, 'HDPE x HDPE', 11],
  [7, 'Female Tee', 13],
  [7, 'Quick Action Valve', 9],
  [8, 'Offtake Valve', 10],
  [8, 'Female Poly Elbow', 9],
  [8, 'Elbow Fitting', 39],
  [9, 'Tee', 31],
  [9, 'End cap', 6],
  [10, 'Female Elbow', 9],
]
export const alternatives = [
  { name: 'Series sectioned', pages: '1–2', hdpe: '~270 m', counts: [10, 14, 22, 5] },
  { name: 'Parallel sectioned', pages: '2–3', hdpe: '~300 m', counts: [10, 20, 18, 16] },
  {
    name: 'Revised parallel with main valve',
    pages: '3',
    hdpe: '~300 m',
    counts: [13, 21, 18, 16],
  },
  {
    name: 'Parallel with main valve and split in the middle',
    pages: '4',
    hdpe: '~300 + 100 m',
    counts: [11, 16, 16, 12],
  },
]
export const ldpe = [
  '27 + 24 + 20 + 17 = 88',
  '27 × 4 = 108',
  '27 × 2 + 26 × 3 = 132',
  '26 × 2 + 27 = 106',
  '27 × 4 = 108',
  '27 × 4 = 108',
  '27 + 13 + 16 + 23 = 79',
  '9 × 5 = 45',
  '14 × 5 = 70',
  '10 × 5 = 50',
]
