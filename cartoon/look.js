import * as THREE from 'three';
import { createPerson } from './person.js';

export function createLook(renderer, scene, camera) {
  const people = [];
  const shots = [];
  const subs = [];
  let cfg = { dur: 9.5, bg: '#1c2536', ground: '#2b241e', edge: 1.0, bloom: 0.3 };

  const L = {
    scene(nextCfg) {
      cfg = { ...cfg, ...nextCfg };
      scene.background = new THREE.Color(cfg.bg);
      if (cfg.fog) {
        scene.fog = new THREE.FogExp2(new THREE.Color(cfg.fog.color).getHex(), cfg.fog.density);
      }
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(80, 80),
        new THREE.MeshStandardMaterial({ color: cfg.ground, roughness: cfg.wet ? 0.16 : 0.85 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);
    },
    box(w, h, d, color, opts = {}) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.8, metalness: opts.metal ?? 0.05 })
      );
      m.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
      m.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
      scene.add(m);
      return m;
    },
    cyl(rt, rb, h, color, opts = {}) {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(rt, rb, h, 20),
        new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.8, metalness: opts.metal ?? 0.05 })
      );
      m.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
      scene.add(m);
      return m;
    },
    plane(w, h, color, opts = {}) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide })
      );
      m.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
      scene.add(m);
      return m;
    },
    lamp(x, y, z, color = '#ffbe6b', intensity = 2.8) {
      const l = new THREE.PointLight(color, intensity, 14, 1.5);
      l.position.set(x, y, z);
      scene.add(l);
      return l;
    },
    person(id, opts) {
      const p = createPerson(id, opts);
      people.push(p);
      scene.add(p.group);
      return p;
    },
    hands() {},
    shot(t0, t1, shotCfg) {
      shots.push({ t0, t1, ...shotCfg });
    },
    sub(t0, t1, text) {
      subs.push({ t0, t1, text });
    },
  };

  return { L, people, shots, subs, getConfig: () => cfg };
}
