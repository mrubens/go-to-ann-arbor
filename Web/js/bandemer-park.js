import { parkModel } from './park-model.js';
import { bandemer } from './disc-golf-courses.js';
import { buildDiscCourse } from './disc-golf-model.js';
import { dirtJumps } from './bandemer-jumps.js';
import { rowing } from './bandemer-rowing.js';

export function bandemerPark(group, colliders) {
  buildDiscCourse(group,colliders,bandemer);
  const south = parkModel(group,colliders,'Bandemer Park south',512);
  const jumps = dirtJumps(south);
  rowing(south);
  return jumps;
}
