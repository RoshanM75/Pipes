# Pipes

[Open Pipes on GitHub Pages](https://roshanm75.github.io/Pipes/)

Inspect seven irrigation assemblies, follow their fitting guides and trace water through each connection. The viewer starts on the four-way manifold. Open **Browse all** in the sidebar to change modules. Each module shows one representative assembly. The sidebar and inspection cards show how many runs the project requires.

## Run locally

Use Node.js 22.13+ or 24 LTS, npm and a modern browser. Run these commands in the repository root.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The 3D viewer uses WebGL 2. Devices without it automatically get an interactive 2D diagram. All catalog features, local notes, previews and demo imports work without a key.

## Explore the catalog

| Module | Runs | What to look for |
| --- | ---: | --- |
| Water source to tank | 1 | The socket reduces the line from 25 to 20 mm before the elbow. |
| Tank to tank | 10 | Inspect the wall, tank connector and Poly MTA leading to 20 mm pipe. |
| Water pump to 20 mm HDPE | 2 | Switch between the listed 25 mm route and the backup 32 mm route with a reducing bush. |
| Sand filter to 20 mm HDPE | 1 | Choose Backwash or Normal flow and compare Preferred with Backup. |
| Four-way manifold | 1 | Inspect the 20 mm inlet, Poly MTA, valve, four Poly FTAs and four outlets. |
| 20 mm HDPE tee to 16 mm LDPE | 89 | Option A controls the branch independently. Option B uses a threaded-barbed adapter. Use existing offtake valve stock first. |
| 20 mm HDPE elbow to 16 mm LDPE | 9 | Follow the threaded elbow through a barbed adapter to LDPE. |

**Auxiliary fittings** lists the flushing ball valves, equal tee and equal elbows. The pump and filter preserve the listed sizes. Their thread sizes and fitment require verification before use.

- Drag to orbit, scroll or pinch to zoom and use Reset view to restore framing while keeping valve and separation settings.
- Open numbered markers or choose Guide. The manifold sequence follows the MTA, valve and outlet FTA group.
- Choose Explode and drag the slider. Connections toggles the dashed joint lines and labels.
- Inspect a part on the model or in Components. On the manifold, expand grouped rows to pick an outlet. Select the body and choose Breakdown to examine seven illustrative component types. Reassemble valve returns to the previous separation.
- Choose Water flow and click an orange handle, or toggle a valve switch with Space or Enter. Closing one manifold outlet stops its branch. Closing all four stops the inlet animation. On the tee, the main run stays open when the offtake valve closes.
- On a phone, open the sidebar using the top-left menu or the Valves or Modules button.

## Import and save an assembly

1. Choose **+ Upload Piping Diagram**. Preview a JPEG, PNG, WebP or PDF up to 25 MB. Select a page for a multipage PDF. **Review demo sample** always opens a fixed water-source example. It does not analyze the file.
2. For local parsing, choose **Text notes** and **Use example**, or enter parts in flow order separated by arrows or new lines. Try `From 32 mm main → 32 × 25 reducing tee → ball valve → 25 mm pipe.`
3. Review the title, number of runs, names, shapes, sizes and upstream ports. Fill in missing dimensions from a verified source. For the example, the valve needs a size and the tee needs an outlet choice. Bare numbers in notes default to mm and prompt a fitment check.
4. Add or remove parts as needed. Each custom assembly uses 2–24 parts in a connected tree with one inlet. The editor rejects loops, duplicated ports and missing sizes. Review the fitment warnings, tick the confirmation box and choose **Generate assembly**. Any edit clears confirmation.
5. The new module opens in the viewer and is saved in this browser’s local storage. Use **Edit** to update it or **Export JSON** to save a copy before clearing site data. **Upload Piping Diagram → JSON import** validates a version 1 `pipelineData.json` file up to 500 KB and opens it for review as a new module.

Local storage contains assembly data only. The original file, preview and pasted notes are not saved with the assembly.

## Optional live parsing client

The published site uses local mode. To enable **Send for live parsing**, set the public `VITE_PIPING_ENDPOINT` environment variable to your service URL before starting Vite or building the Pages snapshot. Use HTTPS outside localhost. The backend is separately hosted. Keep any `OPENAI_API_KEY` exclusively in the backend environment. Never include secrets in the endpoint URL, a Vite variable or this repository.

Only the live action sends a request. Allow JSON POST requests from the intended site origin. The client omits credentials and refuses redirects. It sends either `{"notes":"..."}` or `{"image":"data:image/jpeg;base64,...","page":1}` with a rendered preview of the selected page or photo. Only submit material you have permission to share.

Return the same version 1 JSON structure used for export. A TypeScript service can construct a response with `documentFor(plan, true)` from `src/importSchema.ts`. For example, this produces a draft with a missing size to review.

```ts
import { documentFor } from './src/importSchema.ts'

const response = documentFor({
  title: 'Branch line',
  runs: 1,
  rows: [
    { id: 'p1', mesh: 'pipe', name: 'Supply', size: '20 mm', parent: '', via: 'out' },
    { id: 'p2', mesh: 'valve', name: 'Ball valve', size: '', parent: 'p1', via: 'out' }
  ]
}, true)
```

The response includes the source, anchor, parts, dimensions with units, named ports and explicit links. Supported import shapes are `pipe`, `ldpe`, `mta`, `fta`, `tee`, `elbow`, `reducer`, `bush`, `barb`, `valve` and `offtake`. Each has an inlet and an outlet. A tee also has a branch. The client validates the graph, compares port data and dimensions with the shared model, and rebuilds geometry locally. Only live drafts can have empty sizes. The user must supply those sizes before generation.

## Verify and publish

```sh
npm test
npm run build
npm run preview
```

Unit tests cover the catalog variants, alignment, flow, invalid imports, round trips and the live client with a local mock service. For Chromium checks, run the following commands or set `CHROMIUM_PATH` to an existing Chromium executable.

```sh
npx playwright install chromium
npm run test:browser
```

The browser checks build the app, serve it at `/Pipes/`, exercise the 3D manifold, test the catalog and diagram fallback, and verify mobile review, PDF selection, persistence and re-import.

Pages serves the root of `main`. After changing the app, run `npm run build:pages`. Commit the generated root `index.html` and entire `site/` directory, including stale asset deletions, with your source changes. Keep `.nojekyll`. Relative asset URLs work under the case-sensitive project path. A regular build writes to `dist/` and leaves the published snapshot untouched.

## Scope

The meshes, thumbnails and interface are original procedural work. Reference photographs, the source PDF, the sketch and third-party product models are excluded. The build includes dependency notices and license files. Keep them with the distribution.

Dimensions beyond the supplied nominal sizes, valve internals and flow paths are illustrative. Exploded views trace the intended route across gaps. This viewer does not calculate pressure, flow rate or mechanical compatibility. No product-specific installation instructions have been verified.

The manifold lives in `src/pipelineData.ts`. The remaining catalog and assembly builder live in `src/catalog.ts`. Named ports and links drive placement, explosion and routing in both renderers. The importer uses `src/DiagramImporter.tsx`, `src/preview.ts`, `src/parsePipingDiagram.ts` and `src/importSchema.ts`.
