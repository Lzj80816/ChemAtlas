'use strict';
{
 const k=location.pathname.split('/').pop().replace(/\.html$/,'');
 if(Object.hasOwn(STRUCTURES,k)){
  const [w,h,paths]=STRUCTURES[k][0];
  document.querySelector('#structure').innerHTML='<svg width="100%" height="280" viewBox="-4 -4 '+(w+8)+' '+(h+8)+'">'+paths+'</svg>';
 }
}
