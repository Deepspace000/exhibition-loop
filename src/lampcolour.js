// The colour of the street lamps. There is no public list of lamps by suburb, so this follows what is known by road type and age: the streets are changing from mercury lamps (greenish white)
// and the main roads from sodium lamps (orange) to white LED lamps of 4000 K, due to be finished by 2030; newly built areas already have LED. Which older street still has its old lamps is an estimate.
export const LED = [0.95, 0.96, 1], SODIUM = [1, 0.53, 0.14], MERCURY = [0.72, 1, 0.86];
const NEW = [[-1100, 560, 700, 1900], [700, 2300, -1700, 250], [-300, 700, -2100, -700], [-2500, -1500, -250, 900], [-1500, 300, 1500, 3400], [2300, 5300, -2300, -1600]];      // the centre, Newstead and Teneriffe, Bowen Hills, Kelvin Grove, South Brisbane, Hamilton: [x0, x1, z0, z1]
const MAIN = /^(primary|secondary|trunk|motorway|busway)/;
export function lampColour(x, z, k = '') {
  if (NEW.some(q => x > q[0] && x < q[1] && z > q[2] && z < q[3])) return LED;
  const h = Math.abs(Math.sin(Math.round(x / 420) * 12.9898 + Math.round(z / 420) * 78.233) * 43758.5453) % 1;      // whole groups of streets were changed together
  return MAIN.test(k) ? h < 0.55 ? SODIUM : LED : h < 0.22 ? MERCURY : LED;
}
