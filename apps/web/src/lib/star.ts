// The ten corners of the flag's five-pointed star, top point first.
const INNER_RADIUS = 0.382;

export function starCorners(centerX: number, centerY: number, radius: number): [number, number][] {
  return Array.from({ length: 10 }, (_, index) => {
    const distance = index % 2 ? radius * INNER_RADIUS : radius;
    const angle = -Math.PI / 2 + (index * Math.PI) / 5;

    return [centerX + distance * Math.cos(angle), centerY + distance * Math.sin(angle)];
  });
}
