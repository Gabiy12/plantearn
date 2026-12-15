export function designImage(id: string) {
  return id === "autumn" || id === "blossom"
    ? "/meadow-" + id + ".png"
    : "/meadow.png";
}
