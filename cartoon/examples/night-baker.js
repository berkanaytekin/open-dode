export default function build(L) {
  L.scene({
    dur: 10.5,
    bg: '#131b26',
    ground: '#222024',
    edge: 1.0,
    bloom: 0.42,
    fog: { color: '#141d28', density: 0.028 },
    sun: 0.55,
    warm: 0.72,
    wet: true,
    rain: 0.75,
    dust: 0.3,
    dof: { focus: 4.2, range: 4.0, blur: 0.42 },
  });

  L.box(6.2, 3.8, 2.2, '#8b735c', { x: 0, y: 1.9, z: -2.4 });
  L.box(3.8, 2.2, 0.2, '#ffb65c', { x: 0, y: 1.75, z: -1.25, emissive: '#ff8a2b', emissiveIntensity: 0.52 });
  L.box(2.6, 0.88, 0.75, '#593926', { x: 0.1, y: 0.44, z: -0.35 });
  L.lamp(2.0, 3.45, 0.7, '#ffaa4c', 3.2);

  const firinci = L.person('firinci', { x: 0.1, z: -0.78, scale: 1.04, coat: '#4e3f35', apron: true, hat: true });
  firinci.face(0, 'tired').face(4.6, 'smirk').face(7.2, 'happy').reach(5.6, -0.1, 1.08, -0.35);

  const yolcu = L.person('yolcu', { x: -2.4, z: 1.0, flip: true, coat: '#2f455c' });
  yolcu.walk(0.4, 3.8, -2.4, 1.0, -0.58, 0.45).wave(4.0, 4.7).face(7.6, 'happy');

  L.shot(0.0, 2.8, { cam: [-0.8, 2.05, 5.4], at: [0, 1.35, -0.6], fov: 44, creep: 0.05 });
  L.shot(2.8, 5.4, { cam: [-1.5, 1.48, 3.1], at: [-0.25, 1.2, 0], fov: 38, creep: 0.06 });
  L.shot(5.4, 7.4, { cam: [0.65, 1.48, 1.7], at: [-0.08, 1.15, -0.35], fov: 35, creep: 0.07, punches: [[5.8, 0.3]] });
  L.shot(7.4, 10.5, { cam: [-0.2, 1.44, 1.25], at: [0.1, 1.32, -0.78], fov: 40, creep: 0.04 });

  L.sub(0.35, 2.7, 'Saat dörtte herkes uyurken fırın yanar.');
  L.sub(2.9, 5.3, 'Yağmurdan kaçıp sıcak cama sığındım.');
  L.sub(5.5, 7.3, 'Usta ilk somunu elime tutuşturdu.');
  L.sub(7.5, 10.2, 'Sabahın ilk ışığı bir ekmekte saklı.');
}
