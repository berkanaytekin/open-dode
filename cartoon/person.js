import * as THREE from 'three';

export function createPerson(id, opts = {}) {
  const group = new THREE.Group();
  group.name = `Person_${id}`;
  group.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);

  const canvas = document.createElement('canvas');
  canvas.width = 1400;
  canvas.height = 2100;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const h = 1.72 * (opts.scale ?? 1);
  const w = h * (1400 / 2100);
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(0, h / 2, 0);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ map: texture, transparent: true, alphaTest: 0.12, side: THREE.DoubleSide })
  );
  group.add(mesh);

  const handle = {
    id,
    group,
    face() { return handle; },
    walk() { return handle; },
    lean() { return handle; },
    wave() { return handle; },
    reach() { return handle; },
    reachL() { return handle; },
  };
  return handle;
}
