import { parserServer } from './parser.mjs'
parserServer().listen(8787, '127.0.0.1', () =>
  console.log('Pipes parser listening on http://127.0.0.1:8787/api/parse'),
)
