// Blend the written ink with the moving metallic fill, without cloning lyrics
// or keeping the canvas / 3-D render loop alive on the end card.
function sdFinishInk(win,box,screen,dark,reduced){
 const marker=dark?'finished':'settled',canBlend=win.CSS?.supports?.('color','color-mix(in srgb, #fff 40%, transparent)');
 const faces=dark?'.roles .rolename,.roles .en,.finale .original,.finale .signature span,.finale .signature em,.mini-cap,.mini-cure,.mini-cure em,.mini-person,.mini-verse b,.mini-verse span':'.foil';
 const raised=dark?'.finale .word':'.jd-verdict .jd-cn';
 let atEnd=false,active=[];
 function release(){
   if(!active.length)return;
   box.classList.remove('sd-joining');
   for(const n of active){n.style.removeProperty('--sd-dry-ink');n.style.removeProperty('--sd-lag');n.removeAttribute('data-sd-fill')}
   active.length=0;
 }
 function ended(e){
   if(e.target===screen&&e.animationName==='sdResolveInk')release()
 }
 screen.addEventListener('animationend',ended);
 function finish(end){
   if(end===atEnd)return;
   atEnd=end;
   if(!end){
     release();box.classList.remove(marker);
     return
   }
   if(!reduced&&canBlend){
     // Read the final, intact line once. All style reads precede the writes.
     const records=[];
     for(const node of screen.querySelectorAll(faces+','+raised)){
        if(node.closest('[hidden]'))continue;
        const pseudo=node.matches(raised),v=win.getComputedStyle(node,pseudo?'::after':null);
        if(v.display==='none'||v.visibility==='hidden')continue;
        const ink=v.webkitTextFillColor||v.color;
        const source=v.backgroundImage!=='none'&&(v.backgroundClip==='text'||v.webkitBackgroundClip==='text')?
          v.backgroundImage:'linear-gradient('+ink+','+ink+')';
        const group=node.closest('.q-member,.jd-verdict>.stanza,.jd-mini-list>div,.mini-verse,.finale>.sd-phrase,.sigline,.minor,.jd-badge,.q-banner,.q-closing,.sd-case-reply');
        let delay=2;
        if(node.closest('.sd-case-reply'))delay=17;
        else if(group){
          if(group.matches('.q-closing,.minor,.jd-team'))delay=14;
          else if(group.matches('.sigline,.q-signature'))delay=8;
          else if(group.matches('.q-member,.mini-verse,.stanza,.sd-mini-cue')||group.parentNode?.classList?.contains('jd-mini-list')){
             const i=Array.prototype.indexOf.call(group.parentNode.children,group);
             delay=3+Math.min(11,Math.max(0,i)*2.6)
          }
        }
        records.push([node,source,delay,pseudo])
     }
     for(const [node,source,delay,pseudo]of records){
        node.style.setProperty('--sd-dry-ink',source);
        node.style.setProperty('--sd-lag',delay+'%');
        node.setAttribute('data-sd-fill',pseudo?'relief':'ink');active.push(node)
     }
     if(active.length)box.classList.add('sd-joining')
   }
   box.classList.add(marker)
 }
 finish.dispose=()=>{screen.removeEventListener('animationend',ended);release()};
 return finish
}

// The final prop layer is already transparent and high resolution. Keep that
// drawing and its pose. Only the much smaller transparent sky continues to paint.
function sdRestingSky(win,box,stage,renderer,eco,brief,reduce){
 let layer=null,g=null,task=0,raf=0,then=null,age=0,origin=0,started=false;
 let manualPause=false,inside=true,alive=true,visible=!win.document.hidden,count=0;
 const doc=win.document,group=box.classList.contains('q-four');
 const wait=1000/(eco?14:brief?17:22);
 function cancel(){
   if(task)win.clearTimeout(task);
   if(raf)win.cancelAnimationFrame(raf);
   task=raf=0;then=null
 }
 function canRun(){return alive&&started&&!manualPause&&inside&&visible&&!reduce}
 function loop(){
   if(raf||task||!canRun())return;
   task=win.setTimeout(()=>{task=0;if(canRun())raf=win.requestAnimationFrame(frame)},Math.max(8,wait-8))
 }
 function layerPaint(){
   if(!g||!layer)return;
   g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,layer.width,layer.height);
   g.save();renderer.sky(g,origin+age,age);g.restore();count++
 }
 function frame(ts){
   raf=0;if(!canRun())return;
   const step=then===null?0:Math.min(.135,Math.max(0,(ts-then)*.001));
   then=ts;age+=step;layerPaint();loop()
 }
 function resync(){
   cancel();box.classList.toggle('sd-beyond',!inside||!visible);
   box.classList.toggle('sd-frozen',manualPause);
   if(canRun()){then=win.performance.now();loop()}
 }
 function visibility(){visible=!doc.hidden;resync()}
 const io=!reduce&&win.IntersectionObserver?new win.IntersectionObserver(([entry])=>{
   if(!entry||!alive||inside===entry.isIntersecting)return;
   inside=entry.isIntersecting;resync()
 },{rootMargin:'34px'}):null;
 // Each quartet row is allowed to float when the top banner has left the viewport.
 let observer=null;
 if(group&&!reduce&&win.IntersectionObserver){
   observer=new win.IntersectionObserver(rows=>{
     if(!alive)return;
     for(const r of rows)r.target.classList.toggle('sd-sleep',!r.isIntersecting)
   },{rootMargin:'52px'});
   for(const n of box.querySelectorAll('.q-member,.q-banner,.q-closing'))observer.observe(n)
 }
 if(!reduce){io?.observe(stage);doc.addEventListener('visibilitychange',visibility)}
 function stop(){
   if(!started)return;started=false;cancel();age=0;
   if(layer){layer.width=layer.height=1;layer.remove();layer=null;g=null}
   box.classList.remove('sd-float')
 }
 function set(on,t){
   if(!alive||reduce)return;
   if(!on){stop();return}
   const w=stage.clientWidth,h=stage.clientHeight;
   if(!w||!h)return;
   if(!started){
     origin=t;started=true;
     layer=doc.createElement('canvas');layer.className='sd-rest-sky';layer.setAttribute('aria-hidden','true');
     stage.after(layer);g=layer.getContext('2d',{alpha:true});
     box.classList.add('sd-float');then=win.performance.now()
   }
   const scale=Math.min(eco?1.02:1.35,Math.sqrt((eco?106000:brief?147000:242000)/(w*h)));
   const bw=Math.ceil(w*scale),bh=Math.ceil(h*scale);
   if(layer.width!==bw||layer.height!==bh){layer.width=bw;layer.height=bh}
   layerPaint();loop()
 }
 return {set,freeze(v){manualPause=!!v;resync()},get frames(){return count},dispose(){
    alive=false;stop();cancel();io?.disconnect();observer?.disconnect();doc.removeEventListener('visibilitychange',visibility)
 }}
}
// Small reflected stars at the rim. All positions are in the prop renderer's space.
function sdRestGlint(g,x,y,r,a,phase,tint){
 if(a<.012||r<=0)return;
 g.save();g.translate(x,y);g.rotate(.19+.2*Math.sin(phase*.39));g.globalAlpha=Math.min(a,1);
 const b=g.createRadialGradient(0,0,0,0,0,r*2.28);
 b.addColorStop(0,'#fffef3');b.addColorStop(.21,tint+'b0');b.addColorStop(1,tint+'00');
 g.fillStyle=b;g.fillRect(-r*2.28,-r*2.28,r*4.56,r*4.56);
 g.scale(r/10,r/10);g.beginPath();g.moveTo(0,-13);g.quadraticCurveTo(1,-1.5,9,0);g.quadraticCurveTo(1,1.5,0,13);g.quadraticCurveTo(-1,1.5,-9,0);g.quadraticCurveTo(-1,-1.5,0,-13);
 g.closePath();g.fillStyle='#fffeed';g.fill();g.restore()
}

/* Embedded typefaces · SIL Open Font License 1.1
NotoSansSC — Copyright 2014-2021 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'
NotoSansJP — Copyright 2014-2021 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'
Cinzel — Copyright 2020 The Cinzel Project Authors (https://github.com/NDISCOVER/Cinzel)
GreatVibes — Copyright 2015 The Great Vibes Pro Project Authors (https://github.com/googlefonts/great-vibes)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
http://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.

*/
// Optional case closer. No guessing from the order of names or earlier messages.
const sdCastForCase=[{"id":"SD-01","short":"安娜","name":"明智安娜","cure":"Answer","en":"Cure Answer","ja":"私の答え、見せてあげる！","zh":"我来把答案讲给你听！","hue":"#d8a5ff"},{"id":"SD-02","short":"未来","name":"小林未来","cure":"Mystique","en":"Cure Mystique","ja":"私の答え、見せてあげます！","zh":"就让你看看我的答案！","hue":"#ffadd4"}];
const sdRootCue="合唱\nSD";
function sdCaseNormalize(raw){
 return String(raw??'').trim().replace(/^[【\[]|[】\]]$/g,'').split(/\s*(?:[:：]|\r?\n)\s*/).join('\n')
}
function sdDetectiveFor(token){
 const normalize=v=>String(v).normalize('NFKC').toLowerCase().replace(/^破案人\s*[=＝]\s*/,'').replace(/[\s-]/g,'').replace('é','e');
 const key=normalize(token);
 return sdCastForCase.find(p=>[p.id,p.short,p.name,p.cure,p.en].some(v=>normalize(v)===key))||null
}
function sdReadChorus(raw){
 const clean=sdCaseNormalize(raw);
 if(clean===sdRootCue)return {solver:null};
 if(!clean.startsWith(sdRootCue+'\n'))return null;
 const rest=clean.slice(sdRootCue.length+1);
 if(!rest||rest.includes('\n'))return null;
 const solver=sdDetectiveFor(rest);
 return solver?{solver}:null
}
function sdCaseCue(solver){
 return sdRootCue+(solver?'\n'+solver.short:'')
}
// The group name follows the fourth introduction. A solver responds only after it.
function sdFourScore(lite){
 return lite?{first:4.7,step:1.75,claim:.96,team:11.8,main:13.5}
            :{first:12.8,step:2.4,claim:1.32,team:22.5,main:24.6}
}
function sdCaseTiming(group,lite,solver){
 const main=group?sdFourScore(lite).main:(lite?9.3:18.6);
 const start=group?main:(lite?9.3:18.2);
 return {main,start,duration:solver?+(start+(lite?2.30:2.50)).toFixed(2):main}
}
function sdArtClock(time,lite){
 const part=sdFourScore(lite),end=lite?6.2:21.8,from=part.first;
 return time<=from?time:from+(end-from)*Math.min(1,(time-from)/(part.main-from))
}
// A single signed response is the final item AFTER the collective name.
function sdCaseReply(box,solver,group,lite,make){
 box.dataset.solver=solver?.id||'';
 box.classList.toggle('sd-case-set',!!solver);
 if(!solver)return null;
 const dest=box.querySelector(group?'.q-closing':lite?'.jd-mini-list':'.jd-verdict');
 const owner=dest;
 if(!dest)throw Error('找不到团队唱名');
 dest.dataset.speaker=solver.id;
 const line=make('div','sd-case-reply'+(group?' q-cue q-reply':''));
 line.dataset.speaker=solver.id;line.setAttribute('aria-label',solver.name+'的收尾台词');
 line.style.setProperty('--speaker',solver.hue);
 const jp=make('small','sd-case-jp foil'+(group?' q-original q-jp':''));
 const zh=make('strong','sd-case-zh foil'+(group?' q-spoken':''));
 jp.lang='ja';jp.textContent=solver.ja;zh.textContent=solver.zh;
 const who=make('span','sd-case-name foil'),words=make('div','sd-case-words');
 who.textContent=solver.name;
 words.append(jp,zh);line.append(who,words);dest.append(line);
 const {start}=sdCaseTiming(group,lite,solver);
 let last=-1;
 const update=time=>{
   const phase=Math.max(0,Math.min(1,(time-start)/1.1));
   if(phase===last)return;last=phase;
   const lit=phase>0,rise=Math.min(phase/.34,1);
   line.style.visibility=lit?'visible':'hidden';line.setAttribute('aria-hidden',lit?'false':'true');
   line.style.opacity=String(Math.min(1,phase/.25));
   line.style.transform=phase===1?'none':'translateY('+((1-rise)**2*5.5).toFixed(2)+'px)';
   line.style.setProperty('--sweep',(100*phase).toFixed(2)+'%');
   line.style.setProperty('--shine',Math.sin(phase*Math.PI).toFixed(3));
   line.classList.toggle('answer-shown',lit);
   owner.classList.toggle('sd-has-floor',lit)
 };
 update(0);return update
}

