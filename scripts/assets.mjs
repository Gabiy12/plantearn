import { fieldCrop } from "./field-crops.mjs";
import fs from "node:fs";
import meshopt from "meshoptimizer";
await meshopt.MeshoptEncoder.ready;
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
fs.mkdirSync("public/models", { recursive: true });
for (const type of [
  "starter",
  "clover",
  "mint",
  "carrots",
  "berries",
  "sunflower",
  "crystal",
])
  for (let stage = 0; stage < 4; stage++) {
    const parts = [],
      pos = new T.Vector3(),
      rot = new T.Euler(),
      q = new T.Quaternion(),
      scale = new T.Vector3(),
      m = new T.Matrix4();
    function leaf(c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
      const g = new T.IcosahedronGeometry(1, 0);
      pos.set(x, y, z);
      q.setFromEuler(rot.set(rx, ry, rz));
      m.compose(pos, q, scale.set(w, h, d));
      g.applyMatrix4(m);
      g.deleteAttribute("uv");
      const col = new T.Color(c);
      const colors = [];
      for (let i = 0; i < g.attributes.position.count; i++)
        colors.push(col.r, col.g, col.b);
      g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      parts.push(g);
    }
    if (stage === 0) leaf("#bda06d", 0, 0.075, 0, 0.12, 0.085, 0.1);
    else if (type === "mint" || type === "clover" || type === "starter") {
      const s = [0, 0.38, 0.69, 1][stage];
      if (type === "clover") {
        for (let j = 0; j < stage; j++) {
          const a = j * 2.4,
            x = Math.sin(a) * 0.19 * s,
            z = Math.cos(a) * 0.19 * s,
            h = (0.45 + j * 0.065) * s;
          leaf("#67973e", x, h / 2, z, 0.025 * s, h / 2, 0.025 * s);
          for (let n = 0; n < 3; n++) {
            const b = (n * Math.PI * 2) / 3 + a;
            leaf(
              ["#86b64f", "#6ca544", "#93bd57"][n],
              x + Math.sin(b) * 0.11 * s,
              h,
              z + Math.cos(b) * 0.11 * s,
              0.115 * s,
              0.068 * s,
              0.16 * s,
              -0.28,
              b,
            );
          }
        }
      } else {
        const mint = type === "mint",
          h = (mint ? 0.88 : 0.55) * s;
        leaf(
          mint ? "#578f55" : "#7caa3f",
          0,
          h / 2,
          0,
          0.035 * s,
          h / 2,
          0.035 * s,
        );
        for (let n = 0; n < (mint ? stage : 1); n++)
          for (const side of [-1, 1]) {
            const a = n * 1.3 + (side === 1 ? 0 : Math.PI),
              r = (0.19 - n * 0.028) * s;
            leaf(
              mint
                ? ["#409e70", "#63b97e", "#8ac891"][n]
                : side === 1
                  ? "#9bd343"
                  : "#7cb63c",
              Math.cos(a) * r,
              h * (mint ? 0.35 + n * 0.27 : 0.91),
              Math.sin(a) * r,
              0.27 * s,
              0.082 * s,
              0.14 * s,
              0,
              -a,
              0.35,
            );
          }
      }
    } else fieldCrop(type, stage, parts);
    const geom = mergeGeometries(parts),
      chunks = [],
      views = [],
      accessors = [];
    for (const key of ["position", "normal", "color"]) {
      const attr = geom.attributes[key];
      const buf = Buffer.from(attr.array.buffer);
      views.push({
        buffer: 0,
        byteOffset: chunks.reduce((n, b) => n + b.length, 0),
        byteLength: buf.length,
        target: 34962,
      });
      chunks.push(buf);
      const a = {
        bufferView: views.length - 1,
        componentType: 5126,
        count: attr.count,
        type: "VEC3",
      };
      if (key === "position") {
        geom.computeBoundingBox();
        a.min = geom.boundingBox.min.toArray();
        a.max = geom.boundingBox.max.toArray();
      }
      accessors.push(a);
    }
    const compressed = [],
      extension = "EXT_meshopt_compression";
    let offset = 0;
    views.forEach((v, i) => {
      const data = meshopt.MeshoptEncoder.encodeGltfBuffer(
        chunks[i],
        accessors[i].count,
        12,
        "ATTRIBUTES",
      );
      v.buffer = 1;
      v.extensions = {
        [extension]: {
          buffer: 0,
          byteOffset: offset,
          byteLength: data.length,
          byteStride: 12,
          count: accessors[i].count,
          mode: "ATTRIBUTES",
        },
      };
      const padded = Buffer.alloc(Math.ceil(data.length / 4) * 4);
      padded.set(data);
      compressed.push(padded);
      offset += padded.length;
    });
    const binary = Buffer.concat(compressed),
      json = {
        asset: { version: "2.0", generator: "PlantEarn" },
        scene: 0,
        scenes: [{ nodes: [0] }],
        nodes: [{ mesh: 0 }],
        meshes: [
          {
            primitives: [
              {
                attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 },
                material: 0,
              },
            ],
          },
        ],
        materials: [
          { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1 } },
        ],
        extensionsUsed: [extension],
        extensionsRequired: [extension],
        buffers: [
          { byteLength: binary.length },
          {
            byteLength: chunks.reduce((n, b) => n + b.length, 0),
            extensions: { [extension]: { fallback: true } },
          },
        ],
        bufferViews: views,
        accessors,
      };
    const raw = Buffer.from(JSON.stringify(json)),
      j = Buffer.alloc(Math.ceil(raw.length / 4) * 4, 32);
    raw.copy(j);
    const head = Buffer.alloc(20),
      bh = Buffer.alloc(8);
    head.write("glTF");
    head.writeUInt32LE(2, 4);
    head.writeUInt32LE(28 + j.length + binary.length, 8);
    head.writeUInt32LE(j.length, 12);
    head.write("JSON", 16);
    bh.writeUInt32LE(binary.length);
    bh.write("BIN\0", 4);
    fs.writeFileSync(
      "public/models/" + type + "-" + stage + ".glb",
      Buffer.concat([head, j, bh, binary]),
    );
  }
if (!process.argv.includes("--plants-only"))
  for (const [name, hz] of [
    ["water", 780],
    ["harvest", 640],
    ["plant", 340],
    ["wind", 140],
  ]) {
    const len = name === "wind" ? 44100 : 5500,
      b = Buffer.alloc(44 + len * 2);
    b.write("RIFF");
    b.writeUInt32LE(36 + len * 2, 4);
    b.write("WAVEfmt ", 8);
    b.writeUInt32LE(16, 16);
    b.writeUInt16LE(1, 20);
    b.writeUInt16LE(1, 22);
    b.writeUInt32LE(22050, 24);
    b.writeUInt32LE(44100, 28);
    b.writeUInt16LE(2, 32);
    b.writeUInt16LE(16, 34);
    b.write("data", 36);
    b.writeUInt32LE(len * 2, 40);
    let n = 0;
    for (let i = 0; i < len; i++) {
      const t = i / 22050;
      n = n * 0.97 + (Math.random() - 0.5) * 0.03;
      b.writeInt16LE(
        Math.round(
          name === "wind"
            ? n * 3500
            : Math.sin(t * hz * 6.28 * (1 + t)) * Math.exp(-t * 16) * 6700,
        ),
        44 + i * 2,
      );
    }
    fs.writeFileSync("public/" + name + ".wav", b);
  }
