# Safari Extension Performance Analyzer

A dependency-free static analyzer for profiling whether a Safari extension is slowing down page loads.

## Features

- Measures script injection time, memory impact, DOM mutation counts, and extension API call frequency.
- Scores sessions against editable thresholds.
- Imports and exports JSON performance captures.
- Generates a copyable performance report.
- Includes `assets/profiler.js`, a drop-in instrumentation helper for content scripts or extension pages.

## Run locally

```bash
cd safari-extension-performance-analyzer
python3 -m http.server 4173
```

Then open:

```text
http://localhost:4173
```

## Instrument an extension

Copy `assets/profiler.js` into your Safari extension target and initialize it where you want to profile:

```js
import { SafariExtensionProfiler } from "./profiler.js";

const profiler = new SafariExtensionProfiler({
  extensionName: "Your Safari Extension",
  sampleMemory: true,
});

profiler.start();

await profiler.trackApiCall("browser.runtime.sendMessage", () =>
  browser.runtime.sendMessage({ type: "hydrate" })
);

console.log(profiler.stop());
```

The analyzer accepts either an array of session objects or an object with a `sessions` array.

## Deploy

This project is static. Deploy the `safari-extension-performance-analyzer` folder to any static host:

- GitHub Pages: push this folder to a repo and enable Pages for the branch.
- Netlify: drag this folder into Netlify Drop or set it as the publish directory.
- Vercel: import the repo and set this folder as the output/static directory.
- Cloudflare Pages: connect the repo with no build command and this folder as the output directory.

No build step is required.
