// Stage 3: post-process the Blender export for the web.
//   node tools/finalize.mjs build/m1000rr_blender.glb build/raw public
// - KHR_materials_variants: "Light white" (default materials) and "Blackstorm" (paint/body/shell swapped)
// - dedup + prune, textures to WebP, Draco geometry compression
// - writes public/m1000rr.glb and public/parts.json (explode offsets, delays, labels for the hotspots)
import fs from 'fs';
import path from 'path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsVariants, KHRDracoMeshCompression } from '@gltf-transform/extensions';
import { dedup, prune, textureCompress, draco, weld } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';

const [src, rawDir, outDir] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.encoder': await draco3d.createEncoderModule(), 'draco3d.decoder': await draco3d.createDecoderModule()
});
const doc = await io.read(src);
const root = doc.getRoot();
// Blender suffixes duplicate names (.001); restore the M keys
for (const m of root.listMaterials()) m.setName(m.getName().replace(/\.\d+$/, ''));
await doc.transform(dedup());
// carbon: dark lacquered weave (same tint as blender/materials.py CARBON_TINT), dielectric
for (const m of root.listMaterials()) if (/^carbon/.test(m.getName())) m.setBaseColorFactor([0.30, 0.31, 0.34, 1]).setMetallicFactor(0).setRoughnessFactor(0.42);

const png = (f) => fs.readFileSync(path.join(rawDir, f));
const mat = (n) => root.listMaterials().find(m => m.getName() === n);
const VAR = doc.createExtension(KHRMaterialsVariants);
const vWhite = VAR.createVariant('Light white'), vBlack = VAR.createVariant('Blackstorm');
const black = {};
for (const [name, tex] of [['paint', 'fair_black.png'], ['body', 'body_black.png'], ['shell', null]]) {
  const m = mat(name); if (!m) { console.warn('missing material', name); continue; }
  const b = m.clone().setName(`${name}_blackstorm`).setMetallicFactor(0.55).setRoughnessFactor(0.34);
  if (tex) {
    const t = doc.createTexture(`${name}_blackstorm`).setImage(png(tex)).setMimeType('image/png');
    b.setBaseColorTexture(t);
    const info = m.getBaseColorTextureInfo(), bi = b.getBaseColorTextureInfo();
    if (info && bi) bi.copy(info);
  } else b.setBaseColorFactor([0.0116, 0.0126, 0.0152, 1]);   // #1b1d22 in linear
  black[name] = b;
}
let mapped = 0;
for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
  const m = prim.getMaterial(), b = m && black[m.getName()];
  if (!b) continue;
  const maps = VAR.createMappingList()
    .addMapping(VAR.createMapping().setMaterial(m).addVariant(vWhite))
    .addMapping(VAR.createMapping().setMaterial(b).addVariant(vBlack));
  prim.setExtension('KHR_materials_variants', maps); mapped++;
}
console.log('variant mappings', mapped);

await doc.transform(
  prune({ keepExtras: true }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 88 }),
  draco({ method: 'edgebreaker', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeColor: 8 })
);
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, 'm1000rr.glb');
await io.write(out, doc);
fs.copyFileSync(path.join(rawDir, 'parts.json'), path.join(outDir, 'parts.json'));
console.log('wrote', out, (fs.statSync(out).size / 1e6).toFixed(2), 'MB');
