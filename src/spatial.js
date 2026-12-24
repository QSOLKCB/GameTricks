// Camera-space +Z points into the scene. Angles exposed to the UI are in degrees.
(() => {
  'use strict';
  const radians = angle => angle * Math.PI / 180;
  const focal = fov => 600 / Math.tan(radians(fov) / 2);
  const project = ([x,y,z], f) => [600 + f*x/z, 350 - f*y/z];

  // Homogeneous scaling about the eye changes depth, preserving the projection.
  function viewPoint(vertex, scale, aim) {
    return [(vertex[0] + (aim ? 0 : .132)) * scale,
      (vertex[1] - (aim ? .111 : .153)) * scale, vertex[2] * scale];
  }

  // Full-height shutters at z=5. Both ends of a box can project to the
  // outermost x coordinate. Keep partial coverage and two pixels of margin.
  function shutterEdges(camera, opening) {
    const mid = 600 - camera * 140;
    return [mid - opening * 7, mid + opening * 7];
  }
  function classifyBox(box, camera, edges) {
    const left = box.x-box.w/2-camera, right = left+box.w;
    const lo = 600+700*Math.min(left/box.z,left/(box.z+box.d));
    const hi = 600+700*Math.max(right/box.z,right/(box.z+box.d));
    if (hi < -2 || lo > 1202) return 'outside';
    if (box.z>5 && (hi < edges[0]-2 || lo > edges[1]+2)) return 'hidden';
    return 'visible';
  }

  // Exit from a unit window at z=0 into a box extending to z=depth.
  // Face indices: back, left, right, ceiling, floor. Image Y points down.
  function roomHit(u,v,dx,dy,depth,hit={}) {
    const tx = dx===0 ? Infinity : ((dx>0 ? 1 : 0)-u)/dx;
    const ty = dy===0 ? Infinity : ((dy>0 ? 1 : 0)-v)/dy;
    const z = Math.max(0,Math.min(depth,tx,ty));
    hit.face = z===depth ? 0 : z===tx ? (dx>0 ? 2 : 1) : (dy>0 ? 4 : 3);
    hit.u = hit.face===1 ? z/depth : hit.face===2 ? 1-z/depth : u+dx*z;
    hit.v = hit.face===3 ? z/depth : hit.face===4 ? 1-z/depth : v+dy*z;
    hit.z = z;
    return hit;
  }

  function atlasView(angle, count) {
    const index = Math.round(angle*count/(2*Math.PI));
    return ((index%count)+count)%count;
  }
  Object.assign(GameTricks,{ radians, focal, project, viewPoint,
    shutterEdges, classifyBox, roomHit, atlasView });
})();
