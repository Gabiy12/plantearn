export const plantStyles = [
  "starter",
  "clover",
  "carrots",
  "berries",
  "sunflower",
  "crystal",
  "mint",
] as const;
type Art = { artStyle?: string; image?: string; models?: string[] };
// Leave a strip of visible soil between mature plants in each direction.
export const cropPositions = [
  [-0.61, -0.59],
  [0.59, -0.56],
  [-0.57, 0.59],
  [0.62, 0.62],
] as const;
export function plantStyle(id: string, item?: Art) {
  return (
    plantStyles.find((style) => style === item?.artStyle) ??
    plantStyles.find((style) => style === id) ??
    "starter"
  );
}
export function plantIcon(id: string, item?: Art) {
  return item?.image || "/plants/" + plantStyle(id, item) + ".png";
}
export function modelUrl(id: string, stage: number, item?: Art) {
  return (
    item?.models?.[stage] ||
    "/models/" + plantStyle(id, item) + "-" + stage + ".glb"
  );
}
