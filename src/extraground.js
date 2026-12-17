// Ground to walk and ride on that lies outside the built suburbs' own ground: Mount Coot-tha, Bardon, the Port of Brisbane (Fisherman Islands), and the
// part of Astra's West End that stands on the plain map. Gives the height there, or null where there is none.
import { inMap } from './world.js';
import { landAt } from './region.js';
export const extraGround = APP => (x, z) => { const h = APP.coottha?.at(x, z) ?? APP.bardon?.at(x, z) ?? APP.nudgee?.at(x, z) ?? APP.port?.at(x, z) ?? APP.stradbroke?.at(x, z) ?? null; if (h !== null) return h; return APP.world?.S?.modelled?.(x, z) && !inMap(x, z) ? landAt(x, z) : null; };
