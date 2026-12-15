// Key dimensions. See refs/MEASUREMENTS.md for where each number comes from.
import { THREE, V, D2R } from './core.js';

export const WB = 1.458;                 // wheelbase (BMW 2025 tech data)
export const RF = 0.297;                 // 120/70 ZR17: 300 mm nominal, 297 mm loaded (measured on P90572599)
export const RR = 0.320;                 // 200/55 ZR17: 326 mm nominal, 320 mm loaded (measured)
export const RAKE = (90 - 66.3) * D2R;   // steering head angle 66.3 deg
export const TRAIL = 0.1008;             // 100.8 mm
export const OFS = RF * Math.sin(RAKE) - TRAIL * Math.cos(RAKE);   // fork offset, ~28 mm
export const DIR = V(-Math.sin(RAKE), Math.cos(RAKE), 0);          // up the fork
export const BACK = V(-Math.cos(RAKE), -Math.sin(RAKE), 0);        // fork axis -> steering axis
export const FA = V(WB, RF, 0);                                    // front axle
export const RA = V(0, RR, 0);                                     // rear axle
export const forkPt = (L) => FA.clone().addScaledVector(DIR, L);
export const steerPt = (L) => forkPt(L).addScaledVector(BACK, OFS);
export const S0 = steerPt(0.6);                                    // steering pivot for the turn animation
export const PIV = V(0.615, 0.43);                                 // swingarm pivot (traced)
export const FORK_Z = 0.105;                                       // fork leg half-spacing
export const DISC_F = 0.160, DISC_R = 0.110;                       // 320 mm and 220 mm discs
export const RIM_F = 0.0445, RIM_R = 0.0762;                       // 3.50 in and 6.00 in rim half-widths
export const CAL_T = 153 * D2R;                                    // front caliper clock angle

// fork-leg frame: a group placed at the front axle and tilted to the rake
export function forkFrame() { const g = new THREE.Group(); g.position.copy(FA); g.rotation.z = RAKE; return g; }
