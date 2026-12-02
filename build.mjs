import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import { rollup } from 'rollup';
import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import babel from '@rollup/plugin-babel';
import replace from '@rollup/plugin-replace';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, 'dist');
const assetsDir = path.join(distDir, 'assets');
const publicDir = path.join(__dirname, 'public');

function loadViteEnv() {
  const envVars = {
    VITE_FIREBASE_CONFIG: process.env.VITE_FIREBASE_CONFIG || '',
    VITE_APP_ID: process.env.VITE_APP_ID || 'megha-dhruv-wedding',
  };
  for (const filename of ['.env', '.env.production']) {
    const filePath = path.join(__dirname, filename);
    if (fs.existsSync(filePath)) {
      const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx === -1) continue;
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if ((val.startsWith("'") && val.endsWith("'")) || (val.startsWith('"') && val.endsWith('"'))) {
          val = val.slice(1, -1);
        }
        if (key.startsWith('VITE_')) {
          envVars[key] = val;
        }
      }
    }
  }
  return envVars;
}

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function ignoreCssPlugin() {
  return {
    name: 'ignore-css',
    load(id) {
      if (id.endsWith('.css')) {
        return 'export default "";';
      }
      return null;
    },
  };
}

function findSyntaxContext(code, lineNum) {
  const lines = code.split(/\r?\n/);
  const idx = Math.max(0, (lineNum || 1) - 1);
  const start = Math.max(0, idx - 4);
  const end = Math.min(lines.length, idx + 5);
  return lines
    .slice(start, end)
    .map((l, i) => `${start + i + 1}: ${l.slice(0, 240)}`)
    .join('\n');
}

async function build() {
  console.log('Starting cPanel build (v12)...');
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(assetsDir, { recursive: true });

  const viteEnv = loadViteEnv();

  const cssInputPath = path.join(__dirname, 'src', 'index.css');
  const rawCss = fs.readFileSync(cssInputPath, 'utf8');
  const cssResult = await postcss([
    tailwindcss({ config: path.join(__dirname, 'tailwind.config.js') }),
    autoprefixer(),
  ]).process(rawCss, { from: cssInputPath });
  fs.writeFileSync(path.join(assetsDir, 'style.css'), cssResult.css, 'utf8');

  const bundle = await rollup({
    input: path.join(__dirname, 'src', 'main.jsx'),
    cache: false,
    maxParallelFileOps: 1,
    treeshake: true,
    onwarn(warning, warn) {
      if (
        warning.code === 'MODULE_LEVEL_DIRECTIVE' ||
        warning.code === 'THIS_IS_UNDEFINED' ||
        warning.code === 'EMPTY_BUNDLE' ||
        warning.code === 'CIRCULAR_DEPENDENCY' ||
        warning.code === 'MISSING_NAME_OPTION_FOR_IIFE_EXPORT'
      ) {
        return;
      }
      warn(warning);
    },
    plugins: [
      ignoreCssPlugin(),
      replace({
        preventAssignment: true,
        values: {
          'process.env.NODE_ENV': JSON.stringify('production'),
          'import.meta.env.VITE_FIREBASE_CONFIG': JSON.stringify(viteEnv.VITE_FIREBASE_CONFIG),
          'import.meta.env.VITE_APP_ID': JSON.stringify(viteEnv.VITE_APP_ID),
          'import.meta.env': JSON.stringify({
            MODE: 'production',
            PROD: true,
            DEV: false,
            VITE_FIREBASE_CONFIG: viteEnv.VITE_FIREBASE_CONFIG,
            VITE_APP_ID: viteEnv.VITE_APP_ID,
          }),
          'import.meta.url': '""',
          'import.meta': '({})',
        },
      }),
      resolve({
        extensions: ['.mjs', '.js', '.jsx', '.json'],
        browser: true,
        preferBuiltins: false,
      }),
      babel({
        babelHelpers: 'bundled',
        presets: [['@babel/preset-react', { runtime: 'automatic' }]],
        extensions: ['.js', '.jsx'],
        exclude: /node_modules/,
      }),
      commonjs({
        transformMixedEsModules: true,
        strictRequires: false,
      }),
    ],
  });

  const bundleFilePath = path.join(assetsDir, 'bundle.js');
  await bundle.write({
    file: bundleFilePath,
    format: 'iife',
    name: 'MeghaDhruvWeddingApp',
    sourcemap: false,
  });

  await bundle.close();

  const bundleCode = fs.readFileSync(bundleFilePath, 'utf8');
  try {
    new vm.Script(bundleCode, { filename: 'bundle.js' });
  } catch (syntaxErr) {
    console.error('Syntax check failed on bundle.js:', syntaxErr.message);
    if (syntaxErr.lineNumber) {
      console.error('Context around line', syntaxErr.lineNumber + ':\n' + findSyntaxContext(bundleCode, syntaxErr.lineNumber));
    }
    throw syntaxErr;
  }

  copyDirRecursive(publicDir, distDir);
  copyDirRecursive(path.join(__dirname, 'images'), path.join(distDir, 'images'));

  const shimAndErrorScript = `<script>
      window.global = window.global || window;
      window.process = window.process || { env: { NODE_ENV: 'production' } };
      window.__showRuntimeError = function(msg) {
        var root = document.getElementById('root');
        if (root && !root.dataset.mounted) {
          root.innerHTML = '<div style="padding:24px;font-family:sans-serif;color:#7a2640;background:#fbf4e8;min-height:100vh;"><h2 style="font-size:20px;margin-bottom:8px;">Page Error</h2><pre style="white-space:pre-wrap;font-size:13px;">' + String(msg) + '</pre></div>';
        }
      };
      window.addEventListener('error', function(e) {
        window.__showRuntimeError((e.message || 'Script error') + (e.filename ? '\\n' + e.filename + ':' + e.lineno : ''));
      });
      window.addEventListener('unhandledrejection', function(e) {
        window.__showRuntimeError('Unhandled Promise Rejection: ' + (e.reason && e.reason.message ? e.reason.message : String(e.reason)));
      });
    </script>`;

  const prodHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Megha & Dhruv | February 12th, 2027</title>
    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
    <link rel="stylesheet" href="./assets/style.css" />
    ${shimAndErrorScript}
  </head>
  <body>
    <div id="root"></div>
    <script src="./assets/bundle.js"></script>
  </body>
</html>
`;

  fs.writeFileSync(path.join(distDir, 'index.html'), prodHtml, 'utf8');
  fs.writeFileSync(path.join(__dirname, 'index.html'), prodHtml, 'utf8');
  const rootAssetsDir = path.join(__dirname, 'assets');
  fs.rmSync(rootAssetsDir, { recursive: true, force: true });
  copyDirRecursive(assetsDir, rootAssetsDir);

  console.log('Build succeeded and bundle.js passed syntax validation!');
}

build().catch((err) => {
  console.error('Build failed:', err);
  process.exit(1);
});
