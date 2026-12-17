# Pipes

[Open the four-way manifold on GitHub Pages](https://roshanm75.github.io/Pipes/)

An interactive 3D viewer for one four-way irrigation manifold. Follow a 20 mm HDPE inlet through a Poly MTA, the manifold and four Poly FTAs to four 20 mm outlet pipes. Both adapter types are listed as ¾″ × 20 mm. The sidebar shows one assembly run and the component counts for that run.

## Run locally

Use Node.js 22.13+ or 24 LTS, npm and a modern browser. The 3D view needs WebGL 2. Browsers without it automatically use an interactive 2D diagram with the same parts and valve controls. From the repository root, run

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. No API key or external 3D model is required.

## Publish to GitHub Pages

Pages serves the root of `main`. The source entry point is `src/index.html`. After changing the viewer, run

```sh
npm run build:pages
```

Commit the generated root `index.html` and the entire `site/` directory together with your source changes, including deletions of stale hashed assets. Pushing to `main` publishes that snapshot. Keep `.nojekyll` in place. Relative asset URLs work under the case-sensitive `/Pipes/` project path.

Use `npm run dev` for day-to-day edits. The regular `npm run build` and `npm run test:browser` commands leave the published snapshot untouched.

## Explore the assembly

- Drag to orbit, scroll or pinch to zoom, and choose a camera preset from the top left. Reset view restores the framing and keeps valve states and assembly separation.
- Open a numbered marker or choose Guide. Play advances through the MTA, manifold and outlet FTA group. Pause or use Next step to set your own pace.
- Choose Explode and drag the slider. Connections toggles the dashed joint lines and labels. Assemble brings the fittings back together.
- Select a part on the model or in Components. Expand grouped rows to select a particular outlet. Select the manifold body and choose Breakdown to see the seven component types. Select a piece or its number to highlight it across outlets. Reassemble valve returns to the prior assembly separation.
- Choose Water flow. Click an orange handle or toggle its Outlet switch with Space or Enter. A quarter turn closes just that path. With all four closed, the inlet animation stops. On narrow screens, Valves opens the sidebar.
- Escape backs out of the current inspection, breakdown or menu.

## Scope and assumptions

This is Milestone 1. The catalog variants and diagram importer remain future work. The guide follows the source fitting numbers. Dimensions beyond the supplied nominal sizes, connection profiles, valve internals and flow paths are illustrative. In the exploded view the arrows trace the intended route across the displayed gaps. The viewer does not calculate pressure, flow rate or compatibility. No installation method was independently verified for a specific product, so no installation tips are shown.

The UI, thumbnails and meshes are original procedural work. No reference photography, third-party product models, source PDF, sketch or remote asset requests are included. The production build includes dependency notices and the Inter and Tailwind license files. Keep them with the distributed build.

## Project structure

- `src/pipelineData.ts` holds the run count, part IDs and nominal sizes, named ports, directed connections, valve mapping and guide targets. Layout walks the tree from its anchor. Flow follows the same links from the inlet to open boundaries. Ports use model coordinates with +Y up and +Z downstream.
- `src/models.ts` builds the parts with Three.js. An optional GLB reference is reserved on the part type for future mesh support.
- `src/Viewer.tsx`, `src/Camera.tsx` and `src/Routes.tsx` render the assembly, animate the camera and exploded pieces, and trace moving water.
- `src/main.tsx` contains the React interface and control state.

## Verify

```sh
npm test
npm run build
npm run preview
```

The unit tests check part counts, source order, port alignment and all 16 valve combinations. The production build is written to `dist/`. To exercise the production viewer in Chromium, run

```sh
npx playwright install chromium
npm run test:browser
```

The browser check builds the app, starts a local preview at the same /Pipes/ path as GitHub Pages, drives the controls and checks the rendered Three.js scene. Set `CHROMIUM_PATH` to use an existing Chromium executable.
