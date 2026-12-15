import { plotPosition } from "../functions/game.js";
export const reservedPlots = (owned: number) =>
  Array.from({ length: Math.max(0, 20 - owned) }, (_, offset) => owned + offset);
export const plotPos = (i: number): [number, number] => [
  plotPosition(i).x,
  plotPosition(i).z,
];
export const groundTargets: {
  name: string;
  x: number;
  z: number;
  r: number;
}[] = [
  { name: "Storage barn", x: -8, z: -3, r: 3.6 },
  { name: "Plant Store", x: 6, z: -7, r: 3.6 },
  { name: "Water well", x: 5, z: 0.3, r: 1.6 },
  { name: "Farmhouse", x: -17, z: -10, r: 3.2 },
  { name: "Windmill", x: -3, z: -11, r: 2 },
  { name: "Lily pond", x: 11, z: 5, r: 4 },
];
