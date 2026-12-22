import type { LocationId } from '../../config/locations';
import type { EnvContext, Environment } from '../Environment';
type Loader = () => Promise<new (c: EnvContext) => Environment>;
/** Each location is its own lazily loaded chunk. To add one: write the class, list it here and in config/locations.ts. */
export const ENVIRONMENTS: Record<LocationId, Loader> = {
  drive: () => import('./MidnightDrive').then((m) => m.MidnightDrive), camping: () => import('./RainyCamping').then((m) => m.RainyCamping), cabin: () => import('./MountainCabin').then((m) => m.MountainCabin),
  train: () => import('./NightTrain').then((m) => m.NightTrain), tokyo: () => import('./TokyoApartment').then((m) => m.TokyoApartment), ocean: () => import('./OceanRetreat').then((m) => m.OceanRetreat),
};
/** Compass yaw each location calls "ahead", so sun and moon land where the windows are. */
export const FORWARD: Record<LocationId, number> = { drive: 0, camping: 0, cabin: 0.95, train: 1.35, tokyo: 0, ocean: 0 };
