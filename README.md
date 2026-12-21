# Pipes

[Open Pipes on GitHub Pages](https://roshanm75.github.io/Pipes/)

Inspect seven irrigation assemblies, follow their fitting guides and trace water through each connection. The viewer starts on the four-way manifold. Open **Browse all** in the sidebar to change modules. Each module shows one representative assembly. The sidebar and inspection cards show how many runs the project requires.

The header keeps **Plan Overview**, **Projects**, **System View** and **Import** available even with the sidebar closed. In **System View**, add the current module to an empty route, estimate purchases or compare hydraulic scenarios. Opening the view leaves your project unchanged. **Import** opens the diagram, text and JSON options.

[Desktop preview](docs/planner-desktop.webp) · [Phone preview](docs/planner-phone.webp)

[Site layout preview](docs/s2s-layout.webp) · [Elbow cutaway preview](docs/female-elbow.webp)

## Plan Overview

Open **Plan Overview** in the top bar. The pilot shows the supply, four linked tanks, pump, sand filter, manifold and field on one drawing. Select a tank or line directly or use **Inspect a connection**. Zoom in and drag to pan. Use **Fit plan** to reset.

[Whole plan](docs/plan-overview.webp) · [Tank station](docs/plan-tanks.webp) · [Field overlay](docs/plan-field.webp)

- **A · Tanks** traces the 25 mm supply through the 25 × 20 mm reducing socket and inlet elbow. The three tank links join ports 2–3, 4–5 and 6–7. Select Tank 4 to inspect the pump feed, sediment line and overflow. The filter backwash connects to the separate service branch. Check the labels at ports 8–10, adapter sizes and discharge arrangements against the original.
- **B · Field** shows the HDPE main and headers in red and LDPE laterals in blue. Choose an area and then a row. **Whole plan** keeps the selection and highlights the proposed route back to the supply. Open **Part Breakdown** or the fitting details to inspect catalog examples. The field legend explains the symbols.
- **Drawings** opens the three supplied sheets. **Drawing overlay** aligns the field trace with the enlarged colour drawing. The station schematic and field have different scales. The dashed brown connection is provisional. Verify the manifold outlet assignments, valve positions, opposite headers, fittings and actual lengths on site. Highlighting describes connectivity without simulating pressure or simultaneous flow.
- **Create editable copy** saves a new local project and opens Site Layout at the selected feature. The pilot stays unchanged. **Active project** shows your current saved map and accepted lengths, including edits made through Site Layout. The copy starts with no installed items or accepted lengths. Enter verified sizes and physical measurements before using estimates or calculations.

The field IDs B1–B4 and tank IDs T1–T4 are display labels assigned for this pilot. The estimates below come from the [enlarged Section B plan](public/site/plan/lengths.webp). The [site sheet](public/site/plan/site.webp) shows the station location and header patterns. The [Section A schematic](public/site/plan/station.webp) shows the tank and service connections. This pilot is separate from the earlier S2S alternatives.

| Area | Blue row groups | Rows | LDPE allowance |
| --- | --- | ---: | ---: |
| B1 · upper left | 17 m × 3 + 20 m × 10 | 13 | 251 m |
| B2 · upper right | 12 m × 6 + 15 m × 6 | 12 | 162 m |
| B3 · lower left | 18 m × 8 + 11 m × 6 | 14 | 210 m |
| B4 · lower right | 11 m × 2 + 13 m × 7 | 9 | 113 m |
| Total | | 48 | 736 m |

The pink HDPE estimate is approximately 297 m for Section B. Individual HDPE distances, service piping and the station-to-field link have no assigned metre values. The row geometry is traced in image coordinates. Do not use the composite image as a single survey scale.

## Plan and document a project

1. Open **Projects**. Create a blank job, choose **Use S2S example**, or copy the active installed system. **Duplicate** copies all layouts and records. Choose **Overview** to rename a project, add dates, notes and references, or find open checks. Archive keeps the saved data. Existing systems in `pipes.projects.v1` open with an empty local site plan. A failed read leaves the original storage untouched.
2. Open **Site Layout** and choose an alternative. Review the preview before choosing **Set active layout**. Drag empty space to pan. Use the zoom buttons and **Fit to site**. Choose a drawing tool, tap points, and select **Finish drawing** for routes and polygons. Select a feature to edit its properties or drag a handle. Snapping joins endpoints. Use **Junction** at a crossing to connect routes explicitly. Splitting a measured run requires confirmation and a fresh length for each new segment.
3. Use **Layers & source** to show the overlay and reference independently. Attach a local PDF or image on the overview to use it here. Under **Scale & survey controls**, mark two trusted points and record the distance and source. A verified first coordinate and true bearing enable an approximate small-site geographic transform. Without those controls, positions are local. Changing a layer or its alignment leaves physical lengths intact.
4. Select a route, link a compatible installed pipe or enter a size, and **Accept length**. The accepted length appears in System View and purchasing. A marker stays map-only until linked. In **Calculations → Hydraulics**, select a destination, check valve and zone mappings, enter the measured inputs and save a scenario. The calculator follows one upstream path and uses the existing installed module path. Enter a combined flow and supply head appropriate to that case. Emitter and equipment notes document assumptions. Other outlets have no modeled demand. A user-verified saved case can be compared with a historical worksheet case.
5. Under **Materials & Stock**, review quantities and prices, confirm matching stock and enter quote dates. The original purchase tool shows gross installed costs. The project estimate applies usable stock once per catalog item. Review similar entries before combining them. **Reports** prints the project pack and exports the schedule, estimate or a versioned job backup. Choose cases for print under **Calculations**. Restoring a backup creates a separate project. Reference uploads are held in IndexedDB and must be reattached by filename after restore. The data depends on this browser and site origin.
6. Select a fitting in the catalog, expand **Part Breakdown** for an installed assembly, or select a fitting marker on the map. Scrub **Separation**, choose a numbered callout, or step through the list. Use **Cutaway** to see internal surfaces. **Escape** returns to the selection. The existing assembly explode and manifold breakdown controls remain independent.

### Review purchasing and actual use

Open **Projects → Materials & Stock**. The project starts in SGD. Choose the currency before quoting. A different currency requires fresh prices. The currency locks on the first approval or project movement.

![Materials Check with a quoted 80 m main, confirmed stock and an approval](docs/materials-check.png)

1. In **Site Layout**, accept measured pipe lengths in metres and link map features to installed components. The bill groups installed parts by SKU. A route and its installed pipe contribute once. Applied variants change installed parts. Trace lengths, drawing estimates, map-only fittings and catalog run counts remain references. Expand a material to inspect the contributing assemblies and routes.
2. Enter an allowance in metres or whole pieces. Confirm the SKU and quantity of each opening count. For example, 80 m required less 20 m usable leaves 60 m. With 25 m rolls, order three rolls and expect 15 m surplus. SGD 12 per roll gives SGD 36.00. Pricing per metre instead uses the full 75 m delivered. Monetary amounts round per line to two decimals. Zero counts and prices are valid. A blank price is unknown.
3. **Materials Check** links each issue to its source. **Save draft** records the current calculation even with missing inputs. The priced subtotal includes the priced lines only. Resolve all required checks, then **Approve estimate**. Expand the approval to see the saved revision, line items and assumptions. Later edits leave that approval intact.
4. Stock is private by default. **Use shared inventory** opts into one pool for projects in this browser and site origin. The first project supplies opening balances. Later joiners retain their private counts and posting history separately. Settle private reservations before switching. Duplicating or restoring makes a separate private copy. A stale tab reloads current data on a save conflict. Review it before retrying.
5. A reservation reduces free stock. The reserving layout can still use its own reservation. Select the reservation when issuing or releasing it. Use **Return** against the specific issue, **Receipt** for new stock and the total paid, or **Correction** for a signed adjustment with a reason. Once a SKU has movements, correct its balance through the ledger.
6. **Closeout** compares a chosen approval with posted purchases, costs, issues and returns for that layout. A positive use variance means usage exceeded requirement plus allowance. Save partial or complete checkpoints. Reopening preserves movement IDs. Reports and the workbook use the latest approval for the active layout.

### Exchange stock and supplier data

In **Import spreadsheet**, choose Stock or Quotes. Download the CSV template to get the project's SKUs. Keep the header, remove unused rows and fill in the relevant columns. A single-sheet XLSX can use the same header. In a multi-sheet workbook, name the input sheet **Stock** or **Quotes**.

- Enter quantities and prices as literal decimals up to 1,000,000,000 with up to six decimal places. Use `m` or `pcs`. A `roll` requires a positive size in metres. A `pack` requires a positive whole size in pieces. Counts of rolls, packs and pieces must be whole. Enter a price basis, project currency and quote date in YYYY-MM-DD format.
- [Review the incoming rows](docs/materials-import.png). Unknown SKUs, incompatible units and invalid values cannot be selected. Changed quotes, repeated SKUs and overlapping counts require explicit confirmation. A matching count ID updates that editable count. A new count for the same SKU adds stock only after confirmation. Choose one quote per SKU. Cancelling leaves existing data intact.
- Import limits are 4 MiB, 2,000 data rows, 40 columns, 4,096 characters per cell and 128 workbook entries totalling at most 16 MiB expanded. Use UTF-8 CSV or plain XLSX. Remove formulas, external links and macros. Exported text stays literal. Workbook imports check the destination project, layout revision, currency and stock inventory.
- **Export workbook** produces Bill of Materials, Stock, Quotes, Purchase List, Materials Check and Closeout. Each sheet carries the project and layout IDs, revision, currency, schema and current priced subtotal. **Reports** also provides Schedule CSV, Estimate CSV and the project backup.

### Attach field photos

Select a pipe, valve or fitting in the active layout, or open a stock count. **Take photo** requests the rear camera where supported. **Choose image** works independently of camera access. Use a decodable JPEG, PNG or WebP up to 10 MiB, 8,192 pixels on either side and 32 megapixels. Review the preview, add a note, replace or discard the image, then choose **Save photo**.

[Field photos](docs/materials-photo.png) stay in this browser's IndexedDB. **Overview** retains photos after removing a target and lets you relink them. JSON backups include the photo references, timestamps and notes. Keep the original files and use **Reattach photo** after restoring. Clearing browser data can erase local files and projects.

If a parser endpoint is configured, **Suggest catalog match** asks before sending the selected JPEG preview. A reviewed observation is saved with the photo. Stock quantities and purchases still require separate confirmation. The static build needs no parser or cloud account.


### S2S evidence and limits

| Supplied file | Seeded data | Review required |
| --- | --- | --- |
| s2s layout (1).pdf, pp. 1–4 | Four alternatives, approximate traces and valve symbols, S1–S10, the proposed tank connection and both split mains | Verify routing, scale, connection points and counts. S4 prints 106 where the expression gives 79. The later plans refer to the series estimate of about 900 m of LDPE. |
| Reference Excel.xlsx - Sheet1(1).pdf, pp. 1–2 | Five historical cases with printed row values and totals | Confirm the Q unit, Case 5 subtotal label and length mismatch, assumptions and the mapping from A–D to actual valve states. The printed numbers are reference data only. |
| S2S Stock Count(1).pdf, pp. 1–10 | 28 undated stock rows with page thumbnails | Confirm current stock, exact sizes and whether the two nine-count elbow records overlap. No source row is usable by default. |

The bundled page images are compressed copies of the supplied evidence. Source estimates, movements, threads and internal pieces are illustrative until verified. External adapter and elbow identifications use stock pages 6–8 and 10. The sequence is an inspection aid. Manufacturer documentation and field measurements are still needed.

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
npm run test:projects
npm run test:overview
npm run test:materials
```

The browser checks build the app, serve it at `/Pipes/`, exercise the 3D manifold, test the catalog and diagram fallback, and verify installation, pricing, hydraulic scenarios, custom 3D inspection, mobile review, PDF selection, persistence, duplicate handling and re-import. Live request tests use local fixtures.

Pages serves the root of `main`. After changing the app, run `npm run build:pages`. Commit the generated root `index.html` and entire `site/` directory, including stale asset deletions, with your source changes. Keep `.nojekyll`. Relative asset URLs work under the case-sensitive project path. A regular build writes to `dist/` and leaves the published snapshot untouched.

## Scope

The meshes, thumbnails and interface are original procedural work. Plan Overview includes the three supplied WebP drawings. The S2S example includes page renders of the supplied project documents. Original PDFs, the valve sketch and external product models are excluded. The build includes dependency notices and license files. Keep them with the distribution.

Dimensions beyond the supplied nominal sizes, valve internals and flow paths are illustrative. Exploded views trace the intended route across gaps. The 3D flow animation illustrates open paths independently of the numerical route scenarios. No product-specific installation instructions have been verified.

The manifold lives in `src/pipelineData.ts`. The remaining catalog and assembly builder live in `src/catalog.ts`. Named ports and links drive placement, explosion and routing in both renderers. Project data and calculations live in `src/system.ts` and `src/SystemView.tsx`. The importer uses `src/DiagramImporter.tsx`, `src/preview.ts`, `src/parsePipingDiagram.ts` and `src/importSchema.ts`.
