// Newest first, horizontal motion in integer pixels. The camera cuts at 40.
import {historyWindow,resolveShadow,cutError} from './gametricks.mjs';

const frames=[{samples:[0,1]},{samples:[1,0]}];
const mask=mode=>resolveShadow(frames.slice(0,historyWindow(40,2,mode)),2,false,false).values;
const reset=mask('reset'),kept=mask('keep'),error=cutError(kept,reset);
if(reset[0]!==0 || reset[1]!==1 || error.changed!==2 || error.mae!==.5)
  throw new Error('History mismatch');
console.log('2 affected pixels, mean residual 0.5');
