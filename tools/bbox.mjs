import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
for (const f of process.argv.slice(2)) { const d = await io.read(f); const b = getBounds(d.getRoot().listScenes()[0]); console.log(f, b.min.map(v => v.toFixed(2)), b.max.map(v => v.toFixed(2)));
  const n = d.getRoot().listNodes().find(n => n.getName() === 'BIKE'); console.log(' BIKE rot', n.getRotation(), 'scale', n.getScale()); }
