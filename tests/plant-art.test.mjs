import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { catalog } from "../functions/game.js";

test("every built-in crop ships distinct transparent artwork and four GLB stages", () => {
  const icons = new Set(),
    plants = new Set();
  for (const [id, item] of Object.entries(catalog)) {
    if (item.kind !== "plant") continue;
    const style = item.artStyle ?? id;
    const image = readFileSync(
      new URL("../public/plants/" + style + ".png", import.meta.url),
    );
    assert.equal(image.toString("ascii", 1, 4), "PNG");
    assert.equal(image[25], 6);
    icons.add(createHash("sha256").update(image).digest("hex"));
    for (let stage = 0; stage < 4; stage++) {
      const data = readFileSync(
        new URL(
          "../public/models/" + style + "-" + stage + ".glb",
          import.meta.url,
        ),
      );
      assert.equal(data.toString("ascii", 0, 4), "glTF");
      if (stage === 3)
        plants.add(createHash("sha256").update(data).digest("hex"));
    }
  }
  const total = new Set(Object.entries(catalog).filter(([,item]) => item.kind==="plant").map(([id,item])=>item.artStyle??id)).size;
  assert.equal(icons.size, total);
  assert.equal(plants.size, total);
});
