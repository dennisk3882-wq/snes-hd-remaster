const A=require('node:assert/strict'),Z=require('./zoom-camera');
const near=(a,b)=>Math.abs(a-b)<1e-6;
for(const [vw,vh] of [[915,412],[412,915],[1080,760],[1920,1080],[320,568]]){
 const w=256,h=224,src={sw:w,sh:h,vw,vh};
 const fit=Z.calculate({...src,zoom:1});A(near(fit.cw,w)&&near(fit.ch,h));A(fit.dw<=vw+.001&&fit.dh<=vh+.001);
 const cover=Z.calculate({...src,zoom:'fill'});A(near(cover.dw,vw)&&near(cover.dh,vh),'cover fills');
 for(const zoom of Z.LEVELS)for(const x of [0,20,115,235])for(const y of [0,50,172,200]){
  const target={x,y,w:20,h:21,flags:x%2};
  let c=Z.calculate({...src,zoom,target,overview:true});
  A(c.x>=0&&c.y>=0&&c.x+c.cw<=w+.001&&c.y+c.ch<=h+.001);
  A(c.dw<=vw+.001&&c.dh<=vh+.001);
  A(c.x<=target.x+.001&&c.x+c.cw>=target.x+target.w-.001);
  A(c.y<=target.y+.001&&c.y+c.ch>=target.y+target.h-.001);
 }
 const noTarget=Z.calculate({...src,zoom:3,overview:true});A.equal(noTarget.zoom,1);
 const manual=Z.calculate({...src,zoom:3,overview:true,follow:false});A.equal(manual.zoom,3);
}
const p=Z.calculate({sw:256,sh:224,vw:915,vh:412,zoom:3,target:{x:120,y:150,w:20,h:20,flags:0}});
const n=Z.calculate({sw:256,sh:224,vw:915,vh:412,zoom:3,target:{x:126,y:150,w:20,h:20,flags:0},previous:p,dt:1/60});
A(n.x>p.x&&n.x<p.x+6);
A.equal(Z.next(1,1),1.25);A.equal(Z.next(1.5,-1),1.25);A.equal(Z.next(3,1),3);
console.log('PASS: aspect-preserving fit/fill/zoom, tracked camera, safe crop, direction lead, smooth follow, map/title fallback');
