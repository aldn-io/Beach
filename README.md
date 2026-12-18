# Beach

A calm, top-down procedural beach. The sea is a shallow-water simulation running on the GPU, so water flows into anything you dig in the sand.

```bash
npm install
npm run dev
```

Controls: drag to dig, shift-drag (or right-drag) to pile sand, `R` for a new beach, `D` for the debug view. Add `?seed=4F2A` to the URL to reopen a beach.

## Container image

Every push to `main` builds an arm64 image, smoke-tests it and pushes it to `ghcr.io/aldn-io/beach:main-<run>-<sha>`. It serves the site on port 3000, and `/version` reports the image and commit. Pull requests build and test the image without pushing it.

```bash
docker build -t beach .
docker run --rm -p 3000:3000 beach
```
