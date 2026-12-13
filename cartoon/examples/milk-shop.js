export default function build(L) {
  L.scene({
    dur: 9.5,
    bg: '#1c2536',
    ground: '#2b241e',
    edge: 1.05,
    bloom: 0.36,
    fog: { color: '#1b2434', density: 0.022 },
    sun: 0.85,
    warm: 0.65,
    wet: true,
    dust: 0.55,
    dof: { focus: 4.8, range: 4.5, blur: 0.45 },
  });

  L.box(5.6, 3.6, 2.4, '#e6d7c1', { x: 0, y: 1.8, z: -2.2 });
  L.box(3.4, 2.1, 0.14, '#ffd796', { x: 0, y: 1.85, z: -0.96, emissive: '#ffaa45', emissiveIntensity: 0.42 });
  L.box(2.5, 0.92, 0.82, '#6d4730', { x: 0.1, y: 0.46, z: -0.45 });
  L.lamp(-1.95, 3.62, 0.65, '#ffbe66', 3.4);

  const sutcu = L.person('sutcu', { x: 0.15, z: -0.82, coat: '#455a64', apron: true });
  sutcu.face(0, 'tired').face(4.2, 'smirk').face(6.8, 'happy').reach(5.2, -0.22, 1.15, -0.42);

  const cocuk = L.person('cocuk', { x: -2.1, z: 0.9, scale: 0.88, flip: true, coat: '#9c4330' });
  cocuk.walk(0.3, 3.6, -2.1, 0.9, -0.55, 0.35).face(3.8, 'shock').face(6.4, 'happy');

  L.shot(0.0, 2.6, { cam: [0.2, 2.1, 5.2], at: [-0.2, 1.35, -0.4], fov: 42, creep: 0.05 });
  L.shot(2.6, 5.0, { cam: [-1.4, 1.45, 3.0], at: [-0.35, 1.15, 0.15], fov: 38, creep: 0.06, punches: [[3.8, 0.25]] });
  L.shot(5.0, 6.4, { cam: [0.55, 1.52, 1.65], at: [-0.15, 1.18, -0.45], fov: 34, creep: 0.07, punches: [[5.4, 0.35]] });
  L.shot(6.4, 9.5, { cam: [-0.25, 1.42, 1.2], at: [0.12, 1.28, -0.82], fov: 40, creep: 0.04 });

  L.sub(0.3, 2.5, 'Gece yarısı tek açık cam burasıydı.');
  L.sub(2.7, 4.9, 'Cebimdeki son bozukluğu tezgaha koydum.');
  L.sub(5.0, 6.4, 'Eksik dedim, ustam gülümsedi.');
  L.sub(6.5, 9.2, 'Bazen bir bardak süt her şeyi kurtarır.');
}
