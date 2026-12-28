const P=Object.create(null);
// A single offline rasterizer for the original triangle meshes. One bounded scratch surface is
  // shared between frames. The ordinary Canvas path remains usable if WebAssembly is unavailable.
  let pcSolid;
  function pcRaster(win,w,h,list,fx,special){
   if(pcSolid===false||w*h>786432)return null;
   try{
    if(!pcSolid){
     const encoded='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',data=atob(encoded),raw=new Uint8Array(data.length);
     for(let i=0;i<data.length;i++)raw[i]=data.charCodeAt(i);
     const kit=new WebAssembly.Instance(new WebAssembly.Module(raw),{}).exports,buf=kit.memory.buffer;
     const sine=new Float32Array(buf,0x22000,4096);for(let i=0;i<sine.length;i++)sine[i]=Math.sin(i*Math.PI/2048);
     pcSolid={kit,buf,p:new Float64Array(buf,0x20000,84),colors:new Float32Array(buf,0x20400,1280),v:new Float32Array(buf,0x940000,131072),f:new Float32Array(buf,0x9c0000,262144),xy:new Float32Array(buf,0xac0000,65536),tex:new Uint8Array(buf,0xb00000,1048576)}
    }
    const shared=pcSolid,{kit,buf,p,colors,v,f,xy,tex}=shared;
    const pixels=new Uint8ClampedArray(buf,0x30000,4*w*h),img=new win.ImageData(pixels,w,h);
    const depth=new Float32Array(buf,0x330000,w*h),glaze=fx===4?new Float32Array(buf,0x630000,w*h):null;
    const state=win.__pc26Flow;
    if(state)state.accel='wasm';
    const types={gold:1,paint:2,trim:3,gem:4,glass:5,shine:6};
    let live=true;
    const shade=(model,bounds,params,halo,texture)=>{
     if(!live||model.view.length>xy.length||model.faces.length>f.length||model.data.length>v.length||list.length>256||(texture&&texture.length>tex.length))return false;
     try{
      if(shared.materials!==list||shared.size!==list.length||shared.fx!==fx){
       for(let i=0;i<list.length;i++){
        const [r,g,b,type]=list[i],k=types[type]||0;
        const m=fx===13?0:special[2].includes(i)?12:k===1?1:k===2||k===3?special[0].includes(i)?0:2:k===4||k===5?3:special[1].includes(i)?4:0;
        colors[5*i]=r;colors[5*i+1]=g;colors[5*i+2]=b;colors[5*i+3]=k;colors[5*i+4]=m
       }
       shared.materials=list;shared.size=list.length;shared.fx=fx
      }
      p.fill(0);p.set(params,1);p[27]=texture?texture.length/4:0;
      if(halo){for(let i=0;i<halo.length&&i<16;i++)p[32+i]=halo[i]||0}
      if(shared.lastData!==model.data||shared.lastFaces!==model.faces){
       v.set(model.data);f.set(model.faces);shared.lastData=model.data;shared.lastFaces=model.faces
      }
      xy.set(model.view);
      if(texture&&shared.lastTexture!==texture){tex.set(texture);shared.lastTexture=texture}
      kit.render(fx,w,model.faces.length/8,bounds[0],bounds[1],bounds[2],bounds[3]);return true
     }catch(_){live=false;if(state)state.accel='canvas';return false}
    };
    return {img,depth,glaze,shade}
   }catch(_){if(!pcSolid)pcSolid=false;return null}
  }
  P.PC26Raster=pcRaster;
  window.addEventListener('pagehide',()=>{try{if(P.PC26Raster===pcRaster)delete P.PC26Raster}catch{}pcSolid=false},{once:true});

