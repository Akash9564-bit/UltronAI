// Port of grid_to_px and Mapping.to_global from Freefall (MIT, see LICENSE).
// We map suggestions onto the preview, never dispatch a click from them.
export function guidePixel(value,size){
 const v=Math.max(0,Math.min(999,value))
 return Math.max(0,Math.min(size-1,Math.floor(v/1000*size)))
}
export function guidePosition(value,size,origin,span){
 return origin+(guidePixel(value,size)+0.5)*span/size
}
