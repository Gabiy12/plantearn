import fs from "node:fs";
import zlib from "node:zlib";
import * as T from "three";
import { makeWorld } from "../src/world.ts";
const W = 1800,
  H = 1170,
  L = 1500,
  zoom = 38,
  target = new T.Vector3(-0.8, 0, 0.2),
  cam = new T.OrthographicCamera(
    -W / (zoom * 2),
    W / (zoom * 2),
    H / (zoom * 2),
    -H / (zoom * 2),
    0.01,
    180,
  );
cam.position.set(16, 25, 32);
cam.lookAt(target);
cam.updateMatrixWorld();
const light = new T.Vector3(-17, 29, 13).normalize(),
  sun = new T.OrthographicCamera(-38, 38, 38, -38, 0.01, 160);
sun.position.copy(light).multiplyScalar(65);
sun.lookAt(0, 0, 0);
sun.updateMatrixWorld();
const matrix = (c) =>
  new T.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
const view = matrix(cam),
  shadow = matrix(sun),
  zbuf = new Float32Array(W * H).fill(Infinity),
  depth = new Float32Array(L * L).fill(Infinity),
  pix = Buffer.alloc(W * H * 3, 170);
const design = process.argv[2] || "spring";
if (!["spring", "blossom", "autumn"].includes(design))
  throw Error("Unknown design");
const world = makeWorld(design).root;
world.updateMatrixWorld(true);
const triangles = [];
world.traverse((obj) => {
  if (!obj.isMesh) return;
  const g = obj.geometry,
    positions = g.attributes.position,
    ind = g.index,
    mat = new T.Matrix4(),
    base = new T.Color();
  for (let n = 0; n < (obj.isInstancedMesh ? obj.count : 1); n++) {
    if (obj.isInstancedMesh) {
      obj.getMatrixAt(n, mat);
      mat.premultiply(obj.matrixWorld);
      obj.getColorAt(n, base);
    } else {
      mat.copy(obj.matrixWorld);
      base.copy(obj.material.color);
    }
    const vs = [],
      ws = [];
    for (let k = 0; k < positions.count; k++) {
      const v = new T.Vector3()
        .fromBufferAttribute(positions, k)
        .applyMatrix4(mat);
      ws.push(v);
      const p = v.clone().applyMatrix4(view),
        s = v.clone().applyMatrix4(shadow);
      vs.push([
        ((p.x + 1) * W) / 2,
        ((1 - p.y) * H) / 2,
        p.z,
        ((s.x + 1) * L) / 2,
        ((1 - s.y) * L) / 2,
        s.z,
      ]);
    }
    for (let j = 0; j < (ind?.count ?? positions.count); j += 3) {
      const i = ind
        ? [ind.getX(j), ind.getX(j + 1), ind.getX(j + 2)]
        : [j, j + 1, j + 2];
      const [a, b, c] = i.map((k) => vs[k]);
      if (
        Math.max(a[0], b[0], c[0]) < -200 ||
        Math.min(a[0], b[0], c[0]) > W + 200 ||
        Math.max(a[1], b[1], c[1]) < -200 ||
        Math.min(a[1], b[1], c[1]) > H + 200
      )
        continue;
      const normal = ws[i[1]]
          .clone()
          .sub(ws[i[0]])
          .cross(ws[i[2]].clone().sub(ws[i[0]]))
          .normalize(),
        lit = Math.max(0, normal.dot(light)),
        shade = 0.77 + Math.max(0, normal.y) * 0.14;
      const color = (f) => {
        let col = base.clone().multiplyScalar(f).convertLinearToSRGB();
        return [col.r, col.g, col.b].map((v) => Math.min(255, v * 255));
      };
      triangles.push([
        a,
        b,
        c,
        color(shade + lit * 0.37),
        color(shade * 0.78),
        obj.castShadow,
      ]);
    }
  }
});
function raster(tri, sh) {
  const [a, b, c, bright, dark] = tri,
    t = sh ? 3 : 0,
    w = sh ? L : W,
    h = sh ? L : H,
    buf = sh ? depth : zbuf;
  const ax = a[t],
    ay = a[t + 1],
    bx = b[t],
    by = b[t + 1],
    cx = c[t],
    cy = c[t + 1],
    det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
  if (Math.abs(det) < 0.0001 || (!sh && det >= 0)) return;
  for (
    let y = Math.max(0, Math.floor(Math.min(ay, by, cy)));
    y <= Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)));
    y++
  ) {
    for (
      let x = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
      x <= Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx)));
      x++
    ) {
      const u = ((by - cy) * (x + 0.5 - cx) + (cx - bx) * (y + 0.5 - cy)) / det,
        v = ((cy - ay) * (x + 0.5 - cx) + (ax - cx) * (y + 0.5 - cy)) / det,
        q = 1 - u - v;
      if (u < 0 || v < 0 || q < 0) continue;
      const z = u * a[t + 2] + v * b[t + 2] + q * c[t + 2],
        idx = y * w + x;
      if (z >= buf[idx]) continue;
      buf[idx] = z;
      if (!sh) {
        const sx = Math.floor(u * a[3] + v * b[3] + q * c[3]),
          sy = Math.floor(u * a[4] + v * b[4] + q * c[4]),
          d = u * a[5] + v * b[5] + q * c[5];
        let strength = 0;
        for (const off of [-L - 1, -L + 1, L - 1, L + 1])
          if (depth[sy * L + sx + off] < d - 0.0008) strength += 0.25;
        for (let k = 0; k < 3; k++)
          pix[idx * 3 + k] = bright[k] * (1 - strength) + dark[k] * strength;
      }
    }
  }
}
triangles.forEach((t) => {
  if (t[5]) raster(t, true);
});
triangles.forEach((t) => raster(t, false));
const crc = (data) => {
  let c = -1;
  for (const v of data) {
    c ^= v;
    for (let j = 0; j < 8; j++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ -1) >>> 0;
};
function chunk(type, data) {
  const b = Buffer.alloc(data.length + 12);
  b.writeUInt32BE(data.length);
  b.write(type, 4);
  data.copy(b, 8);
  b.writeUInt32BE(crc(b.subarray(4, -4)), b.length - 4);
  return b;
}
const head = Buffer.alloc(13);
head.writeUInt32BE(W);
head.writeUInt32BE(H, 4);
head[8] = 8;
head[9] = 2;
const rows = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++)
  pix.copy(rows, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
fs.writeFileSync(
  design === "spring"
    ? "public/meadow.png"
    : "public/meadow-" + design + ".png",
  Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("IDAT", zlib.deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]),
);