// One context per active card engine. Each projected model is drawn to the same off-screen
  // target, followed by a depth-based contact shadow pass. Never read GPU pixels back to JS.
  let pcGPU,pcIdle=0;
  function pcMakeGPU(){
   const canvas=document.createElement('canvas'),W=800,H=1104;
   canvas.width=W;canvas.height=H;
   const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,desynchronized:false,preserveDrawingBuffer:true,powerPreference:'low-power',failIfMajorPerformanceCaveat:true});
   if(!gl)return null;
   let lost=false,entries=[],budget=0,texKey=null;
   canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;pcGPU=false;entries.length=0});
   canvas.addEventListener('webglcontextrestored',()=>{pcGPU=null});
   const compile=(kind,src)=>{
    const shader=gl.createShader(kind);gl.shaderSource(shader,src);gl.compileShader(shader);return shader
   };
   function program(v,f){
    const p=gl.createProgram(),vert=compile(gl.VERTEX_SHADER,v),frag=compile(gl.FRAGMENT_SHADER,f);
    gl.attachShader(p,vert);gl.attachShader(p,frag);gl.linkProgram(p);gl.deleteShader(vert);gl.deleteShader(frag);
    return p
   }
   const mesh=program("#version 300 es\nprecision highp float;\nprecision highp int;\nuniform highp sampler2D positions;\nlayout(location=0) in float indexV;\nlayout(location=1) in vec2 srcUV;\nlayout(location=2) in vec3 normal;\nlayout(location=3) in vec4 rgbType;\nlayout(location=4) in vec3 attrib;\nuniform vec2 box;\nuniform vec4 cam,spin,fold,tints,glass;\nuniform float keyLight[16];\nuniform int which;\nout vec2 uv;\nflat out vec4 tone;\nflat out int surface;\nflat out vec2 fill;\nfloat sat(float x){return clamp(x,0.,1.);}\nfloat beam(float s,float a){return 1./(1.+s*a*a);}\nvoid main(){\n int ix=int(indexV);\n vec3 v=texelFetch(positions,ivec2(ix&255,ix>>8),0).xyz;\n gl_Position=vec4((v.xy+.5)*2./box-1.,-v.z/1024.,1.);\n uv=srcUV;\n int type=int(rgbType.a+.5),tag=int(attrib.x),mode=int(attrib.z+.5);\n vec3 n=normal;\n surface=mode;fill=vec2(0.);tone=vec4(0.);\n if(which==4){\n  if(tag==7&&tints.x>.89){gl_Position=vec4(3.,3.,3.,1.);return;}\n  if(tag==2)n.xy=mat2(fold.x,fold.y,-fold.y,fold.x)*n.xy;\n  else if(tag==3)n.yz=vec2(-.192*n.y+n.z,-n.y-.192*n.z);\n  else if(tag==6)n.yz=vec2(n.z,-n.y);\n  else if(tag==4)n=vec3(n.z,n.x*fold.z-n.y*fold.w,-n.x*fold.w-n.y*fold.z);\n }else if(which==6&&tag==1)n.yz=mat2(fold.x,fold.y,-fold.y,fold.x)*n.yz;\n float a,b,c;\n if(which==4||which==6){\n  a=n.x*cam.x-n.y*cam.y;\n  float q=n.x*cam.y+n.y*cam.x;\n  b=q*cam.w-n.z*cam.z;c=q*cam.z+n.z*cam.w;\n }else{\n  float q=n.z*cam.x-n.x*cam.y;\n  a=n.x*cam.x+n.z*cam.y;b=n.y*cam.z-q*cam.w;c=n.y*cam.w+q*cam.z;\n }\n vec2 u=mat2(spin.x,spin.y,-spin.y,spin.x)*vec2(a,b)*(c<0.?-1.:1.);\n float N=abs(c),K=1.-N;\n float diffuse=sat(.15-dot(u,vec2(.515,.677))+.687*N);\n float ref=2.*dot(u,vec2(.851,.524))*N+spin.z;\n float stripe=beam(154.,ref+.56),edge=beam(247.,ref-.812);\n float lam=sat(-dot(u,vec2(.26,.367))+.892*N);\n lam*=lam;lam*=lam;lam*=lam;lam*=lam;\n float peak=lam*lam,fr=K*K*K*K*K;\n if(which==4&&tag==5){surface=5;fill=vec2(.13+.35*K+.24*stripe+.17*edge,0.);return;}\n if(mode==10||mode==11){\n  if(which==14&&tints.x!=0.){gl_Position=vec4(3.,3.,3.,1.);return;}\n  fill=which==13?vec2(.781+.243*diffuse+.047*N,sat(.105*stripe+.1*edge+.16*peak+.063*K*K)):vec2(.91+.09*diffuse,.08*stripe+.12*peak+.081*K*K);return;\n }\n float power=0.,gain,shine,tint=attrib.y;\n int choice=which==6||which==13?tag-10:which==8?tag-40:tag-60;\n if(which==4)power=tag==2?tints.y:0.;\n else if(choice>=0&&choice<16)power=keyLight[choice];\n vec3 albedo=rgbType.rgb,r;\n if(which==13){\n  if(tag==1){albedo=glass.rgb;type=int(glass.a);}\n  if(mode==8&&N<=.23)surface=0;\n  if(type==1){\n   gain=(.389+.441*diffuse+.15*N+.115*cos(9.86*ref))*tint;\n   shine=.51*stripe+.34*edge+.49*peak+.11*K*K;\n   r=albedo*gain+vec3(24.*(1.-diffuse),-26.*(1.-diffuse),-5.);\n  }else if(type==2||type==3){\n   gain=(.465+.497*diffuse+.121*N)*tint;\n   shine=(type==2?.86:.38)*(.22*stripe+.17*edge+.38*peak+.07*K*K);\n   r=albedo*gain+vec3(0.,0.,9.*(1.-diffuse));\n  }else if(type==4||type==5){\n   gain=(.54+.485*diffuse+.143*N)*tint+power*.55;\n   shine=.302*stripe+.25*edge+.424*peak+.14*K*K+.25*power;\n   if(type==5)shine+=.16+.076*sin(8.2*ref);\n   r=albedo*gain+vec3(0.,0.,10.*(1.-diffuse));\n  }else{\n   gain=(.452+.421*diffuse+.181*N)*tint;\n   shine=type==6?.9:.31*stripe+.23*edge+.38*peak+.067*K*K;\n   r=albedo*gain+vec3(13.,11.,39.)*(1.-diffuse);\n  }\n  r=mix(r,vec3(255.),min(.9,shine))*(1.-vec3(.137,.137,.106)*fr);\n }else{\n  if(type==1){\n   gain=(.42+.392*diffuse+.16*N+.094*cos(9.86*ref))*tint;\n   shine=.46*stripe+.39*edge+.56*peak+.11*K*K;\n   r=albedo*gain+vec3(28.*(1.-diffuse),-26.*(1.-diffuse),-7.);\n  }else if(type==2||type==3){\n   gain=(.413+.514*diffuse+.131*N)*tint;\n   shine=(type==2?.86:.37)*(.21*stripe+.17*edge+.46*peak+.077*K*K);\n   r=albedo*gain+vec3(0.,0.,11.*(1.-diffuse));\n  }else if(type==4||type==5){\n   gain=(.42+.532*diffuse+.191*N)*tint+power*.23;\n   shine=.312*stripe+.28*edge+.428*peak+.104*K*K+.27*power;\n   if(type==5)shine+=.11+.074*sin(8.2*ref);\n   r=albedo*gain+vec3(0.,0.,11.*(1.-diffuse));\n  }else{\n   gain=(.417+.451*diffuse+.224*N)*tint;\n   shine=type==6?.91:.29*stripe+.21*edge+.36*peak+.064*K*K;\n   r=albedo*gain+vec3(22.,6.,26.)*(1.-diffuse);\n  }\n  shine=which==4||which==6?min(.96,shine+tints.y*.058+power*(which==6?.71:.13)):min(.92,shine+tints.y*.074);\n  r=mix(r,vec3(255.),shine)*(1.-vec3(.162,.162,.132)*fr);\n }\n tone=vec4(r,1.);\n}","#version 300 es\nprecision highp float;\nprecision highp int;\nuniform vec4 light,source,cam,tints;\nuniform sampler2D picture;\nin vec2 uv;\nflat in vec4 tone;\nflat in int surface;\nflat in vec2 fill;\nout vec4 color;\nfloat beam(float a,float q){return 1./(1.+a*q*q);}\nvoid main(){\n vec2 xy=gl_FragCoord.xy-vec2(.5)-source.xy;\n float q=dot(xy,light.xy)+light.z;\n vec3 r=tone.rgb;\n if(surface==1){\n  float a=q*.135-.63,shine=.51*beam(4.51,a+.55)+.39*beam(6.61,a-2.95);\n  r=mix(r,vec3(255.,251.,222.),shine);\n }else if(surface==2||surface==4){\n  float a=q*.05,l=(surface==2?.34:.47)*beam(4.96,a+.82)+.24*beam(3.81,a-2.);\n  float v=1.-.108*beam(3.75,a+.011)-.069*beam(2.64,a+3.);\n  r=mix(r*v,vec3(255.,249.,255.),l);\n }else if(surface==3){\n  float a=q*.179-.84,l=.28*beam(21.,a+.58)+.19*beam(9.86,a-1.46);\n  r=mix(r,vec3(255.,250.,255.),l);\n }else if(surface==5){\n  float s=beam(.026,q-18.)+.49*beam(.114,q+29.)+.54*beam(.318,q-34.);\n  float a=min(1.,fill.x+.51*s),f=a*(1.-.88*tints.x),hot=max(0.,a-.38);\n  color=vec4((vec3(161.,173.,201.)+hot*vec3(170.,160.,130.))/255.*f,f);return;\n }else if(surface==6){\n  float a=q*.0771,fall=.164*beam(.52,a+1.37)+.216*beam(5.11,a-1.7);\n  float l=.65*beam(15.25,a+.55)+.42*beam(7.61,a-2.95);\n  r=r*(1.-vec3(.41,1.,.79)*fall)+(vec3(255.,248.,233.)-r)*l;\n }else if(surface==7){\n  float a=q*.0623,l=.41*beam(16.,a+.52)+.24*beam(6.,a-1.7),s=.205*beam(3.45,a-.64);\n  r=r*(1.-vec3(1.,1.,.51)*s)+(vec3(255.,249.,255.)-r)*l;\n }else if(surface==8){\n  float a=q*.043-.49,l=.042+.416*beam(19.4,a+.95)+.175*beam(9.86,a-1.46);\n  r=r*(1.-.12*beam(6.,a-.51))+(vec3(255.,173.,221.)-r)*l;\n }else if(surface==9){\n  float a=(xy.x/source.z-4.4*cam.y)*(source.w<3.?.095:.073);\n  r*=vec3(1.-.135*a*a+.093*beam(23.,a+.42))+vec3(0.,0.,.048*a*a);\n }else if(surface==10||surface==11){\n  vec4 pix=texelFetch(picture,ivec2(floor(uv+.5)),0);\n  if(surface==10){\n   if(pix.a<.3058)discard;\n   r=255.*mix(pix.rgb*fill.x,vec3(1.),fill.y);\n  }else{\n   float phase=uv.x+.88*uv.y-292.+light.z*5.99;\n   float a=fill.y+(tints.z!=0.?.055:.151)*(max(0.,1.-abs(phase*.04))+.88*max(0.,1.-abs((phase-159.)*.011)));\n   float edge=min(min(uv.x,383.-uv.x),min(uv.y,503.-uv.y));\n   r=mix(pix.rgb*255.*fill.x*(1.-.36*max(0.,1.-edge*.057)),vec3(245.,242.,255.),a);\n  }\n }else if(surface==12){\n  vec2 ab=xy/source.z;\n  float l=dot(ab,vec2(.58,-.62))+14.*cam.y+3.*tints.w;\n  float ray=beam(1./121.,l-37.)+.47*beam(1./16.,l-66.),wash=clamp(.26+(-ab.y-.3*ab.x)/174.,0.,1.);\n  r=vec3(178.,198.,219.)+vec3(37.,29.,17.)*wash+vec3(31.,28.,29.)*ray;\n }\n color=vec4(r/255.,1.);\n}"),post=program('#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}',"#version 300 es\nprecision highp float;\nprecision highp int;\nuniform highp sampler2D rgb,zMap;\nuniform ivec4 rect;\nuniform ivec2 shadow;\nuniform int which;\nout vec4 color;\nfloat depth(ivec2 p){\n if(any(lessThan(p,rect.xy))||any(greaterThanEqual(p,rect.zw)))return -2000.;\n return (.5-texelFetch(zMap,p,0).r)*2048.;\n}\nvoid main(){\n ivec2 p=ivec2(gl_FragCoord.x,1104.-gl_FragCoord.y);\n color=texelFetch(rgb,p,0);\n if(color.a==0.)return;\n float z=depth(p);\n if(which==4||which==6){\n  float a=depth(p+shadow)-z;\n  if(a>2.41&&a<(which==4?27.:33.)){\n   float q=1.-min(which==4?.19:.219,a*(which==4?.026:.036));color.rgb*=vec3(q,q,q+.018);\n  }\n  return;\n }\n bool guitar=which==13;\n vec4 n=vec4(depth(p+ivec2(-1,0)),depth(p+ivec2(1,0)),depth(p+ivec2(0,-1)),depth(p+ivec2(0,1)));\n if(which==17||which==19){\n  if(any(lessThan(n,vec4(-1000.))))color.rgb*=which==17?vec3(.77,.67,.78):vec3(.62,.61,.71);\n  else if(any(greaterThan(n,vec4(z+(which==17?1.95:1.38)))))color.rgb*=which==17?vec3(.83,.76,.87):vec3(.74,.73,.81);\n  else if(which==19&&max(depth(p+ivec2(-2,0)),depth(p+ivec2(0,-2)))>z+2.1)color.rgb*=vec3(.91,.90,.95);\n  return;\n }\n if(any(lessThan(n,vec4(-1000.))))color.rgb*=guitar?vec3(.624,.587,.722):vec3(.68,.56,.71);\n else if(any(greaterThan(n,vec4(z+(guitar?1.15:1.21)))))color.rgb*=guitar?vec3(.73,.705,.792):vec3(.78,.68,.79);\n else if(depth(p-shadow)>z+(guitar?2.27:2.41))color.rgb*=guitar?vec3(.872,.854,.913):vec3(.86,.79,.892);\n}");
   const ext=gl.getExtension('KHR_parallel_shader_compile');
   const setup=(channel,format,w,h)=>{
    const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+channel);gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texStorage2D(gl.TEXTURE_2D,1,format,w,h);
    for(const attr of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,attr,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t
   };
   const c=setup(0,gl.RGBA8,W,H),z=setup(1,gl.DEPTH_COMPONENT24,W,H),xy=setup(2,gl.RGB32F,256,96),pic=setup(3,gl.RGBA8,384,504);
   const target=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,target);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,c,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,z,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('color/depth buffer');
   const ib=gl.createVertexArray(),scratch=new Float32Array(256*96*3),lights=new Float32Array(16);
   const loc=(p,n)=>gl.getUniformLocation(p,n);
   const types={gold:1,paint:2,trim:3,gem:4,glass:5,shine:6};
   let init=false,um={},up={};
   function ready(){
    if(lost||gl.isContextLost())return false;
    if(init)return true;
    if(ext&&(!gl.getProgramParameter(mesh,ext.COMPLETION_STATUS_KHR)||!gl.getProgramParameter(post,ext.COMPLETION_STATUS_KHR)))return false;
    for(const p of [mesh,post])if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||'model program');
    for(const n of ['box','which','cam','spin','fold','tints','glass','keyLight[0]','source','light'])um[n]=loc(mesh,n);
    for(const n of ['rect','shadow','which'])up[n]=loc(post,n);
    gl.useProgram(mesh);gl.uniform1i(loc(mesh,'positions'),2);gl.uniform1i(loc(mesh,'picture'),3);
    gl.useProgram(post);gl.uniform1i(loc(post,'rgb'),0);gl.uniform1i(loc(post,'zMap'),1);
    gl.disable(gl.DITHER);gl.disable(gl.CULL_FACE);gl.enable(gl.SCISSOR_TEST);
    gl.clearDepth(1);gl.depthFunc(gl.LESS);gl.clearColor(0,0,0,0);
    init=true;return true
   }
   function evict(){
    const item=entries.shift();if(!item)return;
    gl.deleteBuffer(item.buf);gl.deleteVertexArray(item.vao);budget-=item.bytes
   }
   function stream(model,fx,special,mats){
    const found=entries.find(q=>q.model===model&&q.fx===fx);
    if(found){if(found!==entries.at(-1)){entries.splice(entries.indexOf(found),1);entries.push(found)}return found}
    const v=model.data,f=model.faces,len=f.length/8,unit=13,flat=new Float32Array(len*3*unit);
    let cursor=0;
    for(let i=0;i<f.length;i+=8){
     const id=f[i+3],tag=v[f[i]*2+5],col=mats[id],kind=col?(types[col[3]]||0):0;
     let mode=id<0?(fx===13?10:11):fx===13?(tag===2&&id===special[0]?6:tag===3&&id===special[1]?7:tag===4?8:tag===5&&id===special[2]?9:0):
      special[2].includes(id)?12:kind===1?1:kind===2||kind===3?special[0].includes(id)?0:2:kind===4||kind===5?3:special[1].includes(id)?4:0;
     for(let p=i;p<i+3;p++){
      const ix=f[p];flat[cursor++]=ix/3;flat[cursor++]=v[ix*2+3];flat[cursor++]=v[ix*2+4];
      flat[cursor++]=f[i+5];flat[cursor++]=f[i+6];flat[cursor++]=f[i+7];
      flat[cursor++]=col?col[0]:0;flat[cursor++]=col?col[1]:0;flat[cursor++]=col?col[2]:0;flat[cursor++]=kind;
      flat[cursor++]=tag;flat[cursor++]=f[i+4];flat[cursor++]=mode
     }
    }
    while(entries.length&&(budget+flat.byteLength>14200000||entries.length>=10))evict();
    const vao=gl.createVertexArray(),buf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,flat,gl.STATIC_DRAW);
    let off=0;for(const [index,size]of [1,2,3,4,3].entries()){
     gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,size,gl.FLOAT,false,unit*4,off*4);off+=size
    }
    const record={model,fx,vao,buf,n:len*3,bytes:flat.byteLength,hasImage:!!model.texture||fx===14&&model.faces.some((v,i)=>i%8===3&&v<0)};
    budget+=record.bytes;entries.push(record);return record
   }
   function draw(fx,w,h,bounds,params,halo,special,mats,models,screen){
    if(!ready()||w>W||h>H||!models.length)return null;
    const [x,y,x1,y1]=bounds,sx=x1-x,sy=y1-y;
    const [cy,uy,cp,ip,rc,rs,shimmer,lightX,lightY,sweep,ox,oy,d,clear,exp,cf,sf,cc,sc,paint,role,sint,gold,lav,ivory,glassId]=params;
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.useProgram(mesh);
    gl.viewport(0,0,w,h);gl.scissor(x,y,sx,sy);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform1i(um.which,fx);gl.uniform2f(um.box,w,h);
    gl.uniform4f(um.cam,cy,uy,cp,ip);gl.uniform4f(um.spin,rc,rs,shimmer,0);
    gl.uniform4f(um.fold,cf||0,sf||0,cc||0,sc||0);gl.uniform4f(um.tints,+clear||0,exp||0,paint?1:0,sint||0);
    gl.uniform4f(um.light,lightX,lightY,sweep,0);gl.uniform4f(um.source,ox,oy,d,role||0);
    const tint=mats[glassId];if(tint)gl.uniform4f(um.glass,tint[0],tint[1],tint[2],types[tint[3]]||0);
    lights.fill(0);if(halo)for(let i=0;i<Math.min(16,halo.length);i++)lights[i]=halo[i]||0;gl.uniform1fv(um['keyLight[0]'],lights);
    if(fx===4){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)}else gl.disable(gl.BLEND);
    for(const model of models){
     if(!model)continue;
     const count=Math.ceil(model.view.length/768);if(count>96)return null;
     const item=stream(model,fx,special,mats);
     gl.bindVertexArray(item.vao);gl.activeTexture(gl.TEXTURE2);scratch.set(model.view);
     gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,256,count,gl.RGB,gl.FLOAT,scratch);
     const image=fx===13?model.texture:screen;
     if(item.hasImage&&image&&texKey!==image){
      gl.activeTexture(gl.TEXTURE3);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,384,image.length/1536,gl.RGBA,gl.UNSIGNED_BYTE,image);texKey=image
     }
     gl.drawArrays(gl.TRIANGLES,0,item.n)
    }
    gl.useProgram(post);gl.bindVertexArray(ib);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
    gl.viewport(0,H-h,w,h);gl.scissor(0,0,W,H);gl.clear(gl.COLOR_BUFFER_BIT);gl.scissor(x,H-y1,sx,sy);gl.uniform1i(up.which,fx);gl.uniform4i(up.rect,x,y,x1,y1);
    const a=fx<=6?.89:fx===13?.86:.79,b=fx<=6?.78:fx===13?1.17:1.08;
    gl.uniform2i(up.shadow,Math.round((rc*a+rs*b)*d),Math.round((rc*b-rs*a)*d));
    gl.drawArrays(gl.TRIANGLES,0,3);
    return lost?null:canvas
   }
   let smallProgram=null,attribs=null;
   function prop(fx,w,h,rect,model,mats,basis,turn,origin,color,amount){
    if(!ready())return null;
    const [x,y,x1,y1]=rect;
    if(!(x1>x&&y1>y))return null;
    if(!smallProgram)smallProgram=program("#version 300 es\nprecision highp float;\nprecision highp int;\nlayout(location=0) in vec3 point;\nlayout(location=1) in vec3 normal;\nlayout(location=2) in vec4 dark;\nlayout(location=3) in vec4 light;\nlayout(location=4) in vec3 feature;\nuniform vec2 box,turn;\nuniform mat3 basis;\nuniform vec4 origin;\nuniform vec4 activeColor;\nuniform float charge;\nuniform int which;\nflat out vec3 face;\nflat out float what;\nout float localDepth;\nfloat sat(float v){return clamp(v,0.,1.);}\nfloat ray(float a,float b){return 1./(1.+a*b*b);}\nvoid main(){\n vec3 v=basis*point;\n gl_Position=vec4((origin.xy+v.xy*origin.z+.5)*2./box-1.,-v.z/1024.,1.);\n localDepth=point.z;\n int kind=int(feature.x);\n what=feature.z;\n vec3 n=basis*normal;\n vec2 xy=mat2(turn.x,turn.y,-turn.y,turn.x)*n.xy*(n.z<0.?-1.:1.);\n float z=abs(n.z),rim=pow(max(0.,1.-z),4.),reflectance,shine,diff,br,shade;\n if(which==17){\n  diff=sat(.45+.59*(-.49*xy.x-.65*xy.y+.61*z));\n  float refl=2.*z*dot(xy,vec2(.87,.36)),spec=max(0.,dot(xy,vec2(-.31,-.37))+.878*z);\n  shine=sat((.41*ray(92.,refl+.28+origin.w)+.25*ray(154.,refl-.67)+.85*pow(spec,27.)+.27*rim)*dark.a);\n  br=sat((.11+diff*.88)*light.a);shade=1.-.18*pow(max(0.,1.-z),7.);\n  face=mix(mix(dark.rgb,light.rgb,br),vec3(255.,255.,kind==0?201.:255.),shine)*shade;\n  if(kind==9&&activeColor.a>0.)face=mix(face,vec3(255.,222.+33.*shine,82.+127.*shine),activeColor.a*(.75+.23*diff));\n  else if((kind==2||kind==10||kind==1)&&feature.y< -31.&&feature.y> -63.&&charge>0.)face=mix(face,activeColor.rgb,charge*(.59+.32*diff));\n }else{\n  diff=sat(.33+.59*(-.49*xy.x-.71*xy.y+.52*z));\n  float refl=dot(xy,vec2(.91,.42))*z*2.+origin.w;\n  float band=ray(105.,refl+.31+origin.w),second=ray(162.,refl-.78);\n  float bright=sat(-.28*xy.x-.415*xy.y+.865*z);\n  float glint=dark.a*(.38*band+.48*second+.89*pow(bright,24.)+.22*rim);\n  float bevel=kind==0?.17:kind==2?.02:.08;\n  float illumination=sat((bevel+diff*.91+.092*cos(refl*8.5))*light.a);\n  float edge=1.-.26*pow(max(0.,1.-z),7.);\n  float gloss=min(1.,glint*(kind>=5?.97:.81));\n  face=mix(mix(dark.rgb,light.rgb,illumination),vec3(255.,255.,kind>=5?202.:255.),gloss)*edge;\n  if(what==2.)face*=.95;\n }\n}","#version 300 es\nprecision highp float;\nprecision highp int;\nflat in vec3 face;\nflat in float what;\nin float localDepth;\nuniform vec4 origin;\nuniform vec4 blade;\nuniform int which;\nout vec4 color;\nvoid main(){\n if(which==19&&localDepth< -blade.w)discard;\n if(which==19&&what==1.){\n  float h=clamp(.5+dot(gl_FragCoord.xy-.5-origin.xy,blade.xy)/(9.32*origin.z),0.,1.);\n  float s=2.*h-1.,curve=sqrt(max(0.,1.-s*s)),shine=s-.4*blade.z-.085*origin.w;\n  float light=.31+.45*curve+.26*blade.z*s+.28/(1.+83.*shine*shine)+.16/(1.+211.*(s+.86)*(s+.86));\n  float ao=1.-.29*smoothstep(-31.,-22.,localDepth)-.18*(1.-smoothstep(-blade.w,-blade.w+4.,localDepth));\n  color=vec4((vec3(84.,94.,151.)+vec3(172.,162.,107.)*clamp(light*ao,0.,1.))/255.,1.);\n }else color=vec4(face/255.,1.);\n}");
    if(!attribs){
     if(ext&&!gl.getProgramParameter(smallProgram,ext.COMPLETION_STATUS_KHR))return null;
     if(!gl.getProgramParameter(smallProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(smallProgram)||'prop program');
     attribs={};for(const n of ['box','which','basis','turn','origin','activeColor','charge','blade'])attribs[n]=loc(smallProgram,n)
    }
    let item=entries.find(q=>q.fx===fx&&q.model===model);
    if(!item){
     const pts=model.points||model.pts,unit=17,flat=new Float32Array(unit*3*model.faces.length);
     let i=0;
     for(const f of model.faces){
      const a=pts[f[0]],b=pts[f[1]],c=pts[f[2]],kind=f[3],m=mats[kind];
      let mode=0;
      if(fx===19){
       const z=Math.max(a[2],b[2],c[2]),r=Math.max(a[0],b[0],c[0]);
       if(z<=-22.95&&kind===0&&r<=5.3&&Math.abs(a[2]-b[2])+Math.abs(a[2]-c[2])>.2)mode=1;
       else if(r>7.9&&z< -50)mode=2
      }
      for(let j=0;j<3;j++){
       const p=pts[f[j]];
       flat[i++]=p[0];flat[i++]=p[1];flat[i++]=p[2];flat[i++]=f[5];flat[i++]=f[6];flat[i++]=f[7];
       flat[i++]=m[0];flat[i++]=m[1];flat[i++]=m[2];flat[i++]=m[6];flat[i++]=m[3];flat[i++]=m[4];flat[i++]=m[5];flat[i++]=f[4];
       flat[i++]=kind;flat[i++]=a[1];flat[i++]=mode
      }
     }
     while(entries.length&&(budget+flat.byteLength>14200000||entries.length>=10))evict();
     const vao=gl.createVertexArray(),buf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,flat,gl.STATIC_DRAW);
     let offset=0;for(const [idx,size] of [3,3,4,4,3].entries()){
      gl.enableVertexAttribArray(idx);gl.vertexAttribPointer(idx,size,gl.FLOAT,false,unit*4,offset*4);offset+=size
     }
     item={model,fx,buf,vao,n:model.faces.length*3,bytes:flat.byteLength};entries.push(item);budget+=item.bytes
    }
    gl.useProgram(smallProgram);gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.bindVertexArray(item.vao);
    gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.viewport(0,0,w,h);gl.scissor(x,y,x1-x,y1-y);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform1i(attribs.which,fx);gl.uniform2f(attribs.box,w,h);gl.uniformMatrix3fv(attribs.basis,false,basis);
    gl.uniform2fv(attribs.turn,turn);gl.uniform4fv(attribs.origin,origin);
    if(fx===17){gl.uniform4fv(attribs.activeColor,color);gl.uniform1f(attribs.charge,amount)}else gl.uniform4fv(attribs.blade,color);
    gl.drawArrays(gl.TRIANGLES,0,item.n);
    gl.useProgram(post);gl.bindVertexArray(ib);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);
    gl.viewport(0,H-h,w,h);gl.scissor(0,0,W,H);gl.clear(gl.COLOR_BUFFER_BIT);gl.scissor(x,H-y1,x1-x,y1-y);
    gl.uniform1i(up.which,fx);gl.uniform4i(up.rect,x,y,x1,y1);gl.uniform2i(up.shadow,0,0);
    gl.drawArrays(gl.TRIANGLES,0,3);return lost?null:canvas
   }

   function clean(){while(entries.length)evict();texKey=null}
   return {draw,prop,clean,ready,dispose(){clean();gl.getExtension('WEBGL_lose_context')?.loseContext()}}
  }
  function pcGetGPU(){
   if(pcGPU===undefined||pcGPU===null){try{pcGPU=pcMakeGPU()||false}catch(e){pcGPU=false;}}
   return pcGPU
  }
  function pcFastSolid(win,fx,w,h,bounds,params,halo,special,mats,models,screen){
   const gpu=pcGetGPU();if(!gpu)return null;
   try{
    const image=(fx===17||fx===19?gpu.prop:gpu.draw)(fx,w,h,bounds,params,halo,special,mats,models,screen,arguments[11]);
    if(image){
     const mode=win.__pc26Flow;if(mode)mode.accel='gpu';
     if(!pcIdle)pcIdle=window.setTimeout(function sweep(){
      pcIdle=0;
      if(performance.now()-(gpu.last||0)>14000)gpu.clean();
      else pcIdle=window.setTimeout(sweep,15000)
     },15000);
     gpu.last=performance.now();
     
    }
    return image
   }catch(e){pcGPU=false; return null}
  }
  P.PC26Solid=pcFastSolid;
  window.addEventListener('pagehide',()=>{try{if(P.PC26Solid===pcFastSolid)delete P.PC26Solid}catch{}if(pcIdle)window.clearTimeout(pcIdle);if(pcGPU)pcGPU.dispose();pcGPU=false},{once:true});

