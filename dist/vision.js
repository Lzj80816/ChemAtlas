// Local, approximate contour search. No graph or stereochemistry is inferred.
globalThis.AtlasVision=(()=>{
  const N=80, size=N*N;
  function ink(input){
    if(!input.width||!input.height)return [];
    const canvas=document.createElement('canvas'),s=Math.min(1,600/Math.max(input.width,input.height));
    const w=canvas.width=Math.round(input.width*s),h=canvas.height=Math.round(input.height*s);
    if(w<6||h<6)return [];
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.drawImage(input,0,0,w,h);
    const pixels=ctx.getImageData(0,0,w,h).data,gray=new Uint8Array(w*h),hist=new Uint32Array(256);
    for(let i=0;i<gray.length;i++){
      const j=4*i;
      gray[i]=(pixels[j]*3+pixels[j+1]*5+pixels[j+2]*2)/10;
      hist[gray[i]]++;
    }
    let mid=0,left=gray.length/2;
    while(mid<255&&(left-=hist[mid])>0)mid++;
    const invert=mid<100,back=invert?255-mid:mid;
    let low=0;
    for(let n=Math.max(10,w*h*.001);low<255&&(n-=hist[invert?255-low:low])>0;low++);
    if(back-low<40)return [];
    const mask=new Uint8Array(w*h),threshold=back-(back-low)*.47;
    for(let i=0;i<gray.length;i++)mask[i]=(invert?255-gray[i]:gray[i])<threshold;
    const coords=[];let pieces=0;
    // Drop isolated specks outside the drawing before normalizing the box.
    const min=Math.max(3,Math.floor(w*h/16000));
    for(let i=0;i<mask.length;i++)if(mask[i]){
      const stack=[i];mask[i]=0;
      for(let j=0;j<stack.length;j++){
        const k=stack[j],x=k%w;
        for(let y=k-w;y<=k+w;y+=w)
          for(let t=y-(x>0);t<=y+(x<w-1);t++)if(mask[t]){mask[t]=0;stack.push(t);}
      }
      if(stack.length>=min){
        pieces++;
        for(const k of stack)coords.push(k%w,Math.floor(k/w));
      }
    }
    if(coords.length<56||coords.length>0.85*w*h)return [];
    if(pieces>7){
      let x0=w,x1=0,y0=h,y1=0;
      for(let i=0;i<coords.length;i+=2){
        x0=Math.min(x0,coords[i]);x1=Math.max(x1,coords[i]);
        y0=Math.min(y0,coords[i+1]);y1=Math.max(y1,coords[i+1]);
      }
      if(Math.max(x1-x0,y1-y0)>9*Math.min(x1-x0,y1-y0))return [];
    }
    return coords;
  }
  function shape(points,degrees){
    const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
    const transformed=new Float32Array(points.length);
    for(let i=0;i<points.length;i+=2){
      const u=points[i],v=points[i+1],x=c*u-s*v,y=s*u+c*v;
      x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
      transformed[i]=x;transformed[i+1]=y;
    }
    const scale=(N-8)/Math.max(x1-x0,y1-y0,1),mx=(x1+x0)/2,my=(y1+y0)/2;
    const map=new Uint8Array(size);
    for(let i=0;i<transformed.length;i+=2){
      const x=Math.floor(N/2+(transformed[i]-mx)*scale+.0001),y=Math.floor(N/2+(transformed[i+1]-my)*scale+.0001);
      map[y*N+x]=1;
    }
    return map;
  }
  function blur(mask){
    // Separable binomial kernel. Templates need only their sparse support.
    const tmp=new Uint16Array(size),out=new Uint16Array(size);
    for(let i=2;i<size-2;i++)tmp[i]=mask[i-2]+4*mask[i-1]+6*mask[i]+4*mask[i+1]+mask[i+2];
    for(let i=N*2;i<size-N*2;i++)out[i]=tmp[i-N*2]+4*tmp[i-N]+6*tmp[i]+4*tmp[i+N]+tmp[i+N*2];
    return out;
  }
  function dot(indices,field){
    let sum=0;
    for(let i=0;i<indices.length;i++)sum+=field[indices[i]];
    return sum;
  }
  function encode(canvas){
    const points=ink(canvas);
    if(!points.length)return null;
    const bytes=new Uint8Array(size/8);
    shape(points,0).forEach((value,i)=>bytes[i>>3]|=value<<(i&7));
    return btoa(String.fromCharCode(...bytes));
  }
  let templates;
  function decode([id,code]){
    const bytes=atob(code.replace(/!(\d+)\./g,(_,n)=>'A'.repeat(+n))),mask=new Uint8Array(size),indices=[];
    for(let i=0;i<size;i++)if(bytes.charCodeAt(i>>3)&(1<<(i&7))){mask[i]=1;indices.push(i);}
    return {id,indices:new Uint16Array(indices),norm:Math.sqrt(dot(indices,blur(mask)))};
  }
  async function rank(canvas){
    const points=ink(canvas);
    if(!points.length)return [];
    if(!globalThis.ATLAS_VISION_INDEX)throw Error('结构图索引未加载');
    templates??=ATLAS_VISION_INDEX.map(decode);
    const best=new Map();
    function scan(angle,targets){
      const mask=shape(points,angle),field=blur(mask);
      let sum=0;
      for(let i=0;i<size;i++)sum+=field[i]*mask[i];
      const norm=Math.sqrt(sum);
      for(const row of targets){
        const score=dot(row.indices,field)/(row.norm*norm);
        if(score>(best.get(row.id)?.score||.48))best.set(row.id,{id:row.id,score:Math.min(score,1),angle,row});
      }
    }
    for(let a=0;a<360;a+=6){
      scan(a,templates);
      if(a%90===84)await new Promise(r=>setTimeout(r,0));
    }
    const ordered=()=>[...best.values()].sort((a,b)=>b.score-a.score);
    for(const {angle,row} of ordered().slice(0,14))for(const d of [-3,-2,-1,1,2,3])scan(angle+d,[row]);
    const list=ordered();
    if(!list.length||list[0].score<.77)return [];
    return list.filter(r=>r.score>=Math.max(.54,list[0].score-.25)).slice(0,8).map(({id,score})=>({id,score}));
  }
  return {rank,encode};
})();
