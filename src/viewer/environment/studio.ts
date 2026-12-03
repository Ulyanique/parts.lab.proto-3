import * as THREE from "three";

/**
 * Студийное окружение: тёмная комната и софтбоксы. Из него запекается карта
 * окружения (PMREM), благодаря чему металл получает реалистичные протяжённые блики.
 */
export function buildStudio(): THREE.Scene {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(60, 40, 60),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.07, 0.072, 0.076), side: THREE.BackSide })
  );
  room.position.y = 14;
  s.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.14, 0.14, 0.15) }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -5.99;
  s.add(floor);
  softbox(s, 22, 22, [0, 30, 0], [4.2, 4.2, 4.3]); // верхний
  softbox(s, 16, 10, [-24, 9, 18], [9, 8.7, 8.2]); // ключевой тёплый
  softbox(s, 4, 22, [26, 8, 4], [9, 9.5, 10.5]); // правая полоса, холодная
  softbox(s, 26, 3, [0, 4, -26], [5, 5, 5]); // контровая полоса
  softbox(s, 3, 18, [-27, 6, -10], [3.5, 3.6, 3.8]); // левая полоса
  softbox(s, 14, 5, [14, -2, 24], [1.6, 1.6, 1.7]); // заполняющий снизу
  // кольцо вертикальных полос — для бликов на цилиндрических поверхностях
  const intensities = [3.2, 6.5, 2.4, 5.2, 3.8, 7];
  intensities.forEach((k, i) => {
    const a = (i / intensities.length) * Math.PI * 2 + 0.5;
    softbox(s, 3 + (i % 3), 20, [Math.cos(a) * 27, 5, Math.sin(a) * 27], [k, k, k * 1.04]);
  });
  return s;
}

function softbox(s: THREE.Scene, w: number, h: number, pos: [number, number, number], c: [number, number, number]): void {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), side: THREE.DoubleSide }));
  m.position.set(...pos);
  m.lookAt(0, 0, 0);
  s.add(m);
}
