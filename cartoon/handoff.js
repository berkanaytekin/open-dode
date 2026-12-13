import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

export async function exportSceneHandoff(sceneGroup, metadata) {
  const exporter = new GLTFExporter();
  const glb = await new Promise((resolve, reject) => {
    exporter.parse(sceneGroup, resolve, reject, { binary: true });
  });
  return {
    glb,
    json: JSON.stringify(metadata, null, 2),
  };
}
