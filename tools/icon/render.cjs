// Build Windows icon resources offline from the local SVG masters.
const fs = require('node:fs');
const path = require('node:path');
const { Resvg } = require('@resvg/resvg-js');
const { PNG } = require('pngjs');
const assets = path.resolve(__dirname, '../../assets');
const sizes = [16,20,24,28,32,36,40,48,56,60,64,72,80,96,128,256];

function raster(svg, size) {
  // Supersample with alpha-weighted RGB to keep a crisp edge on both taskbar colors.
  const scale = size <= 64 ? 8 : size <= 256 ? 4 : 2;
  const w = size * scale;
  const src = PNG.sync.read(new Resvg(svg, {
    font: { loadSystemFonts: false }, fitTo: {mode:'width', value:w}
  }).render().asPng());
  if (src.width !== w || src.height !== w) throw new Error('Expected a square icon');
  const dst = new PNG({width:size, height:size});
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    let a=0, r=0, g=0, b=0;
    for (let iy=0;iy<scale;iy++) for(let ix=0;ix<scale;ix++){
      const p=4*((y*scale+iy)*w+x*scale+ix);
      const alpha=src.data[p+3];
      r+=alpha*src.data[p]; g+=alpha*src.data[p+1]; b+=alpha*src.data[p+2]; a+=alpha;
    }
    const p=4*(y*size+x);
    if(a) {
      dst.data[p]=Math.round(r/a);
      dst.data[p+1]=Math.round(g/a);
      dst.data[p+2]=Math.round(b/a);
      dst.data[p+3]=Math.round(a/(scale*scale));
    }
  }
  return PNG.sync.write(dst);
}

function ico(frames) {
  const dir=Buffer.alloc(6+16*frames.length);
  dir.writeUInt16LE(1,2);
  dir.writeUInt16LE(frames.length,4);
  let offset=dir.length;
  frames.forEach((frame,i)=>{
    const p=6+i*16;
    dir[p]=dir[p+1]=sizes[i] % 256;
    dir.writeUInt16LE(1,p+4);
    dir.writeUInt16LE(32,p+6);
    dir.writeUInt32LE(frame.length,p+8);
    dir.writeUInt32LE(offset,p+12);
    offset+=frame.length;
  });
  return Buffer.concat([dir,...frames]);
}

for(const name of ['tubelite','alternates/ring','alternates/screen']) {
  const base=path.join(assets,name);
  const svg=fs.readFileSync(base+'.svg','utf8');
  const frames=sizes.map(size=>raster(svg,size));
  fs.writeFileSync(base+'.ico',ico(frames));
  if(name==='tubelite') fs.writeFileSync(base+'.png',raster(svg,512));
}
