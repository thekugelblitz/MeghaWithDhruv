# cPanel Shared Hosting Build & Deploy Guide (v12)

## What Was Fixed in v12
- Added `ignoreCssPlugin()` in `build.mjs` so `.css` imports inside JavaScript (`import './index.css'`) resolve cleanly instead of placing raw `@tailwind base;` into `bundle.js`, while PostCSS compiles `src/index.css` into `dist/assets/style.css`.

## Steps on cPanel
1. Upload and extract `megha-dhruv-wedding-cpanel-v12.zip` inside `/home/hs/meghawithdhruv.com`.
2. In **cPanel -> Setup Node.js App** (`meghawithdhruv.com`), click **Run JS Script -> `build`**, then click **Restart**.
3. Open `http://meghawithdhruv.com/` in an incognito window.
