import * as T from "three";

// All dimensions are in plot units. Flowers lean upwards so their faces read
// from both the isometric camera and the rotating greenhouse preview.
export function fieldCrop(type, stage, parts) {
  const s = [0, 0.36, 0.72, 1][stage];
  const sphere = new T.SphereGeometry(1, 12, 8).toNonIndexed();
  function add(shape, color, x, y, z, w, h, d, rotation = new T.Euler()) {
    const g = shape.clone();
    g.applyMatrix4(
      new T.Matrix4().compose(
        new T.Vector3(x, y, z).multiplyScalar(s),
        new T.Quaternion().setFromEuler(rotation),
        new T.Vector3(w, h, d).multiplyScalar(s),
      ),
    );
    g.deleteAttribute("uv");
    const c = new T.Color(color),
      colors = [];
    for (let i = 0; i < g.attributes.position.count; i++)
      colors.push(c.r, c.g, c.b);
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    parts.push(g);
  }
  function blade(angle, y, length, width, color, lift = 0.2) {
    const dir = new T.Vector3(
      Math.cos(angle),
      lift,
      Math.sin(angle),
    ).normalize();
    const rot = new T.Euler(0, -angle, Math.atan(lift), "YXZ");
    add(
      sphere,
      color,
      dir.x * length * 0.85,
      y + dir.y * length,
      dir.z * length * 0.85,
      length,
      0.04,
      width,
      rot,
    );
  }
  if (type === "carrots") {
    const root = new T.LatheGeometry(
      [
        [0.02, -0.03],
        [0.12, 0.08],
        [0.22, 0.3],
        [0.245, 0.48],
        [0.19, 0.56],
        [0.075, 0.58],
      ].map(([x, y]) => new T.Vector2(x, y)),
      14,
    ).toNonIndexed();
    add(root, "#fa8124", 0, 0, 0, 1, 1, 1);
    for (const [angle, y] of [
      [0.1, 0.34],
      [2, 0.4],
      [4.4, 0.26],
    ])
      add(
        sphere,
        "#c75c24",
        0.21 * Math.sin(angle),
        y,
        0.21 * Math.cos(angle),
        0.065,
        0.012,
        0.02,
        new T.Euler(0, angle, 0.1),
      );
    for (let k = 0; k < 5; k++) {
      const a = k * 2.4;
      blade(a, 0.54, 0.19, 0.035, "#538a38", 1.7);
      for (let j = 0; j < 3; j++)
        add(
          sphere,
          j % 2 ? "#71aa45" : "#589940",
          Math.cos(a) * (0.07 + j * 0.045),
          0.65 + j * 0.065,
          Math.sin(a) * (0.07 + j * 0.045),
          0.1,
          0.043,
          0.045,
          new T.Euler(0, -a, 0.4),
        );
    }
  } else if (type === "berries") {
    add(sphere, "#667e39", 0, 0.26, 0, 0.055, 0.31, 0.055);
    for (let k = 0; k < 5; k++)
      blade(
        k * 2.4,
        0.32 + (k % 2) * 0.08,
        0.23,
        0.13,
        k % 2 ? "#4f933e" : "#77ac49",
        0.6,
      );
    if (stage > 1)
      for (let k = 0; k < 7; k++) {
        const a = k * 2.4,
          r = k === 6 ? 0 : 0.23,
          x = Math.cos(a) * r,
          z = Math.sin(a) * r,
          y = k === 6 ? 0.74 : 0.53 + (k % 2) * 0.04;
        add(
          sphere,
          ["#ce3042", "#e63b46", "#bd2946"][k % 3],
          x,
          y,
          z,
          0.147,
          0.157,
          0.147,
        );
        add(sphere, "#833644", x, y + 0.148, z, 0.048, 0.014, 0.048);
      }
  } else {
    const moon = type === "crystal",
      h = moon ? 1.06 : 1.23;
    add(
      sphere,
      moon ? "#488862" : "#65913e",
      0,
      h * 0.5,
      0,
      0.039,
      h * 0.52,
      0.039,
    );
    blade(0.35, 0.31, 0.25, 0.12, moon ? "#509e84" : "#619d45", 0.45);
    blade(3.35, 0.52, 0.23, 0.105, moon ? "#62ad95" : "#82ae4b", 0.55);
    if (stage === 1) return;
    // Flower local XY plane with its normal tilted toward the sky.
    const tilt = -1.04,
      count = moon ? 5 : 12,
      r = moon ? 0.17 : 0.22;
    for (let i = 0; i < count; i++) {
      const a = (i * 2 * Math.PI) / count;
      const rot = new T.Euler().setFromQuaternion(
        new T.Quaternion()
          .setFromAxisAngle(new T.Vector3(1, 0, 0), tilt)
          .multiply(
            new T.Quaternion().setFromAxisAngle(
              new T.Vector3(0, 0, 1),
              a - Math.PI / 2,
            ),
          ),
      );
      add(
        sphere,
        moon ? (i % 2 ? "#b999e6" : "#d6b7f5") : i % 2 ? "#ffd247" : "#ffb92c",
        r * Math.cos(a),
        h + r * Math.sin(a) * Math.cos(tilt),
        r * Math.sin(a) * Math.sin(tilt),
        moon ? 0.14 : 0.087,
        moon ? 0.205 : 0.176,
        0.054,
        rot,
      );
    }
    add(
      sphere,
      moon ? "#ffe5aa" : "#75442b",
      0,
      h + 0.041,
      0.026,
      moon ? 0.1 : 0.165,
      moon ? 0.095 : 0.164,
      0.07,
      new T.Euler(tilt, 0, 0),
    );
  }
}
