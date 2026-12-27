(() => {
  'use strict';
  const colors = globalThis.ATOM_COLORS = {
    H:'#f3f7ff', C:'#425779', N:'#286df5', O:'#f43843', F:'#76cf55', Cl:'#29b65a',
    Br:'#ad3c29', I:'#884bca', P:'#ff882c', S:'#f6c62c', B:'#ffadb2', Si:'#d7ad91',
    He:'#d1f6ff', Li:'#b578ef', Be:'#a9e55c', Na:'#995ae8', Mg:'#60d04c', Al:'#bdc3cf',
    K:'#8753d4', Ca:'#44cd52', Fe:'#d8703a', Cu:'#c67a43', Zn:'#8494bf', Ag:'#aab5c5',
    Au:'#f8c13b', Mn:'#b872de', Cr:'#8195b7', Se:'#f69526', As:'#b788cc'
  };
  const radii = {H:.275, C:.44, O:.405, N:.425, F:.38, Cl:.49, Br:.53, I:.58, S:.51, P:.49};
  const buffers = new WeakMap();
  function project(atoms, yaw, pitch, style) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    const points = atoms.map(([el, x, y, z]) => {
      const u = x*cy + z*sy, w = z*cy - x*sy, v = -y*cp + w*sp;
      const radius = style==='cpk' ? AtlasExtra.radii[el] : style==='stick' ? .155 : radii[el] || .465;
      l = Math.min(l,u-radius); r = Math.max(r,u+radius);
      t = Math.min(t,v-radius); b = Math.max(b,v+radius);
      return {x:u, y:v, z:w*cp+y*sp, radius, el};
    });
    return {points, width:r-l, height:b-t, cx:(l+r)/2, cy:(t+b)/2};
  }
  globalThis.drawMolecule = function(canvas, model, {yaw=.16, pitch=-.27, zoom=1, dark=false, style="ball",selected=[]}={}) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    // Supersample small displays, but keep the pixel budget bounded in full screen.
    const ratio = Math.min(3, Math.max(2, globalThis.devicePixelRatio || 1),
      Math.sqrt(3200000/(rect.width*rect.height)));
    const W = Math.max(1,Math.round(rect.width*ratio)), H = Math.max(1,Math.round(rect.height*ratio));
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!model || !model[0]?.length) { ctx.clearRect(0,0,W,H); return; }
    let buf = buffers.get(canvas);
    if (!buf || buf.img.width !== W || buf.img.height !== H) {
      buf = { img:ctx.createImageData(W,H), depth:new Float32Array(W*H) };
      buffers.set(canvas,buf);
    }
    const {img,depth} = buf, pixels = img.data;
    pixels.fill(0); depth.fill(-Infinity);
    const [atoms,bonds] = model;
    const view = project(atoms,yaw,pitch,style), home = project(atoms,.16,-.27,style);
    // Do not magnify a molecule just because its long axis points at the camera.
    const scale = .9 * zoom * Math.min(W/Math.max(home.width,view.width),
      H/Math.max(home.height,view.height));
    const points = view.points;
    for (const p of points) {
      p.x = W/2 + (p.x-view.cx)*scale;
      p.y = H/2 + (p.y-view.cy)*scale;
      p.z *= scale; p.radius *= scale;
    }
    // Orthographic ray intersections share one depth buffer so even crossing
    // cylinders and partially buried bonds occlude correctly at each pixel.
    function shade(i, nx, ny, nz, red, green, blue, ao) {
      const key = Math.max(0, -.45*nx-.68*ny+.58*nz);
      const rim = (1-nz)*(1-nz);
      const diffuse = ((dark ? .48 : .39) + .65*key + .12*rim)*ao;
      let spec = Math.max(0,-.262*nx-.387*ny+.884*nz);
      spec *= spec; spec *= spec; spec *= spec; spec *= spec;
      const highlight = (40*spec + 180*spec*spec*spec*spec)*ao;
      const bounce = (dark ? 64 : 48)*rim + 23*Math.max(0,ny+.4*nx)*nz;
      const k = i*4;
      pixels[k] = red*diffuse + highlight + .63*bounce;
      pixels[k+1] = green*diffuse + highlight + .83*bounce;
      pixels[k+2] = blue*diffuse + highlight + bounce;
      pixels[k+3] = 255;
    }
    for (const {x,y,z,radius:r,el} of points) {
      const color = parseInt((colors[el] || '#889ab7').slice(1),16);
      const red = color>>16, green = (color>>8)&255, blue = color&255;
      const end = Math.min(H-1,Math.floor(y+r));
      for (let j=Math.max(0,Math.ceil(y-r)); j<=end; j++) {
        const dy = j-y, rr = r*r-dy*dy, hw = Math.sqrt(rr);
        const right = Math.min(W-1,Math.floor(x+hw));
        for (let k=Math.max(0,Math.ceil(x-hw)); k<=right; k++) {
          const dx = k-x, dz = Math.sqrt(Math.max(0,rr-dx*dx)), i = j*W+k;
          if (depth[i] >= z+dz) continue;
          depth[i] = z+dz;
          shade(i,dx/r,dy/r,dz/r,red,green,blue,1);
        }
      }
    }
    if(style!=='cpk')for (const [a,b,order] of bonds) {
      const A = points[a], B = points[b];
      const dx = B.x-A.x, dy = B.y-A.y, dz = B.z-A.z;
      const span = Math.hypot(dx,dy), length = Math.hypot(span,dz);
      if (span < .001) continue;
      const ux = dx/span, uy = dy/span, sin = dz/length, cos = span/length;
      const n = order===3 ? 3 : order===2 ? 2 : 1;
      const r = scale*(n===1 ? .113 : n===2 ? .073 : .055);
      for (let line=0; line<n; line++) {
        const offset = (line-(n-1)/2)*scale*(n===2 ? .238 : .175);
        const x = A.x-uy*offset, y = A.y+ux*offset;
        const left = Math.max(0,Math.ceil(x+Math.min(0,dx)-r));
        const right = Math.min(W-1,Math.floor(x+Math.max(0,dx)+r));
        const top = Math.max(0,Math.ceil(y+Math.min(0,dy)-r));
        const bottom = Math.min(H-1,Math.floor(y+Math.max(0,dy)+r));
        for (let j=top; j<=bottom; j++) for (let k=left; k<=right; k++) {
          const across = (j-y)*ux-(k-x)*uy;
          if (Math.abs(across) >= r) continue;
          const h = Math.sqrt(r*r-across*across);
          const along = ((k-x)*ux+(j-y)*uy+h*sin)/cos;
          if (along<0 || along>length) continue;
          const z = A.z+along*sin+h*cos, i = j*W+k;
          if (depth[i] >= z) continue;
          depth[i] = z;
          const ao = .63+.37*Math.min(1,Math.max(0,
            Math.min(along-A.radius,length-along-B.radius)/(.28*scale)));
          shade(i,(-uy*across-ux*h*sin)/r,(ux*across-uy*h*sin)/r,h*cos/r,173,191,216,ao);
        }
      }
    }
    ctx.putImageData(img,0,0);
    canvas.hitPoints=points.map(({x,y,z,radius},i)=>({i,x:x/ratio,y:y/ratio,z:z/ratio,r:radius/ratio}));
    ctx.save();ctx.scale(ratio,ratio);
    ctx.strokeStyle='#ffab00';ctx.lineWidth=2;ctx.beginPath();
    for(const i of selected){const p=canvas.hitPoints[i];ctx.lineTo(p.x,p.y)}
    ctx.stroke();
    selected.forEach((i,k)=>{
      const {x,y}=canvas.hitPoints[i];ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);
      ctx.fillStyle='#ffcf54';ctx.fill();ctx.stroke();ctx.fillStyle='#182943';ctx.textAlign='center';ctx.font='bold 13px Arial';ctx.fillText(k+1,x,y+4);
    });
    ctx.restore();
  };
})();
