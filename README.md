# Pipes

[Open Pipes on GitHub Pages](https://roshanm75.github.io/Pipes/)

Inspect seven irrigation assemblies, follow their fitting guides and trace water through each connection. The viewer starts on the four-way manifold. Open **Browse all** in the sidebar to change modules. Each module shows one representative assembly. The sidebar and inspection cards show how many runs the project requires.

The header keeps **System View** and **Import** available even with the sidebar closed. In **System View**, add the current module to an empty route, estimate purchases or compare hydraulic scenarios. Opening the view leaves your project unchanged. **Import** opens the diagram, text and JSON options.

[Desktop preview](docs/planner-desktop.webp) · [Phone preview](docs/planner-phone.webp)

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

## Plan a tank-to-zone route

1. Use **System View** to name a project or reopen one. Close it, select a catalog or custom assembly, choose its variant and set its valves. **Add to system** installs one assembly with those choices. The source label ×89 still represents one installed tee assembly per click.
2. Install modules in tank-to-zone order. In **Installed route**, select an instance and choose its outlet if it has multiple paths. For a pump, filter or tee, choose the installed plan or port and press **Apply variant**. Catalog preview changes stay separate. Replacements clear their old inputs, reset the field check and recalculate the estimate and scenarios. Unchanged parts retain their inputs.
3. In **Purchase estimate**, enter lengths and per-metre pipe prices, then prices per fitting. Use a single currency. Only fully priced lines contribute to the subtotal. The estimate includes all modeled sections, including branches outside the selected hydraulic route. Supply equipment and tank walls serve as boundaries.
4. Under **Hydraulics**, enter flow in L/min, supply head in metres including any pump contribution, and signed elevation change in metres. Positive change means uphill. Enter a measured inside diameter for each part on the route, the Darcy friction factor and length for each pipe, and the loss coefficient K for each fitting. No prices, bores, friction factors or K values are inferred from model geometry. Expand **Needs input** to see gaps and closed valves.
5. Compare the two operating scenarios. They share the selected route and entered coefficients. Record **I checked the installed fittings and sizes on site** only after a field check. This records your observation and keeps unresolved source warnings visible.

The calculation uses one active path through each assembly and assumes zero demand on other paths. It uses the entered flow to compute velocity for each bore. Pipe loss is `f × (L/D) × v²/(2g)` and local loss is `K × v²/(2g)`, using SI units and `g = 9.80665 m/s²`. Remaining head is supply head less rise and summed losses. The app does not solve a simultaneous branch network, infer a pump curve, model losses between modules, or certify fitment. Check that each module belongs on the intended path. See the [EPANET network model](https://epanet-manual.readthedocs.io/en/latest/3_network_model.html) for background on head loss.

Projects remain in this browser under `pipes.projects.v1`. Installing a custom assembly saves a snapshot, so later catalog edits leave it intact. The assembly JSON export described below covers one custom module. Project prices, scenarios and site checks stay on this device.

## Import and save an assembly

1. Choose **Import** in the header or **+ Upload Piping Diagram** in the sidebar. Preview a JPEG, PNG, WebP or PDF up to 25 MB. Select a page for a multipage PDF. **Review demo sample** always opens a fixed water-source example. It does not analyze the file. For your own drawing, choose **Trace manually** and keep the reference open while editing. **Clear file** removes the preview.
2. For local parsing, choose **Text notes** and **Use example**, or enter parts in flow order separated by arrows or new lines. Try `From 32 mm main → 32 × 25 reducing tee → ball valve → 25 mm pipe.`
3. Review the title, number of runs, names, shapes, sizes and upstream ports. Fill in missing dimensions from a verified source. For the example, set the valve’s upstream port to the tee’s **branch** and check the valve size. Select **Unknown** when no verified size exists. The drawing uses representative geometry and retains a fitment warning. Bare numbers in notes default to mm and prompt a fitment check. Prefix notes with `Runs: 12;` to preserve an explicit source quantity.
4. Use the arrows to change guide order without rewiring ports. Add or remove parts as needed. Check the numbered connection map and assign the upstream port for each inlet. Each custom assembly uses 2–24 parts in a connected tree with one inlet. The editor rejects loops, duplicated ports and unreviewed blank sizes. Review the fitment warnings, tick the confirmation box and choose **Generate assembly**. Any edit clears confirmation.
5. The new module opens in the viewer and is saved in this browser’s local storage. Use **Edit** to update it or **Export JSON** to save a copy before clearing site data. **Upload Piping Diagram → JSON import** validates a version 1 `pipelineData.json` file up to 500 KB and opens it for review as a new module. Reused IDs get a separate copy. Old version 1 files remain readable.

The back arrow preserves the draft inside the open dialog. After a failed request or invalid import, use **Resume draft**. Closing the dialog discards unconfirmed changes. The original file and full notes stay out of local storage. Reviewed names, source size labels and unresolved questions are saved with the assembly.

## Optional live parsing service

The published site uses local mode. To enable **Send for live parsing**, set the public `VITE_PIPING_ENDPOINT` environment variable to your service URL before starting Vite or building the Pages snapshot. Use HTTPS outside localhost. The backend is separately hosted. Keep any `OPENAI_API_KEY` exclusively in the backend environment. Never include secrets in the endpoint URL, a Vite variable or this repository.

For local development, supply the key to the server process through its environment and run `npm run parser` in a separate terminal. It listens on `127.0.0.1:8787` and accepts the origin `http://localhost:5173` by default. Set `PIPES_ORIGIN` on the server if Vite reports a different origin. Start the frontend with the command below.

```sh
VITE_PIPING_ENDPOINT=http://127.0.0.1:8787/api/parse npm run dev
```

The optional server uses the OpenAI Responses API with structured output. `PIPES_MODEL` selects the model. The server checks the request size, decodes and re-encodes the JPEG, and validates the provider response against a strict schema and the same graph rules as the client. It does not log source content. A missing key returns HTTP 503. This loopback service is for development. Before using a publicly reachable endpoint, put authentication, rate limits and spending controls in front of the provider. The Pages build includes no provider credentials and runs no backend code.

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

The response includes the source, anchor, parts, dimensions with units, named ports and explicit links. Supported import shapes are `pipe`, `ldpe`, `mta`, `fta`, `tee`, `elbow`, `reducer`, `bush`, `barb`, `valve`, `offtake`, `wall`, `tank`, `pump`, `filter` and `manifold`. An ordinary link goes from `out` to `in`. Tees also support `branch` and manifolds use `branch-1` through `branch-4`. The client validates the graph, compares port data and dimensions with the shared model, and rebuilds geometry locally. A draft can have empty sizes. The user must enter a size or explicitly mark it unknown before generation.

## Verify and publish

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

Unit tests cover the catalog variants, alignment, flow, invalid imports, round trips and the live client with a local mock service. For Chromium checks, run the following commands or set `CHROMIUM_PATH` to an existing Chromium executable.

```sh
npx playwright install chromium
npm run test:browser
```

The browser checks build the app, serve it at `/Pipes/`, exercise the 3D manifold, test the catalog and diagram fallback, and verify installation, pricing, hydraulic scenarios, custom 3D inspection, mobile review, PDF selection, persistence, duplicate handling and re-import. Live request tests use local fixtures.

Pages serves the root of `main`. After changing the app, run `npm run build:pages`. Commit the generated root `index.html` and entire `site/` directory, including stale asset deletions, with your source changes. Keep `.nojekyll`. Relative asset URLs work under the case-sensitive project path. A regular build writes to `dist/` and leaves the published snapshot untouched.

## Scope

The meshes, thumbnails and interface are original procedural work. Reference photographs, the source PDF, the sketch and third-party product models are excluded. The build includes dependency notices and license files. Keep them with the distribution.

Dimensions beyond the supplied nominal sizes, valve internals and flow paths are illustrative. Exploded views trace the intended route across gaps. The 3D flow animation illustrates open paths independently of the numerical route scenarios. No product-specific installation instructions have been verified.

The manifold lives in `src/pipelineData.ts`. The remaining catalog and assembly builder live in `src/catalog.ts`. Named ports and links drive placement, explosion and routing in both renderers. Project data and calculations live in `src/system.ts` and `src/SystemView.tsx`. The importer uses `src/DiagramImporter.tsx`, `src/preview.ts`, `src/parsePipingDiagram.ts` and `src/importSchema.ts`.
