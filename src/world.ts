import * as T from "three";
export function makeWorld(design = "spring") {
  const root = new T.Group(),
    groups = new Map<
      T.BufferGeometry,
      { m: T.Matrix4; c: T.Color; label: string }[]
    >(),
    dummy = new T.Object3D();
  const box = new T.BoxGeometry(),
    ball = new T.IcosahedronGeometry(1, 0),
    bushGeo = new T.IcosahedronGeometry(1, 1),
    cone = new T.ConeGeometry(1, 1, 7),
    cyl = new T.CylinderGeometry(1, 1, 1, 12),
    stone = new T.DodecahedronGeometry(1, 0);
  let label = "";
  let seed = 91736;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function put(
    g: T.BufferGeometry,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g)!.push({ m: dummy.matrix.clone(), c: new T.Color(c), label });
  }
  const cub = (
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => put(box, c, x, y, z, w, h, d, rx, ry, rz);
  const greens =
    design === "blossom"
      ? ["#edb8bb", "#ec9ea8", "#e9bfca", "#f6d5c9", "#acbd78"]
      : design === "autumn"
        ? ["#d79b38", "#c5ab42", "#cb7534", "#9eaf4a", "#bd8c39"]
        : ["#79a646", "#8ab64b", "#659846", "#a1bc55", "#588d46"];
  function tree(x: number, z: number, s: number, pine = false) {
    const oldLabel = label;
    label = pine ? "Meadow pine" : "Orchard tree";
    put(cyl, "#805936", x, 1.2 * s, z, 0.27 * s, 2.4 * s, 0.27 * s);
    if (pine) {
      for (let k = 0; k < 3; k++)
        put(
          cone,
          greens[k],
          x,
          (2 + k * 0.9) * s,
          z,
          (1.6 - k * 0.32) * s,
          (2.5 - k * 0.3) * s,
          (1.6 - k * 0.32) * s,
          0,
          k * 0.51,
        );
      label = oldLabel;
      return;
    }
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4,
        r = k === 0 ? 0 : 1;
      put(
        bushGeo,
        greens[Math.floor(rand() * greens.length)],
        x + Math.cos(a) * s * r,
        (k === 0 ? 3.95 : 2.8 + rand() * 0.55) * s,
        z + Math.sin(a) * s * r,
        1.4 * s,
        1.6 * s,
        1.42 * s,
        rand(),
        rand() * 3,
      );
    }
    label = oldLabel;
  }
  function fence(x: number, z: number, n: number, vertical = false) {
    const oldLabel = label;
    label = "Timber fence";
    for (let i = 0; i <= n; i++) {
      const X = x + (vertical ? 0 : i * 1.55),
        Z = z + (vertical ? i * 1.55 : 0);
      cub("#ba8851", X, 0.54, Z, 0.23, 1.1, 0.23);
      put(cone, "#d9ab6c", X, 1.15, Z, 0.19, 0.17, 0.19, 0, Math.PI / 4);
      if (i < n)
        for (const y of [0.38, 0.81])
          cub(
            "#d6a770",
            X + (vertical ? 0 : 0.775),
            y,
            Z + (vertical ? 0.775 : 0),
            vertical ? 0.12 : 1.55,
            0.16,
            vertical ? 1.55 : 0.12,
          );
    }
    label = oldLabel;
  }
  function barn(x: number, z: number, s: number, red = true) {
    const wall = red ? "#c9563e" : "#e7ba7e",
      roof = red ? "#455967" : "#698475",
      trim = "#fff0cd";
    const C = (
      c: string,
      X: number,
      Y: number,
      Z: number,
      W: number,
      H: number,
      D: number,
      rx = 0,
      ry = 0,
      rz = 0,
    ) => cub(c, x + X * s, Y * s, z + Z * s, W * s, H * s, D * s, rx, ry, rz);
    C("#aaa18b", 0, 0.16, 0, 5.35, 0.32, 4.75);
    C(wall, 0, 1.7, 0, 5, 3, 4.4);
    for (let i = 0; i < 18; i++)
      C(
        i % 3 === 0 ? "#ae4938" : wall,
        -2.4 + i * 0.28,
        1.7,
        2.215,
        0.045,
        2.9,
        0.045,
      );
    const profile = [
      [-2.82, 3.02],
      [-1.92, 4.63],
      [0, 5.38],
      [1.92, 4.63],
      [2.82, 3.02],
    ];
    const shape = new T.Shape();
    shape.moveTo(-2.55, 3);
    profile.forEach(([u, v]) => shape.lineTo(u, v));
    shape.lineTo(2.55, 3);
    shape.closePath();
    const face = new T.ExtrudeGeometry(shape, {
      depth: 4.4,
      bevelEnabled: false,
    });
    put(face, wall, x, 0, z - 2.2 * s, s, s, s);
    for (let j = 0; j < 4; j++) {
      let [a, b] = profile[j],
        [e, f] = profile[j + 1];
      const L = Math.hypot(e - a, f - b),
        ang = Math.atan2(f - b, e - a);
      C(roof, (a + e) / 2, (b + f) / 2, 0, L + 0.07, 0.18, 4.99, 0, 0, ang);
      C(trim, (a + e) / 2, (b + f) / 2, 2.48, L + 0.08, 0.15, 0.16, 0, 0, ang);
      for (let k = 0; k < 8; k++)
        C(
          "#576c73",
          (a + e) / 2,
          (b + f) / 2 + 0.1,
          -2.35 + k * 0.65,
          L,
          0.06,
          0.04,
          0,
          0,
          ang,
        );
    }
    for (const X of [-2.45, 2.45])
      for (const Z of [-2.2, 2.23]) C(trim, X, 1.66, Z, 0.18, 3.02, 0.18);
    C(trim, 0, 1.35, 2.28, 2.45, 2.7, 0.17);
    C("#a94734", 0, 1.3, 2.39, 2.13, 2.45, 0.15);
    for (const dir of [-1, 1])
      C(trim, 0, 1.3, 2.5, 0.12, 3.05, 0.08, 0, 0, dir * 0.71);
    C(trim, 0, 1.28, 2.52, 0.1, 2.4, 0.1);
    C(trim, 0, 3.86, 2.24, 1.13, 1.01, 0.18);
    C("#40535a", 0, 3.86, 2.37, 0.88, 0.78, 0.12);
    C(trim, 0, 3.86, 2.44, 0.08, 0.8, 0.05);
    C(trim, 0, 3.86, 2.44, 0.9, 0.08, 0.05);
    for (const Z of [-1.25, 0.75]) {
      C(trim, 2.54, 1.95, Z, 0.14, 1.15, 1.05);
      C("#577277", 2.62, 1.95, Z, 0.08, 0.86, 0.8);
      C(trim, 2.67, 1.95, Z, 0.05, 0.08, 0.81);
    }
  }
  cub(
    design === "blossom"
      ? "#adc88d"
      : design === "autumn"
        ? "#bbaa67"
        : "#a6bf6c",
    0,
    -0.4,
    0,
    180,
    0.72,
    180,
  );
  // Grass flecks, meadow flowers and pebbles share geometry across the landscape.
  for (let i = 0; i < 3700; i++) {
    let x = rand() * 78 - 39,
      z = rand() * 64 - 32;
    put(
      ball,
      ["#b0c976", "#a2b95e", "#bad281", "#91af5d"][i % 4],
      x,
      0.014,
      z,
      0.06 + rand() * 0.19,
      0.025,
      0.08 + rand() * 0.22,
      0,
      rand() * 4,
    );
  }
  for (let i = 0; i < 95; i++) {
    let z = -35 + i * 0.76,
      x = -4.6 + Math.sin(z * 0.19) * 1.3;
    put(cyl, "#dbc58c", x, 0.022, z, 1.5, 0.035, 1.25, 0, i);
    if (z < 9 && z > -13)
      put(stone, "#c3ac7f", x + rand() * 2 - 1, 0.06, z, 0.21, 0.055, 0.15);
  }
  for (let i = 0; i < 80; i++) {
    let x = -28 + i * 0.7;
    put(
      cyl,
      "#e1cb93",
      x,
      0.025,
      -1.25 + Math.sin(x * 0.28) * 0.65,
      1.25,
      0.04,
      0.98,
      0,
      i,
    );
  }
  barn(-8, -4, 1.09);
  barn(-17, -10, 0.8, false);
  // Ribbed grain silo and its standing-seam cap.
  put(cyl, "#c6bda1", -11.7, 2.55, -6, 1.25, 5.1, 1.25);
  for (let i = 0; i < 10; i++)
    put(cyl, "#949b8a", -11.7, 0.45 + i * 0.46, -6, 1.28, 0.07, 1.28);
  put(cone, "#657b79", -11.7, 5.68, -6, 1.42, 1.3, 1.42);
  for (let i = 0; i < 10; i++)
    cub("#6c756e", -10.45, 0.6 + i * 0.41, -5.8, 0.08, 0.06, 0.45);
  for (const z of [-6.04, -5.56])
    cub("#6c756e", -10.44, 2.55, z, 0.08, 4.45, 0.07);
  // Glasshouse with mint glazing, timber frame and hinged doors.
  cub("#d8bb90", 6, 0.2, -7, 5.25, 0.4, 3.9);
  cub("#a0c9b3", 6, 1.36, -7, 5, 2.3, 3.6);
  for (let j = 0; j < 2; j++) {
    let dir = j ? 1 : -1;
    cub("#a8d5c2", 6, 2.98, -7 + dir * 0.96, 5.4, 0.12, 2.25, dir * 0.49);
    for (let i = 0; i < 7; i++)
      cub(
        "#faf0c7",
        3.4 + i * 0.87,
        3,
        -7 + dir * 0.96,
        0.11,
        0.16,
        2.24,
        dir * 0.49,
      );
  }
  for (let i = 0; i < 7; i++)
    cub("#fcf1ce", 3.45 + i * 0.85, 1.5, -5.15, 0.11, 2.4, 0.12);
  cub("#e9ddae", 6, 2.53, -5.15, 5.3, 0.13, 0.15);
  cub("#e4dbb7", 6, 1.18, -5.1, 5.1, 0.1, 0.15);
  for (let j = 0; j < 5; j++) {
    cub("#9c693e", 4 + j, 0.48, -4.72, 0.63, 0.65, 0.54);
    put(ball, greens[j], 4 + j, 0.99, -4.72, 0.52, 0.58, 0.43);
  }
  // Water well with stone rings, rope and a pitched roof.
  put(cyl, "#949889", 5, 0.55, 0.3, 0.86, 1.1, 0.86);
  put(cyl, "#4e7372", 5, 1.12, 0.3, 0.65, 0.02, 0.65);
  for (let j = 0; j < 10; j++) {
    let a = j * 0.628;
    cub(
      "#d4ccb0",
      5 + 0.76 * Math.sin(a),
      1.13,
      0.3 + 0.76 * Math.cos(a),
      0.46,
      0.21,
      0.27,
      0,
      a,
    );
  }
  for (let d of [-1, 1]) {
    cub("#916e44", 5 + d * 0.76, 1.9, 0.3, 0.15, 1.9, 0.17);
    cub("#9c6852", 5, 2.96, 0.3 + d * 0.41, 2.16, 0.15, 1.0, d * 0.51);
  }
  cub("#8e734d", 5, 2.18, 0.3, 1.62, 0.12, 0.12);
  cub("#c8ad75", 5, 1.7, 0.3, 0.035, 1, 0.035);
  // Windmill tower, crossed timber braces and rotating sails.
  for (let d of [-1, 1]) {
    cub("#967555", -3 + d * 0.53, 2, -11, 0.22, 4.1, 0.27, 0, 0, d * 0.15);
    cub("#ac8c61", -3, 1.7, -10.98, 0.13, 3, 0.12, 0, 0, d * 0.4);
  }
  const sails = new T.Group();
  sails.position.set(-3, 4, -10.7);
  for (let i = 0; i < 8; i++) {
    const arm = new T.Group();
    arm.rotation.z = (i * Math.PI) / 4;
    const blade = new T.Mesh(
      box,
      new T.MeshStandardMaterial({ color: i % 2 ? "#e9daba" : "#d0c8a4" }),
    );
    blade.position.set(0.14, 1.12, 0);
    blade.scale.set(0.42, 1.3, 0.11);
    arm.add(blade);
    sails.add(arm);
  }
  root.add(sails);
  function pond(x: number, z: number) {
    for (let j = 0; j < 3; j++) {
      const xx = x + j * 0.95,
        zz = z + Math.sin(j) * 0.6;
      put(cyl, "#d6c087", xx, 0.045, zz, 3.7, 0.06, 2.68, 0, 0.1);
      put(cyl, "#82b9a8", xx, 0.089, zz, 3.48, 0.055, 2.45, 0, 0.1);
      put(cyl, "#65a8a8", xx, 0.12, zz, 2.94, 0.04, 1.92);
    }
    for (let j = 0; j < 20; j++) {
      let a = rand() * 6.28;
      put(
        stone,
        "#b2b19a",
        x + 0.95 + 4.31 * Math.cos(a),
        0.17,
        z + 0.3 + 2.5 * Math.sin(a),
        0.35 + rand() * 0.27,
        0.19 + rand() * 0.28,
        0.35,
      );
    }
    for (let j = 0; j < 14; j++) {
      let xx = x + rand() * 4 - 1,
        zz = z + rand() * 2 - 1;
      put(cyl, "#90b86c", xx, 0.16, zz, 0.24, 0.02, 0.19);
      cub("#b9dfca", xx + 0.43, 0.16, zz + 0.38, 0.47, 0.012, 0.04);
    }
  }
  pond(10, 5);
  for (let i = 0; i < 6; i++)
    cub("#b68b59", 7.8 + i * 0.33, 0.33, 5.1, 0.3, 0.18, 1.23);
  fence(-12, -8, 6);
  fence(-12, 0, 4, true);
  fence(-11, 7.9, 3);
  fence(-3.8, 8, 5);
  fence(4.2, 4.95, 2, true);
  fence(2, -10, 6);
  fence(-19, -14, 7);
  // Hay bales, a two-wheeled cart, crates and barrels.
  label = "Hay bales";
  for (let i = 0; i < 7; i++) {
    let x = -12.6 + (i % 3) * 0.97,
      z = -2 + Math.floor(i / 3) * 0.92;
    put(cyl, "#dcb55b", x, 0.55, z, 0.55, 0.96, 0.55, 0, 0, 1.57);
    for (const d of [-0.29, 0.29])
      put(cyl, "#b8944d", x + d, 0.55, z, 0.56, 0.06, 0.56, 0, 0, 1.57);
  }
  label = "Produce crates";
  for (let i = 0; i < 5; i++) {
    const x = -5.2 + (i % 2) * 0.68,
      z = -4.1 + Math.floor(i / 2) * 0.65;
    cub("#b38c5b", x, 0.34, z, 0.64, 0.64, 0.64);
    for (let d of [-0.21, 0.21])
      cub("#d0aa71", x + d, 0.34, z + 0.325, 0.07, 0.63, 0.03);
  }
  label = "Farm cart";
  for (let d of [-1, 1])
    put(
      cyl,
      "#494c3a",
      -9 + d * 0.64,
      0.42,
      0.02,
      0.43,
      0.15,
      0.43,
      0,
      0,
      1.57,
    );
  cub("#af8250", -9, 0.75, 0.02, 1.32, 0.62, 1.9);
  cub("#947953", -9, 0.46, 1.4, 0.16, 0.15, 1.4);
  for (let i = 0; i < 235; i++) {
    const x = rand() * 78 - 39,
      z = rand() * 66 - 33;
    if (
      (x > -15 && x < 16 && z > -14 && z < 10) ||
      Math.abs(x + 4.6 - Math.sin(z * 0.19) * 1.3) < 2.2 ||
      Math.abs(z + 1.25 - Math.sin(x * 0.28) * 0.65) < 1.7
    )
      continue;
    if (x > 0 && x < 19 && z >= 8 && z < 22) continue;
    if (Math.abs(x) < 14 && z > 9 && z < 18 && rand() > 0.16) continue;
    tree(x, z, 0.64 + rand() * 0.78, rand() < 0.29);
  }
  label = "Wildflower meadow";
  for (let i = 0; i < 130; i++) {
    const x = rand() * 50 - 25,
      z = rand() * 38 - 18;
    if (x > -13 && x < 16 && z > -9 && z < 8) continue;
    for (let j = 0; j < 4; j++) {
      let xx = x + rand() * 0.65,
        zz = z + rand() * 0.6;
      put(ball, greens[i % 5], xx, 0.19, zz, 0.34, 0.35, 0.31);
      put(
        ball,
        ["#fff1c8", "#f0c349", "#dba5ab"][i % 3],
        xx,
        0.48,
        zz,
        0.095,
        0.085,
        0.095,
      );
    }
  }
  // Ploughed wheat rows and a compact farm tractor.
  label = "Golden wheat field";
  for (let k = 0; k < 8; k++) {
    cub("#aa8354", -18 + k * 0.53, 0.07, 2, 0.41, 0.15, 6.5);
    for (let j = 0; j < 22; j++) {
      let x = -18 + k * 0.53 + rand() * 0.18,
        z = -1.05 + j * 0.28;
      put(cyl, "#c8a24e", x, 0.46, z, 0.037, 0.77, 0.037);
      put(
        ball,
        "#edc95f",
        x,
        0.91,
        z,
        0.105,
        0.29,
        0.11,
        0,
        rand() * 0.4,
        0.14,
      );
    }
  }
  label = "Farm tractor";
  const tx = -7.6,
    tz = 4.2;
  cub("#688c52", tx, 0.73, tz, 1.05, 0.5, 2.15);
  cub("#719759", tx, 1.11, tz + 0.55, 0.93, 0.5, 1.16);
  cub("#455348", tx, 1.1, tz + 1.16, 0.74, 0.38, 0.09);
  for (let k = 0; k < 5; k++)
    cub("#bdc2a7", tx - 0.26 + k * 0.13, 1.1, tz + 1.22, 0.045, 0.28, 0.035);
  for (let d of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      let r = j ? 0.37 : 0.59;
      put(
        cyl,
        "#454839",
        tx + d * 0.62,
        r,
        tz + (j ? 0.72 : -0.62),
        r,
        0.32,
        r,
        0,
        0,
        1.571,
      );
      put(
        cyl,
        "#d3ae60",
        tx + d * 0.8,
        r,
        tz + (j ? 0.72 : -0.62),
        r * 0.52,
        0.035,
        r * 0.52,
        0,
        0,
        1.571,
      );
    }
    cub("#69845a", tx + d * 0.63, 1.12, tz - 0.64, 0.41, 0.13, 1.07);
    cub("#5b6654", tx + d * 0.45, 1.72, tz - 0.74, 0.075, 1.22, 0.075);
  }
  cub("#a2ab7a", tx, 2.36, tz - 0.51, 1.35, 0.16, 1.26);
  cub("#5c4e3e", tx, 1.25, tz - 0.65, 0.65, 0.43, 0.32);
  put(cyl, "#5d6250", tx + 0.33, 1.73, tz + 0.76, 0.074, 0.81, 0.074);
  label = "Apple orchard";
  for (let j = 0; j < 3; j++) {
    let x = 13 + j * 2.8,
      z = -4 + (j % 2) * 2;
    tree(x, z, 0.76);
    for (let k = 0; k < 14; k++) {
      let a = k * 2.4;
      put(
        ball,
        "#c96043",
        x + Math.cos(a) * 1.12,
        2.3 + Math.sin(k * 1.6) * 0.61,
        z + Math.sin(a) * 1.12,
        0.15,
        0.16,
        0.15,
      );
    }
  }
  if (design === "blossom") {
    label = "Blossom arbor";
    for (const x of [-5.9, -3.5]) cub("#926242", x, 1.5, 8.5, 0.19, 3, 0.19);
    cub("#975d47", -4.7, 3, 8.5, 3.2, 0.2, 0.4);
    for (let i = 0; i < 18; i++) {
      const x = -6.2 + i * 0.18;
      put(
        ball,
        greens[i % 4],
        x,
        3.15 + Math.sin(i) * 0.12,
        8.5,
        0.27,
        0.23,
        0.32,
      );
    }
  } else if (design === "autumn") {
    label = "Harvest pumpkins";
    for (let i = 0; i < 9; i++) {
      const x = -10.5 + (i % 3) * 0.68,
        z = 2.1 + Math.floor(i / 3) * 0.64;
      put(bushGeo, "#d88834", x, 0.3, z, 0.4, 0.32, 0.38);
      put(cyl, "#647342", x, 0.65, z, 0.055, 0.14, 0.055);
    }
  }
  const mat = new T.MeshStandardMaterial({
    roughness: 0.96,
    flatShading: true,
  });
  for (const [g, entries] of groups) {
    const mesh = new T.InstancedMesh(g, mat, entries.length);
    entries.forEach((v, i) => {
      mesh.setMatrixAt(i, v.m);
      mesh.setColorAt(i, v.c);
    });
    mesh.userData.labels = entries.map((v) => v.label);
    mesh.castShadow = g !== ball;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  return { root, sails };
}
