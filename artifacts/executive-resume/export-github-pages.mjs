import { execFileSync } from 'node:child_process';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const source = path.dirname(fileURLToPath(import.meta.url));
const repository = path.resolve(source, '../..');
const destination = path.join(repository, 'docs');

// Use the existing production build, without modifying any source files.
execFileSync('pnpm', ['--filter', '@workspace/executive-resume', 'run', 'build'], {
  cwd: repository,
  stdio: 'inherit',
});
await mkdir(destination, { recursive: true });
await cp(path.join(source, 'dist/public'), destination, { recursive: true });

async function download(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${url}`);
  return response;
}

let html = await readFile(path.join(destination, 'index.html'), 'utf8');
const fontStylesheet = html.match(/<link\b[^>]*href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"[^>]*>/);
if (!fontStylesheet) throw new Error('Expected the original Google Fonts stylesheet');
// Request the same modern, optical-size-capable fonts used by the browser.
let fontCss = await (await download(fontStylesheet[1].replaceAll('&amp;', '&'), {
  headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' },
})).text();
await rm(path.join(destination, 'fonts'), { recursive: true, force: true });
await mkdir(path.join(destination, 'fonts'), { recursive: true });
const fontUrls = [...new Set([...fontCss.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(match => match[1]))];
for (const [index, url] of fontUrls.entries()) {
  const filename = `font-${index + 1}${path.extname(new URL(url).pathname)}`;
  const bytes = Buffer.from(await (await download(url)).arrayBuffer());
  await writeFile(path.join(destination, 'fonts', filename), bytes);
  fontCss = fontCss.replaceAll(url, `./fonts/${filename}`);
}
await writeFile(path.join(destination, 'fonts.css'), fontCss);
html = html.replace(fontStylesheet[0], '<link rel="stylesheet" href="./fonts.css">')
  .replace(/^\s*<link\b[^>]*rel="preconnect"[^>]*>\s*$/gm, '');
await writeFile(path.join(destination, 'index.html'), html);
await writeFile(path.join(destination, '.nojekyll'), '');

// Retain the font redistribution licenses alongside the local font files.
for (const family of ['fraunces', 'instrumentsans', 'jetbrainsmono']) {
  const license = await (await download(`https://raw.githubusercontent.com/google/fonts/main/ofl/${family}/OFL.txt`)).text();
  await writeFile(path.join(destination, 'fonts', `${family}-OFL.txt`), license);
}
console.log(`Exported a standalone site and ${fontUrls.length} local fonts to docs/.`);
