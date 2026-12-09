// src/lib/people.ts personPixels와 같은 계산(아이콘 만들기용, render.cjs가 씀)
const D=require('../people/people.json');
function dec(r){if(!r)return null;const o=new Uint8Array(D.size*D.size);let p=0;for(let i=0;i<r.length;i+=2){o.fill(r[i],p,p+r[i+1]);p+=r[i+1];}return o;}
const hex=h=>{const n=parseInt(h.slice(1),16);return[(n>>16)&255,(n>>8)&255,n&255]};
module.exports=function(spec){const pose=D.poses[spec.pose]||D.poses.stand;const codes=dec(pose.base).slice();const n=D.size;const[dy,dx]=pose.head;const flip=!!pose.flip;
for(const cat of D.order){const id=cat==='hair'?spec.hair:undefined;const L=id?dec(D.parts[cat]?.[id]?.rle??null):null;if(!L)continue;for(let y=0;y<n;y++){const ty=flip?dy-y:y+dy;if(ty<0||ty>=n)continue;for(let x=0;x<n;x++){const v=L[y*n+x],tx=x+dx;if(v&&tx>=0&&tx<n)codes[ty*n+tx]=v;}}}
const f=dec(pose.front);if(f)for(let i=0;i<f.length;i++)if(f[i])codes[i]=f[i];
const skin=D.skin[spec.skin]?spec.skin:Object.keys(D.skin)[0];const hc=spec.hairColor||D.parts.hair[spec.hair]?.default_color||'black';
const lut=new Map();lut.set(D.codes.outline,hex(D.outline));D.codes.skin.forEach((c,k)=>lut.set(c,hex(D.skin[skin].ramp[k])));D.codes.hair.forEach((c,k)=>lut.set(c,hex(D.hair_colors[hc].ramp[k])));for(const[c,h]of Object.entries(D.fixed))lut.set(+c,hex(h));
const px=new Array(n*n*4).fill(0);let x0=n,x1=0,y0=n,y1=0;for(let i=0;i<codes.length;i++){const c=codes[i]&&lut.get(codes[i]);if(!c)continue;px[i*4]=c[0];px[i*4+1]=c[1];px[i*4+2]=c[2];px[i*4+3]=255;const x=i%n,y=(i/n)|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
return{px,n,bbox:[x0,y0,x1,y1]};};