const JDCSS="@font-face{font-family:JDSC;font-style:normal;font-weight:900;font-display:swap;src:url(data:font/woff2;base64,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) format(\"woff2\")}\n@font-face{font-family:JDJP;font-style:normal;font-weight:900;font-display:swap;src:url(data:font/woff2;base64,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) format(\"woff2\")}\n@font-face{font-family:JDScript;font-style:normal;font-weight:400;font-display:swap;src:url(data:font/woff2;base64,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) format(\"woff2\")}\n@font-face{font-family:JDRoman;font-style:normal;font-weight:700;font-display:swap;src:url(data:font/woff2;base64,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) format(\"woff2\")}\n#hcpcfx-out .jd-shell{display:block;position:relative;isolation:isolate;max-width:1000px;margin:0 auto;container-type:inline-size}\n#hcpcfx-out .jd{container-type:inline-size;--line:#ebc676;--ice:#deb9ff;--blush:#ffadd6;--m:clamp(18px,3.26cqw,32px);font:500 15px/1.3 system-ui,'Microsoft YaHei',sans-serif;position:relative;isolation:isolate;display:block;overflow:hidden;text-align:left;color:#fff7f4;user-select:none;-webkit-user-select:none;background:radial-gradient(ellipse at 70% 40%,#803d76,#231333 78%);border-radius:clamp(15px,2.4cqw,23px);border:1px solid #aa769f;box-shadow:0 7px 18px #230d382c}\n.jd *,.jd *:before,.jd *:after{box-sizing:border-box}\n#hcpcfx-out .jd [hidden]{display:none!important}\n#hcpcfx-out .jd canvas{position:absolute;display:block;pointer-events:none;inset:0;height:100%;width:100%;z-index:-2}\n#hcpcfx-out .jd .jd-watch{z-index:-1}\n.jd .jd-screen{position:relative;display:flex;flex-direction:column;justify-content:center;height:clamp(342px,45.7cqw,462px);width:100%;padding:clamp(17px,2.35cqw,25px) var(--m) clamp(29px,3.1cqw,33px)}\n.jd .jd-enclosure{pointer-events:none;position:absolute;z-index:3;inset:0;border-radius:inherit;box-shadow:inset 3.2px 0 0 #f9d394,inset 0 0 0 1px #f4c7778e,inset 0 0 27px #15063062}\n.jd .jd-enclosure:before{content:\"\";position:absolute;inset:6px;border-radius:calc(clamp(15px,2.4cqw,23px) - 5px);border:1px solid #ffe5b456;mask-image:linear-gradient(#000 ,#0001 42%,#0002 69%,#000)}\n.jd .jd-flourish{display:flex;align-items:center;gap:8px;position:absolute;bottom:5px;left:3%;right:3%;pointer-events:none;color:#ffc8ce}\n.jd .jd-flourish:before,.jd .jd-flourish:after{content:\"\";height:1px;flex:1;background:linear-gradient(90deg,transparent,#ffe6b7)}\n.jd .jd-flourish:after{transform:scaleX(-1)}\n.jd .jd-flourish svg{width:84px;height:16px;filter:drop-shadow(0 0 4px #feb3d0aa)}\n.jd .jd-badge{display:inline-flex;align-items:center;align-self:flex-start;max-width:100%;gap:clamp(6px,1.06cqw,12px);border:1px solid #f6ce9a9c;border-radius:48px;background:linear-gradient(110deg,#481e52cb,#70386f8c);padding:6px clamp(10px,1.55cqw,15px) 6px 7px;position:relative;z-index:1;box-shadow:inset 0 0 12px #ffb1f218}\n.jd .jd-mark{display:block;flex-shrink:0;width:clamp(25px,3.3cqw,34px);height:auto}\n.jd .jd-person{display:flex;flex-direction:column;gap:1px;white-space:nowrap}\n.jd .jd-person b{font:900 clamp(12.5px,1.6cqw,16px)/1.13 'JDSC','Microsoft YaHei',sans-serif;letter-spacing:.04em;color:#fffcff}\n.jd .jd-person small{font:700 clamp(10px,1.21cqw,13px)/1.3 Georgia,serif;color:var(--ice)}\n.jd .jd-person.pink small{color:#ffd0e4}\n.jd .jd-badge .joint{font:400 21px Georgia,serif;color:#ffdcab;opacity:.91}\n.jd .jd-lines{position:relative;flex:1;display:block;width:47%;min-width:0;margin-top:clamp(12px,2.1cqw,23px)}\n.jd .jd-page{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-evenly;align-items:flex-start;gap:clamp(6px,1.05cqw,14px);transform-origin:0 52%}\n.jd .jd-page .stanza{display:flex;align-items:flex-start;flex-direction:column;position:relative;width:max-content;max-width:100%;gap:clamp(2px,.52cqw,6px);margin:0;transform-origin:0 50%;will-change:auto}\n.jd .jd-eyebrow{display:inline-block;font:700 clamp(12px,1.62cqw,16px)/1.31 'JDRoman',Georgia,serif;letter-spacing:.044em;white-space:nowrap;line-height:1.4;color:#ffe6f2;text-shadow:0 0 9px #f183df64,0 1.5px 0 #32123f}\n.jd .jd-cn{--foil1:#fff0c5;--foil2:#d1a0ff;--foil3:#9643d2;position:relative;display:inline-block;white-space:nowrap;font:900 clamp(23px,3.54cqw,37px)/1.25 'JDSC','Microsoft YaHei',sans-serif;letter-spacing:.02em;color:#69307d;text-shadow:1px 2px 0 #311035;isolation:isolate;-webkit-text-stroke:.124em #ffe8c9}\n.jd .jd-cn:after{position:absolute;display:block;inset:0;content:attr(data-copy);text-shadow:none;background:linear-gradient(170deg,var(--foil1),var(--foil2) 32%,var(--foil3) 60%,#4e186e 76%,var(--foil2));background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent;-webkit-text-stroke:0;color:transparent}\n.jd .jd-cn.pink,.jd .pink .jd-cn{--foil1:#fff7dc;--foil2:#ffb5d7;--foil3:#d33888}\n.jd .jd-lit{position:absolute;inset:-.08em -.14em;pointer-events:none;overflow:visible;mix-blend-mode:screen}\n.jd .jd-lit:after{content:\"\";position:absolute;left:var(--shine,0%);top:39%;width:.92em;aspect-ratio:1;transform:translate(-50%,-50%);background:#fff9d8;filter:drop-shadow(0 0 6px #ffd1e7);clip-path:polygon(50% 0,58% 41%,95% 48%,59% 55%,50% 97%,42% 58%,0 48%,41% 41%);opacity:var(--strength,0)}\n.jd .jd-open .jd-cn{font-size:clamp(27px,4cqw,40px)}\n.jd .jd-intro .jd-open:first-child .jd-cn{font-size:clamp(34px,5.24cqw,51px)}\n.jd .jd-divider{flex:0 0 1px;position:relative;background:linear-gradient(90deg,#ffdb95,#edb77b69,transparent);width:89%;margin:.25em 0}\n.jd .jd-divider:after{content:\"\";display:block;position:absolute;left:7%;top:-3px;width:7px;height:7px;transform:rotate(45deg);background:#ffe59f;box-shadow:0 0 7px #ff94d9}\n.jd .jd-page.jd-ticks{gap:5px;justify-content:space-evenly}\n.jd .tickrow{display:flex;align-items:center;gap:clamp(10px,1.38cqw,14px);transform-origin:0 50%}\n.jd .hour{display:grid;place-items:center;flex-shrink:0;position:relative;width:clamp(41px,5.6cqw,57px);aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 32% 21%,#fffeff,#c67fff 34%,#68308b 63%,#30114f 78%,#edbfff);border:1px solid #ffe6a9;box-shadow:0 0 0 3px #f8d7872d,inset 0 0 0 3px #50204445,0 0 18px #c06dff54}\n.jd .hour b{display:block;font:italic 700 clamp(24px,3.82cqw,38px)/1 Georgia,serif;color:#fff6ee;text-shadow:0 1px 1px #692953}\n.jd .tickrow:nth-child(2) .hour{background:radial-gradient(circle at 32% 21%,#fffeff,#ff94c6 34%,#b83475 63%,#64144c 78%,#ffddfc)}\n.jd .tickrow:nth-child(3) .hour{background:radial-gradient(circle at 32% 21%,#fffeff,#ffe689 34%,#d68029 63%,#8b3a23 78%,#ffefba)}\n.jd .tickrow .jd-cn{font-size:clamp(22px,3.54cqw,35px)}\n.jd .jd-verdict .jd-cn{font-size:clamp(18px,2.89cqw,29px);-webkit-text-stroke:.09em #5c2b78;--foil1:#fff3f6;--foil2:#efd5ff;--foil3:#e5afff;text-shadow:0 2px 1px #210d31}\n.jd .jd-verdict .pink .jd-cn{--foil2:#ffe9ed;--foil3:#ffbcdc;-webkit-text-stroke-color:#842764}\n.jd .jd-verdict .jd-cn:after{background-image:linear-gradient(177deg,#fff6ea,var(--foil2) 53%,var(--foil3) 73%,#fff5cd)}\n.jd .jd-sign{position:relative;display:inline-flex;align-items:baseline;color:#fbe4ff;font:700 clamp(26px,4.03cqw,42px)/1.12 'JDRoman',Georgia,serif;gap:.2em;white-space:nowrap;letter-spacing:-.04em;filter:drop-shadow(0 2px 1px #30143e) drop-shadow(0 0 8px #e987ff60);margin-top:-.01em}\n.jd .jd-sign b{font:inherit;letter-spacing:inherit}\n.jd .jd-sign em{font:400 1.52em/.86 'JDScript',Georgia,serif;letter-spacing:.01em;transform:rotate(-5deg);transform-origin:0 50%;padding:.31em .21em .29em .08em;margin:-.31em -.21em -.29em -.08em;color:#dfafff}\n.jd .pink .jd-sign em{color:#ffacd3}\n.jd .jd-team{position:relative;padding-top:clamp(8px,1.5cqw,16px);margin-top:2px}\n.jd .jd-team:before{content:\"\";height:1px;width:110%;position:absolute;left:0;top:0;background:linear-gradient(90deg,#fad499,#e78eac99,transparent)}\n.jd .jd-team .jd-cn{font-size:clamp(24px,3.87cqw,40px);--foil1:#fff8d5;--foil2:#ffbbdb;--foil3:#c6359d;-webkit-text-stroke:.103em #ffebae}\n.jd .jd-team .jd-eyebrow{font-size:clamp(12px,1.48cqw,16px);color:#ffdeac;letter-spacing:.055em}\n.jd .jd-page.jd-verdict{gap:clamp(9px,1.5cqw,18px);justify-content:space-evenly}\n.jd .jd-verdict .stanza{gap:clamp(1px,.32cqw,4px)}\n.jd .jd-mini-head{display:flex;flex-direction:column;gap:4px}\n.jd .jd-mini-head .jd-sign{font-size:clamp(24px,3.4cqw,34px)}\n.jd .jd-mini-head .jd-sign em{font-size:1.38em}\n.jd .jd-names{font:900 clamp(11px,1.52cqw,15px)/1.35 JDSC,sans-serif;color:#fff0f3;letter-spacing:.09em}\n.jd .jd-mini-list{display:grid;grid-template-columns:1fr 1fr;gap:14px 21px;border-top:1px solid #fae3b673;margin-top:17px;position:relative;padding-top:14px}\n.jd .jd-mini-list>div{border-left:1px solid #ffcbac;padding:0 0 0 10px;position:relative}\n.jd .jd-mini-list>div:before{content:\"\";width:6px;height:6px;background:#ffe6ae;position:absolute;left:-3.5px;top:5px;transform:rotate(45deg)}\n.jd .jd-mini-list :is(b,span){display:block;font-size:clamp(12px,1.62cqw,15px);font-family:system-ui,'Microsoft YaHei',sans-serif;line-height:1.48}\n.jd .jd-mini-list b{font-weight:700;color:#fff1d9}.jd .jd-mini-list span{color:#f5dcff}\n.jd.jd-brief .jd-screen{height:auto;min-height:330px;padding-bottom:40px}\n.jd.jd-brief .jd-mini-head{width:54%;min-height:clamp(130px,18cqw,180px);justify-content:center;gap:clamp(10px,1.25cqw,15px)}\n.jd .jd-wheel .jd-eyebrow,.jd .jd-ticks .jd-eyebrow{font-family:JDJP,'Yu Gothic',sans-serif;font-weight:900;letter-spacing:.035em}\n.jd.inspecting .jd-screen>*{display:none!important}\n.jd .jd-verdict .jd-sign{margin-top:.12em}\n.jd .jd-verdict .jd-sign em{transform:rotate(-4deg)}\n.jd .jd-verdict .jd-team{margin-top:3px}\n.jd .jd-verdict .stanza{padding-bottom:2px}\n.jd .jd-mini-list>div:nth-child(7){grid-column:1/-1}\n.jd .jd-mini-list>div:nth-child(7) b{font-family:JDRoman,Georgia,serif;color:#ffe6bc}\n.jd .jd-mini-list>div:nth-child(7) span{font-weight:700}\n.jd.jd-brief .jd-mini-list{padding-right:8px}\n#hcpcfx-out .jd .jd-replay{display:grid;position:absolute;place-items:center;z-index:7;bottom:clamp(11px,2.2cqw,19px);right:clamp(11px,2.3cqw,20px);height:clamp(34px,4.86cqw,43px);width:clamp(34px,4.86cqw,43px);border:1px solid #ffedc7a1;border-radius:50%;padding:0;margin:0;background:#3c1d4c1f;color:#fff2cd;opacity:.77;cursor:pointer;touch-action:manipulation;transition:opacity .18s,background .18s;box-shadow:none;appearance:none}\n#hcpcfx-out .jd .jd-replay:is(:hover,:focus-visible){opacity:1;background:#83256770;outline:1px solid #fff2d5;outline-offset:2px}\n.jd .jd-replay:after{content:\"\";position:absolute;inset:-5px;border-radius:50%}\n.jd .jd-replay svg{display:block;width:58%;height:58%}\n.jd.inspecting .jd-screen{visibility:hidden;height:clamp(405px,54cqw,560px)}\n.jd.inspecting .jd-enclosure,.jd.inspecting .jd-flourish{display:none}\n.jd.inspecting{cursor:grab;touch-action:none}\n.jd.inspecting:active{cursor:grabbing}\n@container (min-width:560px) and (max-width:700px){\n .jd .jd-sign{font-size:4.32cqw}\n .jd .jd-verdict .jd-cn{font-size:2.94cqw}\n .jd .jd-team .jd-cn{font-size:3.88cqw}\n .jd .jd-badge{gap:6px;padding:6px 9px 6px 6px}\n .jd .jd-badge .joint{font-size:16px}\n .jd .jd-person small{font-size:9.4px}\n .jd .jd-mark{width:23px}\n}\n@container(max-width:559px){\n .jd .jd-screen{height:clamp(445px,129cqw,614px);padding:13px 17px 26px}\n .jd .jd-badge{align-self:center;padding:5px 13px 5px 7px;gap:9px}\n .jd .jd-badge .joint{font-size:16px}.jd .jd-person small{font-size:10px}.jd .jd-person b{font-size:12px}\n .jd .jd-lines{width:100%;margin:0;flex:0 0 40.5%;margin-top:auto}\n .jd .jd-page{gap:6px;align-items:center;justify-content:center}\n .jd .jd-page .stanza{align-items:center;gap:2px;max-width:100%;transform-origin:50% 50%}\n .jd .jd-open .jd-cn{font-size:clamp(25px,6.89cqw,34px)}\n .jd .jd-intro .jd-open:first-child .jd-cn{font-size:clamp(27px,7.14cqw,35px)}\n .jd .jd-divider{margin:3px 0;width:69%;background:linear-gradient(90deg,transparent,#ffda9f,transparent)}\n .jd .jd-divider:after{left:50%}\n .jd .jd-eyebrow{font-size:clamp(11px,3.2cqw,15px)}\n .jd .tickrow .hour{width:clamp(33px,9cqw,41px)}\n .jd .tickrow .hour b{font-size:clamp(22px,6.9cqw,33px)}\n .jd .tickrow .jd-cn{font-size:clamp(18px,5.35cqw,26px)}\n .jd .jd-page.jd-ticks{flex-direction:column;align-items:flex-start;left:12%;justify-content:space-evenly;gap:4px}\n .jd .jd-page.jd-ticks .stanza{align-items:flex-start;gap:0}\n .jd .jd-page.jd-ticks .jd-cn{font-size:clamp(17px,5.3cqw,26px)}\n .jd .jd-page.jd-verdict .stanza{padding-bottom:0}\n .jd .jd-page.jd-verdict .jd-sign{margin-top:.12em}\n .jd .jd-page.jd-ticks .jd-eyebrow{font-size:clamp(10px,2.81cqw,14px)}\n .jd .jd-page.jd-verdict{gap:5px;justify-content:space-evenly}\n .jd .jd-verdict .jd-cn{font-size:clamp(14px,4.3cqw,18px)}\n .jd .jd-sign{font-size:clamp(18px,5.7cqw,26px)}\n .jd .jd-sign em{font-size:1.43em}\n .jd .jd-team{padding-top:6px;margin-top:1px}\n .jd .jd-team:before{left:-5%;background:linear-gradient(90deg,transparent,#f7cf94,transparent)}\n .jd .jd-team .jd-cn{font-size:clamp(19px,5.7cqw,28px)}\n .jd .jd-team .jd-eyebrow{font-size:clamp(9px,2.93cqw,13px)}\n .jd .jd-page .jd-team{gap:0}\n .jd.jd-brief .jd-screen{padding:16px 15px 40px;min-height:480px}\n .jd.jd-brief .jd-mini-head{align-items:center;justify-content:flex-start;min-height:0;width:100%;gap:7px}\n .jd.jd-brief .jd-mini-head .jd-sign{font-size:clamp(18px,5.45cqw,25px)}\n .jd.jd-brief .jd-mini-head .jd-sign:last-child{margin-top:1px}\n .jd.jd-brief .jd-mini-list{grid-template-columns:1fr;margin-top:clamp(193px,58cqw,260px);gap:9px;padding-top:11px}\n .jd.jd-brief .jd-watch{mask-image:none}\n .jd.jd-brief .jd-names{font-size:12px}\n .jd.inspecting .jd-screen{height:clamp(310px,94cqw,433px)}\n}\n@container(max-width:290px){\n .jd .jd-screen{padding-inline:10px}\n .jd .jd-badge{gap:5px;padding-inline:6px 10px}\n .jd .jd-badge .joint{font-size:11px}\n .jd .jd-mark{width:21px}\n .jd .jd-person small{font-size:9.5px}\n .jd .jd-page.jd-ticks{left:5%}\n .jd .jd-page.jd-verdict .jd-team .jd-cn{font-size:6.32cqw}\n .jd .jd-page.jd-verdict .jd-sign{font-size:6.45cqw}\n .jd .jd-page.jd-verdict .stanza{max-width:100%}\n .jd .jd-team{align-self:center;margin-right:5%}\n #hcpcfx-out .jd .jd-replay{right:8px;bottom:10px;width:30px;height:30px}\n}\n@media(prefers-reduced-motion:reduce){.jd.settled .jd-screen .foil,.jd.settled .jd-screen .jd-cn:after{animation-play-state:paused!important}}\n\n/* Letter entrances use the player clock. Only the fixed end card has a continuing animation. */\n.jd .jd-letter{position:relative;display:inline-block;vertical-align:baseline;transform-origin:50% 80%;line-height:inherit;white-space:pre}\n.jd .jd-cn.singing:after{display:none}\n.jd .jd-cn.singing .jd-letter:after,.jd .jd-cn.singing .jd-letter:before{\n content:attr(data-symbol);position:absolute;inset:0;white-space:pre;text-shadow:none;pointer-events:none;line-height:inherit;-webkit-text-stroke:0;\n}\n.jd .jd-cn.singing .jd-letter:before{color:transparent;background:linear-gradient(170deg,var(--foil1),var(--foil2) 32%,var(--foil3) 60%,#4e186e 76%,var(--foil2));background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent}\n.jd .jd-verdict .jd-cn.singing .jd-letter:before{background-image:linear-gradient(177deg,#fff6ea,var(--foil2) 53%,var(--foil3) 73%,#fff5cd)}\n.jd .jd-cn.singing .jd-letter:after{color:#fff8d4;opacity:calc(var(--light,0) * .85);text-shadow:0 0 .09em #ffdd9d,0 0 .19em #f992c2;-webkit-text-stroke:.026em #ad4e87}\n.jd .jd-cn .jd-lit{z-index:2;mix-blend-mode:normal;inset:0 .03em 0 0;pointer-events:none;overflow:visible}\n.jd .jd-cn .jd-lit:after{top:7%;width:.55em;opacity:var(--strength,0);background:radial-gradient(#fff 25%,#fff0b5 75%,#fff4bf);filter:drop-shadow(0 0 3px #ffe99a)}\n.jd .jd-cn .jd-lit:before{content:'';position:absolute;left:var(--shine,0%);top:10%;transform:translate(-100%,-50%);width:1.42em;height:1.65px;background:linear-gradient(90deg,#ffe77700,#fff7d2);opacity:var(--strength,0);box-shadow:0 0 6px #ff9cd8}\n.jd .jd-divider{transform-origin:0 50%}\n.jd .jd-eyebrow.inked,.jd .jd-sign.inked :is(b,em),.jd .jd-mini-list .sung :is(b,span){\n --ink:#e1bdff;color:transparent;text-shadow:none;-webkit-text-fill-color:transparent;\n background-image:linear-gradient(103deg,var(--ink) calc(var(--pen) - 26%),#ffb2ee calc(var(--pen) - 15%),#fffabe calc(var(--pen) - 7%),#fff  var(--pen),#ffd077 calc(var(--pen) + 7%),var(--ink) calc(var(--pen) + 21%));\n -webkit-background-clip:text;background-clip:text;\n}\n.jd .jd-eyebrow.inked{--ink:#ffe0f1}\n.jd .jd-sign.inked b{--ink:#ffe3ff}\n.jd .pink .jd-sign.inked em,.jd .jd-sign.pink.inked em,.jd .pink .jd-eyebrow.inked{--ink:#ffabd5}\n.jd .jd-sign.inked:after{\n content:'';position:absolute;left:7%;bottom:-.02em;width:91%;height:.27em;opacity:var(--cue,0);border-bottom:1.8px solid #fff5ae;border-radius:50%;\n transform-origin:left center;transform:rotate(-2deg) scaleX(var(--tail,.82));filter:drop-shadow(0 0 5px #fc92ec);pointer-events:none;\n}\n.jd .jd-sign.inked:before{\n content:'';position:absolute;left:clamp(2%,var(--pen,0%),100%);top:80%;width:.58em;aspect-ratio:1;opacity:var(--cue,0);\n transform:translate(-45%,-30%);clip-path:polygon(50% 0%,59% 41%,93% 50%,59% 59%,50% 100%,41% 59%,7% 50%,41% 41%);background:#fff9cc;z-index:3\n}\n.jd .jd-ticks .hour:before,.jd .jd-ticks .hour:after{content:'';position:absolute;inset:-.13em;border-radius:50%;pointer-events:none;opacity:var(--beat,0)}\n.jd .jd-ticks .hour:before{box-shadow:0 0 12px #fff1a3,inset 0 0 8px #ffe29c}\n.jd .jd-ticks .hour:after{transform:scale(var(--rad,1));border:1.4px solid #fff2cd}\n.jd .jd-mini-list .sung:before{transform:rotate(45deg) scale(calc(1 + .79 * var(--cue,0)));box-shadow:0 0 7px #fff5ba,0 0 13px #ffa1cd}\n.jd .jd-mini-list .sung :is(b,span){--ink:#ffefe1;width:fit-content;max-width:100%}\n.jd .jd-mini-list .sung span{--ink:#e5baff}\n.jd .jd-mini-list .sung:nth-child(even) span{--ink:#ffb4d9}\n.jd .jd-mini-list .sung:after{content:'';position:absolute;pointer-events:none;left:-3px;top:-2px;bottom:-2px;width:100%;border-left:2px solid #ffe189;opacity:var(--cue,0);background:linear-gradient(90deg,#ffa9d735,transparent 84%);border-radius:2px}\n\n/* No important background shorthand here. Its implicit position would override the travelling highlight. */\n@keyframes jdRibbon{from{background-position:0 50%,0 50%}to{background-position:var(--period) 50%,0 50%}}\n.jd.settled .jd-screen .foil,.jd.settled .jd-screen .jd-cn:after{\n --period:176px;--seconds:3.5s;--phase:-.3s;--edge:#d593fa;--field:#ffdfff;--lit:#ffce73;--glint:#fffde7;--prism:#aae7ff;\n color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;\n --sd-wet-ink:linear-gradient(104deg,color-mix(in srgb,var(--edge) var(--sd-fraction),transparent) 0%,color-mix(in srgb,var(--field) var(--sd-fraction),transparent) 17%,color-mix(in srgb,var(--prism) var(--sd-fraction),transparent) 31%,color-mix(in srgb,var(--field) var(--sd-fraction),transparent) 40%,color-mix(in srgb,var(--lit) var(--sd-fraction),transparent) 48%,color-mix(in srgb,var(--glint) var(--sd-fraction),transparent) 53%,color-mix(in srgb,#fff var(--sd-fraction),transparent) 56%,color-mix(in srgb,var(--lit) var(--sd-fraction),transparent) 62%,color-mix(in srgb,var(--field) var(--sd-fraction),transparent) 73%,color-mix(in srgb,var(--edge) var(--sd-fraction),transparent) 100%);background-image:linear-gradient(104deg,var(--edge) 0%,var(--field) 17%,var(--prism) 31%,var(--field) 40%,var(--lit) 48%,var(--glint) 53%,#fff 56%,var(--lit) 62%,var(--field) 73%,var(--edge) 100%)!important;\n background-repeat:repeat-x!important;background-size:var(--period) 100%!important;background-clip:text!important;-webkit-background-clip:text!important;\n animation:jdRibbon var(--seconds) linear var(--phase) infinite\n}\n.jd.settled .jd-screen .jd-badge .foil{--edge:#d597ff;--field:#ffdcff;--prism:#aff5ff;--period:102px;--seconds:2.9s;--phase:-1.34s}\n.jd.settled .jd-screen .jd-badge small.foil{--period:98px;--seconds:2.77s;--phase:-.75s}\n.jd.settled .jd-screen .jd-badge .pink .foil{--edge:#ff89c5;--field:#ffd8ee;--prism:#fff5a7;--phase:-2.05s}\n.jd.settled .jd-screen .jd-badge .pink small.foil{--phase:-1.08s}\n.jd.settled .jd-screen .jd-verdict .jd-cn:after{--edge:#d292ff;--field:#f5cdff;--lit:#ffd473;--prism:#b7f3ff;--period:192px;--phase:-.58s;--seconds:3.82s}\n.jd.settled .jd-screen .pink .foil,.jd.settled .jd-screen .jd-verdict .pink .jd-cn:after{--edge:#ff83bf;--field:#ffdcf2;--prism:#ffd487;--lit:#ffbed3;--phase:-1.85s}\n.jd.settled .jd-screen .jd-sign b.foil{--period:140px;--seconds:3.12s;--phase:-1.65s}\n.jd.settled .jd-screen .jd-sign em.foil{--period:200px;--seconds:3.35s;--phase:-.87s;--edge:#c687ff;--field:#f0caff;--prism:#90eaff;--lit:#ffd184}\n.jd.settled .jd-screen .jd-sign.pink em.foil{--period:224px;--seconds:3.9s;--phase:-2.3s;--edge:#ff77c0;--field:#ffbae1;--prism:#ffc3c5;--lit:#ffde8b}\n.jd.settled .jd-screen .jd-sign.pink b.foil{--phase:-.3s}\n.jd.settled .jd-screen .jd-verdict .jd-team .jd-cn:after{\n --period:235px;--seconds:3.93s;--phase:-1.42s;\n --sd-wet-ink:linear-gradient(108deg,color-mix(in srgb,#631865 var(--sd-fraction),transparent),color-mix(in srgb,#ab2f8e var(--sd-fraction),transparent) 19%,color-mix(in srgb,#d14ba4 var(--sd-fraction),transparent) 29%,color-mix(in srgb,#771368 var(--sd-fraction),transparent) 39%,color-mix(in srgb,#ac237a var(--sd-fraction),transparent) 48%,color-mix(in srgb,#ff99cc var(--sd-fraction),transparent) 56%,color-mix(in srgb,#fff4b5 var(--sd-fraction),transparent) 59%,color-mix(in srgb,#ff9fc4 var(--sd-fraction),transparent) 62%,color-mix(in srgb,#bf3188 var(--sd-fraction),transparent) 68%,color-mix(in srgb,#64186c var(--sd-fraction),transparent) 84%,color-mix(in srgb,#631865 var(--sd-fraction),transparent));background-image:linear-gradient(108deg,#631865,#ab2f8e 19%,#d14ba4 29%,#771368 39%,#ac237a 48%,#ff99cc 56%,#fff4b5 59%,#ff9fc4 62%,#bf3188 68%,#64186c 84%,#631865)!important\n}\n.jd.settled .jd-screen .jd-team .jd-eyebrow.foil{--period:169px;--edge:#ffacda;--lit:#fff3a8;--seconds:3.4s;--phase:-1.05s}\n.jd.settled .jd-screen .jd-mini-list .foil{--period:142px;--seconds:3.5s;--phase:-.6s}\n.jd.settled .jd-screen .jd-mini-list>div:nth-child(even) .foil{--edge:#ff91bf;--field:#ffe0f1;--prism:#ffdf9d;--phase:-1.96s}\n.jd.settled .jd-screen .jd-mini-list>div:nth-child(3n) .foil{--phase:-2.8s}\n.jd.settled .jd-screen .jd-mini-list span.foil{--seconds:3.8s;--lit:#ffd27c}\n.jd.settled .jd-screen .jd-mini-list>div:last-child .foil{--edge:#ffbfa8;--field:#fff4cd;--prism:#ff9fd2;--phase:-1.52s}\n.jd.settled .jd-lit{display:none}\n.jd.settled.eco .jd-screen .foil,.jd.settled.eco .jd-screen .jd-cn:after{animation-timing-function:steps(84,end)}\n.jd:is(.still,.away) .jd-screen .foil,.jd:is(.still,.away) .jd-screen .jd-cn:after,html.pc-paused .jd.settled .jd-screen *,html.pc-paused .jd.settled .jd-screen *:after,.jd.inspecting .jd-screen *{animation-play-state:paused!important}\n@container(max-width:559px){.jd .jd-divider{transform-origin:50% 50%}}\n@media(prefers-reduced-motion:reduce){\n .jd.settled .jd-screen .foil,.jd.settled .jd-screen .jd-cn:after{animation-play-state:paused!important}\n}\n\n/* Prefix and personalized closing live inside the original chant typography. */\n.jd .jd-sign .sd-detective,.q-four .q-autograph .sd-detective{\n font:900 .585em/1.22 JDSC,'Microsoft YaHei',sans-serif;letter-spacing:.02em;color:#ffe6ad;\n display:inline-block;white-space:nowrap;align-self:baseline;margin-right:.065em;text-shadow:0 .08em .14em #260b35\n}\n.jd .jd-sign,.q-four .q-autograph{align-items:baseline}\n.jd .jd-sign.inked .sd-detective{color:#ffeab0}\n.jd .jd-person small{white-space:nowrap}\n.jd .sd-case-reply,.q-four .q-oath .sd-case-reply{\n display:flex;flex-direction:column;align-items:flex-start;position:relative;justify-content:center;\n min-width:0;max-width:100%;margin:3px 0 0;gap:2px;\n padding:2px 0 2px 12px;border-left:2px solid var(--speaker);line-height:1.36;visibility:hidden;\n background:linear-gradient(100deg,color-mix(in srgb,var(--speaker) 11%,transparent),transparent 97%);\n isolation:isolate\n}\n.jd .sd-case-reply:before{\n content:\"\";position:absolute;left:-1px;top:50%;height:6px;width:6px;transform:translate(-50%,-50%) rotate(45deg);\n background:#ffe4a6;box-shadow:0 0 6px var(--speaker)\n}\n.jd .sd-case-reply:after{\n content:\"\";position:absolute;inset:-1px -1px -1px 0;pointer-events:none;\n background:linear-gradient(107deg,transparent,rgba(255,252,220,.29),transparent) no-repeat;\n background-size:38% 100%;background-position:var(--sweep) 50%;opacity:var(--shine,0)\n}\n.jd .sd-case-reply .sd-case-jp,.jd .sd-case-reply .sd-case-zh{white-space:nowrap;letter-spacing:.01em;display:inline-block}\n.jd .sd-case-reply .sd-case-jp{font:900 clamp(10px,1.28cqw,14px)/1.35 JDJP,'Yu Gothic',sans-serif;color:var(--speaker)}\n.jd .sd-case-reply .sd-case-zh{font:900 clamp(14px,2.02cqw,21px)/1.35 JDSC,'Microsoft YaHei',sans-serif;color:#ffebaf;text-shadow:0 1px 2px #1e0c2b}\n.jd.settled .sd-case-reply .sd-case-zh.foil{--edge:var(--speaker);--field:#fff1b9;--lit:#fffaff;--period:164px}\n.jd .jd-mini-list .sd-case-reply{padding-left:8px;margin:5px 0}\n.jd .jd-mini-list .sd-case-reply .sd-case-jp{font-size:clamp(10px,1.25cqw,13px)}\n.jd .jd-mini-list .sd-case-reply .sd-case-zh{font-size:clamp(13px,1.65cqw,16px)}\n.jd.sd-watch-pair .jd-page.jd-verdict .jd-sign{font-size:clamp(20px,3.73cqw,38px)}\n.jd.sd-watch-pair.sd-case-set:not(.jd-brief):not(.inspecting) .jd-screen{height:calc(clamp(342px,45.7cqw,462px) + clamp(51px,6.3cqw,67px))}\n.jd.sd-watch-pair .jd-awake .jd-cn{font-size:clamp(19px,3.66cqw,38px)}\n.jd.sd-watch-pair .jd-awake .sd-awake-spacer{display:inline-block;width:.41em}\n.jd.sd-watch-pair .jd-person small{font-size:clamp(9.35px,1.15cqw,12px)}\n.jd.sd-watch-pair .jd-person .sd-id-prefix,.jd.q-effect .jd-person .sd-id-prefix{font-family:JDSC,sans-serif;font-size:.93em;letter-spacing:0}\n.jd .jd-sign .sd-detective,.q-four .q-autograph .sd-detective{font-weight:900}\n.q-four .q-autograph{font-size:clamp(13px,1.99cqw,20.1px);gap:.13em}\n.q-four .q-autograph .sd-detective{font-size:.64em}\n.q-four .q-member[data-speaker]{--solo-line:var(--who)}\n.q-four .q-member.sd-has-floor{border-color:var(--who);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--who) 45%,transparent)}\n.q-four .q-member.sd-has-floor .q-person .q-mark{box-shadow:0 0 12px var(--who)}\n.q-four .q-oath .sd-case-reply .sd-case-jp{font-size:clamp(10px,1.36cqw,14px)}\n.q-four .q-oath .sd-case-reply .sd-case-zh{font-size:clamp(14px,1.95cqw,20px)}\n.jd.q-effect:not(.q-four) .jd-verdict .jd-sign{font-size:clamp(26px,4.42cqw,45px)}\n.jd.q-effect:not(.q-four) .jd-mini-head .jd-sign{font-size:clamp(23px,4.07cqw,43px)}\n@container(min-width:560px) and (max-width:715px){\n .q-four .q-autograph{font-size:2.02cqw}\n .q-four .q-autograph .sd-detective{font-size:.656em}\n}\n@container(max-width:559px){\n .jd.sd-watch-pair .jd-awake .jd-cn{font-size:clamp(18px,6.95cqw,32px)}\n .jd.sd-watch-pair .jd-page.jd-verdict .jd-sign{font-size:clamp(18px,5.83cqw,26px)}\n .jd.sd-watch-pair.sd-case-set:not(.jd-brief):not(.inspecting) .jd-screen{height:calc(clamp(445px,129cqw,614px) + 61px)}\n .jd.sd-watch-pair.sd-case-set .jd-lines{flex-basis:48.5%}\n .jd.sd-watch-pair .jd-person small{font-size:clamp(8.15px,2.55cqw,10.8px)}\n .jd.sd-watch-pair .jd-badge{padding-inline:6px 9px;gap:clamp(4px,1.74cqw,10px)}\n .jd.sd-watch-pair .jd-mark{width:clamp(19px,6.2cqw,26px)}\n .jd.sd-watch-pair .jd-badge .joint{font-size:12px}\n .jd .sd-case-reply .sd-case-jp,.q-four .q-oath .sd-case-reply .sd-case-jp{font-size:clamp(10.25px,3.08cqw,13px)}\n .jd .sd-case-reply .sd-case-zh,.q-four .q-oath .sd-case-reply .sd-case-zh{font-size:clamp(13.35px,4.12cqw,18px)}\n .jd.sd-watch-pair .jd-verdict .sd-case-reply{align-items:center;margin-top:3px;padding-inline:8px}\n .jd.sd-watch-pair .jd-verdict .sd-case-reply:before{width:4.9px;height:4.9px}\n .q-four .q-autograph{font-size:clamp(13.5px,4.94cqw,23.5px)}\n .q-four .q-autograph .sd-detective{font-size:.64em}\n .jd.q-effect:not(.q-four) .jd-verdict .jd-sign{font-size:clamp(20px,7.08cqw,33px)}\n .jd.q-effect:not(.q-four) .jd-mini-head .jd-sign{font-size:clamp(19px,6.22cqw,30px)}\n}\n@container(max-width:315px){\n .jd.sd-watch-pair .jd-badge{gap:4px;padding-inline:5px}\n .jd.sd-watch-pair .jd-person small{font-size:clamp(7.3px,2.65cqw,8.3px)}\n .jd.sd-watch-pair .jd-person b{font-size:11.25px}\n .jd.sd-watch-pair .jd-mini-head .jd-sign{font-size:5.72cqw}\n .q-four .q-autograph{font-size:4.90cqw}\n}\n\n/* Every solver line shares the same position, after the common team name. */\n.jd .sd-case-reply,.jd .q-closing .sd-case-reply{\n display:flex;position:relative;flex-direction:row;align-items:center;justify-content:flex-start;\n gap:clamp(7px,1.14cqw,13px);margin:0;padding:3px 4px 3px 10px;\n border-left:1.5px solid var(--speaker);border-radius:2px 13px 13px 2px;\n color:var(--speaker);max-width:100%;align-self:flex-start;\n background:linear-gradient(98deg,color-mix(in srgb,var(--speaker) 16%,transparent),transparent 97%)\n}\n.jd .sd-case-reply .sd-case-name{\n font:900 clamp(11px,1.45cqw,15px)/1.37 JDSC,'Microsoft YaHei',sans-serif;\n white-space:nowrap;display:inline-block;letter-spacing:.035em;color:var(--speaker);margin:0\n}\n.jd .sd-case-reply .sd-case-words{display:flex;flex-direction:column;gap:1px;align-items:flex-start;min-width:0}\n.jd.sd-watch-pair .jd-mini-list>.sd-case-reply{grid-column:1/-1;margin:0 34px 0 0;padding:4px 8px 5px 10px}\n.jd .sd-case-reply .sd-case-jp{font-size:clamp(9.4px,1.24cqw,13.5px)}\n.jd .sd-case-reply .sd-case-zh{font-size:clamp(13.4px,1.97cqw,20.5px)}\n.jd.sd-watch-pair .jd-verdict .sd-case-reply{margin-top:0;padding-inline:9px 2px}\n.jd.sd-watch-pair.sd-case-set .jd-page.jd-verdict{gap:clamp(7px,1.1cqw,13px);justify-content:space-evenly}\n.jd.sd-watch-pair .sd-mini-cue{min-width:0}\n.jd.sd-watch-pair .jd-mini-head>.sd-mini-cue{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:2px}\n.jd.sd-watch-pair .jd-mini-head>.sd-mini-cue>b{font:700 clamp(11px,1.5cqw,16px)/1.38 JDRoman,serif;color:#ffeab4}\n.jd.sd-watch-pair .jd-mini-head>.sd-mini-cue>span{font:900 clamp(16px,2.49cqw,25px)/1.33 JDSC,'Microsoft YaHei',sans-serif;color:#ffedfa}\n.jd.sd-watch-pair .jd-mini-head>.sd-mini-cue.sung>span{filter:drop-shadow(0 0 5px #eba5fc)}\n.jd.sd-watch-pair .jd-mini-head .jd-names{margin-bottom:4px}\n.jd.sd-watch-pair .jd-mini-list .sd-mini-team{grid-column:1/-1}\n.jd.sd-watch-pair .jd-mini-list .sd-mini-team b{font:700 clamp(11px,1.44cqw,14.5px)/1.4 JDRoman,Georgia,serif}\n.jd.sd-watch-pair .jd-mini-list .sd-mini-team span{font:900 clamp(18px,2.7cqw,25px)/1.42 JDSC,'Microsoft YaHei',sans-serif}\n.jd.sd-watch-pair .jd-mini-list .sd-mini-verse>.jd-sign{display:inline-flex;align-items:baseline;font:700 clamp(18px,3.2cqw,32px)/1.28 JDRoman,Georgia,serif;gap:.16em;margin-top:.35em}\n.jd.sd-watch-pair .jd-mini-list .sd-mini-verse>.jd-sign b{font:inherit}\n.jd.sd-watch-pair .jd-mini-list .sd-mini-verse>.jd-sign .sd-detective{font:900 .58em/1.25 JDSC,'Microsoft YaHei',sans-serif}\n.jd.q-four .q-id{justify-content:center;gap:clamp(12px,2.3cqw,24px)}\n.jd.q-four .q-sign{gap:clamp(8px,1.21cqw,12px);flex-direction:column;align-items:flex-start;max-width:100%;padding-bottom:3px}\n.jd.q-four .q-oath{gap:clamp(7px,1.18cqw,12px)}\n.jd.q-four .q-oath .q-alias{font-size:clamp(10px,1.30cqw,14px);line-height:1.45}\n.jd.q-four .q-oath .q-autograph{font-size:clamp(16.5px,2.76cqw,27.8px);line-height:1.35;gap:.21em}\n.jd.q-four .q-oath .q-autograph .sd-detective{font-size:.61em}\n.jd.q-four .q-closing .sd-case-reply{\n align-self:center;justify-content:center;max-width:94%;margin:8px 0 1px;padding:8px 13px 0;\n border:0;border-top:1px solid #ffeabb73;border-radius:0;background:none;gap:clamp(9px,1.8cqw,18px)\n}\n.jd.q-four .q-closing .sd-case-reply:before{top:0;left:50%;height:6px;width:6px;background:var(--speaker);box-shadow:0 0 8px var(--speaker)}\n.jd.q-four .q-closing .sd-case-name{font-size:clamp(12px,1.78cqw,18px)}\n.jd.q-four .q-closing .sd-case-jp{font-size:clamp(10.2px,1.38cqw,14.5px)}\n.jd.q-four .q-closing .sd-case-zh{font-size:clamp(14.5px,2.20cqw,23px)}\n.jd.q-four .q-closing.sd-has-floor{border-color:var(--speaker,#efd4a1)}\n.jd.q-four .q-voice{justify-content:center}\n@container(max-width:559px){\n .jd.sd-watch-pair .jd-page.jd-verdict .sd-case-reply{align-self:center;gap:7px;max-width:calc(100% - 38px);padding:3px 3px 3px 8px}\n .jd.sd-watch-pair .jd-verdict .sd-case-name{font-size:clamp(10px,3.11cqw,13px)}\n .jd.sd-watch-pair .jd-verdict .sd-case-jp{font-size:clamp(9.1px,2.78cqw,12px)}\n .jd.sd-watch-pair .jd-verdict .sd-case-zh{font-size:clamp(12px,3.89cqw,17px)}\n .jd.sd-watch-pair.sd-case-set:not(.jd-brief) .jd-screen{height:calc(clamp(451px,131cqw,628px) + 61px)}\n .jd.sd-watch-pair.sd-case-set .jd-page.jd-verdict{gap:5px}\n .jd.sd-watch-pair .jd-mini-head>.sd-mini-cue{align-items:center}\n .jd.sd-watch-pair .jd-mini-list .sd-mini-verse>.jd-sign{font-size:clamp(17px,5.43cqw,25px)}\n .jd.sd-watch-pair .jd-mini-list{gap:12px}\n .jd.sd-watch-pair .jd-mini-list .sd-case-reply{margin-right:18px}\n .jd.sd-watch-pair.jd-brief .jd-screen{padding-bottom:48px}\n .jd.q-four .q-id{min-height:clamp(90px,27.3cqw,128px);gap:12px}\n .jd.q-four .q-sign{gap:8px;padding-bottom:2px}\n .jd.q-four .q-oath .q-alias{font-size:clamp(10px,3cqw,14px)}\n .jd.q-four .q-oath .q-autograph{font-size:clamp(18px,5.4cqw,27px)}\n .jd.q-four .q-closing .sd-case-name{font-size:clamp(11px,3.25cqw,14px)}\n .jd.q-four .q-closing .sd-case-jp{font-size:clamp(9px,2.90cqw,13px)}\n .jd.q-four .q-closing .sd-case-zh{font-size:clamp(13px,4.00cqw,18px)}\n .jd.q-four .q-closing .sd-case-reply{padding-inline:3px}\n}\n@container(max-width:295px){\n .jd.sd-watch-pair .jd-page.jd-verdict .sd-case-reply{margin-right:19px;gap:5px}\n .jd.sd-watch-pair .jd-page.jd-verdict .sd-case-name{font-size:9.7px}\n .jd.sd-watch-pair .jd-page.jd-verdict .sd-case-zh{font-size:clamp(10.7px,4.10cqw,12px)}\n .jd.sd-watch-pair .jd-page.jd-verdict .sd-case-jp{font-size:8.5px}\n .jd.sd-watch-pair .jd-sign .sd-detective{font-size:.55em}\n .jd.q-four .q-closing .sd-case-reply{gap:5px;padding-inline:1px}\n .jd.q-four .q-closing .sd-case-jp{font-size:8.7px}\n}\n\n/* A fine-line crest occupies the reserved lyric space until the member's turn. */\n.jd.q-four .q-oath{position:relative}\n.jd.q-four .q-oath.sd-awaiting:after,.jd.q-four .q-oath.sd-awaiting:before{content:\"\";position:absolute;pointer-events:none;inset:10% 0 0}\n.jd.q-four .q-oath.sd-awaiting:before{\n background:linear-gradient(90deg,transparent,var(--who) 21%,transparent 41%,transparent 59%,var(--who) 79%,transparent) center/99% 1px no-repeat,\n radial-gradient(ellipse at center,color-mix(in srgb,var(--who) 22%,transparent),transparent 64%);opacity:.65\n}\n.jd.q-four .q-oath.sd-awaiting:after{\n background:var(--who);opacity:.53;\n -webkit-mask:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 85'%3E%3Cg stroke='white' stroke-width='1.2' fill='none'%3E%3Cpath d='M23 43H70L77 36L84 43L77 50L70 43M277 43H230L223 36L216 43L223 50L230 43M84 43Q97 43 108 33Q120 23 125 32Q129 40 121 39M216 43Q203 43 192 33Q180 23 175 32Q171 40 179 39'/%3E%3Ccircle cx='147' cy='39' r='23'/%3E%3Ccircle cx='147' cy='39' r='19.5'/%3E%3Cpath d='M161 57L173 72Q177 74 179 70L164 54Z'/%3E%3C/g%3E%3Cpath fill='white' d='M147 23Q149 36 161 39Q149 41 147 55Q145 41 133 39Q145 36 147 23ZM104 40L106 46L112 48L106 50L104 56L102 50L96 48L102 46ZM196 40L198 46L204 48L198 50L196 56L194 50L188 48L194 46ZM59 39L63 43L59 47L55 43ZM241 39L245 43L241 47L237 43Z'/%3E%3C/svg%3E\") center/92% 85% no-repeat\n}\n\n/* The first frame has the exact static ink. The second layer stays fixed\n   while the moving stripe gains opacity. Only this short pass has two fills. */\n@property --sd-ink-progress{syntax:\"<percentage>\";inherits:true;initial-value:100%}\n@keyframes sdResolveInk{\n 0%{--sd-ink-progress:0%}\n 5%{--sd-ink-progress:.72%}\n 10%{--sd-ink-progress:2.8%}\n 15%{--sd-ink-progress:6.08%}\n 20%{--sd-ink-progress:10.4%}\n 25%{--sd-ink-progress:15.62%}\n 30%{--sd-ink-progress:21.6%}\n 35%{--sd-ink-progress:28.17%}\n 40%{--sd-ink-progress:35.2%}\n 45%{--sd-ink-progress:42.53%}\n 50%{--sd-ink-progress:50%}\n 55%{--sd-ink-progress:57.47%}\n 60%{--sd-ink-progress:64.8%}\n 65%{--sd-ink-progress:71.83%}\n 70%{--sd-ink-progress:78.4%}\n 75%{--sd-ink-progress:84.38%}\n 80%{--sd-ink-progress:89.6%}\n 85%{--sd-ink-progress:93.92%}\n 90%{--sd-ink-progress:97.2%}\n 95%{--sd-ink-progress:99.28%}\n 100%{--sd-ink-progress:100%}\n}\n#hcpcfx-out .pcx.sd-joining>.jd-screen,#hcpcfx-out .pcx.sd-joining>.frame{\n animation:sdResolveInk 1.04s linear both\n}\n#hcpcfx-out .pcx.sd-joining [data-sd-fill=\"ink\"],\n#hcpcfx-out .pcx.sd-joining [data-sd-fill=\"relief\"]::after{\n --sd-fraction:clamp(0%,calc((var(--sd-ink-progress,100%) - var(--sd-lag,0%)) * 1.24),100%);\n background-image:var(--sd-wet-ink),var(--sd-dry-ink)!important;\n background-size:var(--period,var(--sd-band,176px)) 100%,100% 100%!important;\n background-repeat:repeat-x,no-repeat!important;\n -webkit-background-clip:text,text!important;background-clip:text,text!important;\n transition:text-shadow .94s cubic-bezier(.36,.03,.32,1),filter .82s cubic-bezier(.36,.03,.32,1)\n}\n#hcpcfx-out .pcx.sd-joining [data-sd-fill=\"relief\"]::before{\n transition:color .86s ease,-webkit-text-stroke-color .86s ease\n}\n#hcpcfx-out .pcx.sd-joining:is(.sd-arcana) .sd-phrase,\n#hcpcfx-out .pcx.sd-joining:is(.sd-arcana) .signature,\n#hcpcfx-out .pcx.sd-joining:is(.sd-arcana) .sigline{\n transition:filter .8s ease,opacity .76s ease,transform .45s ease\n}\n@keyframes sdReplayIn{\n from{opacity:0;transform:translateY(2px) scale(.94)}\n to{opacity:var(--sd-button-level,.77);transform:none}\n}\n#hcpcfx-out .sd-arcana .sd-replay{--sd-button-level:.72}\n#hcpcfx-out .sd-joining .jd-replay:not([hidden]),#hcpcfx-out .sd-joining .sd-replay:not([hidden]){\n animation:sdReplayIn .58s cubic-bezier(.22,.61,.36,1) .15s backwards\n}\n#hcpcfx-out .pcx.sd-joining:is(.still,.away,.sd-offscreen,.sd-paused,.sd-frozen) :is(.jd-screen,.frame,.sd-replay,.jd-replay),\nhtml.pc-paused #hcpcfx-out .pcx.sd-joining :is(.jd-screen,.frame,.sd-replay,.jd-replay){animation-play-state:paused!important}\n@media(prefers-reduced-motion:reduce){\n #hcpcfx-out .pcx.sd-joining :is(.jd-screen,.frame,.sd-replay,.jd-replay){animation-duration:1ms!important;animation-delay:0s!important}\n #hcpcfx-out .pcx.sd-joining *{transition:none!important}\n}\n\n/* Keep the field and title on distinct planes. In the end pose, rotate the\n   cached whole device around its centre, never its hands or its inset stone. */\n#hcpcfx-out .pcx canvas.sd-rest-sky{\n position:absolute;display:block;inset:0;width:100%;height:100%;z-index:-1;\n pointer-events:none;contain:strict\n}\n#hcpcfx-out .sd-arcana canvas.sd-rest-sky{z-index:-2}\n#hcpcfx-out .sd-arcana.compact canvas.sd-rest-sky{mask-image:linear-gradient(180deg,black 34%,#0009 68%,transparent 89%)}\n@keyframes sdPropPoise{\n 0%,100%{transform:translate3d(0,0,0) rotate(0deg)}\n 25%{transform:translate3d(var(--sd-dx),calc(-1 * var(--sd-dy)),0) rotate(var(--sd-turn))}\n 50%{transform:translate3d(0,calc(-.26 * var(--sd-dy)),0) rotate(.04deg)}\n 75%{transform:translate3d(calc(-1 * var(--sd-dx)),calc(.67 * var(--sd-dy)),0) rotate(calc(-.87 * var(--sd-turn)))}\n}\n@keyframes sdStaffPoise{\n 0%,100%{transform:translate3d(0,0,0) rotate(0deg)}\n 32%{transform:translate3d(1.2px,2px,0) rotate(.66deg)}\n 68%{transform:translate3d(-1px,4.8px,0) rotate(-.6deg)}\n}\n@keyframes sdPearlLight{\n 0%,51%,95%,100%{opacity:0;transform:scale(.5) rotate(-12deg)}\n 67%{opacity:.24;transform:scale(.83) rotate(-3deg)}\n 74%{opacity:.88;transform:scale(1.2) rotate(8deg)}\n 79%{opacity:.48;transform:scale(.92) rotate(12deg)}\n}\n#hcpcfx-out .pcx.sd-float :is(canvas.jd-watch,canvas.sd-optics,canvas.q-relic){\n --sd-dx:1.6px;--sd-dy:3.7px;--sd-turn:.62deg;--sd-beat:6.9s;--sd-hesitate:1.07s;\n transform-origin:74% 47%;\n animation:sdPropPoise var(--sd-beat) ease-in-out var(--sd-hesitate) infinite both\n}\n#hcpcfx-out .sd-float.sd-watch-pair canvas.jd-watch{--sd-beat:6.8s;--sd-turn:.56deg;--sd-dy:3.3px}\n#hcpcfx-out .sd-float.q-arcana canvas.jd-watch,#hcpcfx-out .sd-float.sd-arcana canvas.sd-optics{\n transform-origin:75% 61%;animation-name:sdStaffPoise;--sd-beat:7.3s\n}\n#hcpcfx-out .sd-float.q-eclair canvas.jd-watch{--sd-turn:.92deg;--sd-dy:4.15px;--sd-beat:6.3s}\n#hcpcfx-out .sd-float.q-four .q-banner canvas.jd-watch{\n --sd-dy:2.3px;--sd-dx:.93px;--sd-turn:.19deg;--sd-beat:6.5s;transform-origin:50% 50%\n}\n#hcpcfx-out .sd-float.q-four .q-stage-box canvas.q-relic{--sd-dy:3.4px;--sd-dx:1.3px;--sd-turn:1.16deg;--sd-beat:5.9s;transform-origin:50% 51%}\n#hcpcfx-out .sd-float .member-mystique .q-stage-box canvas.q-relic{--sd-turn:-1.12deg;--sd-beat:6.45s;--sd-hesitate:1.18s}\n#hcpcfx-out .sd-float .member-arcana .q-stage-box canvas.q-relic{--sd-turn:.96deg;--sd-beat:7.1s;--sd-hesitate:1.38s}\n#hcpcfx-out .sd-float .member-eclair .q-stage-box canvas.q-relic{--sd-turn:-.96deg;--sd-beat:6.2s;--sd-hesitate:1.62s}\n.sd-float .q-stage-box .sd-rim-stone{\n position:absolute;width:clamp(9px,1.7cqw,17px);aspect-ratio:1;pointer-events:none;\n left:27%;top:29%;z-index:3;background:radial-gradient(circle,#fff 0 9%,#fff6c4 19%,var(--who,#fff7ca) 72%);\n clip-path:polygon(50% 0,56% 41%,92% 50%,56% 58%,50% 100%,44% 58%,8% 50%,44% 42%);\n opacity:0;animation:sdPearlLight 4.9s ease-in-out 1s infinite\n}\n.sd-float .member-mystique .sd-rim-stone{left:65%;top:37%;animation-delay:1.9s}\n.sd-float .member-arcana .sd-rim-stone{left:54%;top:25%;animation-delay:1.36s}\n.sd-float .member-eclair .sd-rim-stone{left:38%;top:37%;animation-delay:2.46s}\n#hcpcfx-out .pcx .sd-rim-stone{pointer-events:none}\n#hcpcfx-out .pcx:not(.sd-float) .sd-rim-stone{display:none}\n#hcpcfx-out .pcx:is(.still,.away,.sd-paused,.sd-offscreen,.sd-frozen,.inspecting) :is(.q-relic,.sd-rim-stone,.jd-watch,.sd-optics),\n#hcpcfx-out .pcx.sd-beyond:not(.q-four) :is(.jd-watch,.sd-optics),\n#hcpcfx-out .pcx .sd-sleep :is(.jd-watch,.q-relic,.sd-rim-stone),\n#hcpcfx-out .pcx .sd-sleep .foil,\n#hcpcfx-out .pcx.sd-beyond:not(.q-four) :is(.jd-screen,.frame) *,\n#hcpcfx-out .pcx.sd-beyond:not(.q-four) :is(.jd-screen,.frame) *:after,\n#hcpcfx-out .pcx.sd-frozen :is(.jd-screen,.frame) *,\n#hcpcfx-out .pcx.sd-frozen :is(.jd-screen,.frame) *:after,\nhtml.pc-paused #hcpcfx-out .sd-float :is(.jd-watch,.sd-optics,.sd-rim-stone,.q-relic){\n animation-play-state:paused!important\n}\n@container(max-width:559px){\n #hcpcfx-out .pcx.sd-float canvas.jd-watch{transform-origin:50% 32%;--sd-dy:2.8px;--sd-dx:1.1px}\n #hcpcfx-out .sd-float.sd-arcana canvas.sd-optics{transform-origin:70% 43%}\n #hcpcfx-out .sd-float.q-four .q-banner canvas.jd-watch{--sd-dy:1.7px;--sd-turn:.23deg}\n}\n@media(prefers-reduced-motion:reduce){\n #hcpcfx-out .pcx.sd-float :is(.jd-watch,.sd-optics,.q-relic,.sd-rim-stone){animation:none!important}\n #hcpcfx-out .pcx .sd-rest-sky{display:none}\n}\n\n/* The four rows share the banner's quiet rhythm, with the marked dial\n   behind each object moving independently of the watch pointer. */\n@keyframes sdCaseBackdrop{\n 0%,100%{transform:translate3d(0,0,0);opacity:var(--sd-haze,.27)}\n 34%{transform:translate3d(2px,-5px,0);opacity:.48}\n 72%{transform:translate3d(-2px,-2px,0);opacity:.19}\n}\n@keyframes sdFineOrbit{from{transform:rotate(0deg)}to{transform:rotate(30deg)}}\n#hcpcfx-out .q-four.sd-float .q-stage-box:before{animation:sdFineOrbit 9.4s linear infinite;transform-origin:50% 50%}\n#hcpcfx-out .q-four.sd-float :is(.member-mystique,.member-eclair) .q-stage-box:before{animation-direction:reverse;animation-duration:10.8s}\n#hcpcfx-out .q-four.sd-float .q-closing:before{\n --sd-haze:.36;animation:sdCaseBackdrop 7.4s ease-in-out infinite\n}\n#hcpcfx-out .q-four.sd-float:not(.eco):not(.jd-brief) .q-member:after{animation:sdCaseBackdrop 8.8s ease-in-out infinite}\n#hcpcfx-out .q-four.sd-float:not(.eco):not(.jd-brief) .q-member:nth-child(even):after{animation-duration:7.3s;animation-direction:reverse}\n#hcpcfx-out .q-four.sd-float :is(.sd-sleep,.sd-sleep .q-stage-box):before,\n#hcpcfx-out .q-four.sd-float .sd-sleep:after,\n#hcpcfx-out .q-four.sd-float:is(.sd-frozen,.away,.still) :is(.q-closing,.q-stage-box):before,\n#hcpcfx-out .q-four.sd-float:is(.sd-frozen,.away,.still) .q-member:after,\nhtml.pc-paused #hcpcfx-out .q-four.sd-float :is(.q-closing,.q-stage-box):before,\nhtml.pc-paused #hcpcfx-out .q-four.sd-float .q-member:after{animation-play-state:paused!important}\n@media(prefers-reduced-motion:reduce){\n #hcpcfx-out .q-four.sd-float :is(.q-stage-box,.q-closing):before,#hcpcfx-out .q-four.sd-float .q-member:after{animation:none!important}\n}\n";
// Makoto Jewel. All versions share one relief. The glass, enamel and stone take separate colours.
const makotoGlass={
 shadow:['#150927','#34204d','#593584','#9666bc','#c49be5','#f7e6ff','#260961','#4a1c9e','#7c40e7','#be7fff','#f7aaff','#a0e5ff'],
 answer:['#3e1870','#7845ac','#aa72dc','#d0a3fc','#e7c6ff','#fff1ff','#5212a7','#8624d2','#b145fd','#e588ff','#ffbbfc','#92f5ff'],
 mystic:['#932356','#df5c98','#f48bb9','#f9b1d3','#ffd2df','#fff3fa','#a80740','#ea0c5b','#ff3485','#ff7eaa','#ffc3cc','#fff3d9'],
 eclair:['#0a467a','#087ba0','#19b7d7','#74def0','#b8f3fc','#f4ffff','#062859','#075492','#008db8','#22ddec','#98fbff','#f2fffa'],
 arcana:['#897b9e','#bcb5cd','#e3deec','#fffafa','#fff7fa','#ffffff','#4c719b','#77b9d7','#a5e8f3','#f0e8ff','#ffc8ed','#fffde5']
};
function makotoJewel(key,plane='face'){
 const c=makotoGlass[key]||makotoGlass.shadow;
 const [ink,base,mid,lilac,light,pearl,night,deep,gem,ray,pink,ice]=c;
 const grad=(name,colors,coords='x1="0" y1="0" x2=".7" y2="1"',kind='linearGradient')=>
  '<'+kind+' id="'+name+'" '+coords+'>'+colors.map((v,i)=>'<stop offset="'+(i/(colors.length-1))+'" stop-color="'+v+'"/>').join('')+'</'+kind+'>';
 const rad=(name,pal,cx='.34',cy='.24',r='.83')=>grad(name,pal,'cx="'+cx+'" cy="'+cy+'" r="'+r+'"','radialGradient');
 const path=(d,f,s='none',w=1,o=1)=>'<path d="'+d+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'" opacity="'+o+'"/>';
 const dot=(x,y,r,col,o=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+col+'" opacity="'+o+'"/>';
 const edge='M396 94L385 84Q371 80 380 70Q385 63 394 70L407 54Q410 51 421 51H451Q459 51 464 56L477 71Q489 63 493 73Q497 82 484 86L477 94C535 93 598 124 603 174C611 222 573 282 536 316C546 326 547 344 539 356Q540 383 517 394L501 398L499 412L502 429Q504 438 495 440L437 458Q434 459 429 457L376 440Q368 437 370 429L373 411L371 398C350 397 330 383 333 356Q321 341 326 320Q318 311 305 318C283 349 229 355 204 319C172 274 203 200 272 148Q324 109 396 94Z';
 const center='M435 144C402 116 360 135 358 177C354 217 394 258 435 287C477 257 516 220 514 177C512 136 472 116 435 144Z';
 const field='M349 153Q349 110 388 111Q396 105 407 108Q419 104 435 118Q449 103 462 109Q474 105 482 111Q503 102 520 112Q527 104 539 113L550 122Q558 125 559 135L576 144L595 152L591 170Q602 190 589 200L594 217L578 229L573 256L552 262L541 274L526 277Q521 287 514 289L495 300Q470 307 458 322L453 338H415L407 317Q378 303 351 281Q337 269 342 246Q319 225 317 193Q311 166 332 156Q340 152 349 153Z';
 const shell='M309 305C302 331 260 346 232 334C198 321 189 279 211 231C241 167 323 117 399 105C488 83 567 111 594 161C620 230 535 318 504 344L492 422L435 443L383 423L375 342Q342 304 309 305Z';
 const bow='M435 317Q445 316 455 322C493 284 525 287 539 313Q553 337 538 355C546 388 512 407 479 391Q467 386 452 376Q435 385 418 376Q385 401 364 397C338 394 329 372 334 356C317 335 329 305 350 298C376 286 402 308 416 321Q425 316 435 317Z';
 const goldWing='M402 338C385 323 361 305 350 319C341 331 348 344 358 351C348 367 356 386 377 378Q394 372 404 360Q401 349 402 338Z';
 const ch='M0 -5C-7 -14 -20 -9 -16 3Q-13 11 0 18Q13 10 16 3C19 -8 7 -14 0 -5Z';
 const gold='url(#gold)',goldEdge='#ae7038';
 let defs=grad('rim',[pearl,lilac,ink,mid,light,base,ink,mid])+
  grad('wall',[ink,mid,base,ink,lilac,base,ink],'x1="0" y1="0" x2="0" y2="1"')+
  grad('case',[lilac,base,mid,base,ink,mid,base],'x1=".12" y1="0" x2=".7" y2=".8"')+
  rad('pool',[lilac,mid,base,ink,base],'.32','.51','.79')+
  rad('curl',[pearl,lilac,mid,base,ink,lilac],'.28','.33','.83')+
  grad('enamel',[light,lilac,mid,lilac,light,mid],'x1=".31" y1="-.15" x2=".68" y2="1.18"')+
  grad('gold',['#a45b26','#f5c766','#fff6af','#fffde0','#f3c053','#b37932','#ffe9a6'],'x1=".1" y1="-.15" x2=".82" y2="1.2"')+
  rad('orb',['#ffffed','#ffe897','#e2a335','#b4792f','#fff7bc'])+
  grad('foil',[ink,light,ink,lilac,pearl,ink],'x1=".24" y1="0" x2=".74" y2="1"')+
  grad('stone',[night,deep,gem,ray,deep,night])+
  grad('table',[night,deep,gem,ray,gem,deep,night],'x1=".16" y1="-.07" x2=".51" y2="1.11"')+
  grad('flash',[pearl,ice,pink,ray,deep],'x1=".2" y1="0" x2=".66" y2=".98"')+
  '<clipPath id="stoneclip"><path d="'+center+'"/></clipPath><clipPath id="outer"><path d="'+edge+'"/></clipPath>';
 const url=n=>'url(#'+n+')';
 const wrap=art=>'<svg xmlns="http://www.w3.org/2000/svg" width="960" height="848" viewBox="172 44 480 424" stroke-linejoin="round" stroke-linecap="round"><defs>'+defs+'</defs>'+art+'</svg>';
 if(plane==='outline')return edge;
 let a=path(edge,url('case'),ink,4)+path(edge,'none',url('rim'),2.5);
 a+=path('M373 380L435 400L500 380L500 410L435 431L372 412Z',url('wall'),ink,3)+path('M373 411L435 432L500 411L498 434L435 455L372 435Z',url('case'),ink,2);
 a+=path('M376 415L435 434L497 415M382 435L434 451L476 439','none',lilac,1.7,.72);
 a+=path('M423 407L435 389L449 407L435 426Z',url('rim'),ink,2)+path('M426 407L435 395L444 407L435 419Z',base,mid,2);
 a+=path(shell,url('pool'),url('rim'),3.2);
 a+=path('M373 385L435 400L497 385L498 408L435 429L374 409Z',url('case'),ink,2.2);
 a+=path('M380 399L434 418L491 400M377 414L435 433L495 413','none',lilac,1.7,.75);
 a+=path('M421 407L435 388L449 407L435 427Z',url('rim'),ink,2.1)+path('M426 407L435 394L444 407L435 419Z',base,mid,2);
 a+=path('M328 157Q253 190 233 246C212 302 241 319 275 313C225 298 241 263 260 253C289 237 320 262 310 302C298 345 220 359 200 304C164 209 306 104 409 99L400 125Z',url('case'),url('rim'),3);
 a+=path('M312 289Q311 313 286 325Q256 341 227 324C197 306 211 252 245 214C219 261 230 282 242 294C225 263 269 235 296 254Q312 266 312 289Z',url('pool'),base,1.7);
 a+=path('M325 164C280 181 225 242 231 282Q235 318 269 311C239 307 232 280 258 261Q275 250 299 268C280 248 250 248 235 272Q246 221 325 177Z',ink,'none',1,.71);
 a+=path('M209 296Q199 258 231 212Q270 151 361 121M223 319Q241 334 263 328M247 304Q262 315 284 304','none',light,2.7,.55);
 a+=path('M216 243Q237 185 317 143Q260 178 241 214Z',pearl,'none',1,.73);
 a+=dot(276,282,33,url('curl'))+path('M249 278Q254 258 277 259Q254 264 254 278Z',pearl,'none',1,.55)+dot(266,273,4,pearl,.82);
 a+=path('M393 93L382 75L397 76L411 54H458L476 75L488 74L478 96Q436 118 393 93Z',url('case'),ink,2.2);
 a+=path('M400 70L413 54H456L469 70L450 63H421Z',url('rim'))+path('M395 82Q434 112 476 82M404 68L417 64M452 65L465 69','none',light,2.2,.45);
 for(let [x,y,r] of [[385,76,8],[486,76,8],[402,96,7],[417,100,6],[435,104,8],[453,100,6],[469,96,7]])a+=dot(x,y,r+1,ink)+dot(x,y,r,url('curl'));
 a+='<g transform="translate(435 79) scale(.91)">'+path(ch,base,ink,4)+path(ch,url('rim'),lilac,1.2)+'<g transform="scale(.53)">'+path(ch,url('curl'),ink,2)+'</g></g>';
 let seed=732;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 a+='<g clip-path="url(#outer)">';
 for(let i=0;i<365;i++){
   const x=(193+412*rnd()).toFixed(1),y=(53+400*rnd()).toFixed(1),r=(.32+1.22*rnd()).toFixed(1);
   a+=dot(x,y,r,i%5?pearl:ice,(.12+.44*rnd()).toFixed(2));
 }
 a+='</g>';
 if(plane==='back'){
    return wrap(a+path('M382 142Q433 125 494 142L489 305Q430 327 384 304Z',url('case'),base,4)+path('M389 151Q436 135 484 151L481 294Q436 312 393 294Z',url('pool'),lilac,2)+path('M401 170V281M471 170V281','none',mid,4,.45));
 }
 a+=path(field,ink,ink,9,.7)+path(field,url('enamel'),url('rim'),4)+path(field,'none',light,1.9,.64);
 const goldwork=[
 'M346 160C321 154 324 210 356 233Q363 238 365 233Q346 213 343 179C357 181 361 160 346 160Z',
 'M346 150C342 125 368 107 386 115Q397 121 388 128C380 128 376 120 364 129Q353 137 354 150Q352 155 346 150Z',
 'M398 117C406 109 424 112 432 122Q433 128 428 128Q416 119 403 123Q397 124 398 117Z',
 'M372 246C363 237 351 245 356 257Q363 273 394 285L417 296Q421 300 418 308Q418 317 426 316Q434 315 429 301C428 290 421 288 414 285Q387 275 375 262Q381 252 372 246Z'
 ];
 for(const flip of [false,true]){
   a+='<g'+(flip?' transform="translate(871 0) scale(-1 1)"':'')+'>';
   for(const d of goldwork)a+=path(d,gold,ink,4.4,.65)+path(d,gold,'#fff3bd',1.45);
   a+='</g>';
 }
 function stamp(d,transform){
   return '<g transform="'+transform+'">'+path(d,ink,ink,4,.43)+path(d,gold,goldEdge,1.65)+path(d,'none','#fff5ba',1.4,.84)+'</g>'
 }
 for(const [x,y,scale,ang]of [[553,153,.74,-19],[564,188,1,-11],[552,224,.94,25],[534,254,.62,39]]){
   a+=stamp(ch,'translate('+x+' '+y+') rotate('+ang+') scale('+scale+')');
 }
 for(const [x,y,r,ang]of [[581,161,11,-25],[582,214,11,9],[562,252,10,26]]){
   a+=stamp('M0 -12L10 0L0 12L-10 0Z','translate('+x+' '+y+') rotate('+ang+') scale('+r/10+')')
 }
 for(const [x,y,r]of [[530,118,4.6],[545,132,6.5],[519,274,6.4],[506,287,4.8]])a+=dot(x,y,r+2,mid)+dot(x,y,r,url('orb'));
 a+=path(center,ink,ink,8)+path(center,url('stone'),url('foil'),5);
 a+='<g clip-path="url(#stoneclip)">';
 const facets=[
 ['346 157 380 127 397 146 374 165',deep],['380 127 422 125 435 145 399 147',night],['435 145 467 127 480 145 451 158',gem],['460 131 511 130 483 148',ray],
 ['350 145 374 165 359 182',night],['374 165 399 147 400 177',gem],['374 165 400 177 369 186',ray],['359 182 374 165 369 186',pink],
 ['399 147 435 145 431 161 400 177',deep],['431 161 435 145 484 145 470 170',night],['483 146 510 154 470 170',ray],
 ['510 154 528 191 499 184',deep],['510 154 500 184 470 170',pink],['499 184 514 206 480 202',gem],['470 170 499 184 480 202 456 213',ray],
 ['358 182 369 186 365 213',gem],['369 186 400 177 409 210',pink],['369 186 409 210 366 215',ray],['366 215 409 210 403 236',deep],
 ['369 217 403 236 401 268',gem],['400 177 431 161 470 170 458 209 434 228 409 210','url(#table)'],
 ['409 210 434 228 435 257 404 236',deep],['409 210 426 221 447 216 434 228',ray],['470 170 458 209 444 222 462 214 482 196',pink],
 ['458 210 483 196 466 227 434 229',gem],['434 229 465 227 475 242 435 257',night],['465 227 502 185 508 214 475 242',deep],
 ['403 235 435 257 436 296 400 266',night],['435 257 475 242 436 296',deep],['475 242 504 215 459 273',gem],
 ['385 139 399 147 376 157',ice],['371 169 379 177 375 181',pearl],['478 136 492 142 483 145',pearl],['443 220 464 208 458 214',ice]
 ];
 for(let [d,col]of facets)a+=path('M'+d+'Z',col,col,.64);
 a+=path('M357 184C359 134 404 117 436 145Q482 117 505 164C468 134 448 154 424 165Q390 182 357 184Z',url('flash'),'none',1,.25);
 a+=path('M372 157Q390 130 423 143Q390 139 375 164ZM440 147Q463 130 484 142Q464 136 440 151Z',pearl,'none',1,.63);
 a+=path('M365 192L375 203L379 219Z M442 277L456 257L483 233Z',ice,'none',1,.59);
 a+='</g>'+path(center,'none',night,2.7,.8);
 a+=path('M358 187Q354 147 389 135M499 148Q519 170 508 198','none',light,2.6,.7);
 a+=path(bow,ink,ink,5)+path(bow,url('case'),url('rim'),2.3);
 const inset='M411 332C383 302 359 298 345 313Q329 332 345 354Q337 375 356 385Q376 397 415 368Q435 387 456 368Q495 396 515 386Q534 375 526 354Q540 333 526 314C508 293 482 308 459 331Q434 308 411 332Z';
 a+=path(inset,url('enamel'),lilac,2.4)+path(inset,'none',light,1.8,.9);
 for(const flip of [false,true]){
   a+='<g'+(flip?' transform="translate(871 0) scale(-1 1)"':'')+'>';
   a+=path(goldWing,ink,base,5,.76)+path(goldWing,gold,goldEdge,1.8)+path(goldWing,'none','#fff6b2',1.3);
   a+=path('M350 331Q355 303 389 329C368 318 360 320 350 331Z','#fffef1','none',1,.9);
   a+='</g>';
 }
 a+=dot(435,349,24,base)+dot(435,349,22.3,'#ffe991')+dot(435,349,20.3,url('orb'))+dot(428,341,4,'#fffee7',.89);
 return wrap(a)
}

// Jewel Cure Watch. Shared local coordinates put the pivot at (0,0). One pair of mechanisms.
function watchArtwork(){
  const ink='#815038',saffron='#d59b43',cream='#fff7c6',pearl='#fffef3',white='#fff',night='#512260';
  const {sin,cos,PI}=Math,T=PI*2,n=x=>Math.round(x*100)/100;
  const tag=(s,t)=>'<g transform="'+s+'">'+t+'</g>';
  const at=(x,y,t)=>tag('translate('+n(x)+' '+n(y)+')',t);
  const rot=(r,t)=>tag('rotate('+n(r)+')',t);
  const path=(d,f,s='none',w=1,o=1)=>'<path d="'+d+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'" opacity="'+o+'"/>';
  const line=(d,s,w=1,o=1)=>path(d,'none',s,w,o);
  const circle=(x,y,r,f,s='none',w=1,o=1)=>'<circle cx="'+n(x)+'" cy="'+n(y)+'" r="'+n(r)+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'" opacity="'+n(o)+'"/>';
  const ring=(r,s,w=1,o=1)=>circle(0,0,r,'none',s,w,o);
  const oval=(x,y,rx,ry,f,s='none',w=1,o=1)=>'<ellipse cx="'+n(x)+'" cy="'+n(y)+'" rx="'+rx+'" ry="'+ry+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'" opacity="'+o+'"/>';
  const repeat=(num,fn)=>Array.from({length:num},(_,i)=>fn(i)).join('');
  const around=(num,fn,from=0)=>repeat(num,i=>rot(i*360/num+from,fn(i)));
  const polygon=(num,r,turn=0)=>'M'+Array.from({length:num},(_,i)=>[n(sin(T*i/num+turn)*r),n(-cos(T*i/num+turn)*r)].join(' ')).join('L')+'Z';
  const scallop=(num,r,thick)=>'M'+Array.from({length:num*10},(_,i)=>{const a=T*i/(num*10),x=r+thick*cos(a*num);return n(sin(a)*x)+' '+n(-cos(a)*x)}).join('L')+'Z';
  const shade=(id,colors,coords='x1=".04" y1=".07" x2=".82" y2=".97"',kind='linearGradient')=>'<'+kind+' id="'+id+'" '+coords+'>'+colors.map((v,i)=>'<stop offset="'+(i/(colors.length-1))+'" stop-color="'+v+'"/>').join('')+'</'+kind+'>';
  const rad=(id,colors,cx=.29,cy=.21,r=.86)=>shade(id,colors,'cx="'+cx+'" cy="'+cy+'" r="'+r+'"','radialGradient');
  const v=(id,cl)=>shade(id,cl,'x1=".5" y1="0" x2=".5" y2="1"');
  const h=(id,cl)=>shade(id,cl,'x1="0" y1=".5" x2="1" y2=".5"');
  const gold='url(#or)',enamel='url(#porcelain)',metal='url(#metal)',crystal='url(#ice)',rose='url(#rose)',lilac='url(#amy)',handle='url(#handle)';
  const defs=shade('or',['#9a551e','#f4bc5d','#fffac5','#efb450','#f8d876','#bf7227','#ffdc7c','#ffefb0','#ae631c'])+
   shade('metal',['#fffbd1','#bd7822','#fff6af','#cc9339','#ffee9b','#ad601e'])+
   v('goldV',['#984713','#ffd873','#ffffda','#ffd573','#bb6b20','#ffe291'])+
   rad('pearl',['#fff','#fffcf4','#f9e4bf','#e5b96d','#c48143','#fff8d4'])+
   h('handle',['#875320','#ffcb5d','#fff3aa','#df973b','#f1b750','#fff8ce','#ffc55d','#a55d21'])+
   rad('porcelain',['#fff','#fffefa','#fffaf0','#fcf3ef','#e7dbe9','#ccb9d6','#fff8fb'],.37,.29,.76)+
   h('bow',['#b295ce','#e4cffa','#fbf0ff','#d0adea','#9b77c0'])+
   rad('socket',['#b09aca','#826695','#bca4d2','#fcf3fc'])+
   rad('glass',['#ffedf8','#ffdcf0','#e8d8ff','#c8ecfd','#f1cfe9','#a083c4'],.43,.16,.94)+
   shade('dial',['#ffbacc','#f99cc0','#ffc3cb','#fbd5e5','#f3dfed','#b8d5fb','#95cde9','#f0ceef'])+
   shade('ice',['#8c8eaf','#dfe4f9','#fffaff','#edffff','#b9dceb','#fafbff','#cabfd8'])+
   v('grip',['#c38dcc','#f2d1ff','#f9f0ff','#e4c5f1','#c2a3d5','#f2e0ff'])+
   h('amy',['#4a104e','#971886','#ec68d3','#9d289e','#580969','#be3ab8'])+
   shade('amethyst',['#53136f','#b539c2','#e490fc','#8a249e','#5b0f79','#cb56df','#ea89ff','#691b80'])+
   shade('rose',['#8b0f52','#ed4382','#ff89b0','#ec2c73','#c21c64','#ff629e'])+
   rad('core',['#fb7ebc','#d52b84','#a21864','#6e1546','#fc69bd'],.35,.29,.9)+
   rad('lamp',['#fff','#fceaff','#eb81ff','#a836c9','#fff7fc'],.38,.24,.8)+
   rad('pink',['#fff6ff','#ffd4eb','#ff7cbd','#d93481','#ffbdde'])+
   rad('ruby',['#ffdbef','#ff6f99','#e5146a','#900d4c','#e84687'])+
   rad('blue',['#fff','#bffaff','#80d9fa','#769aea','#a7c9ff'])+
   '<clipPath id="dialClip"><circle r="111"/></clipPath>';
  let seed=32;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const jewel=(x,y,r,col)=>at(x,y,path(polygon(10,r),col,ink,.5)+path(polygon(10,r*.68,PI/10),'#fff','none',0,.19)+path('M'+(-.81*r)+' '+(-.34*r)+'L0 '+(-r)+'L'+(.44*r)+' '+(-.36*r)+'L'+(-.4*r)+' '+(-.58*r)+'Z','#fff','none',0,.66)+circle(-r*.37,-r*.45,r*.12,'#fff'));
  const heart='M0 9C-21 -2 -7 -14 0 -7C7 -14 21 -2 0 9Z';
  const sparkle=(x,y,r,f,o=1)=>at(x,y,tag('scale('+n(r/8)+')',path('M0 -9Q.8 -1 7 0Q1 .5 0 9Q-.6 1 -7 0Q-.7 -.7 0 -9Z',f,'none',1,o)));
  const make=(body,x,y,w,h)=>({x,y,w,h,source:'<svg xmlns="http://www.w3.org/2000/svg" width="'+(w*3)+'" height="'+(h*3)+'" viewBox="'+[x,y,w,h].join(' ')+'" stroke-linejoin="round" stroke-linecap="round"><defs>'+defs+'</defs>'+body+'</svg>'});
  const parts={};
  // The watch has a gold suspension loop, a cabochon under it and a three-point crown.
  const frame='M-56 -158C-96 -159 -81 -187 -68 -199Q-66 -221 -40 -224Q0 -245 40 -224Q66 -221 68 -199C81 -187 96 -159 56 -158';
  let bail=line(frame,ink,16)+line(frame,gold,13.5)+line(frame,'#fff6bf',2.4,.83);
  bail+=line('M-77 -181Q-78 -166 -57 -167M-55 -206Q-10 -246 47 -214Q57 -209 64 -197M55 -163Q76 -166 71 -184','#fffcee',3.4,.76);
  bail+=line('M-60 -184C-37 -214 35 -218 61 -185',metal,4.5);
  for(const s of [-1,1])bail+=tag('scale('+s+' 1)',circle(66,-197,12,gold,ink,1)+jewel(66,-197,8.8,'url(#pearl)')+path('M43 -170Q75 -179 65 -188L63 -150L43 -152Z',handle,ink,1.4)+repeat(3,j=>at(54,-171+j*7,oval(0,0,12.5,5,'url(#goldV)',ink,.75))));
  for(let i=-2;i<=2;i++)bail+=circle(i*12,-228+1.01*i*i,7.6-Math.abs(i)*1.2,'url(#pearl)',ink,1);
  parts.bail=make(bail,-94,-246,188,105);
  const moon='M-44 -164C-43 -226 44 -226 44 -164Q0 -135 -44 -164Z';
  let lamp=path(moon,'url(#lamp)','#e996ff',1.4)+path('M-40 -177L-17 -199L-7 -181L12 -203L29 -177L42 -172L18 -170L-1 -178L-25 -163Z',white,'none',1,.46);
  lamp+=path('M-35 -184Q-19 -216 21 -199Q-9 -205 -35 -184Z',white)+sparkle(-20,-190,7,white)+sparkle(11,-185,4.4,white);
  parts.lamp=make(lamp,-48,-212,96,64);
  let crown=path('M-54 -179Q-36 -161 -13 -167L0 -177L12 -167Q36 -162 54 -179L45 -134Q0 -117 -45 -134Z',handle,ink,2);
  crown+=line('M-54 -179Q-32 -159 -13 -167L0 -177L13 -167Q38 -160 54 -179',ink,6)+line('M-54 -179Q-32 -159 -13 -167L0 -177L13 -167Q38 -160 54 -179',gold,4.6);
  crown+=path('M-49 -173L-23 -156L-41 -141Z',cream,'none',1,.49)+path('M45 -169L35 -139L24 -154Z','#9f591d','none',1,.4);
  for(let x of [-53,-20,20,53])crown+=circle(x,Math.abs(x)>30?-178:-165,5.9,'url(#pearl)',ink,1.1);
  crown+=at(0,-163,tag('scale(1.43)',path(heart,gold,ink,1.9)+tag('scale(.74)',path(heart,'url(#pearl)',cream,1))))+circle(0,-179,6,'url(#pearl)',ink,1.1);
  parts.crown=make(crown,-64,-190,128,67);
  let casework=rot(48,path('M-22 -136L-22 -153Q-21 -164 -12 -166H12Q22 -164 22 -153V-136Z','url(#grip)','#97759c',1.2)+line('M-20 -150H20M-19 -156H19','#fff8ff',2,.84)+line('M-21 -153H21','#a681ae',1.1));
  const rim=scallop(20,147,1.7);
  casework+=path(rim,enamel,'#a689b7',2.4)+tag('scale(.97)',path(rim,'none','#fff',2,.92));
  casework+=ring(139,'#fff',1.5,.8)+ring(135,'#c7adbf',1.5,.5);
  const bowHalf='M-4 158C-47 136 -76 125 -79 154Q-86 193 -78 211Q-69 229 -50 217Q-16 192 -4 191Z';
  let bow='';
  for(const sign of [-1,1]){
   bow+=tag('scale('+sign+' 1)',path(bowHalf,'url(#bow)','#ac90bd',1.6)+line('M-7 162Q-56 131 -69 147Q-74 154 -74 166','#fff8ff',3,.88)+path('M-60 170Q-48 178 -9 175L-26 188Q-39 176 -60 170Z','#a783c0','none',1,.62)+line('M-65 214Q-51 213 -23 188','#fbdefe',1.8,.8));
  }
  bow+=at(0,174,circle(0,0,35,'url(#grip)','#b994cc',1.4)+circle(0,0,25,'url(#socket)','#ad89be',1.4)+tag('scale(1.5)',path(heart,'#deceef','#c3a1d4',1.5)));
  parts.bow=make(bow,-87,122,174,109);
  parts.body=make(casework,-166,-167,332,329);
  // Counter-chased scrolls trace the scalloped gold bezel.
  const bezel=scallop(20,130,2.9);
  let dial=path(bezel,gold,ink,1.8)+tag('scale(.986)',path(bezel,'none',cream,1.8,.96))+ring(112,ink,3)+circle(0,0,111,'url(#dial)');
  dial+=circle(0,0,110,'url(#glass)','none',1,.53);
  const curl='M-16 -117Q-11 -113 -5 -117C3 -124 -9 -130 -10 -122C-11 -119 -7 -119 -7 -121M-5 -117Q1 -113 9 -120Q14 -124 18 -116';
  const lace='M0 -113C-20 -125 -5 -132 0 -124C5 -132 20 -125 0 -113Z';
  dial+=around(20,i=>{
    const d=i%4===0?lace:curl;
    return (i%4===3?tag('scale(-1 1)',line(d,'#9a571a',3.6,.96)+line(d,cream,1.4)):line(d,'#96531a',3.5,.97)+line(d,cream,1.48,.98))+
     (i%4===2?jewel(-3,-122,3.3,'url(#pearl)'):'')+circle(18.7,-115.6,1.57,ink)
  });
  dial+=ring(110.9,'#fff6b1',1.2)+ring(106.2,'#fee1be',.85)+ring(97.7,white,1.1,.6);
  dial+=around(24,i=>rot(7.5,path('M0 -106L-10 -85L0 -36L10 -85Z',i%2?'#ffe2e5':'#fff','none',1,i%2?.24:.18)));
  dial+=around(60,i=>line('M0 -109V-'+(i%5===0?102:106),'#fffbe1',i%5===0?1.7:.95,.76));
  dial+=ring(57.6,'#fff',.85,.8)+ring(52.4,'#fff5d5',1,.64)+ring(48.5,'#bd83ae',.7,.44);
  dial+=around(12,i=>rot(15,path('M0 -58C-23 -41 -12 -28 0 -23C12 -28 23 -41 0 -58Z','none','#fff8fa',1.3,.65)));
  for(let i=0;i<139;i++){
   const a=rnd()*T,r=35+rnd()*72,cc=['#fff7cd','#e4ffff','#fffcff','#cbf3ff','#fff9c3'][i%5],sz=.39+rnd()*1.7;
   const x=r*cos(a),y=r*sin(a);
   dial+=i%6?sparkle(x,y,sz*1.6,cc,.81):circle(x,y,sz,cc,'none',1,.6)
  }
  dial+=around(12,i=>rot(15,jewel(0,-102,3.3,'url(#pearl)')+circle(5,-101,1.2,white)+circle(-5,-101,1.2,white)+sparkle(0,-59,4.3,white)));
  const markings=['M0 -7C-7 -7 -7 7 0 7C6 7 7 -7 0 -7Z','M-4 -3L1 -7V7','M-4 -4Q0 -10 4 -5C7 -1 -5 4 -5 7H5','M-4 -6Q1 -9 4 -5Q5 -2 0 0C7 -1 5 10 -5 6','M3 7V-7L-5 3H5','M4 -7H-3L-4 -1C7 -6 7 9 -4 6','M3 -7Q-6 -4 -4 4C-2 11 8 5 4 0Q1 -3 -4 1','M-5 -7H5Q-1 1 -2 7','M0 0C-7 -2 -4 -8 0 -7C5 -7 6 -2 0 0C8 3 3 8 0 7C-5 7 -7 3 0 0Z','M-3 7Q5 2 4 -4C2 -11 -8 -5 -4 0Q-1 3 4 -2'];
  const stones=[['#58a5cc','#68d9fc','#e8fbff'],['#0c91c4','#17c9f0','#beffff'],['#424da1','#6d89ec','#dce6ff'],['#504391','#8477d7','#dacdff'],['#6c418b','#ac76db','#eedaff'],['#8c469f','#c68be1','#f7dbff'],['#c84f8b','#ff8fc3','#ffe3ef'],['#c44868','#fa778e','#ffd5df'],['#cc8058','#ffb98b','#ffebcc'],['#c8962d','#ffdb5a','#fff6a5'],['#53ac89','#9ce4ac','#efffcd'],['#239780','#50ceae','#d1ffde']];
  for(let i=0;i<12;i++){
    const [lo,main,hi]=stones[i],a=i*T/12,x=80*sin(a),y=-80*cos(a);
    const token=String(i||12).split('').map((d,j,ary)=>at(ary.length===2?(j?5.8:-5.6):0,0,line(markings[+d],lo,4.2,.55)+line(markings[+d],white,3.12))).join('');
    let cut=circle(0,1.7,18.8,'#65345d','none',1,.3)+circle(0,0,18.4,gold,cream,1.25);
    cut+=path(polygon(12,17.1),main,lo,1.1);
    cut+=around(12,j=>path('M-4.45 -16.47L4.45 -16.47L0 -12.7Z',j%3===0?hi:j%2?lo:'#fff','none',1,j%2?.72:.46),15);
    cut+=path(polygon(12,13,PI/12),main,hi,.75)+path('M-14 -7Q-7 -19 8 -13L-3 -11L-13 0Z',hi,'none',1,.84);
    cut+=tag('skewX(-14) scale('+(i===0||i>=10?'.96':'1.15')+')',token)+circle(-8,-11,1.9,white)+circle(11,8,1.1,hi);
    dial+=at(x,y,cut)
  }
  dial+=path('M-100 -47A110 110 0 0 1 65 -89Q-53 -88 -105 9Q-110 -17 -100 -47Z',white,'none',1,.13);
  parts.dial=make(dial,-136,-136,272,272);
  let short=path('M-6 -15L-6 -55L-12 -54Q-19 -55 -14 -63L0 -81L14 -63Q19 -55 12 -54L6 -55L6 -15Z',rose,'#ab246c',2);
  short+=line('M-2 -21V-57L-11 -59L0 -73','#ffe4fb',2.2,.72)+path('M0 -77L12 -61L1 -65Z','#fa88cb')+circle(0,-56,5.4,rose,'#c61a74',1.3);
  parts.short=make(short,-20,-86,40,93);
  let hand=path('M-7 -24V-60H7V-24Z',lilac,'#551261',1.4);
  const hull='M0 -107C-5 -99 -25 -87 -24 -71Q-23 -57 -10 -58Q0 -54 10 -58Q23 -57 24 -71C25 -87 5 -99 0 -107Z';
  hand+='<path fill-rule="evenodd" d="'+hull+'M0 -95A15.3 15.3 0 1 0 .01 -95Z" fill="url(#amethyst)" stroke="#731371" stroke-width="1.65"/>';
  hand+=circle(0,-79.7,15.1,'none','#fff3ff',1.2,.76)+line('M-20 -72Q-20 -83 -4 -99M8 -96Q23 -79 20 -72','#ffddfd',2.5,.8);
  for(let s of [-1,1])hand+=circle(13.1*s,-62,5.5,'url(#amethyst)','#5c0b69',1)+circle(12.4*s,-64,1.4,pearl);
  hand+=line('M-2 -30V-55','#ffb9ff',2.4,.59);
  parts.hand=make(hand,-29,-112,58,118);
  const insignia='M-4 1C-14 -6 -3 -14 3 -8C11 -16 18 -1 4 0Q-5 0 -5 5C-9 15 7 15 6 5Q5 -1 9 3Q14 7 9 10M-3 6Q-16 -3 -14 8Q-13 12 -9 11';
  let center=path(scallop(18,36,1.5),'url(#amethyst)','#531465',1.9)+ring(32.8,'#df83f3',1.3,.82)+circle(0,0,29,rose,'#621266',2)+circle(0,0,25,'url(#core)','#ff89c4',1.1);
  center+=around(18,i=>jewel(0,-34.8,2.5,'url(#amethyst)'));
  center+=tag('scale(1.18)',line(insignia,'#873647',3.9)+line(insignia,'#ffd975',2.57)+line('M-4 1C-14 -6 -3 -14 3 -8C11 -16 18 -1 4 0','#fffbb4',.85)+circle(-.1,5.9,2.5,cream));
  center+=circle(-14,13.5,2.1,cream)+circle(13.4,13.5,2.1,cream)+circle(-17,9,1.25,cream)+circle(17,9,1.25,cream)+path('M-23 -8Q-13 -31 14 -20Q-10 -24 -23 -8Z',white,'none',1,.7);
  parts.hub=make(center,-41,-41,82,82);
  let reverse=path(rim,enamel,'#b79da7',2)+ring(134,gold,2.4)+ring(128,'#e5c8ac',1.2)+ring(107,'#d6bdc7',2);
  reverse+=around(12,i=>line('M-19 -110Q-22 -125 0 -121Q22 -125 19 -110M-18 -99Q-18 -60 0 -32Q18 -60 18 -99','#d7bb9b',1.8,.8)+sparkle(0,-116,5.9,gold));
  reverse+=circle(0,0,55,enamel,gold,3.4)+ring(49,cream,2)+tag('scale(2.7)',line(insignia,gold,2.6))+line('M-62 -110A126 126 0 0 1 92 -86','#fff',3,.69);
  parts.reverse=make(reverse,-155,-155,310,310);
  // The small necklace is distinct from the ornate watch summoned after "Open".
  const lockRim=scallop(24,146,2);
  let small=path(lockRim,crystal,'#b8abca',2)+ring(137,white,3)+circle(0,0,130,'url(#dial)','#d5bddd',2)+ring(115,'#fff7ff',1.2);
  small+=around(12,i=>jewel(0,-97,i%3===0?18.2:9.2,stones[i][1])+circle(-2,-100,i%3===0?7:3.6,'#fff9ff','none',1,.7));
  small+=around(48,i=>circle(0,-134,1.9,white,'#aa9fc8',.3));
  small+=line('M-29 -143C-76 -193 -4 -212 0 -201C19 -216 64 -184 29 -143',ink,17)+line('M-29 -143C-76 -193 -4 -212 0 -201C19 -216 64 -184 29 -143',gold,14);
  small+=path('M-32 129H32V164H-32Z',crystal,'#ad9cc5',2)+circle(0,141,9,'url(#pearl)',white,1.6);
  parts.small=make(small,-155,-216,310,388);
  let lid=ring(137,'#a7a4bd',19)+ring(137,crystal,15)+ring(143,white,2.8);
  lid+=around(8,i=>{
    const chain=i%2?'M-12 -28L-12 -58L-33 -82L0 -120L33 -82L12 -58V-28Z':'M-14 -32V-62Q-42 -72 -28 -97L0 -126L28 -97Q42 -72 14 -62V-32Z';
    return line(chain,'#a698b7',13)+line(chain,crystal,10.8)+line(chain,white,2.2)+line('M0 -130V-116M0 -63V-30',crystal,8.7)+circle(0,-137,4.1,'#fff8fb')
  });
  lid+=ring(49,crystal,17)+ring(48,white,1.6)+circle(0,0,40,enamel,'#c1bfda',2);
  parts.lidInner=make(lid,-151,-151,302,302);
  lid+=jewel(0,0,34,'url(#ruby)')+ring(35,'#ffedf7',2.2)+sparkle(-18,-15,7,white);
  parts.lid=make(lid,-151,-151,302,302);
  // Flatten enamel, filigree, jewels and the hour hand before playback.
  parts.assembled=make(bow+bail+lamp+crown+casework+dial+rot(30,short),-166,-246,332,481);
  parts.pointer=make(hand+center,-41,-112,82,154);
  return parts
}

function watchMechanism(win,{lite=false,weak=false}={}){
 const doc=win.document,{sin,cos,abs,min,max,PI}=Math,images={},surfaces=watchArtwork();
 const dim=lite?1.08:weak?1.64:2.28;
 let stopped=false,generated=0,hq=false;
 const specs=Object.entries(surfaces);
 for(const [name,key] of [['violet','answer'],['rose','mystic']]){
   const unit=.336;
   specs.push([name,{x:-263*unit,y:-206*unit,w:480*unit,h:424*unit,source:makotoJewel(key)}]);
 }
 async function imagePart([id,item],quality){
   const pic=new win.Image(),src=item.source;
   pic.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(src);
   await pic.decode();if(stopped)return;
   const canvas=doc.createElement('canvas');
   canvas.width=Math.round(item.w*quality);canvas.height=Math.round(item.h*quality);
   const ctx=canvas.getContext('2d');ctx.drawImage(pic,0,0,canvas.width,canvas.height);
   pic.removeAttribute('src');generated++;
   images[id]={canvas,x:item.x,y:item.y,w:item.w,h:item.h}
 }
// Physical edges for the draggable view. One source contour for the two crystals.
 let crystalEdge;
 function silhouette(){
   if(!crystalEdge){
     const e=doc.createElementNS('http://www.w3.org/2000/svg','path');
     e.setAttribute('d',makotoJewel('answer','outline'));
     const length=e.getTotalLength();
     crystalEdge=Array.from({length:142},(_,i)=>{const v=e.getPointAtLength(length*i/142);return[(v.x-435)*.336,(v.y-250)*.336]})
   }
   return crystalEdge
 }
 function relief(g,shape,project,levels,flip=false){
    const stack=flip?levels.slice().reverse():levels;
    const get=([z,k])=>shape.map(([x,y])=>project(k*x,k*y,z));
    let prev=get(stack[0]);
    for(let i=1;i<stack.length;i++){
       const front=get(stack[i]),band=new win.Path2D();
       for(let j=0;j<prev.length;j++){
         const k=(j+1)%prev.length,a=prev[j],b=prev[k],c=front[k],d=front[j];
         const z=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
         band.moveTo(a[0],a[1]);
         if(z>0){band.lineTo(...b);band.lineTo(...c);band.lineTo(...d)}
         else{band.lineTo(...d);band.lineTo(...c);band.lineTo(...b)}
         band.closePath()
       }
       g.fillStyle=stack[i][2];g.fill(band);g.lineWidth=.4;g.strokeStyle=g.fillStyle;g.stroke(band);prev=front
    }
 }

 const common=['assembled','pointer','violet','rose'];
 const parts=specs.filter(([id])=>common.includes(id)||!lite&&['small','lid','lidInner','short','hand','hub'].includes(id));
 const loaded=Promise.all(parts.map(s=>imagePart(s,dim)));
 async function studio(){
   await loaded;if(stopped||hq)return;
   await Promise.all(specs.filter(([id])=>!['assembled','pointer'].includes(id)&&(!images[id]||dim<2.2)).map(s=>imagePart(s,weak?2.28:2.8)));
   hq=true
 }
 function stamp(g,id,x=0,y=0){
   const t=images[id];if(t)g.drawImage(t.canvas,x+t.x,y+t.y,t.w,t.h)
 }
 // The enamel body has real thickness. Front and back share the same rotation axis.
 const profile=[
 [-29,123,'#af93b6'],[-26,136,'#ded3e4'],[-23,143,'#f8f1f2'],[-17,148,'#c9b2c8'],[-14,149,'#fce8e5'],[-8,150.5,'#eee6e7'],[-6,151,'#ac8f98'],[-3,151,'#ffeeca'],[4,151.5,'#fff6e2'],[11,151,'#f4e4d4'],[18,149,'#fcfaf6'],[22,146,'#fffdf3'],[24,141,'#e8cfba']
 ];
 const edgeRing=Array.from({length:128},(_,j)=>[sin(j*PI/64),-cos(j*PI/64)]);
 function caseSide(g,ca,sa,p,q,flip,mini){
    const levels=flip?profile.slice().reverse():profile;
    const proj=([z,r])=>edgeRing.map(([ix,iy])=>[ca*ix*r+sa*z,p*iy*r+q*sa*ix*r-q*ca*z]);
    let behind=proj(levels[0]);
    const light=g.createLinearGradient(0,-149,0,149);
    for(const [u,c] of [[0,'#b990a9'],[.15,'#ffeccb'],[.26,'#fffefa'],[.52,'#f5eff3'],[.75,'#d4bfd4'],[.9,'#fef5ef'],[1,'#a78caa']])light.addColorStop(u,c);
    for(let i=1;i<levels.length;i++){
       const ring=levels[i],front=proj(ring);
       const band=new win.Path2D();
       for(let k=0;k<128;k++){
          const a=behind[k],b=behind[(k+1)%128],c=front[(k+1)%128],d=front[k];
          const area=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
          band.moveTo(a[0],a[1]);for(const m of area>=0?[b,c,d]:[d,c,b])band.lineTo(m[0],m[1]);band.closePath()
       }
       g.fillStyle=ring[2];g.fill(band);g.strokeStyle=g.fillStyle;g.lineWidth=.4;g.stroke(band);
       if(abs(ring[0])!==6){g.save();g.globalAlpha*=.54;g.fillStyle=light;g.fill(band);g.restore()}
       behind=front
    }
 }
 function draw(g,opt){
    if(stopped||!images.assembled)return;
    const {x,y,sc,roll=0,yaw=0,pitch=0,side=0,hour=0,lid=0,mount=1,mini=false,studio=false,glow=0,gleam=0,light=0,flash=0,gemAlpha=1}=opt;
    const flat=!mini&&(!studio||!hq);
    const ca=cos(yaw),sa=sin(yaw),p=cos(pitch),q=sin(pitch),back=ca<0;
    const zOffset=mini?6:20,angle=PI/6*hour;
    const place=(z,fn,x=0,y=0,beta=0)=>{
       g.save();
       g.translate(ca*x+sa*z,p*y+q*sa*x-q*ca*z);
       g.transform(ca,q*sa,sa*sin(beta),p*cos(beta)-q*ca*sin(beta),0,0);
       fn();g.restore()
    };
    const panel=(id,z,x=0,y=0)=>place(z,()=>stamp(g,id),x,y);
    const atPlane=(z,u,v)=>[ca*u+sa*z,p*v+q*sa*u-q*ca*z];
    function sparkle(x,y,size,alpha,tint='#fff5ca'){
       if(alpha<.005||!size)return;
       g.save();g.translate(x,y);g.globalAlpha*=min(1,alpha);
       const a=g.createRadialGradient(0,0,0,0,0,size*2.4);
       a.addColorStop(0,'#ffffffdc');a.addColorStop(.28,tint+'9f');a.addColorStop(1,tint+'00');
       g.fillStyle=a;g.fillRect(-size*2.5,-size*2.5,size*5,size*5);
       g.fillStyle='#fff';g.beginPath();g.moveTo(0,-size*1.7);
       g.quadraticCurveTo(size*.1,-size*.1,size*1.2,0);g.quadraticCurveTo(size*.1,size*.11,0,size*1.7);g.quadraticCurveTo(-size*.08,size*.08,-size*1.2,0);g.quadraticCurveTo(-size*.11,-size*.1,0,-size*1.7);g.fill();g.restore()
    }
    function round(cx,cy,rx,ry,color){
      g.beginPath();g.ellipse(cx,cy,rx,ry,0,0,2*PI);g.fillStyle=color;g.fill()
    }
    function lower(){
       if(mini)return;
       if(studio&&abs(sa)>.10){
         const co=g.createLinearGradient(0,128,0,222);co.addColorStop(0,'#b79cc3');co.addColorStop(.33,'#efdafa');co.addColorStop(.63,'#ba95d5');co.addColorStop(1,'#80609e');
         round(...atPlane(-2,0,174),max(18,74*abs(ca)),40,co);
         round(...atPlane(9,0,178),max(15,29*abs(ca)),28,co);
       }
       panel('bow',-6)
    }
    function bail(){
       if(mini){
         if(studio){
           const at=atPlane(0,0,-170),gold=g.createLinearGradient(0,-209,0,-138);
           for(const [u,c]of [[0,'#ab621c'],[.16,'#fff8c5'],[.38,'#d69836'],[.68,'#fbe390'],[1,'#976628']])gold.addColorStop(u,c);
           g.save();g.strokeStyle=gold;g.lineWidth=13;g.beginPath();g.ellipse(...at,max(6,abs(ca)*43),30,0,0,PI*2);g.stroke();g.restore()
         }
         return
       }
       if(studio&&abs(sa)>.09){
         const gold=g.createLinearGradient(0,-238,0,-134);
         for(const [t,c]of [[0,'#ab6828'],[.13,'#ffed93'],[.35,'#f2ad46'],[.56,'#fff5ad'],[.61,'#91511c'],[.79,'#ffec9f'],[1,'#a35c21']])gold.addColorStop(t,c);
         const dx=atPlane(0,0,-160);
         const rx=max(5*abs(sa),75*abs(ca));g.save();g.strokeStyle=gold;g.lineWidth=12;g.beginPath();g.ellipse(dx[0],dx[1]-34,rx,38,0,0,PI*2);g.stroke();g.restore();
         const pos=atPlane(0,0,-169),satin=g.createRadialGradient(pos[0]-8,pos[1]-13,2,...pos,37);
         ['#fffceb','#fff4fa','#e691f3','#a246bf','#ebc3ef'].forEach((v,i)=>satin.addColorStop(i/4,v));
         round(...pos,min(41,abs(sa)*22+20),32,satin);
         round(...atPlane(0,0,-151),max(26,49*abs(ca)),21,gold)
       }
       panel('bail',-8);panel('lamp',0);
       const power=max(.02,glow);
       if(power>.04){
         const pt=atPlane(10,0,-186);g.save();g.globalCompositeOperation='lighter';g.globalAlpha*=power*.83;
         const size=52+28*power,co=g.createRadialGradient(...pt,2,...pt,size);
         co.addColorStop(0,'#fffdda');co.addColorStop(.24,'#ffdf89');co.addColorStop(.55,side?'#ff69b744':'#d682ff55');co.addColorStop(1,'#ff98f300');
         round(...pt,size,size,co);g.restore()
       }
       panel('crown',10)
    }
    function gem(){
       if(mini||gemAlpha<=.001)return;
       const st=1-mount;
       const gx=(side?1:-1)*88*st,gy=175+39*st,depth=31+st*37;
       g.save();g.globalAlpha*=gemAlpha;
       if(studio&&(abs(sa)>.05||abs(q)>.04)){
          const [ox,oy]=atPlane(depth-6,gx,gy);
          const g1=g.createLinearGradient(ox,oy-65,ox,oy+69);
          [side?'#ae3f73':'#7349b3',side?'#ffd8f1':'#f7ddff',side?'#ee70a6':'#b079e4',side?'#c75287':'#8652be'].forEach((v,i)=>g1.addColorStop(i/3,v));
          const border=side?'#b65488':'#724789',gleam=side?'#ffd2ef':'#e9c9ff';
          relief(g,silhouette(),(x,y,z)=>atPlane(z,gx+x,gy+y),[[10,.9,border],[13,.97,gleam],[15,1,border],[27,1,g1],[28.3,1.012,gleam],[30,.997,border],[31,.993,g1]],back)
       }
       place(depth,()=>{
         g.rotate((side?1:-1)*st*.39);
         g.scale(1+.16*st,1+.16*st);
         stamp(g,side?'rose':'violet')
       },gx,gy);
       if(!back)sparkle(...atPlane(depth+3,gx-12,gy-22),9,light*.8+flash*.65);
       g.restore()
    }
    function dial(){
       if(!mini&&!flat)panel('dial',24);
       place(zOffset+6,()=>{
          g.save();
          if(mini)g.scale(1.19,1.19);
          if(light>.01){
             const tx=80*sin(angle),ty=-80*cos(angle);
             const halo=g.createRadialGradient(tx,ty,0,tx,ty,34);
             halo.addColorStop(0,'#fffbd700');halo.addColorStop(.36,'#fffbd70a');halo.addColorStop(.56,'#ffdb83b2');halo.addColorStop(1,'#ffb47900');
             g.save();g.globalAlpha*=light;g.globalCompositeOperation='lighter';round(tx,ty,34,34,halo);g.restore();
             g.save();g.globalAlpha*=light;g.lineWidth=2.5;g.strokeStyle='#fffdda';g.beginPath();g.arc(tx,ty,20+4*(1-light),0,PI*2);g.stroke();g.restore()
          }
          if(!flat){g.rotate(.5235988);stamp(g,'short')}g.restore()
       });
       if(flat)place(22.5,()=>{g.rotate(angle);stamp(g,'pointer')});
       else {
          place(zOffset+10,()=>{if(mini)g.scale(1.19,1.19);g.rotate(angle);stamp(g,'hand')});
          place(zOffset+14,()=>{g.rotate(angle);if(mini)g.scale(.85,.85);stamp(g,'hub')})
       }
       place(zOffset+16,()=>{
         if(gleam>0&&gleam<1){
           g.save();g.beginPath();g.arc(0,0,mini?131:112,0,2*PI);g.clip();
           const a=-170+gleam*340;
           const hi=g.createLinearGradient(a-39,-21,a+29,19);
           hi.addColorStop(0,'#ffffff00');hi.addColorStop(.33,'#fffaff15');hi.addColorStop(.67,'#fff8f78a');hi.addColorStop(.78,'#ffffff32');hi.addColorStop(1,'#fff8e100');g.fillStyle=hi;g.globalAlpha*=.69;g.fillRect(-135,-135,270,270);g.restore()
         }
       });
       if(light>.03)sparkle(...atPlane(38,101*sin(angle),-101*cos(angle)),10,light);
       if(!mini)sparkle(...atPlane(6,-15,-192),8,glow*.75+.16)
    }
    function cover(){
      const beta=PI*lid;
       const cb=cos(beta),sb=sin(beta),face=p*ca*cb+q*sb,baseDepth=28;
       if(studio){
         const proj=(x,y,z)=>atPlane(baseDepth-(y-144)*sb+z*cb,x,143+(y-144)*cb+z*sb);
         const side=g.createLinearGradient(0,-144,0,430);
         ['#ad9ebc','#fff3ff','#f9edda','#b5d2e4','#f2e9f3','#b998c6'].forEach((c,i)=>side.addColorStop(i/5,c));
         relief(g,edgeRing,proj,[[-6,137,'#af94b9'],[-4,144,'#fffbff'],[-2,146,'#bb9fc6'],[3,146,side],[5,144,'#fffaf8'],[6,140,'#b7a7c2']],face<0);
         const peg=atPlane(20,0,143);round(...peg,19,8,'#c3adc6');round(peg[0],peg[1]-2,17,5,'#fcf1ff')
      }
       const depth=(face>=0?1:-1)*5;
       place(baseDepth+depth*cb,()=>{
         stamp(g,face>0?'lid':'lidInner',0,-144)
       },0,143+depth*sb,-beta);
       if(!studio&&abs(face)<.22){
         const pt=atPlane(baseDepth+144*sb,0,143-144*cb);
         g.save();g.globalAlpha*=1-abs(face)/.22;round(...pt,139,7,'#f8edf6');g.restore()
       }
    }
    g.save();g.translate(x,y);g.rotate(roll);g.scale(sc,sc);
    const glowX=glow*.4+flash*.58;
    if(!studio&&glowX>.005){
      const aura=g.createRadialGradient(0,0,114,0,0,210);
      aura.addColorStop(0,side?'#ffc6ed':'#f0cdff');aura.addColorStop(1,side?'#fface400':'#df9dff00');
      g.globalAlpha*=1;g.save();g.globalAlpha*=min(1,glowX);round(0,0,210,210,aura);g.restore()
    }
    if(back){gem();if(mini)cover()}
    if(!flat){lower();bail()}
    if(studio&&(abs(sa)>.1||abs(q)>.1))caseSide(g,ca,sa,p,q,back,mini);
    if(back)panel('reverse',-27);
    else {
       panel(flat?'assembled':mini?'small':'body',mini?3:20);
       if(flat&&glow>.09){
         const pt=atPlane(20,0,-186),size=35+glow*21;
         g.save();g.globalAlpha*=glow*.74;
         const halo=g.createRadialGradient(...pt,0,...pt,size);
         halo.addColorStop(0,'#fffec6');halo.addColorStop(.36,'#fff0b2d9');halo.addColorStop(.62,side?'#ff79c471':'#bb77fc61');halo.addColorStop(1,'#f793e200');
         round(...pt,size,size,halo);g.restore()
       }
       dial();gem();if(mini)cover()
    }
    if(!studio&&!mini){
      sparkle(...atPlane(29,-100,-84),7,flash+.21);
      sparkle(...atPlane(29,106,75),7.8,glow*.35+light*.29)
    }
    g.restore()
 }
 return {loaded,studio,draw,get count(){return generated},dispose(){stopped=true;for(const t of Object.values(images))t.canvas.width=t.canvas.height=1}}
}

// Both watches share one physical angle. A stop has a strike, a detent, and a separate return.
// The last movement is a complete turn past eleven and back to the twelve marker.
const jdStops=[
 [3,5.18,5.87,6.21,6.71],
 [6,6.90,7.67,8.03,8.63],
 [9,8.83,9.66,10.04,10.78],
 [11,10.98,12.14,12.39,12.70]
];
const jdQuickStops=[
 [3,.08,.47,.65,.95],
 [6,1.08,1.55,1.75,2.13],
 [9,2.25,2.79,3.01,3.49],
 [11,3.62,4.36,4.52,4.70]
];
function jdEase(q){
 q=Math.max(0,Math.min(1,q));
 return q*q*(3-2*q)
}
function jdDial(t,quick=false){
 const stops=quick?jdQuickStops:jdStops;
 for(const [target,begin,hit,release,home] of stops){
   if(t<begin)break;
   if(t>=home)continue;
   const f=jdEase((t-begin)/(hit-begin)),r=jdEase((t-release)/(home-release));
   const angle=target*f+(target===11?1:-target)*r;
   const flash=jdEase((t-hit+(quick?.105:.19))/(quick?.105:.19))*(1-jdEase((t-release+.03)/(quick?.15:.21)));
   return {hour:angle,flash,target,state:t<hit?'out':t<release?'hold':'return'}
 }
 return {hour:0,flash:0,target:0,state:'home'}
}
// Background, luminous trails and orbiting dust. The lacework is painted once per size.
function twoSkies(win,stage,glass,models,brief,weak){
 const doc=win.document,ctx=stage.getContext('2d',{alpha:false}),g=glass.getContext('2d',{alpha:true});
 const {cos,sin,abs,min,max,PI,pow,sqrt}=Math,T=2*PI,mix=(u,v,f)=>u+(v-u)*f;
 const clamp=x=>min(1,max(0,x)),ease=(t,a,b)=>{const x=clamp((t-a)/(b-a));return x*x*x*(10+x*(-15+6*x))};
 const pulse=(t,a,w)=>Math.exp(-((t-a)*(t-a))/(w*w)),gate=(t,a,b,s)=>ease(t,a,a+s)*(1-ease(t,b-s,b));
 let w,h,cx,cy,dx,radius,scale,k,phone=false,paintCount=0,ready=false,studio=null,disposed=false,backdrop=null;
 let seq=3105;const rand=()=>((seq=Math.imul(seq,1664525)+1013904223>>>0)/4294967296);
 const motes=Array.from({length:105},()=>Array.from({length:6},rand));
 const cols=(v,c)=>{c.forEach((s,i)=>v.addColorStop(i/(c.length-1),s));return v};
 function disc(p,x,y,r,c,a=1){if(a<.002||r<.1)return;p.save();p.globalAlpha*=a;p.beginPath();p.arc(x,y,r,0,T);p.fillStyle=c;p.fill();p.restore()}
 function path(p,d,line,width=1,alpha=1,fill=null){
    if(alpha<=.003)return;p.save();p.globalAlpha*=min(1,alpha);const curve=typeof d==='string'?new win.Path2D(d):d;
    if(fill){p.fillStyle=fill;p.fill(curve)}if(line){p.strokeStyle=line;p.lineWidth=width;p.stroke(curve)}p.restore()
 }
 function circle(p,x,y,r,stroke,a,thick=1){if(a<.002||r<=.1)return;const d=new win.Path2D();d.arc(x,y,r,0,T);path(p,d,stroke,thick,a)}
 function glow(p,x,y,r,color,a=1){
   if(a<.005||r<.1)return;
   const o=p.createRadialGradient(x,y,0,x,y,r);o.addColorStop(0,color+'dc');o.addColorStop(.4,color+'61');o.addColorStop(1,color+'00');
   p.save();p.globalAlpha*=min(1,a);p.fillStyle=o;p.fillRect(x-r,y-r,2*r,2*r);p.restore()
 }
 function star(p,x,y,r,c,a=1,spin=0){
   if(a<.006||r<.3)return;p.save();p.globalAlpha*=min(1,a);p.translate(x,y);p.rotate(spin);p.scale(r,r);
   p.beginPath();p.moveTo(0,-1.18);p.quadraticCurveTo(.08,-.11,.86,0);p.quadraticCurveTo(.085,.11,0,1.18);p.quadraticCurveTo(-.09,.09,-.86,0);p.quadraticCurveTo(-.08,-.11,0,-1.18);
   p.fillStyle=c;p.fill();p.restore()
 }
 const clover=new win.Path2D('M0 0C-30 -27 -24 -55 0 -41C24 -55 30 -27 0 0C27 -30 55 -24 41 0C55 24 27 30 0 0C30 27 24 55 0 41C-24 55 -30 27 0 0C-27 30 -55 24 -41 0C-55 -24 -27 -30 0 0Z');

 function mural(){
   const b=doc.createElement('canvas');b.width=stage.width;b.height=stage.height;
   const p=b.getContext('2d',{alpha:false});p.setTransform(b.width/w,0,0,b.height/h,0,0);
   const backdrop=cols(p.createLinearGradient(0,0,w*.99,h*.83),['#170e30','#281541','#351846','#692652','#411347']);
   p.fillStyle=backdrop;p.fillRect(0,0,w,h);
   const accent=phone?w*.87:h*1.2;
   glow(p,cx-dx,cy,accent,'#9553f3',.71);glow(p,cx+dx,cy,accent*.86,'#ff599d',.69);
   glow(p,cx,cy+radius*.58,accent*.66,'#ffd2dd',.29);
   glow(p,0,h*.1,accent*.75,'#6334ac',.26);
   let s=875;const next=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
   // Long silk rays radiate from the two catches.
   p.save();p.translate(cx,cy);
   for(let i=0;i<32;i++){
      p.rotate(T/32);
      let n=radius*(.25+next()*.45),l=radius*(2.6+next()*2);
      path(p,'M0 '+(-n)+'L'+(-l*.071)+' '+(-l)+'L'+(l*.051)+' '+(-l)+'Z',null,1,.044+next()*.04,cols(p.createLinearGradient(0,-n,0,-l),['#ffc7f1','#d0bdff','#e7b5ff00']))
   }
   p.restore();
   for(let i=0;i<(weak?55:110);i++){
      const x=next()*w,y=next()*h,m=next();
      if(m<.18)glow(p,x,y,4+next()*31,i%2?'#ffc7f2':'#b190fc',.16);
      if(m<.56)star(p,x,y,1+next()*4.5,i%2?'#fff1bc':'#fff3ff',.17+next()*.46,.1);
      else disc(p,x,y,.4+next(),i%2?'#fff7e8':'#d2c6ff',.18+next()*.48)
   }
   // Fine gold astronomical chapter ring, ivory roses and a repeated heart vine.
   const astro=(x,y,r,sp,op)=>{
    p.save();p.translate(x,y);p.rotate(sp);p.scale(r/236,r/236);p.globalAlpha=op;
    const ink=cols(p.createLinearGradient(-220,-180,200,200),['#fdcba4','#fff0b8','#f6b9c0','#ffe9ad','#edafbd']);
    for(const [rr,thick]of [[232,1.6],[227,.9],[214,1.2],[188,1.2],[184,.64],[163,1.4],[159,.55],[138,.7]])circle(p,0,0,rr,ink,.9,thick);
    for(let i=0;i<120;i++){
      p.save();p.rotate(i*T/120);
      path(p,'M0 -227V-'+(i%10===0?212:i%5===0?216:222),ink,i%5===0?1.7:.85,.83);
      if(i%5===0)star(p,0,-188,i%10?3.15:6,'#fff3bb',.94);
      p.restore()
    }
    const numerals=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
    for(let i=0;i<12;i++){
      p.save();p.rotate(i*T/12);p.fillStyle='#ffe7bb';p.font='bold 16px Georgia, serif';p.textAlign='center';p.textBaseline='middle';p.fillText(numerals[i],0,-202);
      path(p,'M0 -177C-40 -154 -68 -116 -33 -98Q-18 -87 0 -116Q18 -87 33 -98C68 -116 40 -154 0 -177Z',ink,.8,.73,i%2?'#ff81bd33':'#ba8bff38');
      path(p,'M0 -158C-17 -185 -44 -150 0 -132C44 -150 17 -185 0 -158Z',ink,1,.62);
      path(p,'M-20 -105C-52 -121 -45 -151 -24 -141C-13 -134 -30 -120 -33 -132M20 -105C52 -121 45 -151 24 -141C13 -134 30 -120 33 -132',ink,1.1,.76);
      p.rotate(PI/12);star(p,0,-201,4.5,ink,1);
      path(p,'M0 -184L8 -172L0 -160L-8 -172Z',ink,1,.84,'#fff2c04d');p.restore()
    }
    p.restore()
   };
   astro(cx,cy,dx+radius*1.43,.03,.57);
   astro(cx-dx,cy,radius*1.38,-.2,.4);astro(cx+dx,cy,radius*1.38,.2,.4);
   // Petal and feather border follows the paired ending of the supplied sequence.
   function vine(x,y,sign,rot,opacity){
     p.save();p.translate(x,y);p.rotate(rot);p.scale(sign*k,k);p.globalAlpha=opacity;
     const fold=cols(p.createLinearGradient(0,0,117,-146),['#f9a9ce','#fff6de','#f8bdf8','#ffe7bd']);
     path(p,'M3 0Q0 -64 43 -97C64 -111 106 -108 104 -84C101 -53 56 -66 73 -83Q81 -91 84 -79M16 -54C25 -79 5 -118 26 -132C50 -151 77 -135 64 -119C54 -108 43 -122 53 -126M36 -92C53 -145 125 -104 132 -163Q135 -183 113 -179Q98 -177 108 -163',fold,1.6,.9);
     path(p,'M22 -67Q21 -90 16 -109Q0 -101 7 -87ZM45 -101C43 -116 29 -122 30 -114Q30 -105 45 -101M86 -109C95 -125 108 -124 110 -115Q107 -109 86 -109Z',fold,1,.8,'#ffe0fb32');
     p.translate(87,-134);p.rotate(.4);p.scale(.34,.34);path(p,clover,fold,3,.85,'#ffd6f955');p.restore()
   }
   vine(w-7,h-3,-1,0,.62);vine(w-3,0,-1,PI,.21);vine(1,2,1,PI,.17);
   for(let i=0;i<13;i++){
      const a=i*T/13+.3,x=cx+(dx+1.12*radius)*cos(a),y=cy+(dx+1.12*radius)*sin(a);
      glow(p,x,y,12*k,'#ffddcf',.41);star(p,x,y,4.2*k,'#fff0c5',.89,a*.3)
   }
   const shade=phone?cols(p.createLinearGradient(0,h*.42,0,h),['#200c3700','#2a1045b7','#24113eef','#1a0d31de']):cols(p.createLinearGradient(0,0,w*.61,0),['#180e2c8c','#1a0c30bc','#220f348a','#22163700']);
   p.fillStyle=shade;p.fillRect(0,0,w,h);
   return b
 }
 function fit(){
    const W=stage.clientWidth,H=stage.clientHeight;if(W<80||H<100)return false;
    if(W===w&&H===h&&ready)return false;
    w=W;h=H;phone=w<560;k=phone?max(.65,w/445):min(w/880,1.18);
    const bc=brief?162000:weak?185000:435000,fc=brief?520000:weak?650000:1440000;
    const ratio=min(weak?1.14:1.43,max(1,win.devicePixelRatio||1),sqrt(bc/(w*h)));
    const sharp=min(max(1.5,min(weak?2:2.85,win.devicePixelRatio||1)),sqrt(fc/(w*h)));
    stage.width=Math.ceil(w*ratio);stage.height=Math.ceil(h*ratio);glass.width=Math.ceil(w*sharp);glass.height=Math.ceil(h*sharp);
    ctx.setTransform(stage.width/w,0,0,stage.height/h,0,0);g.setTransform(glass.width/w,0,0,glass.height/h,0,0);g.imageSmoothingQuality='medium';
    cx=w*(phone?.5:.741);cy=h*(phone?.336:.503);
    scale=phone?min((h*.53-48)/499,w*.345/300):min((h-35)/506,w*.211/300);
    if(brief){
      const parent=stage.parentElement,info=parent.querySelector('.jd-mini-head'),list=parent.querySelector('.jd-mini-list');
      const upper=phone?info.offsetTop+info.offsetHeight+6:10,lower=list.offsetTop-10;
      cx=w*(phone?.5:.749);cy=(upper+lower)*.5;
      scale=min((lower-upper)/505,w*(phone?.345:.197)/300)
    }
    radius=scale*150;dx=phone?min(w*.207,radius*1.36):brief?min(w*.115,radius*1.32):min(w*.12,radius*1.19);
    if(backdrop)backdrop.width=backdrop.height=1;backdrop=mural();ready=true;return true
 }
 function trail(p,cx,cy,a,rx,ry,col,flip,alpha,rot=0){
   if(alpha<.01)return;
   p.save();p.translate(cx,cy);p.rotate(rot);p.globalCompositeOperation='lighter';
   const mark=(u)=>[rx*cos(u),ry*sin(u)*(flip?cos(u)*1.38:1)];
   const count=weak?17:30,dist=flip?2.35:2.98;
   let old=mark(a-dist);
   for(let j=1;j<=count;j++){
     const f=j/count,next=mark(a-dist*(1-f));
     p.beginPath();p.moveTo(...old);p.lineTo(...next);p.lineCap='round';p.lineWidth=k*(1.4+f*6);p.globalAlpha=alpha*f*.16;p.strokeStyle=col;p.stroke();
     p.lineWidth=k*(.53+f*.99);p.globalAlpha=alpha*f*.78;p.strokeStyle='#ffe6ff';p.stroke();
     if(j%3===0)star(p,next[0]+(j%2?1:-1)*8*k,next[1]-6*k*cos(j*1.9),3*k,col,.85,j);
     old=next
   }
   glow(p,...old,15*k,col,.82*alpha);star(p,...old,7.2*k,'#fff7c9',alpha,a);p.restore()
 }
 // Two independent pen strokes meet at the heart between the watches.
 function together(t,small,ending){
   const first=small?0:gate(t,8.73,10.67,.48),last=small?ease(t,2.48,4.14):ease(t,15.66,17.59);
   const power=max(first,last);
   if(power<.003)return;
   const progress=last>0?last:first,span=radius*.98;
   const u=small?clamp((t-2.75)/1.45):last>0?clamp((t-15.73)/1.91):clamp((t-8.73)/1.36);
   const lit=sin(PI*u),y0=cy-radius*.11;
   const heart='M0 13C-9 5 -18 0 -16 -8C-15 -15 -6 -17 0 -10C7 -17 15 -15 16 -8C18 0 9 5 0 13Z';
   const r=radius*(.0069+.0029*lit);
   for(let sign of [-1,1]){
     const color=sign<0?'#d8a3ff':'#ff9dcc';
     const at=v=>{
       const x=sin(PI*v)*dx*1.05;
       const y=(.78*cos(v*PI)+.47*cos(2*v*PI)-.4);
       return [cx+sign*x,y0+y*span]
     };
     const d=new win.Path2D();
     for(let i=0;i<=35;i++){
       const pt=at(i/35*progress);
       if(i)d.lineTo(...pt);else d.moveTo(...pt)
     }
     path(ctx,d,color,4.2*k,power*(.14+.29*lit));path(ctx,d,'#fff6c3',1.35*k,power*(.43+.43*lit));
     glow(ctx,...at(progress),25*k,color,lit*.78);star(ctx,...at(progress),9*k,'#fffce9',lit*.83);
     if(lit>.02)for(let i=0;i<(weak?5:10);i++){
       const pos=at((u+i*.162)%1);
       star(ctx,pos[0]+sin(8*i+t*3)*7*k,pos[1]+cos(i*6.3+t*1.9)*23*k,k*(2.4+i%4),color,lit*.94,i+t*.37)
     }
   }
   const strength=power*min(1,.31+progress),grow=ease(progress,.12,.87);
   g.save();g.globalAlpha*=strength;g.translate(cx,y0+radius*.02);g.scale(r*grow,r*grow);
   if(grow>.03){
     glow(g,0,0,33,'#fff0be',.45+.28*lit);
     const jewel=cols(g.createLinearGradient(-17,-6,17,7),['#8328ae','#bb68fc','#ffccf1','#ff82bc','#c52275']);
     path(g,heart,'#792b59',4.4,1,jewel);path(g,heart,'#fff1ac',2.45,1);
     path(g,'M-14 -6L0 -8L0 11Z',null,0,.31,'#612089');path(g,'M0 -8L12 -10L7 2L0 11Z',null,0,.48,'#ff3a94');
     path(g,'M-12 -6Q-10 -15 -3 -10L-9 -8Z',null,0,.9,'#ffffff');
     star(g,6,-8,5.2,'#ffffe7',.85+.15*lit);
     star(g,0,21,4.6,'#ffeaa1',.9);
   }
   g.restore()
 }
 function modelScene(){
    ctx.fillStyle=cols(ctx.createLinearGradient(0,0,w,h),['#e6dcf6','#fcfaff','#fef7fa','#f0d9ec']);ctx.fillRect(0,0,w,h);
    const mini=studio.type==='locket',base=min(w*.419/316,(h-50)/(mini?671:490));
    const ry=mini?studio.lid:0;
    const s=base*(studio.zoom||1);
    for(const i of [0,1]){
      const x=w*(i?.725:.275),y=h*.5-s*ry*103;
      glow(ctx,x,h*.45,min(w*.23,h*.44),i?'#fbcee1':'#e1c7ff',.63);
      ctx.save();ctx.translate(x,h*.5+s*(mini?200+ry*110:238));ctx.scale(1,.112);glow(ctx,0,0,137*s,'#8f6ba2',.39);ctx.restore();
      models.draw(g,{x,y,sc:s,side:i,studio:true,yaw:studio.yaw,pitch:studio.pitch,mini,lid:ry,hour:mini?0:studio.hour,mount:1,gemAlpha:studio.gem?1:0,glow:studio.lit?.93:0,light:studio.lit?.7:0})
    }
 }
function skyParticle(ctx,t){
      ctx.save();ctx.globalCompositeOperation='lighter';
   for(let i=0;i<(weak?29:brief?26:67);i++){
     const [a,b,c,d,e,f]=motes[i],x=(a*w+16*sin(e*T+t*.64)+w)%w,y=((h*(b+1.15)-(7+10*d)*t+2*h)%h+h)%h;
     const m=(phone&&y>h*.55||!phone&&x<w*.45)?.28:1;
     const u=(.31+.64*pow(cos(t*(c+.69)+a*T),2))*m;
     if(i%4===0)star(ctx,x,y,k*(2.4+f*4.8),i%3?'#ffe3bf':'#f3d9ff',u,t*.11+f);
     else disc(ctx,x,y,k*(.48+f*1.1),i%3?'#ffd9e9':'#fff7e2',u)
   }
   ctx.restore();

 }
 function sky(surface,wall,age){
   if(!ready||disposed||!w||!h)return;
   surface.setTransform(surface.canvas.width/w,0,0,surface.canvas.height/h,0,0);
   skyParticle(surface,wall);
   const light=ease(age,.02,1.28);
   for(let i=0;i<2;i++){
     const side=i?1:-1,ink=i?'#ffa5cb':'#c89aff';
     const u=wall*(i?-.62:.62)+i*PI;
     const x=cx+side*dx,y=cy;
     trail(surface,x,y,u,1.19*radius,1.12*radius,ink,false,light*.37,side*.19);
     sdRestGlint(surface,x+side*radius*.96,y-radius*.46,10*k,light*(.16+.78*pow(max(0,sin(age*1.72+i*1.96)),6)),age,ink)
   }
 }

 function draw(t,separate=false,wall=t){
   if(disposed||!ready&&!fit())return;
   paintCount++;g.clearRect(0,0,w,h);
   if(studio){modelScene();return}
   ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.drawImage(backdrop,0,0,w,h);
   if(brief){
     const y0=cy+scale*222;
     ctx.fillStyle=cols(ctx.createLinearGradient(0,y0-20,0,y0+105),['#150a2800','#170b2c9e','#1f0f32bd']);ctx.fillRect(0,y0-20,w,h-y0+20)
   }
   const wake=brief?1:ease(t,1.55,3.1),open=brief?1:ease(t,.44,1.53),swap=brief?1:ease(t,1.77,2.72);
   const insert=brief?1:ease(t,3.05,4.34),spark=brief?pulse(t,1.33,.43):pulse(t,4.34,.35);
   const rise=brief?ease(t,.04,1.42):ease(t,14.75,17.62),seal=brief?ease(t,2.3,4.56):ease(t,16.2,18.55);
   const {hour:clock,flash:pulseDial}=jdDial(t,brief);
   const peak=brief?0:max(pulse(t,2.33,.38),pulse(t,5,.45)*.82,pulse(t,12.21,.44),pulse(t,16.49,.69));
   if(wake<1){
     ctx.save();ctx.globalAlpha=(1-wake)*.93;ctx.fillStyle=cols(ctx.createLinearGradient(0,0,0,h),['#110c24','#2a1246','#300d40','#190c32']);ctx.fillRect(0,0,w,h);
     glow(ctx,cx,cy,2.4*radius,'#8044ca',.54);ctx.restore()
   }
   const blip=brief?0:gate(t,10.61,13.03,.62);
   if(peak>.01||blip>.01){
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.translate(cx,cy);ctx.rotate(.31*t);
      for(let j=0;j<18;j++){
        ctx.rotate(T/18);const r=(dx+radius)*(1.09+motes[j][3]*.66);
        const grad=cols(ctx.createLinearGradient(0,-r,0,-r*.09),['#fff7df00','#ffddeb95','#ffe1f700']);
        path(ctx,'M-2 -11L'+(-9-21*motes[j][1])+' '+(-r)+'H9Z',null,1,(peak+blip)*.36,grad)
      }
      ctx.restore()
   }
   const accord=brief?gate(t,.05,4.44,.68):gate(t,1.23,4.5,.81)+gate(t,9.49,12.9,.66)+gate(t,15.23,18.54,.89);
   if(accord>.01){
     const u=t*(brief?1.5:1.9);
     trail(ctx,cx,cy,u,dx+1.13*radius,1.72*radius,'#e3a2ff',true,accord*.79,-.078);
     trail(ctx,cx,cy,u+PI,dx+1.13*radius,1.72*radius,'#ff91d3',true,accord*.78,.078)
   }
   // The pair never separates into independently mounted effects.
   for(let i=0;i<2;i++){
     const sign=i?1:-1,local=brief?0:gate(t,i?13.88:11.92,i?16.5:14.16,.51),color=i?'#ff8cc2':'#d698ff';
     const yfloat=sin(t*1.68+i*1.48)*2.8*k*(1-seal);
     const charge=brief?max(glideMini(t),pulseDial*.52):max(spark,pulseDial,local*.65);
     function glideMini(a){return .5*pulse(a,1.28,.54)}
     const lift=brief?.93+.07*ease(t,0,1.12):.88+.12*ease(t,1.84,3.22);
     const pairX=cx+sign*dx*(.97+.03*lift+.033*local+.024*sin(t*1.48+i)*(1-seal)),pairY=cy+yfloat-6*k*local;
     let yaw=sign*(.11+.52*(1-lift)*6-.07*insert+.06*rise)+.115*sin(1.25*t+i*.74)*(1-seal);
     let roll=sign*(.189-.134*ease(t,2.08,4.87)+.097*rise-.152*gate(t,6.88,8.82,.71))+.022*sin(t*1.3+i*.65)*(1-seal);
     if(brief){roll=sign*(.115+.06*rise);yaw=sign*(.065+.13*(1-seal)*cos(t*1.5))}
     const pitch=.054*cos(t*1.54+i)*(1-seal);
     const sc=scale*lift*(1+.046*local+.019*charge);
     const gemAlpha=brief?1:ease(t,2.75,3.42);
     if(swap<1){
        const a=1-swap,bscale=scale*mix(.94,.71,open),u=pairX+sign*radius*.095*sin(t*2.1),v=pairY-67*bscale*open;
        const swing=.093*sin(t*2.54+i*.48),ty=v-195*bscale*cos(swing),tx=u+195*bscale*sin(swing);
        ctx.save();ctx.globalAlpha*=a*(1-ease(t,1.11,1.92));
        for(const s of [-1,1]){
          const x0=tx+s*radius*1.13;
          const d='M'+x0+' -4Q'+(x0*.68+tx*.32)+' '+(ty*.7)+' '+tx+' '+ty;
          path(ctx,d,'#7f4d36',3.1*k);path(ctx,d,'#ffe9a9',1.42*k)
        }
        ctx.restore();glow(ctx,u,v,radius*1.67,color,.45*a);
        g.save();g.globalAlpha=a;models.draw(g,{x:u,y:v,sc:bscale,yaw:.16*sin(t*1.54+i),pitch:0,roll:swing,side:i,mini:true,lid:open,light:.32*open,gleam:ease(t,.27,1.58)});g.restore()
     }
     if(swap>0){
       const power=.08+.92*max(charge,peak*.64,blip*.44);
       glow(ctx,pairX,pairY,radius*(1.74+power*.28),color,.51+.34*power);
       circle(ctx,pairX,pairY,radius*(1.11+.14*charge),'#ffe2bf',(.29+.33*power)*swap,1.04*k);
       const ringPulse=brief?0:max(pulse(t,4.41,.49),pulse(t,5.95,.35),pulse(t,7.75,.37),pulse(t,9.75,.4),pulse(t,12.22,.44),pulse(t,16.54,.55));
       if(ringPulse>.03)circle(ctx,pairX,pairY,radius*(1.35-.32*ringPulse),'#fff7dd',ringPulse*.69,1.5*k);
       if(local>.005||rise>.01){
          ctx.save();ctx.globalAlpha=(local*.45+rise*.4)*swap;ctx.translate(pairX,pairY);ctx.rotate((1-seal)*.22*t+i*.55);
          const l=radius*(1.95+.14*local)/44;ctx.scale(l,l);path(ctx,clover,'#fff0f9',.85,.92,i?'#ff55954d':'#e867fc52');ctx.restore()
       }
       g.save();g.globalAlpha=swap;
       const streak=brief?ease(t,.16,1.87):t<6?ease(t,2.64,4.72):t<13?ease(t,10.33,12.2):ease(t,15.86,17.92);
       models.draw(g,{x:pairX,y:pairY,sc,yaw,pitch,roll,side:i,hour:clock,mount:insert,glow:power,gleam:streak,gemAlpha,light:pulseDial,flash:spark});g.restore();
       if(local>.01||blip>.01){
          trail(ctx,pairX,pairY,t*2.55+i*PI,radius*1.41,radius*.95,color,false,max(local,blip)*.62,sign*.29)
       }
     }
   }
   together(t,brief,seal);
   if(!brief&&t>1.14&&t<3.24){
       const wave=ease(t,1.16,3.23),bright=sin(wave*PI);
       g.save();g.globalCompositeOperation='lighter';
       for(let i=0;i<2;i++){
         const s=i?1:-1,theta=PI*2*wave,x=cx+s*dx*cos(theta),y=cy+s*radius*.98*sin(theta);
         glow(g,x,y,42*k,i?'#ff97da':'#c47aff',.73*bright);star(g,x,y,20*k,'#fff4e2',bright,theta*.2)
       }
       g.restore()
   }
   if(!separate)skyParticle(ctx,wall);
   if(peak>.015){glow(ctx,cx,cy,dx+radius*1.22,'#ffe6f1',peak*.44);star(ctx,cx,cy,31*k,'#fff6ec',peak*.89,.04*t)}
   if(spark>.01){
     const a=clamp((t-3.95)/.89);
     for(const sign of [-1,1]){
        const x=cx+sign*dx,y=cy+173*scale;
        circle(g,x,y,(.27+.49*a)*radius,'#ffecb4',spark*.85,1.5*k);
        for(let j=0;j<8;j++){let z=j*PI/4+t*.26;star(g,x+cos(z)*(.28+.35*a)*radius,y+sin(z)*(.28+.35*a)*radius,k*(4+j%3),'#fff9d3',spark,z)}
     }
   }
 }
 return {fit,draw,sky,inspect(s){studio=s},get count(){return paintCount},get mobile(){return phone},dispose(){disposed=true;stage.width=stage.height=glass.width=glass.height=1;if(backdrop)backdrop.width=backdrop.height=1;backdrop=null}}
}

// Letter timing follows the same time as the dial, including manual seeks. Script words stay connected.
function jdChant(frame,pages,brief){
 const clamp=u=>Math.min(1,Math.max(0,u)),smooth=jdEase;
 const after=(t,start,len)=>smooth((t-start)/len);
 const pulse=(t,where,width)=>Math.exp(-(((t-where)/width)**2));
 const set=(e,k,x)=>{const s=typeof x==='number'?String(+x.toFixed(3)):x;if(e.style.getPropertyValue(k)!==s)e.style.setProperty(k,s)};
 const px=(n,u='px')=>(+n.toFixed(3))+u;
 const setBox=(node,y,z,alpha,skew=0)=>{
    node.style.opacity=String(+alpha.toFixed(3));
    node.style.transform=Math.abs(y)+Math.abs(1-z)+Math.abs(skew)<.0005?'none':'translate3d(0,'+px(y)+',0) scale('+z.toFixed(4)+') rotate('+px(skew,'deg')+')'
 };
 const miniRows=Array.from(frame.querySelectorAll('.sd-mini-cue'));
 const miniSigns=Array.from(frame.querySelectorAll('.sd-mini-verse .jd-sign'));
 // The compact card stays readable from the first frame, with a travelling accent on the current line.
 const accents=[[0,.52],[.52,1.09],[1.09,3.14],[3.14,3.86],[3.86,5.78],[5.78,7.71],[7.71,9.3]];
 function briefLines(t){
   miniRows.forEach((node,i)=>{
     const [a,b]=accents[i],u=clamp((t-a)/(b-a)),is=u>0&&u<1;
     node.style.visibility=(i===0||t>=a)?'visible':'hidden';
     if(node.classList.contains('sung')!==is)node.classList.toggle('sung',is);
     if(is){
       const f=Math.sin(u*Math.PI);
       set(node,'--cue',f);set(node,'--pen',px(-21+142*u,'%'));
       node.style.transform='translateX('+px(f*3.4)+')'
     }else if(node.style.transform)node.style.removeProperty('transform')
   });
   for(let i=0;i<2;i++){
     const q=miniSigns[i],at=i===0?4.82:6.73,u=clamp((t-at)/.84),lit=u>0&&u<1;
     q.style.visibility=t>=at?'visible':'hidden';
     q.classList.toggle('inked',lit);
     if(lit){set(q,'--pen',px(-26+156*u,'%'));set(q,'--cue',Math.sin(u*Math.PI))}
   }
 }
 const starts=[0,4.05,5.37,10.44,12.43];
 // [start, writing duration, emphasis]. Digits arrive precisely with the tip entering the stone.
 const score=[
   [[-.16,.63,.47],[1.69,1.18,2.51]],
   [[4.02,.88,4.88]],
   [[5.38,.76,jdStops[0][2]],[7.12,.81,jdStops[1][2]],[8.94,1.04,jdStops[2][2]]],
   [[10.42,.72,10.96],[11.15,.89,jdStops[3][2]]],
   [[12.4,1.13,13.19],[14.35,1.19,15.22],[16.46,1.32,17.54]]
 ];
 const lines=pages.map((page,idx)=>Array.from(page.querySelectorAll(idx===2?'.tickrow':'.stanza')).map((row,j)=>{
    const [start,length,emphasis]=score[idx][j],cn=row.querySelector('.jd-cn'),sig=row.querySelector('.jd-sign');
    const small=row.querySelector('.jd-eyebrow'),number=row.querySelector('.hour');
    return {row,cn,small,sig,number,chars:Array.from(cn.querySelectorAll('.jd-letter')),fly:cn.querySelector('.jd-lit'),start,length,emphasis,done:false}
 }));
 let previous=-1;
 function moveRow(q,t){
   const {row,cn,small,sig,number,chars,fly,start,length,emphasis}=q;
   const dt=t-start,enter=smooth((dt+.03)/.245),on=dt>=-.03;
   const span=sig?1.91:Math.max(length+.48,emphasis-start+.57);
   if(!on){
     if(row.style.visibility!=='hidden')row.style.visibility='hidden';
     q.done=false;return
   }
   if(q.done&&dt>=span)return;
   q.done=dt>=span;row.style.visibility='visible';
   const hit=pulse(t,emphasis,.17);
   setBox(row,5*(1-enter),.972+.028*enter+.008*hit,enter);
   const sweep=clamp((dt+.04)/(length+.07)),gleam=Math.sin(sweep*Math.PI);
   const stamp=clamp((dt-.035)/length);
   const n=chars.length,offset=Math.min(.12,length*.57/Math.max(1,n-1));
   const fall=Math.max(.25,length-offset*(n-1));
   const complete=dt>=length+.23;
   cn.classList.toggle('singing',!complete);
   if(!complete){
      for(let j=0;j<n;j++){
         const e=chars[j],u=clamp((dt-offset*j)/fall);
         if(e._u===u)continue;e._u=u;
         const appear=smooth(u/.48),wave=Math.sin(Math.PI*u);
         const up=12*(1-u)**2-4.35*wave;
         setBox(e,up,.89+.11*appear+.078*wave,appear,(-3.4+j%3*.45)*(1-appear));
         set(e,'--light',wave*wave)
      }
   }else{
      for(const e of chars)if(e._u!==1){e._u=1;setBox(e,0,1,1);set(e,'--light',0)}
   }
   set(fly,'--shine',px(-3+106*stamp,'%'));set(fly,'--strength',gleam*.97);
   if(number){
     const a=smooth(dt/.28),arrival=pulse(t,emphasis,.145);
     setBox(number,-3*(1-a),.72+.28*a+.163*arrival,a, -16*(1-a));
     set(number,'--beat',arrival);set(number,'--rad',1+.32*smooth((t-emphasis+.09)/.41));
   }
   if(small){
     const p=clamp((dt+.09)/(length*.86+.10));
     small.classList.toggle('inked',p<1);
     set(small,'--pen',px(-25+156*p,'%'));set(small,'--cue',Math.sin(Math.PI*p));
     small.style.clipPath=p===1?'none':'inset(-45% '+px(101-126*smooth(p/.78),'%')+' -55% -10%)'
   }
   if(sig){
     const progress=clamp((dt-.57)/1.02),enter=smooth(progress*1.95),z=clamp((dt-.52)/1.32);
     sig.classList.toggle('inked',z<1);
     setBox(sig,5.5*(1-enter),.963+.037*enter+.022*Math.sin(Math.PI*progress),enter);
     sig.style.clipPath=progress===1?'none':'inset(-76% '+px(101-120*smooth(progress),'%')+' -84% -14%)';
     set(sig,'--pen',px(-26+162*z,'%'));set(sig,'--cue',Math.sin(Math.PI*z));
     set(sig,'--tail',smooth((progress-.2)/.8))
   }
 }
 function paint(t){
   if(brief){briefLines(t);return}
   let i=0;while(i<4&&t>=starts[i+1])i++;
   if(previous!==i){
      pages.forEach((p,k)=>{p.hidden=k!==i});
      previous=i
   }
   const item=pages[i],a=i?after(t,starts[i],.16):1,b=i<4?after(starts[i+1]-t,0,.16):1;
   const d=item.querySelector('.jd-divider');
   if(d){
      const v=after(t,score[i][1][0]-.43,.51);
      d.style.opacity=String(v);d.style.transform='scaleX('+v.toFixed(3)+')'
   }
   setBox(item,(1-a)*4-(1-b)*3,1,.12+.88*a*b);
   for(const q of lines[i])moveRow(q,t)
 }
 return paint
}

function mountJewelPair(win,raw,brief=false){
 const pick=sdReadChorus(raw);
 if(!pick)throw new Error('双人变身限定安娜和未来。请使用【合唱:SD】或在最后指定其中一人。');
 const solver=pick.solver;
 const doc=win.document,out=doc.getElementById('hcpcfx-out');
 if(!out)return;out.__pcCleanup?.();
 const make=(t,c,h='')=>{const e=doc.createElement(t);e.className=c;if(h)e.innerHTML=h;return e};
 const weak=!!win.__precurePreference?.economy||(win.navigator.hardwareConcurrency||8)<=4||(win.navigator.deviceMemory||6)<=3;
 const shell=make('div','jd-shell'),box=make('div','pcx jd sd-watch-pair'+(weak?' eco':'')+(brief?' jd-brief pc75':'')),stage=make('canvas','jd-stage'),glass=make('canvas','jd-watch'),frame=make('div','jd-screen');
 const css=make('style','jd-look');css.textContent=JDCSS;doc.head.append(css);
 Object.assign(box.dataset,{t:'合唱',id:'SD',s:'Cure Answer & Cure Mystique',series:'SD',character:'SD-01 SD-02',device:'jewel-cure-watch',edition:brief?'brief':'full'});
 shell.dataset.pc='SD';box.setAttribute('role','group');box.setAttribute('aria-label','明智安娜与小林未来 · 双人变身 · Cure Answer 与 Cure Mystique');
 stage.setAttribute('aria-hidden','true');glass.setAttribute('aria-hidden','true');
 shell.append(box);out.replaceChildren(shell);box.append(stage,glass,frame,make('div','jd-enclosure'));
 const jewelMark='<svg viewBox="0 0 44 48" class="jd-mark" aria-hidden="true"><g stroke="#ffe5ab" stroke-width="1.5" fill="none"><path d="M13 9C5 -1 39 -1 31 9L26 11H18Z"/><circle cx="22" cy="25" r="18.5"/><circle cx="22" cy="25" r="15.4" stroke-width=".8"/><path d="M22 14V25L30 19M22 38L17 42L22 47L27 42Z"/><path d="M20 19C14 14 6 24 20 32Q31 22 25 19Q23 17 20 19" fill="#b58af7"/><path d="M27 24C21 19 16 28 27 35Q39 23 31 23Z" fill="#ff79b7"/></g></svg>';
 const rail=make('div','jd-flourish','<svg viewBox="0 0 96 17" fill="none" aria-hidden="true"><g stroke="#ffdfac" stroke-width="1"><path d="M0 9H13L20 2L27 9L20 16L13 9M96 9H83L76 2L69 9L76 16L83 9"/><path d="M32 9Q40 0 48 9T64 9Q56 18 48 9T32 9"/><path d="M48 1L54 9L48 16L42 9Z" fill="#fb9fcc"/></g><path d="M7 5L10 9L7 13L4 9ZM89 5L92 9L89 13L86 9Z" fill="#fff9c9"/></svg>');
 box.append(rail);
 const replay=make('button','jd-replay','<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="M4 9a8.55 8.55 0 1 1 .3 6.5M3.5 3.4v6.1h6.1"/></svg>');
 replay.type='button';replay.title='重放';replay.setAttribute('aria-label','重放');replay.hidden=true;box.append(replay);
 const badge=make('div','jd-badge',jewelMark+'<span class="jd-person"><b class="foil">明智安娜</b><small class="foil"><span class="sd-id-prefix">名侦探 </span>Cure Answer</small></span><span class="joint foil">✦</span><span class="jd-person pink"><b class="foil">小林未来</b><small class="foil"><span class="sd-id-prefix">名侦探 </span>Cure Mystique</small></span>');
 const lines=make('div','jd-lines');
 const cn=s=>'<span class="jd-cn" data-copy="'+s+'">'+Array.from(s,c=>'<span class="jd-letter" data-symbol="'+c+'">'+c+'</span>').join('')+'<i class="jd-lit" aria-hidden="true"></i></span>';
 const small=s=>'<span class="jd-eyebrow foil">'+s+'</span>';
 const name=(s,kind='')=>'<span class="jd-sign '+kind+'"><span class="sd-detective foil">名侦探</span> <b class="foil">Cure</b> <em class="foil">'+s+'</em></span>';
 const call=(src,t,cls='')=>'<div class="stanza jd-open '+cls+'">'+small(src)+cn(t)+'</div>';
 const bar='<div class="jd-divider" aria-hidden="true"></div>';
 const ticks=[['3','三！发现！','見つける！'],['6','六！面对！','向き合う！'],['9','九！奇迹的两个人！','奇跡のふたり！']];
 const titleA='任何谜题都能圆满解决！',titleM='以连环推理让笑容雀跃！';
 const pair='名侦探光之美少女！',ep='Star Detective Precure!';
 const group=brief?[]:[
   make('div','jd-page jd-intro',call('Open!','开启！')+bar+call('Jewel Cure Watch!','宝石Cure怀表！','pink')),
   make('div','jd-page jd-awake',call('Precure! Wake Up Time!','光之美少女 觉醒时刻！')),
   make('div','jd-page jd-ticks',ticks.map(([t,txt,word],i)=>'<div class="tickrow '+(i===1?'pink':'')+'"><span class="hour"><b>'+t+'</b></span><div class="stanza">'+small(word)+cn(txt)+'</div></div>').join('')),
   make('div','jd-page jd-wheel',call('くるっと回して！','划圈拨动！')+bar+call('キュートに決めるよ！','换装可爱！','pink')),
   make('div','jd-page jd-verdict','<div class="stanza">'+cn(titleA)+name('Answer')+'</div><div class="stanza pink">'+cn(titleM)+name('Mystique','pink')+'</div><div class="stanza jd-team">'+small(ep)+cn(pair)+'</div>')
 ];
 if(brief){
   box.dataset.brief='';
   const head=make('div','jd-mini-head');head.append(badge);
   const l=make('div','jd-mini-list');
   const calls=[['Open! Jewel Cure Watch!','开启！宝石Cure怀表！'],['Precure! Wake Up Time!','光之美少女 觉醒时刻！'],['三！发现！　六！面对！','九！奇迹的两个人！'],['划圈拨动！','换装可爱！'],[titleA,'Answer'],[titleM,'Mystique'],[ep,pair]];
   calls.forEach(([small,big],i)=>{
      const role=i===4||i===5;
      const body=role?name(big,i===5?'pink':''):'<span class="foil">'+big+'</span>';
      const n=make('div','sd-mini-cue'+(role?' sd-mini-verse':'')+(i===6?' sd-mini-team':''),'<b class="foil">'+small+'</b>'+body);
      (i<2?head:l).append(n)
   });
   frame.append(head,l)
 }else{
   frame.append(badge,lines);for(const el of group){el.hidden=true;lines.append(el)}
 }
 const motion=watchMechanism(win,{lite:brief,weak}),art=twoSkies(win,stage,glass,motion,brief,weak);
 const timing=sdCaseTiming(false,brief,solver),duration=timing.duration,interval=1000/(brief?15:weak?22:30);
 const captions=jdChant(frame,group,brief),answer=sdCaseReply(box,solver,false,brief,make);
 let time=0,raf=0,resizeRAF=0,prev=null,due=0,playing=true,manual=false,paused=false,visible=!doc.hidden,disposed=false,prepared=false,inspect=null,observer=null,inside=true;
 const reduce=win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const inkFinish=sdFinishInk(win,box,frame,false,reduce),restSky=sdRestingSky(win,box,stage,art,weak,brief,reduce);
 const paint=()=>{
    if(disposed)return;
    const clock=Math.min(time,timing.main);
    if(prepared)art.draw(brief?Math.min(4.8,clock):clock,!inspect&&!reduce&&time>=duration,time);if(!inspect){
      captions(clock);answer?.(time);
    }
    const end=!inspect&&time>=duration;
    inkFinish(end);restSky.set(end&&prepared,time);box.classList.toggle('still',paused&&!manual);replay.hidden=!end;
    if(out.dataset.done!=='1')out.dataset.done='1';flow.onprogress?.(time)
 };
 const run=()=>{if(!disposed&&prepared&&!raf&&playing&&!manual&&!paused&&visible&&inside&&!inspect)raf=win.requestAnimationFrame(tick)};
 function tick(ts){
    raf=0;if(disposed||manual||!playing||paused||!visible||!inside||inspect)return;
    if(prev===null){prev=ts;due=ts}
    if(ts>=due-1){
       time=Math.min(duration,time+Math.max(0,ts-prev)/1000);prev=ts;due=ts-due>interval?ts+interval:due+interval;
       if(time>=duration)playing=false;
       paint()
    }
    run()
 }
 function stopClock(){
    if(raf)win.cancelAnimationFrame(raf);raf=0;prev=null
 }
 function hold(v){paused=!!v;restSky.freeze(paused);stopClock();box.classList.toggle('still',paused&&!manual);run()}
 function restart(){if(disposed||inspect)return;stopClock();time=0;playing=true;manual=false;paint();run()}
 function seek(t){if(disposed||inspect)return;stopClock();manual=true;time=Math.max(0,Math.min(duration,+t||0));playing=time<duration;paint()}
 function play(){manual=false;playing=time<duration;prev=null;run()}
 function watch(mode){
   if(disposed||brief)return;
   const was=!!inspect;inspect=mode||null;art.inspect(inspect);
   box.classList.toggle('inspecting',!!inspect);rail.hidden=!!inspect;stopClock();
   if(inspect&&!was)motion.studio().then(paint);
   if(was!==!!inspect)art.fit();
   paint();run()
 }
 function fit(){if(!disposed&&art.fit())paint()}
 const resize=new win.ResizeObserver(()=>{if(!resizeRAF)resizeRAF=win.requestAnimationFrame(()=>{resizeRAF=0;fit()})});
 function visibility(){visible=!doc.hidden;box.classList.toggle('away',!visible||!inside);stopClock();run()}
 function repeat(e){if(disposed||replay.hidden)return;e.stopPropagation();const msg=new win.CustomEvent('sd-replay',{bubbles:true,cancelable:true});if(shell.dispatchEvent(msg)){hold(false);restart()}}
 function dispose(){
   if(disposed)return;disposed=true;restSky.dispose();inkFinish.dispose();stopClock();if(resizeRAF)win.cancelAnimationFrame(resizeRAF);
   resize.disconnect();observer?.disconnect();doc.removeEventListener('visibilitychange',visibility);win.removeEventListener('pagehide',dispose);replay.removeEventListener('click',repeat);
   art.dispose();motion.dispose();css.remove();shell.remove();
   if(out.__pcCleanup===dispose)delete out.__pcCleanup;if(win.__pc26Flow===flow)delete win.__pc26Flow
 }
 const flow=win.__pc26Flow={get skyFrames(){return restSky.frames},duration,solver:solver?.id||null,answerAt:solver?timing.start:null,suspend:hold,release:dispose,seek,play,restart,inspect:watch,get time(){return time},get paused(){return paused},get mobile(){return art.mobile},get ready(){return prepared},get accel(){return inspect?'layered-3d':'cached-3d'},tier:weak?'compact':'full',model:{device:'Jewel Cure Watch',pair:['SD-01','SD-02'],get sprites(){return motion.count},get paints(){return art.count},get inspecting(){return!!inspect},get dial(){return inspect?{hour:inspect.type==='locket'?0:inspect.hour,state:'view'}:jdDial(time,brief)}}};
 out.__pcCleanup=dispose;resize.observe(box);replay.addEventListener('click',repeat);doc.addEventListener('visibilitychange',visibility);win.addEventListener('pagehide',dispose,{once:true});
 if(win.IntersectionObserver){
    observer=new win.IntersectionObserver(([e])=>{if(e&&inside!==e.isIntersecting){inside=e.isIntersecting;visibility()}},{rootMargin:'40px'});observer.observe(box)
 }
 if(reduce){time=duration;playing=false}
 fit();paint();motion.loaded.then(()=>{if(!disposed){prepared=true;fit();paint();run()}}).catch(e=>{if(!disposed){box.dataset.error='image';win.console.error('怀表绘制失败',e.message)}});
 return shell
}

export { mountJewelPair as mount };