// Cards in a chat share visibility and a frame budget. Each engine retains its own timeline.
  const pcWindows=new WeakMap(),pcActive=new Set();
  function pc26Flow(w,raw){
   const former=pcWindows.get(w);if(former)return former;
   const doc=w.document,out=doc.getElementById('hcpcfx-out');
   if(!out)return;
   const initial=w.innerWidth||doc.documentElement.clientWidth||760;
   const touch=(w.matchMedia?.('(pointer:coarse)').matches||w.navigator.maxTouchPoints>0)&&/Android|iPhone|iPad|Mobile|Macintosh/i.test(w.navigator.userAgent);
   const narrow=initial<=545,mobile=touch||narrow||!!w.__precurePreference?.economy;
   const weak=!!w.__precurePreference?.economy||mobile&&((w.navigator.hardwareConcurrency||8)<=4||(w.navigator.deviceMemory||8)<=3);
   const long=raw.startsWith('合唱\n');
   let model=/^(?:技能|净化)\n(?:SU|FP|DDP|HUG|DP|WW)(?:\n|-0)/.test(raw);
   let demand=0,lastTick=-100,slow=0,pausedAt=0,delay=0,ready=true,near=true,stopped=false,number=0,submitted=0,visible=true;
   const clock=()=>w.performance.now();
   const dpr=Math.min(3,w.devicePixelRatio||1.6);
   const logical=Math.max(145,Math.min(230,initial*.43));
   let scale=mobile?Math.min(.81,Math.max(.49,logical*Math.max(1.9,Math.min(2.32,dpr*1.12))/660)):1;
   if(weak)scale=Math.min(.64,Math.max(.46,scale*.87));
   const state={mobile,narrow,weak,long,scale,accel:'canvas',tier:mobile?(weak?'compact':'mobile'):'full',now:()=>Math.max(0,(ready?clock():pausedAt)-delay)};
   const work=new Map(),token={},held=new Set();
   function freeze(){
    if(ready||stopped||!doc.getAnimations)return;
    for(const motion of doc.getAnimations()){
     if(motion.playState==='running'&&(motion.currentTime!=null||motion.pending)){
      try{motion.pause();held.add(motion)}catch{}
     }
    }
   }
   const wake=()=>{if(!stopped&&ready&&!submitted&&work.size)submitted=w.requestAnimationFrame(tick)};
   state.request=f=>{const id=++number;work.set(id,f);wake();return id};
   state.cancel=id=>{work.delete(id);if(submitted&&!work.size){w.cancelAnimationFrame(submitted);submitted=0}};
   function tick(t){
    submitted=0;
    if(stopped||!ready)return;
    if(!out.isConnected)return clear();
    let budget=state.throttle?46:0;
    if(mobile){
     const count=pcActive.size;
     budget=weak?40:30.6;
     if(long&&weak)budget=46;if(state.throttle)budget=Math.max(budget,46);
     if(count>=2)budget=Math.max(budget,count>3?63:42);
     if(demand>17)budget=Math.max(budget,44);
     if(demand>30 || count>=5)budget=Math.max(budget,62);
     if(demand>49)budget=Math.max(budget,78)
    }else if(pcActive.size>1||demand>13)budget=pcActive.size>=4?47:30.6;
    const local=t-delay;
    if(local-lastTick<budget-.05&&local>=lastTick){wake();return}
    lastTick=local;
    const batch=[...work.keys()],start=clock();
    for(const ticket of batch){
     const fn=work.get(ticket);work.delete(ticket);
     if(fn)try{fn(local)}catch(e){w.console?.warn?.('[光美动效] '+String(e?.message||e).slice(0,150))}
    }
    const spend=Math.max(0,clock()-start);
    {
     demand=demand*.84+Math.min(140,spend)*.16;
     if(spend>20)slow=Math.min(16,slow+1);else if(spend<12)slow=Math.max(0,slow-1);
     if(slow>=4&&model)state.throttle=true;
     if(slow===0)state.throttle=false
    }
    wake()
   }

   function sync(){
    const want=near&&visible&&!doc.hidden&&!state.frozen;
    if(stopped||want===ready)return;
    ready=want;
    if(ready){
     delay+=Math.max(0,clock()-pausedAt);lastTick=-100;
     out.removeAttribute('data-pc-sleep');
     for(const motion of held)if(motion.playState==='paused'){try{motion.play()}catch{}}
     held.clear();pcActive.add(token);wake()
    }else{
     pausedAt=clock();if(submitted)w.cancelAnimationFrame(submitted);submitted=0;
     out.setAttribute('data-pc-sleep','');pcActive.delete(token);freeze();window.setTimeout(freeze,100)
    }
    for(const svg of new Set(Array.from(out.querySelectorAll('animate,animateTransform,animateMotion'),a=>a.ownerSVGElement))){
     try{if(ready){if(svg.__pcStop){svg.unpauseAnimations?.();delete svg.__pcStop}}else if(!svg.animationsPaused?.()){svg.pauseAnimations?.();svg.__pcStop=true}}catch{}
    }
   }
   function clear(){
    if(stopped)return;stopped=true;
    if(submitted)w.cancelAnimationFrame(submitted);
    work.clear();held.clear();pcActive.delete(token);pcWindows.delete(w);eye?.disconnect();scope?.disconnect();
    doc.removeEventListener('visibilitychange',sync);w.removeEventListener('pagehide',clear);
    try{if(w.__pc26Flow===state)delete w.__pc26Flow}catch{}
   }
   let eye,scope;
   const style=doc.createElement('style');
   style.textContent="#hcpcfx-out[data-pc-sleep],#hcpcfx-out[data-pc-sleep] *,#hcpcfx-out[data-pc-sleep] *::before,#hcpcfx-out[data-pc-sleep] *::after{\n animation-play-state:paused!important;transition-duration:0s!important;will-change:auto!important\n}\n#hcpcfx-out[data-pc-mode] .pcx{contain:layout style}\n#hcpcfx-out:is([data-pc-mode=mobile],[data-pc-mode=compact]) .pcx .ww-team::after{animation:none!important;background:none!important}\n#hcpcfx-out:is([data-pc-mode=mobile],[data-pc-mode=compact]) .pcx .ww-team::before{will-change:auto!important}\n#hcpcfx-out:is([data-pc-mode=mobile],[data-pc-mode=compact]) .pcx :is(.sk-chant,.pr-captions,.hf-captions,.tmr-chant){backdrop-filter:none!important;-webkit-backdrop-filter:none!important}\n#hcpcfx-out:is([data-pc-mode=mobile],[data-pc-mode=compact]) .pcx :is(.pr-canvas,.pr-score,.tom-stage,.hgs-canvas,.hi-prop,.tr-scene,.dpl-stage,.wks-stage){filter:none!important}\n#hcpcfx-out:is([data-pc-mode=mobile],[data-pc-mode=compact]) .pcx .chorus :is(.ja,.sj,.zh,.sz,.se){filter:none!important}\n#hcpcfx-out:is([data-pc-mode=mobile],[data-pc-mode=compact]) .pcx .chorus :is(.hp-mote,.dd-face-spark,.ix-crowd,.pg-dust,.kd-petal,.kp-pop,.sx-star,.y5x-flash,.fr-key-spark,.sp-spark,.trp-glint,.cue-glint,.hcFacet,.sx-spark):nth-child(2n+1){animation:none!important;will-change:auto!important;opacity:.42!important;filter:none!important}\n#hcpcfx-out:is([data-pc-mode=mobile],[data-pc-mode=compact]) .pcx .chorus .voice{contain:layout style}\n#hcpcfx-out:is([data-pc-mode=mobile],[data-pc-mode=compact]) .pcx .chorus :is(.hp-machine,canvas,.kt-whip,.wd,.iw){filter:none!important}\n#hcpcfx-out[data-pc-mode=compact] .pcx .chorus :is(.pg-shine,.hpf-star,.cue-trace,.mtf-bud,.sx-trace,.trp-lit,.hp-trace,.kd-flow):nth-child(3n){opacity:.7!important;animation:none!important}\n";
   doc.head.append(style);
   out.dataset.pcMode=state.tier;
   // Intersection of the actual chat frame is authoritative even if the document
   // inside it believes its local body is still inside the viewport.
   if(w.IntersectionObserver){
    eye=new w.IntersectionObserver(all=>{visible=all[all.length-1].isIntersecting;sync()},{threshold:0});
    eye.observe(out)
   }
   try{
    if(w.frameElement&&w.parent!==w&&w.parent.IntersectionObserver){
     scope=new w.parent.IntersectionObserver(a=>{near=a[a.length-1].isIntersecting;sync()},{threshold:0});
     scope.observe(w.frameElement)
    }
   }catch{}
   doc.addEventListener('visibilitychange',sync);
   w.addEventListener('pagehide',clear,{once:true});
   pcWindows.set(w,state);w.__pc26Flow=state;pcActive.add(token);
   state.release=clear;state.suspend=value=>{state.frozen=!!value;sync()};if(doc.hidden)sync();
   return state
  }

P.PC26Flow=pc26Flow;
export default P;
