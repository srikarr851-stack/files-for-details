import { defineConfig } from 'vite';
import { readdirSync, statSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const virtualId = 'virtual:fieldwork-assets';
const resolvedId = `\0${virtualId}`;
const modelExtensions = /\.(glb|gltf|fbx|obj|bvh|mtl)$/i;
const resourceExtensions = /\.(bin|png|jpe?g|webp|tga|bmp)$/i;

function walk(directory, prefix = '') {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) return walk(path.join(directory, entry.name), relative);
    return [{ name: entry.name, relative, absolute: path.join(directory, entry.name) }];
  });
}

function discoverAssets() {
  const texturesRoot = path.join(root, 'public', 'textures');
  const envRoot = path.join(root, 'public', 'env');
  const textures = existsSync(texturesRoot) ? readdirSync(texturesRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((entry) => ({ id: entry.name, files: readdirSync(path.join(texturesRoot, entry.name))
      .filter((file) => /\.(jpe?g|png|webp)$/i.test(file)).sort()
      .map((file) => ({ name: file, url: `/textures/${entry.name}/${file}` })) })) : [];
  const environments = existsSync(envRoot) ? readdirSync(envRoot)
    .filter((file) => /\.hdr$/i.test(file) && statSync(path.join(envRoot, file)).isFile()).sort()
    .map((file) => ({ name: file, url: `/env/${file}` })) : [];
  const models = [], repositoryResources = [];
  for (const folder of ['models', 'animations']) {
    for (const file of walk(path.join(root, 'public', folder))) {
      if (modelExtensions.test(file.name)) models.push({ name: file.name, path: `${folder}/${file.relative}`, url: `/${folder}/${file.relative}`, kind: folder === 'animations' ? 'animation' : 'auto' });
    }
  }
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (entry.isFile() && modelExtensions.test(entry.name) && !/_2k\.gltf$/i.test(entry.name)) models.push({ name: entry.name, path: entry.name, url: `/repository/${entry.name}`, kind: 'auto', rootFile: true });
    if (entry.isFile() && /\.hdr$/i.test(entry.name) && !environments.some((item) => item.name === entry.name)) environments.push({ name: entry.name, url: `/repository/${entry.name}`, rootFile: true });
    if (entry.isFile() && resourceExtensions.test(entry.name) && /james|car|vehicle/i.test(entry.name)) repositoryResources.push({ name: entry.name, path: entry.name, rootFile: true });
    if (entry.isDirectory() && !['.git', '.artifacts', '.venv', 'node_modules', 'public', 'src', 'scripts', 'tests', 'dist'].includes(entry.name)) {
      for (const file of walk(path.join(root, entry.name), entry.name)) {
        if (modelExtensions.test(file.name) && !/_2k\.gltf$/i.test(file.name)) models.push({ name: file.name, path: file.relative, url: `/repository/${file.relative}`, kind: 'auto', rootFile: true });
        if (resourceExtensions.test(file.name)) repositoryResources.push({ name: file.name, path: file.relative, rootFile: true });
      }
    }
  }
  return { textures, environments, models, repositoryResources };
}

export default defineConfig({
  base: '/',
  publicDir: 'public',
  plugins: [{
    name: 'fieldwork-asset-discovery',
    resolveId(id) { if (id === virtualId) return resolvedId; },
    load(id) { if (id === resolvedId) return `export default ${JSON.stringify(discoverAssets())};`; },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (!request.url?.startsWith('/repository/')) return next();
        const name = decodeURIComponent(request.url.slice('/repository/'.length).split('?')[0]);
        if (name.includes('..')) return next();
        const file = path.resolve(root, name);
        if (!file.startsWith(`${root}${path.sep}`) || !existsSync(file) || !(modelExtensions.test(name) || resourceExtensions.test(name) || /\.hdr$/i.test(name))) return next();
        response.setHeader('Content-Type', /\.glb$/i.test(name) ? 'model/gltf-binary' : /\.png$/i.test(name) ? 'image/png' : /\.jpe?g$/i.test(name) ? 'image/jpeg' : /\.webp$/i.test(name) ? 'image/webp' : 'application/octet-stream');
        response.end(readFileSync(file));
      });
    },
    generateBundle() {
      const discovered = discoverAssets();
      for (const file of [...discovered.models, ...discovered.environments, ...discovered.repositoryResources].filter((item) => item.rootFile)) this.emitFile({ type: 'asset', fileName: `repository/${file.path || file.name}`, source: readFileSync(path.join(root, file.path || file.name)) });
    },
  }],
  server: { host: '0.0.0.0', port: 5173, allowedHosts: true },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 950 },
});
