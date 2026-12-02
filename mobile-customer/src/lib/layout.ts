export function gridCardWidth(containerWidth:number,columns:number,gap=12) {
 return Math.max(1,Math.floor((containerWidth-gap*(columns-1))/columns));
}
