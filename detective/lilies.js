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
const sdCastForCase=[{"id":"SD-01","short":"安娜","name":"明智安娜","cure":"Answer","en":"Cure Answer","ja":"私の答え、見せてあげる！","zh":"我来把答案讲给你听！","hue":"#d8a5ff"},{"id":"SD-02","short":"未来","name":"小林未来","cure":"Mystique","en":"Cure Mystique","ja":"私の答え、見せてあげます！","zh":"就让你看看我的答案！","hue":"#ffadd4"},{"id":"SD-03","short":"露露卡","name":"森亚露露卡","cure":"Arcana","en":"Cure Arcana","ja":"私の答え 示します","zh":"在此揭示我的答案","hue":"#ffe2ad"},{"id":"SD-04","short":"来爱","name":"帆羽来爱","cure":"Eclair","en":"Cure Eclair","ja":"私の答え 示しましょう","zh":"来展示我的答案吧","hue":"#8ceeff"}];
const sdRootCue="合唱\nSD\n四人";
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

const QCSS="@font-face{font-family:JDSC;font-style:normal;font-weight:900;font-display:swap;src:url(data:font/woff2;base64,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) format(\"woff2\")}\n@font-face{font-family:JDJP;font-style:normal;font-weight:900;font-display:swap;src:url(data:font/woff2;base64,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) format(\"woff2\")}\n@font-face{font-family:JDScript;font-style:normal;font-weight:400;font-display:swap;src:url(data:font/woff2;base64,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) format(\"woff2\")}\n@font-face{font-family:JDRoman;font-style:normal;font-weight:700;font-display:swap;src:url(data:font/woff2;base64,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) format(\"woff2\")}\n#hcpcfx-out .jd-shell{display:block;position:relative;isolation:isolate;max-width:1000px;margin:0 auto;container-type:inline-size}\n#hcpcfx-out .jd{container-type:inline-size;--line:#ebc676;--ice:#deb9ff;--blush:#ffadd6;--m:clamp(18px,3.26cqw,32px);font:500 15px/1.3 system-ui,'Microsoft YaHei',sans-serif;position:relative;isolation:isolate;display:block;overflow:hidden;text-align:left;color:#fff7f4;user-select:none;-webkit-user-select:none;background:radial-gradient(ellipse at 70% 40%,#803d76,#231333 78%);border-radius:clamp(15px,2.4cqw,23px);border:1px solid #aa769f;box-shadow:0 7px 18px #230d382c}\n.jd *,.jd *:before,.jd *:after{box-sizing:border-box}\n#hcpcfx-out .jd [hidden]{display:none!important}\n#hcpcfx-out .jd canvas{position:absolute;display:block;pointer-events:none;inset:0;height:100%;width:100%;z-index:-2}\n#hcpcfx-out .jd .jd-watch{z-index:-1}\n.jd .jd-screen{position:relative;display:flex;flex-direction:column;justify-content:center;height:clamp(342px,45.7cqw,462px);width:100%;padding:clamp(17px,2.35cqw,25px) var(--m) clamp(29px,3.1cqw,33px)}\n.jd .jd-enclosure{pointer-events:none;position:absolute;z-index:3;inset:0;border-radius:inherit;box-shadow:inset 3.2px 0 0 #f9d394,inset 0 0 0 1px #f4c7778e,inset 0 0 27px #15063062}\n.jd .jd-enclosure:before{content:\"\";position:absolute;inset:6px;border-radius:calc(clamp(15px,2.4cqw,23px) - 5px);border:1px solid #ffe5b456;mask-image:linear-gradient(#000 ,#0001 42%,#0002 69%,#000)}\n.jd .jd-flourish{display:flex;align-items:center;gap:8px;position:absolute;bottom:5px;left:3%;right:3%;pointer-events:none;color:#ffc8ce}\n.jd .jd-flourish:before,.jd .jd-flourish:after{content:\"\";height:1px;flex:1;background:linear-gradient(90deg,transparent,#ffe6b7)}\n.jd .jd-flourish:after{transform:scaleX(-1)}\n.jd .jd-flourish svg{width:84px;height:16px;filter:drop-shadow(0 0 4px #feb3d0aa)}\n.jd .jd-badge{display:inline-flex;align-items:center;align-self:flex-start;max-width:100%;gap:clamp(6px,1.06cqw,12px);border:1px solid #f6ce9a9c;border-radius:48px;background:linear-gradient(110deg,#481e52cb,#70386f8c);padding:6px clamp(10px,1.55cqw,15px) 6px 7px;position:relative;z-index:1;box-shadow:inset 0 0 12px #ffb1f218}\n.jd .jd-mark{display:block;flex-shrink:0;width:clamp(25px,3.3cqw,34px);height:auto}\n.jd .jd-person{display:flex;flex-direction:column;gap:1px;white-space:nowrap}\n.jd .jd-person b{font:900 clamp(12.5px,1.6cqw,16px)/1.13 'JDSC','Microsoft YaHei',sans-serif;letter-spacing:.04em;color:#fffcff}\n.jd .jd-person small{font:700 clamp(10px,1.21cqw,13px)/1.3 Georgia,serif;color:var(--ice)}\n.jd .jd-person.pink small{color:#ffd0e4}\n.jd .jd-badge .joint{font:400 21px Georgia,serif;color:#ffdcab;opacity:.91}\n.jd .jd-lines{position:relative;flex:1;display:block;width:47%;min-width:0;margin-top:clamp(12px,2.1cqw,23px)}\n.jd .jd-page{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-evenly;align-items:flex-start;gap:clamp(6px,1.05cqw,14px);transform-origin:0 52%}\n.jd .jd-page .stanza{display:flex;align-items:flex-start;flex-direction:column;position:relative;width:max-content;max-width:100%;gap:clamp(2px,.52cqw,6px);margin:0;transform-origin:0 50%;will-change:auto}\n.jd .jd-eyebrow{display:inline-block;font:700 clamp(12px,1.62cqw,16px)/1.31 'JDRoman',Georgia,serif;letter-spacing:.044em;white-space:nowrap;line-height:1.4;color:#ffe6f2;text-shadow:0 0 9px #f183df64,0 1.5px 0 #32123f}\n.jd .jd-cn{--foil1:#fff0c5;--foil2:#d1a0ff;--foil3:#9643d2;position:relative;display:inline-block;white-space:nowrap;font:900 clamp(23px,3.54cqw,37px)/1.25 'JDSC','Microsoft YaHei',sans-serif;letter-spacing:.02em;color:#69307d;text-shadow:1px 2px 0 #311035;isolation:isolate;-webkit-text-stroke:.124em #ffe8c9}\n.jd .jd-cn:after{position:absolute;display:block;inset:0;content:attr(data-copy);text-shadow:none;background:linear-gradient(170deg,var(--foil1),var(--foil2) 32%,var(--foil3) 60%,#4e186e 76%,var(--foil2));background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent;-webkit-text-stroke:0;color:transparent}\n.jd .jd-cn.pink,.jd .pink .jd-cn{--foil1:#fff7dc;--foil2:#ffb5d7;--foil3:#d33888}\n.jd .jd-lit{position:absolute;inset:-.08em -.14em;pointer-events:none;overflow:visible;mix-blend-mode:screen}\n.jd .jd-lit:after{content:\"\";position:absolute;left:var(--shine,0%);top:39%;width:.92em;aspect-ratio:1;transform:translate(-50%,-50%);background:#fff9d8;filter:drop-shadow(0 0 6px #ffd1e7);clip-path:polygon(50% 0,58% 41%,95% 48%,59% 55%,50% 97%,42% 58%,0 48%,41% 41%);opacity:var(--strength,0)}\n.jd .jd-open .jd-cn{font-size:clamp(27px,4cqw,40px)}\n.jd .jd-intro .jd-open:first-child .jd-cn{font-size:clamp(34px,5.24cqw,51px)}\n.jd .jd-divider{flex:0 0 1px;position:relative;background:linear-gradient(90deg,#ffdb95,#edb77b69,transparent);width:89%;margin:.25em 0}\n.jd .jd-divider:after{content:\"\";display:block;position:absolute;left:7%;top:-3px;width:7px;height:7px;transform:rotate(45deg);background:#ffe59f;box-shadow:0 0 7px #ff94d9}\n.jd .jd-page.jd-ticks{gap:5px;justify-content:space-evenly}\n.jd .tickrow{display:flex;align-items:center;gap:clamp(10px,1.38cqw,14px);transform-origin:0 50%}\n.jd .hour{display:grid;place-items:center;flex-shrink:0;position:relative;width:clamp(41px,5.6cqw,57px);aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 32% 21%,#fffeff,#c67fff 34%,#68308b 63%,#30114f 78%,#edbfff);border:1px solid #ffe6a9;box-shadow:0 0 0 3px #f8d7872d,inset 0 0 0 3px #50204445,0 0 18px #c06dff54}\n.jd .hour b{display:block;font:italic 700 clamp(24px,3.82cqw,38px)/1 Georgia,serif;color:#fff6ee;text-shadow:0 1px 1px #692953}\n.jd .tickrow:nth-child(2) .hour{background:radial-gradient(circle at 32% 21%,#fffeff,#ff94c6 34%,#b83475 63%,#64144c 78%,#ffddfc)}\n.jd .tickrow:nth-child(3) .hour{background:radial-gradient(circle at 32% 21%,#fffeff,#ffe689 34%,#d68029 63%,#8b3a23 78%,#ffefba)}\n.jd .tickrow .jd-cn{font-size:clamp(22px,3.54cqw,35px)}\n.jd .jd-verdict .jd-cn{font-size:clamp(18px,2.89cqw,29px);-webkit-text-stroke:.09em #5c2b78;--foil1:#fff3f6;--foil2:#efd5ff;--foil3:#e5afff;text-shadow:0 2px 1px #210d31}\n.jd .jd-verdict .pink .jd-cn{--foil2:#ffe9ed;--foil3:#ffbcdc;-webkit-text-stroke-color:#842764}\n.jd .jd-verdict .jd-cn:after{background-image:linear-gradient(177deg,#fff6ea,var(--foil2) 53%,var(--foil3) 73%,#fff5cd)}\n.jd .jd-sign{position:relative;display:inline-flex;align-items:baseline;color:#fbe4ff;font:700 clamp(26px,4.03cqw,42px)/1.12 'JDRoman',Georgia,serif;gap:.2em;white-space:nowrap;letter-spacing:-.04em;filter:drop-shadow(0 2px 1px #30143e) drop-shadow(0 0 8px #e987ff60);margin-top:-.01em}\n.jd .jd-sign b{font:inherit;letter-spacing:inherit}\n.jd .jd-sign em{font:400 1.52em/.86 'JDScript',Georgia,serif;letter-spacing:.01em;transform:rotate(-5deg);transform-origin:0 50%;padding:.31em .21em .29em .08em;margin:-.31em -.21em -.29em -.08em;color:#dfafff}\n.jd .pink .jd-sign em{color:#ffacd3}\n.jd .jd-team{position:relative;padding-top:clamp(8px,1.5cqw,16px);margin-top:2px}\n.jd .jd-team:before{content:\"\";height:1px;width:110%;position:absolute;left:0;top:0;background:linear-gradient(90deg,#fad499,#e78eac99,transparent)}\n.jd .jd-team .jd-cn{font-size:clamp(24px,3.87cqw,40px);--foil1:#fff8d5;--foil2:#ffbbdb;--foil3:#c6359d;-webkit-text-stroke:.103em #ffebae}\n.jd .jd-team .jd-eyebrow{font-size:clamp(12px,1.48cqw,16px);color:#ffdeac;letter-spacing:.055em}\n.jd .jd-page.jd-verdict{gap:clamp(9px,1.5cqw,18px);justify-content:space-evenly}\n.jd .jd-verdict .stanza{gap:clamp(1px,.32cqw,4px)}\n.jd .jd-mini-head{display:flex;flex-direction:column;gap:4px}\n.jd .jd-mini-head .jd-sign{font-size:clamp(24px,3.4cqw,34px)}\n.jd .jd-mini-head .jd-sign em{font-size:1.38em}\n.jd .jd-names{font:900 clamp(11px,1.52cqw,15px)/1.35 JDSC,sans-serif;color:#fff0f3;letter-spacing:.09em}\n.jd .jd-mini-list{display:grid;grid-template-columns:1fr 1fr;gap:14px 21px;border-top:1px solid #fae3b673;margin-top:17px;position:relative;padding-top:14px}\n.jd .jd-mini-list>div{border-left:1px solid #ffcbac;padding:0 0 0 10px;position:relative}\n.jd .jd-mini-list>div:before{content:\"\";width:6px;height:6px;background:#ffe6ae;position:absolute;left:-3.5px;top:5px;transform:rotate(45deg)}\n.jd .jd-mini-list :is(b,span){display:block;font-size:clamp(12px,1.62cqw,15px);font-family:system-ui,'Microsoft YaHei',sans-serif;line-height:1.48}\n.jd .jd-mini-list b{font-weight:700;color:#fff1d9}.jd .jd-mini-list span{color:#f5dcff}\n.jd.jd-brief .jd-screen{height:auto;min-height:330px;padding-bottom:40px}\n.jd.jd-brief .jd-mini-head{width:54%;min-height:clamp(130px,18cqw,180px);justify-content:center;gap:clamp(10px,1.25cqw,15px)}\n.jd .jd-wheel .jd-eyebrow,.jd .jd-ticks .jd-eyebrow{font-family:JDJP,'Yu Gothic',sans-serif;font-weight:900;letter-spacing:.035em}\n.jd.inspecting .jd-screen>*{display:none!important}\n.jd .jd-verdict .jd-sign{margin-top:.12em}\n.jd .jd-verdict .jd-sign em{transform:rotate(-4deg)}\n.jd .jd-verdict .jd-team{margin-top:3px}\n.jd .jd-verdict .stanza{padding-bottom:2px}\n.jd .jd-mini-list>div:nth-child(7){grid-column:1/-1}\n.jd .jd-mini-list>div:nth-child(7) b{font-family:JDRoman,Georgia,serif;color:#ffe6bc}\n.jd .jd-mini-list>div:nth-child(7) span{font-weight:700}\n.jd.jd-brief .jd-mini-list{padding-right:8px}\n#hcpcfx-out .jd .jd-replay{display:grid;position:absolute;place-items:center;z-index:7;bottom:clamp(11px,2.2cqw,19px);right:clamp(11px,2.3cqw,20px);height:clamp(34px,4.86cqw,43px);width:clamp(34px,4.86cqw,43px);border:1px solid #ffedc7a1;border-radius:50%;padding:0;margin:0;background:#3c1d4c1f;color:#fff2cd;opacity:.77;cursor:pointer;touch-action:manipulation;transition:opacity .18s,background .18s;box-shadow:none;appearance:none}\n#hcpcfx-out .jd .jd-replay:is(:hover,:focus-visible){opacity:1;background:#83256770;outline:1px solid #fff2d5;outline-offset:2px}\n.jd .jd-replay:after{content:\"\";position:absolute;inset:-5px;border-radius:50%}\n.jd .jd-replay svg{display:block;width:58%;height:58%}\n.jd.inspecting .jd-screen{visibility:hidden;height:clamp(405px,54cqw,560px)}\n.jd.inspecting .jd-enclosure,.jd.inspecting .jd-flourish{display:none}\n.jd.inspecting{cursor:grab;touch-action:none}\n.jd.inspecting:active{cursor:grabbing}\n@container (min-width:560px) and (max-width:700px){\n .jd .jd-sign{font-size:4.32cqw}\n .jd .jd-verdict .jd-cn{font-size:2.94cqw}\n .jd .jd-team .jd-cn{font-size:3.88cqw}\n .jd .jd-badge{gap:6px;padding:6px 9px 6px 6px}\n .jd .jd-badge .joint{font-size:16px}\n .jd .jd-person small{font-size:9.4px}\n .jd .jd-mark{width:23px}\n}\n@container(max-width:559px){\n .jd .jd-screen{height:clamp(445px,129cqw,614px);padding:13px 17px 26px}\n .jd .jd-badge{align-self:center;padding:5px 13px 5px 7px;gap:9px}\n .jd .jd-badge .joint{font-size:16px}.jd .jd-person small{font-size:10px}.jd .jd-person b{font-size:12px}\n .jd .jd-lines{width:100%;margin:0;flex:0 0 40.5%;margin-top:auto}\n .jd .jd-page{gap:6px;align-items:center;justify-content:center}\n .jd .jd-page .stanza{align-items:center;gap:2px;max-width:100%;transform-origin:50% 50%}\n .jd .jd-open .jd-cn{font-size:clamp(25px,6.89cqw,34px)}\n .jd .jd-intro .jd-open:first-child .jd-cn{font-size:clamp(27px,7.14cqw,35px)}\n .jd .jd-divider{margin:3px 0;width:69%;background:linear-gradient(90deg,transparent,#ffda9f,transparent)}\n .jd .jd-divider:after{left:50%}\n .jd .jd-eyebrow{font-size:clamp(11px,3.2cqw,15px)}\n .jd .tickrow .hour{width:clamp(33px,9cqw,41px)}\n .jd .tickrow .hour b{font-size:clamp(22px,6.9cqw,33px)}\n .jd .tickrow .jd-cn{font-size:clamp(18px,5.35cqw,26px)}\n .jd .jd-page.jd-ticks{flex-direction:column;align-items:flex-start;left:12%;justify-content:space-evenly;gap:4px}\n .jd .jd-page.jd-ticks .stanza{align-items:flex-start;gap:0}\n .jd .jd-page.jd-ticks .jd-cn{font-size:clamp(17px,5.3cqw,26px)}\n .jd .jd-page.jd-verdict .stanza{padding-bottom:0}\n .jd .jd-page.jd-verdict .jd-sign{margin-top:.12em}\n .jd .jd-page.jd-ticks .jd-eyebrow{font-size:clamp(10px,2.81cqw,14px)}\n .jd .jd-page.jd-verdict{gap:5px;justify-content:space-evenly}\n .jd .jd-verdict .jd-cn{font-size:clamp(14px,4.3cqw,18px)}\n .jd .jd-sign{font-size:clamp(18px,5.7cqw,26px)}\n .jd .jd-sign em{font-size:1.43em}\n .jd .jd-team{padding-top:6px;margin-top:1px}\n .jd .jd-team:before{left:-5%;background:linear-gradient(90deg,transparent,#f7cf94,transparent)}\n .jd .jd-team .jd-cn{font-size:clamp(19px,5.7cqw,28px)}\n .jd .jd-team .jd-eyebrow{font-size:clamp(9px,2.93cqw,13px)}\n .jd .jd-page .jd-team{gap:0}\n .jd.jd-brief .jd-screen{padding:16px 15px 40px;min-height:480px}\n .jd.jd-brief .jd-mini-head{align-items:center;justify-content:flex-start;min-height:0;width:100%;gap:7px}\n .jd.jd-brief .jd-mini-head .jd-sign{font-size:clamp(18px,5.45cqw,25px)}\n .jd.jd-brief .jd-mini-head .jd-sign:last-child{margin-top:1px}\n .jd.jd-brief .jd-mini-list{grid-template-columns:1fr;margin-top:clamp(193px,58cqw,260px);gap:9px;padding-top:11px}\n .jd.jd-brief .jd-watch{mask-image:none}\n .jd.jd-brief .jd-names{font-size:12px}\n .jd.inspecting .jd-screen{height:clamp(310px,94cqw,433px)}\n}\n@container(max-width:290px){\n .jd .jd-screen{padding-inline:10px}\n .jd .jd-badge{gap:5px;padding-inline:6px 10px}\n .jd .jd-badge .joint{font-size:11px}\n .jd .jd-mark{width:21px}\n .jd .jd-person small{font-size:9.5px}\n .jd .jd-page.jd-ticks{left:5%}\n .jd .jd-page.jd-verdict .jd-team .jd-cn{font-size:6.32cqw}\n .jd .jd-page.jd-verdict .jd-sign{font-size:6.45cqw}\n .jd .jd-page.jd-verdict .stanza{max-width:100%}\n .jd .jd-team{align-self:center;margin-right:5%}\n #hcpcfx-out .jd .jd-replay{right:8px;bottom:10px;width:30px;height:30px}\n}\n@media(prefers-reduced-motion:reduce){.jd.settled .jd-screen .foil,.jd.settled .jd-screen .jd-cn:after{animation-play-state:paused!important}}\n\n/* Letter entrances use the player clock. Only the fixed end card has a continuing animation. */\n.jd .jd-letter{position:relative;display:inline-block;vertical-align:baseline;transform-origin:50% 80%;line-height:inherit;white-space:pre}\n.jd .jd-cn.singing:after{display:none}\n.jd .jd-cn.singing .jd-letter:after,.jd .jd-cn.singing .jd-letter:before{\n content:attr(data-symbol);position:absolute;inset:0;white-space:pre;text-shadow:none;pointer-events:none;line-height:inherit;-webkit-text-stroke:0;\n}\n.jd .jd-cn.singing .jd-letter:before{color:transparent;background:linear-gradient(170deg,var(--foil1),var(--foil2) 32%,var(--foil3) 60%,#4e186e 76%,var(--foil2));background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent}\n.jd .jd-verdict .jd-cn.singing .jd-letter:before{background-image:linear-gradient(177deg,#fff6ea,var(--foil2) 53%,var(--foil3) 73%,#fff5cd)}\n.jd .jd-cn.singing .jd-letter:after{color:#fff8d4;opacity:calc(var(--light,0) * .85);text-shadow:0 0 .09em #ffdd9d,0 0 .19em #f992c2;-webkit-text-stroke:.026em #ad4e87}\n.jd .jd-cn .jd-lit{z-index:2;mix-blend-mode:normal;inset:0 .03em 0 0;pointer-events:none;overflow:visible}\n.jd .jd-cn .jd-lit:after{top:7%;width:.55em;opacity:var(--strength,0);background:radial-gradient(#fff 25%,#fff0b5 75%,#fff4bf);filter:drop-shadow(0 0 3px #ffe99a)}\n.jd .jd-cn .jd-lit:before{content:'';position:absolute;left:var(--shine,0%);top:10%;transform:translate(-100%,-50%);width:1.42em;height:1.65px;background:linear-gradient(90deg,#ffe77700,#fff7d2);opacity:var(--strength,0);box-shadow:0 0 6px #ff9cd8}\n.jd .jd-divider{transform-origin:0 50%}\n.jd .jd-eyebrow.inked,.jd .jd-sign.inked :is(b,em),.jd .jd-mini-list .sung :is(b,span){\n --ink:#e1bdff;color:transparent;text-shadow:none;-webkit-text-fill-color:transparent;\n background-image:linear-gradient(103deg,var(--ink) calc(var(--pen) - 26%),#ffb2ee calc(var(--pen) - 15%),#fffabe calc(var(--pen) - 7%),#fff  var(--pen),#ffd077 calc(var(--pen) + 7%),var(--ink) calc(var(--pen) + 21%));\n -webkit-background-clip:text;background-clip:text;\n}\n.jd .jd-eyebrow.inked{--ink:#ffe0f1}\n.jd .jd-sign.inked b{--ink:#ffe3ff}\n.jd .pink .jd-sign.inked em,.jd .jd-sign.pink.inked em,.jd .pink .jd-eyebrow.inked{--ink:#ffabd5}\n.jd .jd-sign.inked:after{\n content:'';position:absolute;left:7%;bottom:-.02em;width:91%;height:.27em;opacity:var(--cue,0);border-bottom:1.8px solid #fff5ae;border-radius:50%;\n transform-origin:left center;transform:rotate(-2deg) scaleX(var(--tail,.82));filter:drop-shadow(0 0 5px #fc92ec);pointer-events:none;\n}\n.jd .jd-sign.inked:before{\n content:'';position:absolute;left:clamp(2%,var(--pen,0%),100%);top:80%;width:.58em;aspect-ratio:1;opacity:var(--cue,0);\n transform:translate(-45%,-30%);clip-path:polygon(50% 0%,59% 41%,93% 50%,59% 59%,50% 100%,41% 59%,7% 50%,41% 41%);background:#fff9cc;z-index:3\n}\n.jd .jd-ticks .hour:before,.jd .jd-ticks .hour:after{content:'';position:absolute;inset:-.13em;border-radius:50%;pointer-events:none;opacity:var(--beat,0)}\n.jd .jd-ticks .hour:before{box-shadow:0 0 12px #fff1a3,inset 0 0 8px #ffe29c}\n.jd .jd-ticks .hour:after{transform:scale(var(--rad,1));border:1.4px solid #fff2cd}\n.jd .jd-mini-list .sung:before{transform:rotate(45deg) scale(calc(1 + .79 * var(--cue,0)));box-shadow:0 0 7px #fff5ba,0 0 13px #ffa1cd}\n.jd .jd-mini-list .sung :is(b,span){--ink:#ffefe1;width:fit-content;max-width:100%}\n.jd .jd-mini-list .sung span{--ink:#e5baff}\n.jd .jd-mini-list .sung:nth-child(even) span{--ink:#ffb4d9}\n.jd .jd-mini-list .sung:after{content:'';position:absolute;pointer-events:none;left:-3px;top:-2px;bottom:-2px;width:100%;border-left:2px solid #ffe189;opacity:var(--cue,0);background:linear-gradient(90deg,#ffa9d735,transparent 84%);border-radius:2px}\n\n/* No important background shorthand here. Its implicit position would override the travelling highlight. */\n@keyframes jdRibbon{from{background-position:0 50%,0 50%}to{background-position:var(--period) 50%,0 50%}}\n.jd.settled .jd-screen .foil,.jd.settled .jd-screen .jd-cn:after{\n --period:176px;--seconds:3.5s;--phase:-.3s;--edge:#d593fa;--field:#ffdfff;--lit:#ffce73;--glint:#fffde7;--prism:#aae7ff;\n color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;\n --sd-wet-ink:linear-gradient(104deg,color-mix(in srgb,var(--edge) var(--sd-fraction),transparent) 0%,color-mix(in srgb,var(--field) var(--sd-fraction),transparent) 17%,color-mix(in srgb,var(--prism) var(--sd-fraction),transparent) 31%,color-mix(in srgb,var(--field) var(--sd-fraction),transparent) 40%,color-mix(in srgb,var(--lit) var(--sd-fraction),transparent) 48%,color-mix(in srgb,var(--glint) var(--sd-fraction),transparent) 53%,color-mix(in srgb,#fff var(--sd-fraction),transparent) 56%,color-mix(in srgb,var(--lit) var(--sd-fraction),transparent) 62%,color-mix(in srgb,var(--field) var(--sd-fraction),transparent) 73%,color-mix(in srgb,var(--edge) var(--sd-fraction),transparent) 100%);background-image:linear-gradient(104deg,var(--edge) 0%,var(--field) 17%,var(--prism) 31%,var(--field) 40%,var(--lit) 48%,var(--glint) 53%,#fff 56%,var(--lit) 62%,var(--field) 73%,var(--edge) 100%)!important;\n background-repeat:repeat-x!important;background-size:var(--period) 100%!important;background-clip:text!important;-webkit-background-clip:text!important;\n animation:jdRibbon var(--seconds) linear var(--phase) infinite\n}\n.jd.settled .jd-screen .jd-badge .foil{--edge:#d597ff;--field:#ffdcff;--prism:#aff5ff;--period:102px;--seconds:2.9s;--phase:-1.34s}\n.jd.settled .jd-screen .jd-badge small.foil{--period:98px;--seconds:2.77s;--phase:-.75s}\n.jd.settled .jd-screen .jd-badge .pink .foil{--edge:#ff89c5;--field:#ffd8ee;--prism:#fff5a7;--phase:-2.05s}\n.jd.settled .jd-screen .jd-badge .pink small.foil{--phase:-1.08s}\n.jd.settled .jd-screen .jd-verdict .jd-cn:after{--edge:#d292ff;--field:#f5cdff;--lit:#ffd473;--prism:#b7f3ff;--period:192px;--phase:-.58s;--seconds:3.82s}\n.jd.settled .jd-screen .pink .foil,.jd.settled .jd-screen .jd-verdict .pink .jd-cn:after{--edge:#ff83bf;--field:#ffdcf2;--prism:#ffd487;--lit:#ffbed3;--phase:-1.85s}\n.jd.settled .jd-screen .jd-sign b.foil{--period:140px;--seconds:3.12s;--phase:-1.65s}\n.jd.settled .jd-screen .jd-sign em.foil{--period:200px;--seconds:3.35s;--phase:-.87s;--edge:#c687ff;--field:#f0caff;--prism:#90eaff;--lit:#ffd184}\n.jd.settled .jd-screen .jd-sign.pink em.foil{--period:224px;--seconds:3.9s;--phase:-2.3s;--edge:#ff77c0;--field:#ffbae1;--prism:#ffc3c5;--lit:#ffde8b}\n.jd.settled .jd-screen .jd-sign.pink b.foil{--phase:-.3s}\n.jd.settled .jd-screen .jd-verdict .jd-team .jd-cn:after{\n --period:235px;--seconds:3.93s;--phase:-1.42s;\n --sd-wet-ink:linear-gradient(108deg,color-mix(in srgb,#631865 var(--sd-fraction),transparent),color-mix(in srgb,#ab2f8e var(--sd-fraction),transparent) 19%,color-mix(in srgb,#d14ba4 var(--sd-fraction),transparent) 29%,color-mix(in srgb,#771368 var(--sd-fraction),transparent) 39%,color-mix(in srgb,#ac237a var(--sd-fraction),transparent) 48%,color-mix(in srgb,#ff99cc var(--sd-fraction),transparent) 56%,color-mix(in srgb,#fff4b5 var(--sd-fraction),transparent) 59%,color-mix(in srgb,#ff9fc4 var(--sd-fraction),transparent) 62%,color-mix(in srgb,#bf3188 var(--sd-fraction),transparent) 68%,color-mix(in srgb,#64186c var(--sd-fraction),transparent) 84%,color-mix(in srgb,#631865 var(--sd-fraction),transparent));background-image:linear-gradient(108deg,#631865,#ab2f8e 19%,#d14ba4 29%,#771368 39%,#ac237a 48%,#ff99cc 56%,#fff4b5 59%,#ff9fc4 62%,#bf3188 68%,#64186c 84%,#631865)!important\n}\n.jd.settled .jd-screen .jd-team .jd-eyebrow.foil{--period:169px;--edge:#ffacda;--lit:#fff3a8;--seconds:3.4s;--phase:-1.05s}\n.jd.settled .jd-screen .jd-mini-list .foil{--period:142px;--seconds:3.5s;--phase:-.6s}\n.jd.settled .jd-screen .jd-mini-list>div:nth-child(even) .foil{--edge:#ff91bf;--field:#ffe0f1;--prism:#ffdf9d;--phase:-1.96s}\n.jd.settled .jd-screen .jd-mini-list>div:nth-child(3n) .foil{--phase:-2.8s}\n.jd.settled .jd-screen .jd-mini-list span.foil{--seconds:3.8s;--lit:#ffd27c}\n.jd.settled .jd-screen .jd-mini-list>div:last-child .foil{--edge:#ffbfa8;--field:#fff4cd;--prism:#ff9fd2;--phase:-1.52s}\n.jd.settled .jd-lit{display:none}\n.jd.settled.eco .jd-screen .foil,.jd.settled.eco .jd-screen .jd-cn:after{animation-timing-function:steps(84,end)}\n.jd:is(.still,.away) .jd-screen .foil,.jd:is(.still,.away) .jd-screen .jd-cn:after,html.pc-paused .jd.settled .jd-screen *,html.pc-paused .jd.settled .jd-screen *:after,.jd.inspecting .jd-screen *{animation-play-state:paused!important}\n@container(max-width:559px){.jd .jd-divider{transform-origin:50% 50%}}\n@media(prefers-reduced-motion:reduce){\n .jd.settled .jd-screen .foil,.jd.settled .jd-screen .jd-cn:after{animation-play-state:paused!important}\n}\n\n#hcpcfx-out .jd.q-effect{--m:clamp(18px,3cqw,32px);border-color:#ba96bd;background:#251c39;box-shadow:0 8px 23px #230e362a}\n#hcpcfx-out .q-eclair{--ice:#aeefff;--blush:#6ff1fa;--gold:#fff4bc;--tint:#8deaff;--night:#172e68;--dye:#158abd;--shell:#bee9ff;--title:#7deafa}\n#hcpcfx-out .q-arcana{--ice:#ffdef2;--blush:#ffbbd0;--gold:#fff4b9;--tint:#f4bed7;--night:#631b48;--dye:#c65b98;--shell:#fff0d5;--title:#ffc6d9}\n#hcpcfx-out .q-effect .jd-screen{height:clamp(333px,44.4cqw,448px)}\n#hcpcfx-out .q-effect .jd-lines{width:53.7%;margin-top:clamp(10px,1.5cqw,20px)}\n#hcpcfx-out .q-effect .jd-page{gap:clamp(4px,.88cqw,14px)}\n.q-effect .jd-badge{gap:10px;border-color:#ffe8b1ad;box-shadow:inset 0 0 17px #fff7e920;background:linear-gradient(110deg,#35112dd6,#90425f93)}\n.q-eclair .jd-badge{background:linear-gradient(110deg,#0e1e43de,#296191af);border-color:#74e9ffab}\n.q-effect .jd-person{gap:2px}\n.q-effect .jd-person b{font-size:clamp(13px,1.65cqw,17px)}\n.q-effect .jd-person small{font-size:clamp(11px,1.37cqw,14px)}\n.q-effect .jd-mark{width:clamp(29px,3.7cqw,39px)}\n.q-effect .jd-cn{--foil1:var(--gold);--foil2:var(--tint);--foil3:var(--dye);text-shadow:0 .06em .045em #170f38;-webkit-text-stroke:.115em var(--shell)}\n.q-effect .jd-cn:after{background-image:linear-gradient(174deg,var(--foil1),var(--foil2) 25%,var(--foil3) 51%,var(--night) 72%,var(--foil2))}\n.q-effect .jd-open .jd-cn{font-size:clamp(26px,4.01cqw,40px)}\n.q-effect .jd-open.q-wide .jd-cn{font-size:clamp(21px,3.48cqw,35px)}\n.q-effect .jd-verdict .jd-cn{--foil1:#fff8e7;--foil2:#fff6ff;--foil3:var(--tint);font-size:clamp(19px,3.47cqw,35px);-webkit-text-stroke-color:var(--night)}\n.q-effect .q-jp{font:900 clamp(11.5px,1.73cqw,17px)/1.35 JDJP,'Yu Gothic','Microsoft YaHei',sans-serif;letter-spacing:.034em}\n.q-effect .jd-verdict .jd-sign{font-size:clamp(32px,5.24cqw,53px);gap:.24em;filter:drop-shadow(0 2px 1px #280d39) drop-shadow(0 0 8px #ffc6ff54)}\n.q-effect .jd-verdict .jd-sign em{color:var(--title);font-size:1.5em;transform:rotate(-5deg)}\n.q-effect .jd-verdict .stanza{gap:clamp(2px,.46cqw,5px)}\n.q-effect .q-signature>.jd-eyebrow{margin-bottom:.35em}\n.q-effect .jd-verdict .jd-team .jd-cn{font-size:clamp(23px,3.94cqw,40px);-webkit-text-stroke-color:#ffe8b9}\n.q-effect .jd-team .jd-eyebrow{font-size:clamp(11px,1.69cqw,17px)}\n.q-effect .jd-sign em{color:var(--title)}\n.q-effect .jd-mini-head .jd-sign{font-size:clamp(28px,4.76cqw,46px)}\n.q-eclair .jd-eyebrow{color:#e3faff;text-shadow:0 0 7px #86e5ff62,0 1px 0 #110a26}\n.q-eclair .jd-cn.singing .jd-letter:after{color:#fffee8;text-shadow:0 0 .09em #ffffc6,0 0 .19em #9bedff;-webkit-text-stroke-color:#458dab}\n.q-effect .jd-verdict .jd-team .jd-cn:after{background-image:linear-gradient(168deg,var(--tint),var(--dye) 42%,var(--night) 61%,var(--dye) 84%,var(--tint))}\n.q-effect .jd-mini-list>div{border-left-color:var(--title)}\n.q-effect .jd-mini-list>div:before{background:var(--title)}\n.q-effect .jd-mini-list span{color:#fff5ff}\n.q-eclair .jd-mini-list b{color:#ccefff}\n.q-effect .jd-divider{margin:.24em 0}\n.q-arcana .jd-intro .jd-divider{visibility:hidden}\n#hcpcfx-out .q-effect .jd-replay{color:#fff0cd;border-color:#ffeccab5;box-shadow:0 1px 5px #220b2740;background:#24162c52;opacity:.83}\n#hcpcfx-out .q-effect .jd-replay:hover{opacity:1;background:#45214699}\n.q-effect .jd-eye{font-family:JDJP,sans-serif}\n.q-effect.jd-brief .jd-screen{height:auto!important;min-height:320px}\n.q-effect.jd-brief .jd-mini-head{min-height:clamp(145px,21cqw,210px);width:54%}\n.q-effect.jd-brief .jd-mini-list{gap:13px 21px;margin-top:11px}\n.q-effect.jd-brief .jd-mini-list>div:last-child{margin-right:44px}\n.q-effect.settled .jd-screen .jd-verdict .jd-cn:after,.q-effect.settled .jd-screen .jd-sign em.foil{--edge:var(--title);--field:#fff3fa;--prism:#f8e3ff;--lit:#ffda90}\n.q-effect.settled .jd-screen .jd-sign em.foil{--phase:-1.2s;--period:239px}\n.q-eclair.settled .jd-screen .foil,.q-eclair.settled .jd-screen .jd-sign em.foil,.q-eclair.settled .jd-screen .jd-verdict .jd-cn:after{--edge:#62e2ff;--field:#d2ffff;--prism:#c5bbff;--lit:#ffdf95}\n.q-eclair.settled .jd-screen .jd-verdict .jd-team .jd-cn:after{--sd-wet-ink:linear-gradient(100deg,color-mix(in srgb,#122952 var(--sd-fraction),transparent),color-mix(in srgb,#055789 var(--sd-fraction),transparent) 18%,color-mix(in srgb,#0b87b8 var(--sd-fraction),transparent) 34%,color-mix(in srgb,#125b8c var(--sd-fraction),transparent) 45%,color-mix(in srgb,#3bdff5 var(--sd-fraction),transparent) 54%,color-mix(in srgb,#f1ffff var(--sd-fraction),transparent) 59%,color-mix(in srgb,#41cfe8 var(--sd-fraction),transparent) 64%,color-mix(in srgb,#00679b var(--sd-fraction),transparent) 79%,color-mix(in srgb,#122952 var(--sd-fraction),transparent));background-image:linear-gradient(100deg,#122952,#055789 18%,#0b87b8 34%,#125b8c 45%,#3bdff5 54%,#f1ffff 59%,#41cfe8 64%,#00679b 79%,#122952)!important}\n.q-arcana.settled .jd-screen .jd-verdict .jd-team .jd-cn:after{--sd-wet-ink:linear-gradient(100deg,color-mix(in srgb,#731d51 var(--sd-fraction),transparent),color-mix(in srgb,#c03776 var(--sd-fraction),transparent) 18%,color-mix(in srgb,#dc74a0 var(--sd-fraction),transparent) 34%,color-mix(in srgb,#a12c6a var(--sd-fraction),transparent) 45%,color-mix(in srgb,#ff9abf var(--sd-fraction),transparent) 54%,color-mix(in srgb,#fff2b7 var(--sd-fraction),transparent) 59%,color-mix(in srgb,#ff9ac7 var(--sd-fraction),transparent) 64%,color-mix(in srgb,#ac2f7a var(--sd-fraction),transparent) 79%,color-mix(in srgb,#731d51 var(--sd-fraction),transparent));background-image:linear-gradient(100deg,#731d51,#c03776 18%,#dc74a0 34%,#a12c6a 45%,#ff9abf 54%,#fff2b7 59%,#ff9ac7 64%,#ac2f7a 79%,#731d51)!important}\n.q-effect.settled .jd-screen .q-claim .jd-cn:after{--phase:-.29s}\n.q-effect.settled .jd-screen .jd-mini-head .jd-names{--phase:-2.01s}\n#hcpcfx-out .q-effect.inspecting .jd-screen{height:clamp(422px,55cqw,555px)}\n#hcpcfx-out .q-effect.inspecting{background:#f6f1fd}\n@container(max-width:559px){\n #hcpcfx-out .q-effect .jd-screen{height:clamp(435px,124cqw,590px);padding:13px 14px 28px}\n #hcpcfx-out .q-effect .jd-lines{width:100%;flex:0 0 41%;margin-top:auto}\n .q-effect .jd-badge{gap:6px;padding:4px 15px 4px 6px;align-self:flex-start}\n .q-effect .jd-person b{font-size:12px}.q-effect .jd-person small{font-size:10px}.q-effect .jd-mark{width:27px}\n .q-effect .jd-verdict .jd-cn{font-size:clamp(15px,5.44cqw,25px)}\n .q-effect .jd-verdict .jd-sign{font-size:clamp(23px,7.46cqw,35px)}\n .q-effect .jd-verdict .jd-team .jd-cn{font-size:clamp(18px,5.88cqw,28px)}\n .q-effect .jd-verdict .jd-team .jd-eyebrow,.q-effect .q-jp{font-size:clamp(10px,3.21cqw,15px)}\n .q-effect .jd-verdict .stanza{gap:1px}\n .q-effect .jd-open .jd-cn{font-size:clamp(22px,7.41cqw,34px)}\n .q-effect .jd-open.q-wide .jd-cn{font-size:clamp(18px,6.6cqw,31px)}\n .q-effect .jd-team{padding-top:8px;margin-top:2px}\n .q-effect .q-signature>.jd-eyebrow{margin-bottom:.29em}\n .q-effect.jd-brief .jd-screen{padding:16px 16px 40px}\n .q-effect.jd-brief .jd-mini-head{width:100%;min-height:0;gap:8px}\n .q-effect.jd-brief .jd-mini-head .jd-sign{font-size:clamp(21px,6.7cqw,30px)}\n .q-effect.jd-brief .jd-mini-list{gap:9px;margin-top:clamp(211px,60cqw,262px)}\n #hcpcfx-out .q-effect.inspecting .jd-screen{height:clamp(380px,105cqw,500px)}\n}\n@container(max-width:306px){\n .q-effect .jd-verdict .jd-cn{font-size:5.43cqw}\n .q-effect .jd-verdict .jd-team .jd-cn{font-size:6.15cqw}\n .q-effect .jd-verdict .jd-sign{font-size:7.4cqw}\n .q-effect .jd-verdict .jd-team{margin-right:5px}\n .q-effect.jd-brief .jd-mini-head .jd-sign{font-size:7.2cqw}\n}\n\n/* The opening, four named voices and final name remain in a single unchanging order. */\n#hcpcfx-out .jd.q-four{\n --m:clamp(7px,1.28cqw,14px);--pending:#ded4ed;--stroke:#f8d5a4;\n display:block;overflow:hidden;background:linear-gradient(151deg,#fffaf7,#fbf3ff 34%,#fffbfc 61%,#f0f8ff);border:1px solid #d6bfd6;border-radius:clamp(13px,2.22cqw,22px);\n padding:var(--m);box-shadow:0 5px 19px #380c3614;container-type:inline-size\n}\n#hcpcfx-out .jd.q-four .jd-screen{\n display:flex;flex-direction:column;position:relative;align-items:stretch;justify-content:flex-start;gap:clamp(7px,1.06cqw,12px);\n width:100%;height:auto!important;min-height:0;overflow:visible;padding:0\n}\n.q-four .q-banner,.q-four .q-member,.q-four .q-closing{isolation:isolate;position:relative;overflow:hidden;border:1px solid #d0a8bf;border-radius:clamp(10px,1.7cqw,17px)}\n.q-four .q-banner{\n display:grid;width:100%;place-items:center;text-align:center;min-height:clamp(140px,18.4cqw,182px);background:#221b43;border-color:#d5ab7d;\n box-shadow:inset 0 0 0 1px #f8e4b664,inset 0 0 24px #150d23aa\n}\n.q-four :is(.q-banner,.q-closing):after{content:\"\";position:absolute;inset:5px;border:1px solid #ffefbf5c;border-radius:inherit;pointer-events:none}\n#hcpcfx-out .q-four .q-banner .jd-replay{position:absolute;z-index:5;right:12px;bottom:12px;margin:0;opacity:.91;width:37px;height:37px;background:#230d343d;color:#fff3c6;border:1px solid #ffefc19e;box-shadow:0 1px 6px #24102a44}\n#hcpcfx-out .q-four .q-banner .jd-replay:hover,#hcpcfx-out .q-four .q-banner .jd-replay:focus-visible{opacity:1;background:#5627639e}\n.q-four .q-common{align-self:center;justify-self:center;display:flex;align-items:center;flex-direction:column;position:relative;gap:4px;padding:12px 0;max-width:63%;text-align:center}\n.q-four .q-common:before{content:'';position:absolute;inset:-12px -22%;background:radial-gradient(ellipse at center,#1d1239aa 0%,#1d123977 40%,transparent 73%);z-index:-1}\n.q-four .q-split{display:flex;gap:4px;align-items:center;justify-content:center;width:96%;color:#ffe09e;opacity:.9}\n.q-four .q-split:before,.q-four .q-split:after{content:\"\";height:1px;flex:1;background:linear-gradient(to right,transparent,#f7d88d)}\n.q-four .q-split:after{transform:scaleX(-1)}\n.q-four .q-seal{display:block;width:50px;height:12px;flex-shrink:0}\n.q-four .q-cast-bar{display:grid;grid-template-columns:repeat(4,1fr);height:4px;border-radius:6px;gap:3px;margin:0 3px}\n.q-four .q-cast-bar i{background:var(--who);border-radius:4px}\n.q-four .q-cue,.q-four .q-sign,.q-four .q-id,.q-four .q-oath,.q-four .q-voice,.q-four .q-closing{display:flex;flex-direction:column;min-width:0;align-items:flex-start;justify-content:center}\n.q-four .q-cue{position:relative;gap:3px;max-width:100%;width:max-content}\n.q-four .q-cue span,.q-four .q-cue strong,.q-four .q-team-word{white-space:pre}\n.q-four :is(.q-original,.q-alias,.q-en-lower,.q-team-jp){font:700 clamp(11px,1.47cqw,15px)/1.34 JDRoman,Georgia,serif;letter-spacing:.015em;color:var(--who,#ffdbb5)}\n.q-four .q-jp{font:900 clamp(11px,1.46cqw,15px)/1.4 JDJP,'Yu Gothic','Microsoft YaHei',sans-serif}\n.q-four .q-spoken{position:relative;display:inline-block;max-width:100%;font:900 clamp(14px,2.02cqw,21px)/1.34 JDSC,'Microsoft YaHei',sans-serif;color:#fff5ff;letter-spacing:.022em;text-shadow:0 1.3px 1px #210d30}\n.q-four .q-common .q-cue{align-items:center;gap:0}\n.q-four .q-common :is(.q-open,.q-wake) .q-original{font-size:clamp(13px,1.84cqw,19px);letter-spacing:.04em;color:#ffedcd}\n.q-four .q-common .q-spoken{font-size:clamp(19px,2.83cqw,30px);line-height:1.32;letter-spacing:.05em;text-shadow:0 2px 1px #220e36,0 0 9px #f1baff65}\n.q-four .q-common .q-open{display:flex;flex-direction:row;align-items:baseline;gap:10px}\n.q-four .q-common .q-open .q-original{font-size:clamp(15px,2.03cqw,20px)}\n.q-four .q-common .q-open .q-spoken{font-size:clamp(17px,2.25cqw,23px)}\n.q-four .q-parts{display:flex;flex-direction:column;gap:clamp(7px,1.09cqw,12px)}\n.q-four .q-member{\n --tone:#4f2d75;--dark:#231632;--mist:#b992f9;\n display:grid;align-items:stretch;grid-template-columns:23% minmax(0,1fr) 22%;grid-template-rows:minmax(0,1fr);gap:clamp(12px,2.05cqw,22px);\n padding:clamp(15px,2.05cqw,21px) clamp(11px,1.73cqw,18px) clamp(15px,2.06cqw,22px) clamp(18px,2.6cqw,27px);\n background:linear-gradient(118deg,var(--tone) -36%,var(--dark) 35%,var(--dark) 56%,var(--tone) 109%);border-color:var(--who);\n box-shadow:inset 3px 0 var(--who),inset 0 1px 10px #ffeed91f,0 3px 5px #270d370f\n}\n.q-four .member-mystique{--tone:#8a325e;--dark:#431736;--mist:#ffa5c7}\n.q-four .member-arcana{--tone:#995465;--dark:#4a213d;--mist:#ffe6c9}\n.q-four .member-eclair{--tone:#0e5f87;--dark:#0b2044;--mist:#59eaff}\n.q-four .q-member:before{\n content:\"\";position:absolute;inset:0;pointer-events:none;z-index:-1;\n background:radial-gradient(ellipse 37% 134% at 87% 44%,var(--mist),transparent 78%),linear-gradient(118deg,#fff4e51f,transparent 43%);\n opacity:calc(.20 + .28 * var(--q-gain,0))\n}\n.q-four .q-member:after{content:\"\";z-index:-1;position:absolute;inset:0;background-image:radial-gradient(circle,#ffeabc 0 1px,transparent 1.3px),radial-gradient(circle,#ffdffa 0 .95px,transparent 1.45px);background-size:51px 67px,73px 49px;background-position:44px 20px,28px 36px;mask-image:linear-gradient(90deg,#000,transparent 37%,transparent 63%,#000);opacity:.27;pointer-events:none}\n.q-four .q-member,.q-four .q-closing,.q-four .q-banner{contain:layout paint style}\n.q-four.eco .q-member:before{opacity:.26}\n.q-four.eco .q-member:after{display:none}\n.q-four.eco .q-stage-box:after{box-shadow:inset 0 0 0 4px #ffeab511}\n.q-four.eco .q-syllable{backface-visibility:hidden}\n.q-four .q-id{justify-content:space-evenly;align-items:flex-start;gap:clamp(9px,1.4cqw,15px);padding:0 clamp(8px,1.3cqw,13px) 0 0;border-right:1px solid #fff7e335;position:relative}\n.q-four .q-person{display:inline-flex;align-items:center;gap:7px;white-space:nowrap}\n.q-four .q-person b{font:900 clamp(14px,1.94cqw,20px)/1.35 JDSC,'Microsoft YaHei',sans-serif;letter-spacing:.055em}\n.q-four .q-mark{width:clamp(12px,1.6cqw,17px);aspect-ratio:1;transform:rotate(45deg);display:inline-block;flex-shrink:0;border:1px solid #fff0ae;border-radius:16% 43% 16% 43%;background:linear-gradient(137deg,#ffffed,var(--who) 42%,var(--tone) 78%,#fff9cc);box-shadow:inset 2px 2px 4px #ffffff83,0 0 9px var(--who)}\n.q-four .q-sign{position:relative;gap:clamp(8px,1.13cqw,12px);flex-direction:column-reverse;align-items:flex-start}\n.q-four .q-alias{letter-spacing:0;font-size:clamp(9px,1.3cqw,13.5px);color:#f4def0;white-space:nowrap}\n.q-four .q-autograph{position:relative;display:inline-flex;align-items:baseline;font:700 clamp(16px,2.38cqw,25px)/1.22 JDRoman,Georgia,serif;letter-spacing:-.043em;gap:.18em;color:#ffedff;white-space:nowrap;text-shadow:0 2px 2px #1d0824}\n.q-four .q-autograph b{font:inherit}\n.q-four .q-autograph em{\n position:relative;display:inline-block;font:400 1.51em/.85 JDScript,Georgia,serif;color:var(--who);\n margin:-.34em -.22em -.34em -.08em;padding:.34em .22em .34em .08em;\n transform:rotate(-5deg);transform-origin:0 47%;letter-spacing:0\n}\n.q-four .q-object{align-items:flex-start;gap:3px;position:relative;padding-top:clamp(6px,.9cqw,10px)}\n.q-four .q-object:before{content:'';position:absolute;width:100%;height:1px;top:0;left:0;background:linear-gradient(to right,var(--who),transparent)}\n.q-four .q-object .q-original{font-size:clamp(9px,1.31cqw,13.4px);letter-spacing:0;line-height:1.34}\n.q-four .q-object .q-spoken{font-size:clamp(13px,1.87cqw,20px)}\n.q-four .q-voice{gap:clamp(11px,1.72cqw,18px);justify-content:space-evenly}\n.q-four .q-activation{align-self:stretch;min-width:0}\n.q-four .q-calls{display:flex;flex-flow:row nowrap;align-items:center;justify-content:flex-start;column-gap:clamp(13px,2.15cqw,23px)}\n.q-four .q-calls .q-call{flex:0 1 auto}\n.q-four .q-calls .q-original{font-size:clamp(10px,1.38cqw,14px);letter-spacing:0}\n.q-four .q-calls .q-spoken{font-size:clamp(14px,1.96cqw,20px)}\n.q-four .watch-calls{justify-content:space-between;column-gap:4px}\n.q-four .watch-calls .q-original{font-size:clamp(9.5px,1.29cqw,13px);letter-spacing:0}\n.q-four .watch-calls .q-spoken{font-size:clamp(12px,1.71cqw,18px);letter-spacing:0}\n.q-four .q-oath{align-self:stretch;gap:clamp(8px,1.13cqw,12px);border-top:1px solid #fff0ca42;padding-top:clamp(9px,1.47cqw,15px)}\n.q-four .q-oath .q-cue{gap:2px}\n.q-four .q-claim .q-spoken{font-size:clamp(17px,2.45cqw,25px);letter-spacing:.019em;line-height:1.34}\n.q-four .q-reply .q-original{font-size:clamp(10px,1.36cqw,14px)}\n.q-four .q-reply .q-spoken{color:#ffe6ad;font-size:clamp(14px,1.95cqw,20px)}\n.q-four .q-stage-box{position:relative;align-self:stretch;min-width:0;display:flex;align-items:center;justify-content:center;margin:-8px -4px;isolation:isolate}\n.q-four .q-stage-box:before,.q-four .q-stage-box:after{content:'';position:absolute;width:95%;aspect-ratio:1;border:1px solid #ffe2b264;border-radius:50%;z-index:-1}\n.q-four .q-stage-box:after{width:104%;border:1px dashed #f9daec48;box-shadow:inset 0 0 0 4px #ffeab511,0 0 30px #ffecba12}\n.q-four .member-eclair .q-stage-box:after{box-shadow:0 0 22px #7fe8fc26,inset 0 0 0 3px #77ecff24}\n.q-four .q-stage-box:before{background:repeating-conic-gradient(from 0deg,#ffe9ef1a 0deg 1deg,transparent 1deg 15deg,#ffe9ef17 15deg 16deg,transparent 16deg 30deg);mask-image:radial-gradient(circle,transparent 48%,#000 48%,#000 74%,transparent 74%)}\n#hcpcfx-out .q-four .q-member canvas.q-relic{display:block;position:absolute;inset:0;height:100%;width:100%;z-index:1;pointer-events:none}\n#hcpcfx-out .q-four .member-arcana canvas.q-relic{mask-image:linear-gradient(0deg,transparent,#000 12%,#000 100%)}\n.q-four .q-progress{position:absolute;bottom:0;left:3px;right:0;height:2px;transform:scaleX(var(--q-progress,0));transform-origin:0 50%;background:linear-gradient(to right,var(--who),#fff0ae,var(--who));opacity:.79}\n.q-four .q-closing{\n min-height:clamp(106px,13.8cqw,140px);text-align:center;align-items:center;gap:4px;padding:14px 8px;\n color:#ffeacf;background:radial-gradient(ellipse at 50% 158%,#884880,transparent 69%),linear-gradient(108deg,#211839,#552146 50%,#163762);\n border-color:#cca56d;white-space:nowrap\n}\n.q-four .q-closing:before{content:\"\";position:absolute;inset:0;z-index:-1;background-image:radial-gradient(circle,#ffebad 0 1px,transparent 1.4px),radial-gradient(circle,#ffdcf1 0 1px,transparent 1.5px);background-size:41px 47px,77px 39px;background-position:17px 6px,9px 16px;opacity:.36;mask-image:linear-gradient(90deg,#000,transparent 40%,transparent 60%,#000)}\n.q-four .q-team-word{font:900 clamp(23px,3.65cqw,38px)/1.26 JDSC,sans-serif;letter-spacing:.058em;transform:scale(calc(.93 + .07 * var(--q-finish,0)));color:#fff5d9;text-shadow:0 2px 6px #ee8fdd69}\n.q-four .q-closing .q-en-lower{letter-spacing:.07em;color:#ffdafa}\n.q-four .q-closing .q-team-jp{color:#fff1c6}\n.q-four .q-syllable{display:inline-block;vertical-align:baseline;white-space:pre;-webkit-text-fill-color:currentColor;transform-origin:50% 75%}\n.q-four .q-singing .q-original,.q-four .q-singing .q-alias,.q-four .q-singing .q-autograph :is(b,em),.q-four .q-singing .q-en-lower,.q-four.jd-brief .q-singing .q-spoken,.q-four.jd-brief .q-singing .q-team-word,.q-four .q-singing .q-team-jp{\n color:transparent;text-shadow:none;-webkit-text-fill-color:transparent;\n background-image:linear-gradient(103deg,var(--who,#fff1de) calc(var(--trace) - 24%),#fff3ab calc(var(--trace) - 7%),#fff var(--trace),#ffcb71 calc(var(--trace) + 8%),var(--who,#ffe5f1) calc(var(--trace) + 27%));\n -webkit-background-clip:text;background-clip:text\n}\n.q-four .q-singing .q-spoken:before,.q-four .q-singing .q-autograph:before{content:'';position:absolute;top:5%;left:var(--travel);width:1.65em;height:1.3px;transform:translateX(-100%);opacity:var(--beat,0);background:linear-gradient(90deg,transparent,#fff2a2);box-shadow:0 0 4px #ff9ac4}\n.q-four .q-singing .q-spoken:after,.q-four .q-singing .q-autograph:after{content:'';position:absolute;left:var(--travel);top:6%;width:.67em;aspect-ratio:1;transform:translate(-50%,-50%);opacity:var(--beat,0);clip-path:polygon(50% 0,57% 42%,100% 50%,57% 58%,50% 100%,42% 58%,0 50%,42% 42%);background:#fff6bb}\n.q-four .q-singing .q-autograph{transform-origin:left center;transform:scale(calc(1 + .053 * var(--beat,0)))}\n.q-four .q-singing .q-autograph:before,.q-four .q-singing .q-autograph:after{top:101%}\n.q-four .q-now .q-mark{box-shadow:0 0 13px var(--who),0 0 3px #fff}\n.q-four.settled .jd-screen .q-member .foil{--edge:var(--who);--field:#fff2fa;--lit:#ffdc83;--prism:#d2eaff;--period:177px;--seconds:4.02s}\n.q-four.settled .jd-screen .q-member:nth-child(2) .foil{--phase:-.91s}\n.q-four.settled .jd-screen .q-member:nth-child(3) .foil{--phase:-1.97s}\n.q-four.settled .jd-screen .q-member:nth-child(4) .foil{--phase:-2.6s}\n.q-four.settled .jd-screen .q-member .q-autograph em.foil{--seconds:3.19s;--period:151px;--field:var(--who);--prism:#fff5fd}\n.q-four.settled .jd-screen .q-member .q-original.foil{--seconds:4.61s;--period:139px;--field:var(--who);--prism:#ffe7ef;--lit:#ffe7ac}\n.q-four.settled .jd-screen .q-member .q-claim .q-spoken.foil{--period:198px;--seconds:3.77s;--lit:#ffeab4;--edge:var(--who)}\n.q-four.settled .jd-screen .q-member .q-reply strong.foil{--edge:#ffc274;--period:154px;--seconds:3.47s;--field:#fff1b1}\n.q-four.settled .jd-screen .q-team-word.foil,.q-four.settled .jd-screen .q-common .q-spoken.foil{--period:240px;--field:#ffdcdb;--edge:#e3bcff;--prism:#8df2ff;--lit:#ffdc80;--phase:-1.45s}\n.q-four.settled .jd-screen .q-common .q-open .foil{--period:97px;--phase:-1.9s}\n.q-four.settled .jd-screen .q-common .q-open .q-spoken.foil{--phase:-.75s}\n.q-four.settled .jd-screen .q-closing .q-en-lower{--phase:-2.42s}\n.q-four.settled .jd-screen .q-member .q-calls .q-original.foil{--period:100px;--seconds:3.19s}\n.q-four.settled .jd-screen .q-calls .q-call:nth-child(even) .foil{--phase:-1.66s}\n.q-four.jd-brief .q-member{padding-block:clamp(12px,1.55cqw,16px)}\n.q-four.jd-brief .q-oath{gap:7px;padding-top:9px}\n.q-four.jd-brief .q-voice{gap:10px}\n.q-four.jd-brief .q-id{gap:8px}\n.q-four.jd-brief .q-member:after{display:none}\n@container(min-width:560px) and (max-width:715px){\n .q-four .q-member{grid-template-columns:24% minmax(0,1fr) 19.5%;gap:10px;padding-inline:15px 10px}\n .q-four .q-autograph{font-size:2.35cqw}\n .q-four .q-alias{font-size:1.45cqw;letter-spacing:-.027em}\n .q-four .q-object .q-original{font-size:1.26cqw}\n .q-four .q-object .q-spoken{font-size:1.97cqw}\n .q-four .q-calls{column-gap:11px}\n .q-four .watch-calls{column-gap:5px}\n .q-four .watch-calls .q-original{font-size:1.355cqw}\n .q-four .watch-calls .q-spoken{font-size:1.86cqw}\n .q-four .q-calls:not(.watch-calls) .q-original{font-size:1.46cqw}\n .q-four .q-calls:not(.watch-calls) .q-spoken{font-size:2.02cqw}\n .q-four .q-claim .q-spoken{font-size:2.58cqw}\n}\n@container(max-width:559px){\n .q-four .q-banner{min-height:clamp(155px,43cqw,183px)}\n .q-four .q-common{gap:5px;max-width:77%;padding-bottom:23px}\n .q-four .q-common .q-original,.q-four .q-common .q-wake .q-original{font-size:clamp(11px,3.45cqw,16px)}\n .q-four .q-common .q-spoken{font-size:clamp(14px,4.34cqw,21px);letter-spacing:.012em}\n .q-four .q-common .q-open .q-original{font-size:clamp(13px,3.65cqw,18px)}\n .q-four .q-common .q-open .q-spoken{font-size:clamp(14px,4.55cqw,22px)}\n #hcpcfx-out .q-four .q-banner .jd-replay{width:32px;height:32px;right:9px;bottom:10px}\n .q-four .q-member,.q-four.jd-brief .q-member{\n   grid-template-columns:minmax(0,1fr) 36%;grid-template-rows:auto auto;gap:10px 9px;padding:13px 14px 15px\n }\n .q-four .q-id{justify-content:space-between;align-items:flex-start;border:none;gap:8px;padding:1px 0 0;min-height:clamp(119px,34cqw,148px)}\n .q-four .q-person b{font-size:clamp(13px,3.86cqw,18px)}\n .q-four .q-autograph{font-size:clamp(18px,5.35cqw,25px)}\n .q-four .q-sign{gap:6px}\n .q-four .q-alias{font-size:clamp(9.5px,2.81cqw,14px)}\n .q-four .q-object{gap:2px;padding-top:6px}\n .q-four .q-object .q-original{font-size:clamp(9px,2.94cqw,14px)}\n .q-four .q-object .q-spoken{font-size:clamp(13px,3.93cqw,18px)}\n .q-four .q-stage-box{grid-column:2;grid-row:1;align-self:stretch;margin:-3px -4px -4px}\n .q-four .q-voice{grid-column:1/-1;grid-row:2;gap:8px}\n .q-four .q-calls{gap:clamp(12px,5.2cqw,25px)}\n .q-four .q-calls .q-spoken{font-size:clamp(13px,3.96cqw,18px)}\n .q-four .q-calls .q-original{font-size:clamp(10px,3.05cqw,14px)}\n .q-four .watch-calls{gap:4px;justify-content:space-between}\n .q-four .watch-calls .q-original{font-size:clamp(8.5px,2.61cqw,13px)}\n .q-four .watch-calls .q-spoken{font-size:clamp(11px,3.25cqw,16px)}\n .q-four .q-oath{padding-top:8px;gap:7px}\n .q-four .q-oath .q-cue{gap:1px}\n .q-four .q-claim .q-spoken{font-size:clamp(15px,4.6cqw,22px)}\n .q-four .q-reply .q-spoken{font-size:clamp(13px,3.85cqw,18px)}\n .q-four .q-oath .q-original{font-size:clamp(10px,3.09cqw,14px)}\n .q-four .q-team-word{font-size:clamp(19px,6.04cqw,29px);letter-spacing:.03em}\n .q-four .q-closing{min-height:104px}\n .q-four.jd-brief .q-member{padding-block:11px;gap:8px}\n .q-four.jd-brief .q-id{min-height:112px;gap:6px}\n .q-four.jd-brief .q-voice{gap:7px}\n}\n@container(max-width:311px){\n .q-four .q-member,.q-four.jd-brief .q-member{padding-inline:11px;gap:8px}\n .q-four .q-person b{font-size:12px}\n .q-four .q-autograph{font-size:5.65cqw}\n .q-four .q-mark{width:10px}\n .q-four .q-alias{font-size:3.1cqw}\n .q-four .q-object .q-original{font-size:3.05cqw}\n .q-four .q-object .q-spoken{font-size:4.13cqw}\n .q-four .q-calls:not(.watch-calls) .q-original{font-size:3.02cqw}\n .q-four .q-calls:not(.watch-calls) .q-spoken{font-size:4.05cqw}\n .q-four .watch-calls .q-original{font-size:2.78cqw}\n .q-four .watch-calls .q-spoken{font-size:3.45cqw}\n .q-four .q-claim .q-spoken{font-size:5cqw}\n .q-four .q-oath .q-original{font-size:3.49cqw}\n}\n\n/* Prefix and personalized closing live inside the original chant typography. */\n.jd .jd-sign .sd-detective,.q-four .q-autograph .sd-detective{\n font:900 .585em/1.22 JDSC,'Microsoft YaHei',sans-serif;letter-spacing:.02em;color:#ffe6ad;\n display:inline-block;white-space:nowrap;align-self:baseline;margin-right:.065em;text-shadow:0 .08em .14em #260b35\n}\n.jd .jd-sign,.q-four .q-autograph{align-items:baseline}\n.jd .jd-sign.inked .sd-detective{color:#ffeab0}\n.jd .jd-person small{white-space:nowrap}\n.jd .sd-case-reply,.q-four .q-oath .sd-case-reply{\n display:flex;flex-direction:column;align-items:flex-start;position:relative;justify-content:center;\n min-width:0;max-width:100%;margin:3px 0 0;gap:2px;\n padding:2px 0 2px 12px;border-left:2px solid var(--speaker);line-height:1.36;visibility:hidden;\n background:linear-gradient(100deg,color-mix(in srgb,var(--speaker) 11%,transparent),transparent 97%);\n isolation:isolate\n}\n.jd .sd-case-reply:before{\n content:\"\";position:absolute;left:-1px;top:50%;height:6px;width:6px;transform:translate(-50%,-50%) rotate(45deg);\n background:#ffe4a6;box-shadow:0 0 6px var(--speaker)\n}\n.jd .sd-case-reply:after{\n content:\"\";position:absolute;inset:-1px -1px -1px 0;pointer-events:none;\n background:linear-gradient(107deg,transparent,rgba(255,252,220,.29),transparent) no-repeat;\n background-size:38% 100%;background-position:var(--sweep) 50%;opacity:var(--shine,0)\n}\n.jd .sd-case-reply .sd-case-jp,.jd .sd-case-reply .sd-case-zh{white-space:nowrap;letter-spacing:.01em;display:inline-block}\n.jd .sd-case-reply .sd-case-jp{font:900 clamp(10px,1.28cqw,14px)/1.35 JDJP,'Yu Gothic',sans-serif;color:var(--speaker)}\n.jd .sd-case-reply .sd-case-zh{font:900 clamp(14px,2.02cqw,21px)/1.35 JDSC,'Microsoft YaHei',sans-serif;color:#ffebaf;text-shadow:0 1px 2px #1e0c2b}\n.jd.settled .sd-case-reply .sd-case-zh.foil{--edge:var(--speaker);--field:#fff1b9;--lit:#fffaff;--period:164px}\n.jd .jd-mini-list .sd-case-reply{padding-left:8px;margin:5px 0}\n.jd .jd-mini-list .sd-case-reply .sd-case-jp{font-size:clamp(10px,1.25cqw,13px)}\n.jd .jd-mini-list .sd-case-reply .sd-case-zh{font-size:clamp(13px,1.65cqw,16px)}\n.jd.sd-watch-pair .jd-page.jd-verdict .jd-sign{font-size:clamp(20px,3.73cqw,38px)}\n.jd.sd-watch-pair.sd-case-set:not(.jd-brief):not(.inspecting) .jd-screen{height:calc(clamp(342px,45.7cqw,462px) + clamp(51px,6.3cqw,67px))}\n.jd.sd-watch-pair .jd-awake .jd-cn{font-size:clamp(19px,3.66cqw,38px)}\n.jd.sd-watch-pair .jd-awake .sd-awake-spacer{display:inline-block;width:.41em}\n.jd.sd-watch-pair .jd-person small{font-size:clamp(9.35px,1.15cqw,12px)}\n.jd.sd-watch-pair .jd-person .sd-id-prefix,.jd.q-effect .jd-person .sd-id-prefix{font-family:JDSC,sans-serif;font-size:.93em;letter-spacing:0}\n.jd .jd-sign .sd-detective,.q-four .q-autograph .sd-detective{font-weight:900}\n.q-four .q-autograph{font-size:clamp(13px,1.99cqw,20.1px);gap:.13em}\n.q-four .q-autograph .sd-detective{font-size:.64em}\n.q-four .q-member[data-speaker]{--solo-line:var(--who)}\n.q-four .q-member.sd-has-floor{border-color:var(--who);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--who) 45%,transparent)}\n.q-four .q-member.sd-has-floor .q-person .q-mark{box-shadow:0 0 12px var(--who)}\n.q-four .q-oath .sd-case-reply .sd-case-jp{font-size:clamp(10px,1.36cqw,14px)}\n.q-four .q-oath .sd-case-reply .sd-case-zh{font-size:clamp(14px,1.95cqw,20px)}\n.jd.q-effect:not(.q-four) .jd-verdict .jd-sign{font-size:clamp(26px,4.42cqw,45px)}\n.jd.q-effect:not(.q-four) .jd-mini-head .jd-sign{font-size:clamp(23px,4.07cqw,43px)}\n@container(min-width:560px) and (max-width:715px){\n .q-four .q-autograph{font-size:2.02cqw}\n .q-four .q-autograph .sd-detective{font-size:.656em}\n}\n@container(max-width:559px){\n .jd.sd-watch-pair .jd-awake .jd-cn{font-size:clamp(18px,6.95cqw,32px)}\n .jd.sd-watch-pair .jd-page.jd-verdict .jd-sign{font-size:clamp(18px,5.83cqw,26px)}\n .jd.sd-watch-pair.sd-case-set:not(.jd-brief):not(.inspecting) .jd-screen{height:calc(clamp(445px,129cqw,614px) + 61px)}\n .jd.sd-watch-pair.sd-case-set .jd-lines{flex-basis:48.5%}\n .jd.sd-watch-pair .jd-person small{font-size:clamp(8.15px,2.55cqw,10.8px)}\n .jd.sd-watch-pair .jd-badge{padding-inline:6px 9px;gap:clamp(4px,1.74cqw,10px)}\n .jd.sd-watch-pair .jd-mark{width:clamp(19px,6.2cqw,26px)}\n .jd.sd-watch-pair .jd-badge .joint{font-size:12px}\n .jd .sd-case-reply .sd-case-jp,.q-four .q-oath .sd-case-reply .sd-case-jp{font-size:clamp(10.25px,3.08cqw,13px)}\n .jd .sd-case-reply .sd-case-zh,.q-four .q-oath .sd-case-reply .sd-case-zh{font-size:clamp(13.35px,4.12cqw,18px)}\n .jd.sd-watch-pair .jd-verdict .sd-case-reply{align-items:center;margin-top:3px;padding-inline:8px}\n .jd.sd-watch-pair .jd-verdict .sd-case-reply:before{width:4.9px;height:4.9px}\n .q-four .q-autograph{font-size:clamp(13.5px,4.94cqw,23.5px)}\n .q-four .q-autograph .sd-detective{font-size:.64em}\n .jd.q-effect:not(.q-four) .jd-verdict .jd-sign{font-size:clamp(20px,7.08cqw,33px)}\n .jd.q-effect:not(.q-four) .jd-mini-head .jd-sign{font-size:clamp(19px,6.22cqw,30px)}\n}\n@container(max-width:315px){\n .jd.sd-watch-pair .jd-badge{gap:4px;padding-inline:5px}\n .jd.sd-watch-pair .jd-person small{font-size:clamp(7.3px,2.65cqw,8.3px)}\n .jd.sd-watch-pair .jd-person b{font-size:11.25px}\n .jd.sd-watch-pair .jd-mini-head .jd-sign{font-size:5.72cqw}\n .q-four .q-autograph{font-size:4.90cqw}\n}\n\n/* Every solver line shares the same position, after the common team name. */\n.jd .sd-case-reply,.jd .q-closing .sd-case-reply{\n display:flex;position:relative;flex-direction:row;align-items:center;justify-content:flex-start;\n gap:clamp(7px,1.14cqw,13px);margin:0;padding:3px 4px 3px 10px;\n border-left:1.5px solid var(--speaker);border-radius:2px 13px 13px 2px;\n color:var(--speaker);max-width:100%;align-self:flex-start;\n background:linear-gradient(98deg,color-mix(in srgb,var(--speaker) 16%,transparent),transparent 97%)\n}\n.jd .sd-case-reply .sd-case-name{\n font:900 clamp(11px,1.45cqw,15px)/1.37 JDSC,'Microsoft YaHei',sans-serif;\n white-space:nowrap;display:inline-block;letter-spacing:.035em;color:var(--speaker);margin:0\n}\n.jd .sd-case-reply .sd-case-words{display:flex;flex-direction:column;gap:1px;align-items:flex-start;min-width:0}\n.jd.sd-watch-pair .jd-mini-list>.sd-case-reply{grid-column:1/-1;margin:0 34px 0 0;padding:4px 8px 5px 10px}\n.jd .sd-case-reply .sd-case-jp{font-size:clamp(9.4px,1.24cqw,13.5px)}\n.jd .sd-case-reply .sd-case-zh{font-size:clamp(13.4px,1.97cqw,20.5px)}\n.jd.sd-watch-pair .jd-verdict .sd-case-reply{margin-top:0;padding-inline:9px 2px}\n.jd.sd-watch-pair.sd-case-set .jd-page.jd-verdict{gap:clamp(7px,1.1cqw,13px);justify-content:space-evenly}\n.jd.sd-watch-pair .sd-mini-cue{min-width:0}\n.jd.sd-watch-pair .jd-mini-head>.sd-mini-cue{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:2px}\n.jd.sd-watch-pair .jd-mini-head>.sd-mini-cue>b{font:700 clamp(11px,1.5cqw,16px)/1.38 JDRoman,serif;color:#ffeab4}\n.jd.sd-watch-pair .jd-mini-head>.sd-mini-cue>span{font:900 clamp(16px,2.49cqw,25px)/1.33 JDSC,'Microsoft YaHei',sans-serif;color:#ffedfa}\n.jd.sd-watch-pair .jd-mini-head>.sd-mini-cue.sung>span{filter:drop-shadow(0 0 5px #eba5fc)}\n.jd.sd-watch-pair .jd-mini-head .jd-names{margin-bottom:4px}\n.jd.sd-watch-pair .jd-mini-list .sd-mini-team{grid-column:1/-1}\n.jd.sd-watch-pair .jd-mini-list .sd-mini-team b{font:700 clamp(11px,1.44cqw,14.5px)/1.4 JDRoman,Georgia,serif}\n.jd.sd-watch-pair .jd-mini-list .sd-mini-team span{font:900 clamp(18px,2.7cqw,25px)/1.42 JDSC,'Microsoft YaHei',sans-serif}\n.jd.sd-watch-pair .jd-mini-list .sd-mini-verse>.jd-sign{display:inline-flex;align-items:baseline;font:700 clamp(18px,3.2cqw,32px)/1.28 JDRoman,Georgia,serif;gap:.16em;margin-top:.35em}\n.jd.sd-watch-pair .jd-mini-list .sd-mini-verse>.jd-sign b{font:inherit}\n.jd.sd-watch-pair .jd-mini-list .sd-mini-verse>.jd-sign .sd-detective{font:900 .58em/1.25 JDSC,'Microsoft YaHei',sans-serif}\n.jd.q-four .q-id{justify-content:center;gap:clamp(12px,2.3cqw,24px)}\n.jd.q-four .q-sign{gap:clamp(8px,1.21cqw,12px);flex-direction:column;align-items:flex-start;max-width:100%;padding-bottom:3px}\n.jd.q-four .q-oath{gap:clamp(7px,1.18cqw,12px)}\n.jd.q-four .q-oath .q-alias{font-size:clamp(10px,1.30cqw,14px);line-height:1.45}\n.jd.q-four .q-oath .q-autograph{font-size:clamp(16.5px,2.76cqw,27.8px);line-height:1.35;gap:.21em}\n.jd.q-four .q-oath .q-autograph .sd-detective{font-size:.61em}\n.jd.q-four .q-closing .sd-case-reply{\n align-self:center;justify-content:center;max-width:94%;margin:8px 0 1px;padding:8px 13px 0;\n border:0;border-top:1px solid #ffeabb73;border-radius:0;background:none;gap:clamp(9px,1.8cqw,18px)\n}\n.jd.q-four .q-closing .sd-case-reply:before{top:0;left:50%;height:6px;width:6px;background:var(--speaker);box-shadow:0 0 8px var(--speaker)}\n.jd.q-four .q-closing .sd-case-name{font-size:clamp(12px,1.78cqw,18px)}\n.jd.q-four .q-closing .sd-case-jp{font-size:clamp(10.2px,1.38cqw,14.5px)}\n.jd.q-four .q-closing .sd-case-zh{font-size:clamp(14.5px,2.20cqw,23px)}\n.jd.q-four .q-closing.sd-has-floor{border-color:var(--speaker,#efd4a1)}\n.jd.q-four .q-voice{justify-content:center}\n@container(max-width:559px){\n .jd.sd-watch-pair .jd-page.jd-verdict .sd-case-reply{align-self:center;gap:7px;max-width:calc(100% - 38px);padding:3px 3px 3px 8px}\n .jd.sd-watch-pair .jd-verdict .sd-case-name{font-size:clamp(10px,3.11cqw,13px)}\n .jd.sd-watch-pair .jd-verdict .sd-case-jp{font-size:clamp(9.1px,2.78cqw,12px)}\n .jd.sd-watch-pair .jd-verdict .sd-case-zh{font-size:clamp(12px,3.89cqw,17px)}\n .jd.sd-watch-pair.sd-case-set:not(.jd-brief) .jd-screen{height:calc(clamp(451px,131cqw,628px) + 61px)}\n .jd.sd-watch-pair.sd-case-set .jd-page.jd-verdict{gap:5px}\n .jd.sd-watch-pair .jd-mini-head>.sd-mini-cue{align-items:center}\n .jd.sd-watch-pair .jd-mini-list .sd-mini-verse>.jd-sign{font-size:clamp(17px,5.43cqw,25px)}\n .jd.sd-watch-pair .jd-mini-list{gap:12px}\n .jd.sd-watch-pair .jd-mini-list .sd-case-reply{margin-right:18px}\n .jd.sd-watch-pair.jd-brief .jd-screen{padding-bottom:48px}\n .jd.q-four .q-id{min-height:clamp(90px,27.3cqw,128px);gap:12px}\n .jd.q-four .q-sign{gap:8px;padding-bottom:2px}\n .jd.q-four .q-oath .q-alias{font-size:clamp(10px,3cqw,14px)}\n .jd.q-four .q-oath .q-autograph{font-size:clamp(18px,5.4cqw,27px)}\n .jd.q-four .q-closing .sd-case-name{font-size:clamp(11px,3.25cqw,14px)}\n .jd.q-four .q-closing .sd-case-jp{font-size:clamp(9px,2.90cqw,13px)}\n .jd.q-four .q-closing .sd-case-zh{font-size:clamp(13px,4.00cqw,18px)}\n .jd.q-four .q-closing .sd-case-reply{padding-inline:3px}\n}\n@container(max-width:295px){\n .jd.sd-watch-pair .jd-page.jd-verdict .sd-case-reply{margin-right:19px;gap:5px}\n .jd.sd-watch-pair .jd-page.jd-verdict .sd-case-name{font-size:9.7px}\n .jd.sd-watch-pair .jd-page.jd-verdict .sd-case-zh{font-size:clamp(10.7px,4.10cqw,12px)}\n .jd.sd-watch-pair .jd-page.jd-verdict .sd-case-jp{font-size:8.5px}\n .jd.sd-watch-pair .jd-sign .sd-detective{font-size:.55em}\n .jd.q-four .q-closing .sd-case-reply{gap:5px;padding-inline:1px}\n .jd.q-four .q-closing .sd-case-jp{font-size:8.7px}\n}\n\n/* A fine-line crest occupies the reserved lyric space until the member's turn. */\n.jd.q-four .q-oath{position:relative}\n.jd.q-four .q-oath.sd-awaiting:after,.jd.q-four .q-oath.sd-awaiting:before{content:\"\";position:absolute;pointer-events:none;inset:10% 0 0}\n.jd.q-four .q-oath.sd-awaiting:before{\n background:linear-gradient(90deg,transparent,var(--who) 21%,transparent 41%,transparent 59%,var(--who) 79%,transparent) center/99% 1px no-repeat,\n radial-gradient(ellipse at center,color-mix(in srgb,var(--who) 22%,transparent),transparent 64%);opacity:.65\n}\n.jd.q-four .q-oath.sd-awaiting:after{\n background:var(--who);opacity:.53;\n -webkit-mask:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 85'%3E%3Cg stroke='white' stroke-width='1.2' fill='none'%3E%3Cpath d='M23 43H70L77 36L84 43L77 50L70 43M277 43H230L223 36L216 43L223 50L230 43M84 43Q97 43 108 33Q120 23 125 32Q129 40 121 39M216 43Q203 43 192 33Q180 23 175 32Q171 40 179 39'/%3E%3Ccircle cx='147' cy='39' r='23'/%3E%3Ccircle cx='147' cy='39' r='19.5'/%3E%3Cpath d='M161 57L173 72Q177 74 179 70L164 54Z'/%3E%3C/g%3E%3Cpath fill='white' d='M147 23Q149 36 161 39Q149 41 147 55Q145 41 133 39Q145 36 147 23ZM104 40L106 46L112 48L106 50L104 56L102 50L96 48L102 46ZM196 40L198 46L204 48L198 50L196 56L194 50L188 48L194 46ZM59 39L63 43L59 47L55 43ZM241 39L245 43L241 47L237 43Z'/%3E%3C/svg%3E\") center/92% 85% no-repeat\n}\n\n/* A single uninterrupted leaf for wake / spell / release. */\n#hcpcfx-out .q-effect .jd-page.sd-one-call{\n display:grid;align-content:space-evenly;justify-items:start;grid-template-columns:minmax(0,1fr);\n grid-template-rows:auto auto auto;gap:clamp(4px,.7cqw,9px);width:100%\n}\n#hcpcfx-out .q-effect .jd-page.sd-one-call[hidden]{display:none!important}\n#hcpcfx-out .q-effect .sd-one-call .stanza{\n gap:clamp(1px,.29cqw,3.25px);align-items:flex-start;position:relative;\n}\n#hcpcfx-out .q-effect .sd-one-call .stanza .jd-cn{font-size:clamp(21px,3.61cqw,37px)}\n#hcpcfx-out .q-effect .sd-one-call .q-wide .jd-cn{font-size:clamp(19px,3.07cqw,31px)}\n#hcpcfx-out .q-effect .sd-one-call .jd-eyebrow{font-size:clamp(11.8px,1.58cqw,16px);line-height:1.24}\n#hcpcfx-out .q-effect .sd-one-call .q-finish .jd-cn{--foil1:#fff6b8;--foil2:#fffdeb;--foil3:var(--tint)}\n#hcpcfx-out .q-effect .sd-one-call .stanza+.stanza:before{\n content:\"\";position:absolute;top:calc(-1 * clamp(3px,.88cqw,9px));width:clamp(65px,16cqw,166px);height:1px;\n background:linear-gradient(90deg,#fff3bf98,var(--tint),transparent);opacity:.61\n}\n@container(max-width:559px){\n #hcpcfx-out .q-effect .jd-page.sd-one-call{justify-items:center;align-content:space-evenly;gap:4px}\n #hcpcfx-out .q-effect .sd-one-call .stanza{align-items:center;gap:1px}\n #hcpcfx-out .q-effect .sd-one-call .stanza .jd-cn{font-size:clamp(17.5px,5.95cqw,27px);line-height:1.18}\n #hcpcfx-out .q-effect .sd-one-call .stanza.q-wide .jd-cn{font-size:clamp(17px,5.53cqw,25px)}\n #hcpcfx-out .q-effect .sd-one-call .jd-eyebrow{font-size:clamp(10.7px,3.16cqw,14px)}\n #hcpcfx-out .q-effect .sd-one-call .stanza+.stanza:before{\n   top:calc(-1 * clamp(3px,1.02cqw,6px));width:39cqw;background:linear-gradient(90deg,transparent,#ffe5ac,transparent)\n }\n}\n\n.q-effect .jd-verdict .jd-team .jd-cn.singing .jd-letter:before{background-image:linear-gradient(168deg,var(--tint),var(--dye) 42%,var(--night) 61%,var(--dye) 84%,var(--tint))}\n\n/* The first frame has the exact static ink. The second layer stays fixed\n   while the moving stripe gains opacity. Only this short pass has two fills. */\n@property --sd-ink-progress{syntax:\"<percentage>\";inherits:true;initial-value:100%}\n@keyframes sdResolveInk{\n 0%{--sd-ink-progress:0%}\n 5%{--sd-ink-progress:.72%}\n 10%{--sd-ink-progress:2.8%}\n 15%{--sd-ink-progress:6.08%}\n 20%{--sd-ink-progress:10.4%}\n 25%{--sd-ink-progress:15.62%}\n 30%{--sd-ink-progress:21.6%}\n 35%{--sd-ink-progress:28.17%}\n 40%{--sd-ink-progress:35.2%}\n 45%{--sd-ink-progress:42.53%}\n 50%{--sd-ink-progress:50%}\n 55%{--sd-ink-progress:57.47%}\n 60%{--sd-ink-progress:64.8%}\n 65%{--sd-ink-progress:71.83%}\n 70%{--sd-ink-progress:78.4%}\n 75%{--sd-ink-progress:84.38%}\n 80%{--sd-ink-progress:89.6%}\n 85%{--sd-ink-progress:93.92%}\n 90%{--sd-ink-progress:97.2%}\n 95%{--sd-ink-progress:99.28%}\n 100%{--sd-ink-progress:100%}\n}\n#hcpcfx-out .pcx.sd-joining>.jd-screen,#hcpcfx-out .pcx.sd-joining>.frame{\n animation:sdResolveInk 1.04s linear both\n}\n#hcpcfx-out .pcx.sd-joining [data-sd-fill=\"ink\"],\n#hcpcfx-out .pcx.sd-joining [data-sd-fill=\"relief\"]::after{\n --sd-fraction:clamp(0%,calc((var(--sd-ink-progress,100%) - var(--sd-lag,0%)) * 1.24),100%);\n background-image:var(--sd-wet-ink),var(--sd-dry-ink)!important;\n background-size:var(--period,var(--sd-band,176px)) 100%,100% 100%!important;\n background-repeat:repeat-x,no-repeat!important;\n -webkit-background-clip:text,text!important;background-clip:text,text!important;\n transition:text-shadow .94s cubic-bezier(.36,.03,.32,1),filter .82s cubic-bezier(.36,.03,.32,1)\n}\n#hcpcfx-out .pcx.sd-joining [data-sd-fill=\"relief\"]::before{\n transition:color .86s ease,-webkit-text-stroke-color .86s ease\n}\n#hcpcfx-out .pcx.sd-joining:is(.sd-arcana) .sd-phrase,\n#hcpcfx-out .pcx.sd-joining:is(.sd-arcana) .signature,\n#hcpcfx-out .pcx.sd-joining:is(.sd-arcana) .sigline{\n transition:filter .8s ease,opacity .76s ease,transform .45s ease\n}\n@keyframes sdReplayIn{\n from{opacity:0;transform:translateY(2px) scale(.94)}\n to{opacity:var(--sd-button-level,.77);transform:none}\n}\n#hcpcfx-out .sd-arcana .sd-replay{--sd-button-level:.72}\n#hcpcfx-out .sd-joining .jd-replay:not([hidden]),#hcpcfx-out .sd-joining .sd-replay:not([hidden]){\n animation:sdReplayIn .58s cubic-bezier(.22,.61,.36,1) .15s backwards\n}\n#hcpcfx-out .pcx.sd-joining:is(.still,.away,.sd-offscreen,.sd-paused,.sd-frozen) :is(.jd-screen,.frame,.sd-replay,.jd-replay),\nhtml.pc-paused #hcpcfx-out .pcx.sd-joining :is(.jd-screen,.frame,.sd-replay,.jd-replay){animation-play-state:paused!important}\n@media(prefers-reduced-motion:reduce){\n #hcpcfx-out .pcx.sd-joining :is(.jd-screen,.frame,.sd-replay,.jd-replay){animation-duration:1ms!important;animation-delay:0s!important}\n #hcpcfx-out .pcx.sd-joining *{transition:none!important}\n}\n\n/* Keep the field and title on distinct planes. In the end pose, rotate the\n   cached whole device around its centre, never its hands or its inset stone. */\n#hcpcfx-out .pcx canvas.sd-rest-sky{\n position:absolute;display:block;inset:0;width:100%;height:100%;z-index:-1;\n pointer-events:none;contain:strict\n}\n#hcpcfx-out .sd-arcana canvas.sd-rest-sky{z-index:-2}\n#hcpcfx-out .sd-arcana.compact canvas.sd-rest-sky{mask-image:linear-gradient(180deg,black 34%,#0009 68%,transparent 89%)}\n@keyframes sdPropPoise{\n 0%,100%{transform:translate3d(0,0,0) rotate(0deg)}\n 25%{transform:translate3d(var(--sd-dx),calc(-1 * var(--sd-dy)),0) rotate(var(--sd-turn))}\n 50%{transform:translate3d(0,calc(-.26 * var(--sd-dy)),0) rotate(.04deg)}\n 75%{transform:translate3d(calc(-1 * var(--sd-dx)),calc(.67 * var(--sd-dy)),0) rotate(calc(-.87 * var(--sd-turn)))}\n}\n@keyframes sdStaffPoise{\n 0%,100%{transform:translate3d(0,0,0) rotate(0deg)}\n 32%{transform:translate3d(1.2px,2px,0) rotate(.66deg)}\n 68%{transform:translate3d(-1px,4.8px,0) rotate(-.6deg)}\n}\n@keyframes sdPearlLight{\n 0%,51%,95%,100%{opacity:0;transform:scale(.5) rotate(-12deg)}\n 67%{opacity:.24;transform:scale(.83) rotate(-3deg)}\n 74%{opacity:.88;transform:scale(1.2) rotate(8deg)}\n 79%{opacity:.48;transform:scale(.92) rotate(12deg)}\n}\n#hcpcfx-out .pcx.sd-float :is(canvas.jd-watch,canvas.sd-optics,canvas.q-relic){\n --sd-dx:1.6px;--sd-dy:3.7px;--sd-turn:.62deg;--sd-beat:6.9s;--sd-hesitate:1.07s;\n transform-origin:74% 47%;\n animation:sdPropPoise var(--sd-beat) ease-in-out var(--sd-hesitate) infinite both\n}\n#hcpcfx-out .sd-float.sd-watch-pair canvas.jd-watch{--sd-beat:6.8s;--sd-turn:.56deg;--sd-dy:3.3px}\n#hcpcfx-out .sd-float.q-arcana canvas.jd-watch,#hcpcfx-out .sd-float.sd-arcana canvas.sd-optics{\n transform-origin:75% 61%;animation-name:sdStaffPoise;--sd-beat:7.3s\n}\n#hcpcfx-out .sd-float.q-eclair canvas.jd-watch{--sd-turn:.92deg;--sd-dy:4.15px;--sd-beat:6.3s}\n#hcpcfx-out .sd-float.q-four .q-banner canvas.jd-watch{\n --sd-dy:2.3px;--sd-dx:.93px;--sd-turn:.19deg;--sd-beat:6.5s;transform-origin:50% 50%\n}\n#hcpcfx-out .sd-float.q-four .q-stage-box canvas.q-relic{--sd-dy:3.4px;--sd-dx:1.3px;--sd-turn:1.16deg;--sd-beat:5.9s;transform-origin:50% 51%}\n#hcpcfx-out .sd-float .member-mystique .q-stage-box canvas.q-relic{--sd-turn:-1.12deg;--sd-beat:6.45s;--sd-hesitate:1.18s}\n#hcpcfx-out .sd-float .member-arcana .q-stage-box canvas.q-relic{--sd-turn:.96deg;--sd-beat:7.1s;--sd-hesitate:1.38s}\n#hcpcfx-out .sd-float .member-eclair .q-stage-box canvas.q-relic{--sd-turn:-.96deg;--sd-beat:6.2s;--sd-hesitate:1.62s}\n.sd-float .q-stage-box .sd-rim-stone{\n position:absolute;width:clamp(9px,1.7cqw,17px);aspect-ratio:1;pointer-events:none;\n left:27%;top:29%;z-index:3;background:radial-gradient(circle,#fff 0 9%,#fff6c4 19%,var(--who,#fff7ca) 72%);\n clip-path:polygon(50% 0,56% 41%,92% 50%,56% 58%,50% 100%,44% 58%,8% 50%,44% 42%);\n opacity:0;animation:sdPearlLight 4.9s ease-in-out 1s infinite\n}\n.sd-float .member-mystique .sd-rim-stone{left:65%;top:37%;animation-delay:1.9s}\n.sd-float .member-arcana .sd-rim-stone{left:54%;top:25%;animation-delay:1.36s}\n.sd-float .member-eclair .sd-rim-stone{left:38%;top:37%;animation-delay:2.46s}\n#hcpcfx-out .pcx .sd-rim-stone{pointer-events:none}\n#hcpcfx-out .pcx:not(.sd-float) .sd-rim-stone{display:none}\n#hcpcfx-out .pcx:is(.still,.away,.sd-paused,.sd-offscreen,.sd-frozen,.inspecting) :is(.q-relic,.sd-rim-stone,.jd-watch,.sd-optics),\n#hcpcfx-out .pcx.sd-beyond:not(.q-four) :is(.jd-watch,.sd-optics),\n#hcpcfx-out .pcx .sd-sleep :is(.jd-watch,.q-relic,.sd-rim-stone),\n#hcpcfx-out .pcx .sd-sleep .foil,\n#hcpcfx-out .pcx.sd-beyond:not(.q-four) :is(.jd-screen,.frame) *,\n#hcpcfx-out .pcx.sd-beyond:not(.q-four) :is(.jd-screen,.frame) *:after,\n#hcpcfx-out .pcx.sd-frozen :is(.jd-screen,.frame) *,\n#hcpcfx-out .pcx.sd-frozen :is(.jd-screen,.frame) *:after,\nhtml.pc-paused #hcpcfx-out .sd-float :is(.jd-watch,.sd-optics,.sd-rim-stone,.q-relic){\n animation-play-state:paused!important\n}\n@container(max-width:559px){\n #hcpcfx-out .pcx.sd-float canvas.jd-watch{transform-origin:50% 32%;--sd-dy:2.8px;--sd-dx:1.1px}\n #hcpcfx-out .sd-float.sd-arcana canvas.sd-optics{transform-origin:70% 43%}\n #hcpcfx-out .sd-float.q-four .q-banner canvas.jd-watch{--sd-dy:1.7px;--sd-turn:.23deg}\n}\n@media(prefers-reduced-motion:reduce){\n #hcpcfx-out .pcx.sd-float :is(.jd-watch,.sd-optics,.q-relic,.sd-rim-stone){animation:none!important}\n #hcpcfx-out .pcx .sd-rest-sky{display:none}\n}\n\n/* The four rows share the banner's quiet rhythm, with the marked dial\n   behind each object moving independently of the watch pointer. */\n@keyframes sdCaseBackdrop{\n 0%,100%{transform:translate3d(0,0,0);opacity:var(--sd-haze,.27)}\n 34%{transform:translate3d(2px,-5px,0);opacity:.48}\n 72%{transform:translate3d(-2px,-2px,0);opacity:.19}\n}\n@keyframes sdFineOrbit{from{transform:rotate(0deg)}to{transform:rotate(30deg)}}\n#hcpcfx-out .q-four.sd-float .q-stage-box:before{animation:sdFineOrbit 9.4s linear infinite;transform-origin:50% 50%}\n#hcpcfx-out .q-four.sd-float :is(.member-mystique,.member-eclair) .q-stage-box:before{animation-direction:reverse;animation-duration:10.8s}\n#hcpcfx-out .q-four.sd-float .q-closing:before{\n --sd-haze:.36;animation:sdCaseBackdrop 7.4s ease-in-out infinite\n}\n#hcpcfx-out .q-four.sd-float:not(.eco):not(.jd-brief) .q-member:after{animation:sdCaseBackdrop 8.8s ease-in-out infinite}\n#hcpcfx-out .q-four.sd-float:not(.eco):not(.jd-brief) .q-member:nth-child(even):after{animation-duration:7.3s;animation-direction:reverse}\n#hcpcfx-out .q-four.sd-float :is(.sd-sleep,.sd-sleep .q-stage-box):before,\n#hcpcfx-out .q-four.sd-float .sd-sleep:after,\n#hcpcfx-out .q-four.sd-float:is(.sd-frozen,.away,.still) :is(.q-closing,.q-stage-box):before,\n#hcpcfx-out .q-four.sd-float:is(.sd-frozen,.away,.still) .q-member:after,\nhtml.pc-paused #hcpcfx-out .q-four.sd-float :is(.q-closing,.q-stage-box):before,\nhtml.pc-paused #hcpcfx-out .q-four.sd-float .q-member:after{animation-play-state:paused!important}\n@media(prefers-reduced-motion:reduce){\n #hcpcfx-out .q-four.sd-float :is(.q-stage-box,.q-closing):before,#hcpcfx-out .q-four.sd-float .q-member:after{animation:none!important}\n}\n";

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

// One system of colours and cut surfaces for the lily bottle, the flower rod, and their pendants.
function atelier(){
 const {sin,cos,PI}=Math,T=PI*2,round=n=>+n.toFixed(3);
 const g=(t,s)=>'<g transform="'+t+'">'+s+'</g>',at=(x,y,s)=>g('translate('+round(x)+' '+round(y)+')',s),rotate=(a,s)=>g('rotate('+round(a)+')',s),sz=(x,y,s)=>g('scale('+x+' '+y+')',s);
 const p=(d,f,l='none',w=1,alpha=1)=>'<path d="'+d+'" fill="'+f+'" stroke="'+l+'" stroke-width="'+w+'" opacity="'+alpha+'"/>';
 const ln=(d,c,w=1,a=1)=>p(d,'none',c,w,a);
 const oval=(x,y,a,b,c,s='none',w=1,op=1)=>'<ellipse cx="'+round(x)+'" cy="'+round(y)+'" rx="'+a+'" ry="'+b+'" fill="'+c+'" stroke="'+s+'" stroke-width="'+w+'" opacity="'+op+'"/>';
 const dot=(x,y,r,c,s='none',w=1,op=1)=>oval(x,y,r,r,c,s,w,op);
 const both=fn=>fn(1)+sz(-1,1,fn(-1));
 const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 const group=(n,fn,o=0)=>seq(n,i=>rotate(o+i*360/n,fn(i)));
 const grad=(id,colors,vec='x1=".14" y1="0" x2=".76" y2="1"',kind='linearGradient')=>'<'+kind+' id="'+id+'" '+vec+'>'+colors.map((v,i)=>'<stop offset="'+round(i/(colors.length-1))+'" stop-color="'+v+'"/>').join('')+'</'+kind+'>';
 const hor=(id,c)=>grad(id,c,'x1="0" y1=".5" x2="1" y2=".5"'),ver=(id,c)=>grad(id,c,'x1=".5" y1="0" x2=".5" y2="1"'),rad=(id,c,x=.3,y=.24,r=.83)=>grad(id,c,'cx="'+x+'" cy="'+y+'" r="'+r+'"','radialGradient');
 const url=id=>'url(#'+id+')',G=url('gold'),H=url('goldV'),F=url('foil'),L=url('porcelain'),A=url('aqua'),B=url('azure'),P=url('pink'),M=url('milk'),R=url('ruby'),C=url('crystal');
 const w='#fff',iv='#fff6ce',dark='#82502c',sand='#dfb569',ice='#99f5ff',nile='#1472a0',plum='#98566f',navy='#17366b';
 const defs=grad('gold',['#9e5b1d','#f7cb63','#fff5ba','#edb24c','#ffe594','#c78c2f','#ffe896','#fff3bf','#a76521'])+
 hor('foil',['#8c4b20','#efbc55','#ffed9b','#fffcdb','#d99938','#ffd777','#fff0b4','#cc8734','#9d5919'])+
 ver('goldV',['#aa6a2b','#ffe994','#fffcd3','#f1be56','#c07b31','#fff4ba'])+
 rad('pearl',['#fff','#fffce6','#ffe08b','#ca8435','#995a21','#ffeb99'])+
 rad('porcelain',['#fff','#fffdf6','#fdf7fa','#e0edff','#e6d4ed','#ccaccb','#fff0ea'],.33,.21,.94)+
 grad('milk',['#fefaff','#e7f8ff','#fff8fc','#f6d8ed','#fef3fb','#c6c5ed','#f9f7fb'])+
 grad('crystal',['#fffcff','#dbfbff','#fff','#bdedff','#84c9e1','#ebfffc','#fdfff9'])+
 hor('pink',['#bb729d','#ffc6de','#fff4f5','#fffbf6','#ffdbee','#f8bbd3','#d28db3','#fff2f5'])+
 rad('ruby',['#ffdae9','#ff6caa','#ff277f','#d50961','#970849','#ff8fb0'])+
 grad('berry',['#9c0d54','#ed1268','#ff75a5','#ff2681','#c90e59','#fe6c9e'])+
 rad('aqua',['#fbffff','#bdfcff','#58f3fb','#35cee8','#1295ce','#066e9c','#76ffff'],.36,.32,.88)+
 hor('crystalRim',['#1f83a3','#3adbf6','#99f6fe','#39d9e5','#0084bf','#93fffd'])+
 rad('azure',['#93e9ff','#22bef7','#0d96e4','#0b63bc','#064989','#21aee9'],.32,.22,.9)+
 grad('sapphire',['#adddff','#3097f3','#0e66bc','#00b9f1','#9befff','#1783c5'])+
 grad('water',['#88f5ff','#30cbe9','#b6ffff','#41e4ef','#7be8fd','#1597be','#1db9db','#c0ffff'])+
 hor('nozzle',['#196592','#a1fbff','#34dcec','#dcffff','#72f0f5','#0c88b6'])+
 rad('drop',['#fff','#aafffd','#26e8ff','#289ee4','#00598a','#99fcff'])+
 rad('lemon',['#ffffd9','#fff662','#fdd037','#ed8d21','#ffeb90'])+
 grad('pinkleaf',['#fff1ef','#ffa3c0','#f7649b','#ffb3cb','#ffedf2'])+
 rad('petal',['#fffefc','#fff9f9','#fff6f4','#ffedfa','#f6dae8','#e6c8e3','#fee6f3'],.3,.27,.85)+
 grad('tulip',['#fff9ee','#fffcfe','#fff','#feebf8','#ffdaee','#edcbde','#e8e2fc'])+
 hor('stem',['#a36187','#efadcc','#ffe5ee','#fff8f4','#fff0f8','#f7bcd7','#e7a3bf','#ffd5e8','#c27e9f'])+
 grad('core',['#fff','#f5ffdc','#fff8c7','#ffee9f','#ebfefe','#badbff','#fff4fa'])+
 rad('aurora',['#fff','#f9ffff','#baeafa','#f1ecff','#ffabd1','#eca6ce'],.3,.29,.92)+
 grad('lilac',['#441d6b','#9c45e8','#ffdfff','#b7a6ff','#8651ad'])+
 grad('card',['#fffef0','#fff9fc','#feeef6','#fcfcff','#fff8f9']);
 const star=(x,y,r,c=w)=>at(x,y,sz(r,r,p('M0 -1.15Q.1 -.08 .82 0Q.1 .09 0 1.15Q-.11 .09 -.82 0Q-.09 -.12 0 -1.15Z',c)));
 const geometry=(n,r,phase=0)=>'M'+Array.from({length:n},(_,j)=>[round(r*sin(phase+j*T/n)),round(-r*cos(phase+j*T/n))].join(' ')).join('L')+'Z';
 const pebble=(x,y,r)=>dot(x,y,r,url('pearl'),dark,r*.09)+dot(x-r*.31,y-r*.43,r*.23,w,'none',1,.84);
 const jewel=(x,y,r,k='drop',n=8)=>at(x,y,sz(r,r,p(geometry(n,1),url(k),'#94678b',.038)+group(n,i=>p('M0 -1L.707 -.707L.42 -.43L0 -.58Z',i%2?w:navy,'none',1,i%2?.52:.17))+p(geometry(n,.61,PI/n),url(k),w,.026,.76)+p('M-.79 -.33L-.09 -.94L.15 -.53L-.45 -.24Z',w,'none',1,.79)+star(-.44,-.42,.22)));
 const diamond=(x,y,a,b,fill)=>at(x,y,sz(a,b,p('M0 -1L1 0L0 1L-1 0Z',fill,dark,.09)+p('M0 -1L1 0L.3 -.14L-.05 .4L-.65 -.17Z',w,'none',1,.47)+p('M.3 -.14L1 0L0 1Z','#9f2743','none',1,.35)));
 const heart='M0 13C-7 6 -19 .2 -14 -9Q-9 -16 0 -8Q11 -17 15 -7C18 2 5 11 0 13Z';
 const jewelHeart=(x,y,r,fill)=>at(x,y,sz(r/16,r/16,p(heart,fill,'#ba8290',1.9)+p('M-14 -6Q-9 -16 0 -8Q6 -14 11 -11L9 -6L0 8L-7 -4Z','#fff','none',1,.4)+p('M-7 -5L0 -7L7 -4L0 8Z',fill)+ln('M-13 -4Q-11 -13 -5 -10',w,1.9)+star(-8,-7,2.3)));
 function make(body,x,y,W,h,extra=''){
    return {x,y,w:W,h,source:'<svg xmlns="http://www.w3.org/2000/svg" width="'+Math.ceil(W*2.7)+'" height="'+Math.ceil(h*2.7)+'" viewBox="'+[x,y,W,h].join(' ')+'" stroke-linejoin="round" stroke-linecap="round"><defs>'+defs+extra+'</defs>'+body+'</svg>'}
 }
 function crown(x,y,s){
   const shape='M-45 -19Q-29 -1 -11 -6L0 -18L11 -6Q29 0 45 -19L36 13Q0 24 -36 13Z';
   return at(x,y,sz(s,s,both(()=>ln('M41 -15C78 -19 65 12 33 15',dark,9)+ln('M41 -15C78 -19 65 12 33 15',G,7)+ln('M46 -17Q71 -15 52 4',iv,1.9))+
     p(shape,F,dark,1.5)+ln('M-44 -18Q-28 -1 -10 -6L0 -18L10 -6Q30 -2 45 -18',G,4.5)+ln('M-44 -20Q-31 -5 -20 -6M14 -8Q33 -4 45 -20',iv,1.7)+
     both(()=>pebble(43,-17,5)+pebble(17,-6,5.6))+pebble(0,-22,7.4)+
     p(heart,G,dark,1.63)+sz(.68,.68,p(heart,url('pearl'),iv,1.1))+
     oval(0,15,37,5.2,H,dark,1.4)+ln('M-32 14Q-5 10 31 14',iv,1.4)))
 }
 function bow(y,f,tone,outline){
   let half='M0 0C16 -23 66 -45 76 -30Q82 -19 74 -1C79 29 70 39 55 34Q30 28 0 9Z';
   return at(0,y,sz(f,f,both(()=>p(half,tone,outline,1.8)+p('M7 4Q43 -16 56 -2Q48 7 6 9Z',outline,'none',1,.35)+ln('M28 -16Q66 -37 72 -23M29 20Q53 33 65 29',w,2,.49)+oval(56,-21,8,2.3,w,'none',1,.39)+ln('M14 6Q43 -6 52 -2',w,1.7,.6))+oval(0,5,21,20,tone,outline,1.8)))
 }
 function lilyBlade(){
    return p('M0 8C-23 -3 -29 -26 -19 -51Q-13 -66 -7 -79Q0 -94 10 -82Q29 -64 23 -32Q18 -7 0 8Z',L,'#adacde',1.3)+
     p('M0 6C-20 -13 -19 -36 -9 -51Q-5 -58 0 -62Q14 -57 13 -35Q12 -15 0 6Z',url('pinkleaf'),'#ffc2d2',1)+
     ln('M-20 -34Q-21 -57 0 -80L16 -65L5 -45M-12 -59L-3 -51L8 -76M-2 -75L-13 -56L-20 -51',w,1.1,.88)+ln('M-1 3Q-11 -37 0 -60M-13 -34Q-16 -18 -4 -6','#e788aa',1.1,.73)+ln('M4 -9Q20 -31 17 -53',w,2,.67)
 }
 function wing(){
    return p('M0 0C-26 -63 -9 -83 60 -98Q83 -98 77 -71Q76 -42 56 -29C80 -11 72 14 53 16C40 26 28 22 0 0Z',url('water'),nile,1.5)+
      ln('M1 -2Q10 -75 68 -91Q18 -75 12 -18M7 -19Q43 -35 72 -77M9 -11Q53 -37 51 -11Q50 3 33 -1M8 -6Q33 13 58 10',navy,2.1,.7)+
      p('M0 0Q19 -53 47 -61Q29 -29 43 -25Q29 -13 0 0Z','#e1fbff','#2a81a7',1.1,.58)+
      seq(6,i=>dot(62-i*4,-82+i*9,2.7,'#fffce2',nile,.75))
 }
 function orb(x,y,scale,color){
   return at(x,y,sz(scale,scale,jewel(0,0,16,color)+star(5,-7,4.1)))
 }
 const kit={};
 kit.dancer=make(both(()=>wing())+oval(0,-19,4.7,30,G,dark,1.4)+both(()=>ln('M0 -37Q2 -64 20 -65',G,1.7)),-84,-104,168,137);
 kit.lily=make(group(6,i=>sz(i%2?.83:.91,i%2?.83:.98,lilyBlade()))+group(6,()=>ln('M0 3L1 -27',G,2.6)+pebble(1,-26,4.7))+pebble(0,0,6.4),-92,-92,184,184);
 // Bottle coordinates pivot around the floral dial. Gold scrolls trace the butterfly silhouette.
const perfume='M0 -92C41 -117 127 -137 147 -122Q161 -108 140 -56Q150 -17 111 14Q139 38 123 75Q132 128 105 126Q64 126 44 105L-44 105Q-83 137 -112 123Q-130 117 -123 72Q-137 38 -110 14Q-151 -20 -139 -56Q-159 -104 -148 -122Q-118 -139 -45 -105Z';
const frame='M0 -72C31 -88 98 -114 123 -95Q144 -77 119 -31Q119 2 94 14Q109 36 104 65L102 94Q97 109 74 101L36 91Q0 86 -34 91L-71 101Q-106 111 -103 87L-104 63Q-112 29 -94 13Q-124 -4 -119 -29Q-143 -79 -122 -95C-100 -117 -33 -89 0 -72Z';
const well='M0 -36Q90 -96 105 -74Q118 -53 77 7Q97 34 84 79Q71 84 0 51Q-70 85 -85 76Q-98 33 -77 7Q-119 -51 -105 -74Q-87 -96 0 -36Z';
let base=at(98,-136,ln('M-21 8C-16 -31 17 -16 10 3Q4 17 -15 18',nile,15,.75)+ln('M-21 8C-16 -31 17 -16 10 3Q4 17 -15 18',A,11)+ln('M-16 -6Q1 -21 8 -6',w,2.6,.85));
base+=p('M-51 97L-63 124L-56 136H56L63 124L51 97Z',url('crystalRim'),nile,1.9)+p('M-62 125L-41 115L-14 133L0 112L21 129L44 117L59 125L51 134H-54Z',C,'#4bcfde',1.1,.62);
base+=p(perfume,url('water'),'#197ba0',2.3)+p(perfume,'none','#c6ffff',1.2,.88);
const aquaEdges='M-140 -117L-118 -101L-92 -117L-69 -99L-29 -106L0 -92L44 -106L79 -102L96 -119L123 -104L144 -120L137 -77L145 -58L129 -21L112 13L121 37L122 70L107 108L90 121L49 107L22 113L0 106L-30 113L-51 107L-81 120L-117 112L-116 80L-129 49L-112 14L-138 -26L-137 -66Z';
base+=p(aquaEdges,'#25a7bf','#1589a7',1.3,.48);
base+=both(()=>p('M0 -91L43 -104L73 -101L108 -120L145 -121L118 -96L129 -66L137 -80L127 -28L112 14L123 37L91 85L119 79L100 119L73 109L49 105L31 110L12 96L24 85L107 70L108 30L90 6L113 -25L115 -80L53 -69Z',url('water'),'#97fdff',1.15,.8)+
 p('M95 -116L143 -120L119 -100L114 -88ZM120 -22L134 -55L131 -30L115 1ZM51 106L96 100L107 116L90 117L75 109Z',w,'none',1,.62)+
 ln('M13 -95L47 -76L70 -100L81 -75L111 -122L124 -91L144 -118L129 -25L117 -49L112 13L104 22L125 64L108 99L101 82L92 119L69 98L52 109L18 91','#136c95',.88,.6)+
 ln('M46 -106L99 -124L140 -123L131 -77M136 -47L111 14L120 47M110 92L104 116L80 116','#eeffff',1.4,.9));
base+=p(frame,G,dark,1.9)+p(frame,'none','#ffe79a',.84)+p(well,url('crystal'),dark,3.1)+p(well,'none','#fff5cd',1.7);
base+=both(()=>p('M0 -31Q83 -92 101 -70Q109 -46 72 10Q85 40 80 67L63 65L67 42Z','#c1f7ff','none',1,.85)+p('M12 -19Q63 -74 98 -65L70 -19L82 -52L31 -25L57 -9Z',w,'none',1,.92)+
 p('M82 71Q37 68 21 48L68 57L72 37Z','#61c7df','none',1,.57));
const curlicue='M22 -67C34 -96 46 -69 32 -72Q25 -76 42 -82C64 -88 83 -105 91 -89C94 -80 78 -82 81 -89M102 -73Q125 -74 110 -51C92 -24 124 -27 107 -11Q95 2 87 7Q110 28 98 44C95 55 81 41 91 38Q103 36 100 51L98 77M17 77Q18 92 31 83Q39 71 47 82Q58 94 64 86Q71 79 63 77Q55 74 56 84';
base+=both(()=>ln(curlicue,'#a46426',3.6,.85)+ln(curlicue,'#ffe79b',1.6)+pebble(101,-85,7.5)+pebble(94,20,4)+pebble(12,-63,8)+
 at(87,87,rotate(45,sz(.59,.59,p(heart,url('pearl'),dark,2.5))))+
 ln('M11 -61Q36 -88 74 -91M111 -63Q105 -26 80 9Q102 40 89 75M36 74L75 87',iv,1.75,.94)+
 diamond(49,-90,3.5,4.5,F)+diamond(84,69,4.3,4.5,F));
base+=p('M-43 101Q-17 96 0 102Q12 94 43 100L60 118H-60Z',url('water'),'#19779d',1.3);
base+=both(()=>ln('M4 105L18 117L27 104L43 114L47 110','#bbffff',1.6)+star(121,-84,6.8)+star(109,88,3.6));
kit.bottle=make(base,-161,-164,322,306);
let backGlass=p(perfume,url('water'),'#1485aa',2.1)+p(aquaEdges,'#d0f8ff','#127c99',2.1,.5)+p(frame,'none',ice,3.5)+p(well,'none',nile,1.3)+
 both(()=>ln('M8 -47Q147 -141 92 -42L68 7Q95 91 52 69L0 42M5 -43Q2 -65 24 -72',w,2.1,.72)+p('M21 -16L94 -70L54 -2L67 49L19 29Z',C,'none',1,.49));
backGlass+=p('M-56 103L-63 125L-57 136H57L63 125L56 103Z',url('crystalRim'),nile,1.7);
kit.bottleBack=make(backGlass,-160,-148,320,291);
let band=p('M-38 -137Q-44 -156 -42 -164L-27 -177H27L42 -164L38 -135Z',url('nozzle'),nile,1.7)+oval(0,-147,48,18,A,nile,1.3)+
 p('M-17 -149L-15 -197Q0 -201 15 -197L17 -149Z',url('nozzle'),'#578ba2',1.4)+oval(0,-196,15,4,C,nile,1.4)+dot(0,-183,6.2,A,nile,1.2)+dot(0,-183,3,'#164979')+
 both(()=>p('M7 -149Q41 -168 66 -166C79 -165 74 -136 66 -129Q72 -109 56 -100Q49 -83 30 -93L9 -110Z',B,'#1a5f9e',2)+
 ln('M22 -150Q62 -171 68 -155M36 -105Q52 -101 57 -114','#c6f9ff',2,.79)+
 seq(3,i=>at(69-5*i,-152+17*i,oval(0,0,6.1,7.5,B,'#14578b',1.15)+dot(-1.3,-2.4,1.5,w)))+
 p('M11 -132Q47 -143 58 -154C48 -139 45 -131 20 -124Q42 -122 52 -111Q36 -111 21 -113Z',url('sapphire'),'none',1,.75));
band+=oval(0,-124,29,33,A,nile,1.5)+jewelHeart(0,-132,17,'url(#core)')+
 ln('M-12 -169H12',ice,3.8,.78);
kit.spray=make(band,-81,-205,162,126);
let cap=pathCap();
function pathCap(){
 let cap=p('M-44 -188Q-40 -237 -11 -238H11Q40 -237 44 -188Z',C,'#7daaba',1.7);
 cap+=p('M-43 -189L-36 -214L-18 -205L-23 -228L-6 -238L7 -216L22 -229L30 -207L39 -216L42 -193Z',w,'#99c6db',1,.55)+
 ln('M-39 -205L-10 -230L18 -208L23 -229L-18 -206L17 -233M-13 -236L-29 -210L0 -219L24 -207L36 -212',w,1.9,.88)+
 p('M-25 -219Q-10 -241 17 -226L-9 -230Z',w)+crown(0,-189,1.10)+star(-17,-220,7.2);
 return cap
}
kit.cap=make(cap,-78,-247,156,89);
let flower=group(3,()=>lilyBlade())+group(3,()=>sz(.85,.84,lilyBlade()),60);
flower+=group(3,()=>p('M0 2Q-24 -13 -18 -28Q-22 -51 -4 -46Q10 -57 16 -39Q25 -23 0 2Z',url('lemon'),'#dbad36',1.4)+
 ln('M-13 -23Q-20 -43 -8 -44',iv,2,.8)+ln('M1 -12L3 -36','#ffe68c',2),60);
flower+=group(6,()=>oval(0,-14,3.9,9.3,H,dark,1.2))+diamond(0,0,11.4,13.1,'#ff9131')+star(-3,-5,3.4);
kit.flower=make(flower,-92,-93,184,186);
const pendantCap=p('M-33 -83L-35 -140Q0 -164 35 -140L33 -83Z',url('nozzle'),nile,1.8)+bow(-122,.55,B,nile)+crown(0,-150,.71)+jewelHeart(0,-149,8,'url(#pearl)')+ln('M-12 -169C-27 -210 28 -210 12 -169',dark,10)+ln('M-12 -169C-27 -210 28 -210 12 -169',G,6);
kit.vial=make(base+pendantCap+sz(.79,.79,flower),-165,-211,330,355);

// Shine Arcana Rod. The flower and its crown share a hinge above the rotating collar.
const curl='M12 -12C27 -31 38 6 24 9Q14 11 18 0Q23 -7 27 -1M36 -11Q52 -28 55 -9Q53 4 45 -2Q40 -7 48 -11M42 1L34 13L54 6';
const butterfly=both(()=>p('M0 0Q6 -19 27 -15Q38 -15 31 -5Q33 4 22 5Q24 20 13 15Q4 11 0 0Z',G,dark,1.45)+ln('M3 0Q22 -21 26 -8Q24 1 7 1Q21 6 16 11L3 3',dark,1.45,.62)+ln('M4 -4Q20 -18 30 -12',iv,1.5)+pebble(14,11,2.4))+oval(0,1,2.4,9,H,dark,.8);
let collar=p('M-47 -31Q-73 -23 -64 8Q-54 29 0 25Q55 29 65 9Q72 -20 48 -31Z',P,'#b8798c',1.6)+
 oval(0,-25,53,12,L,'#b3748b',1.4)+oval(0,-24,46,8.3,'#fbbed8','#f8e5f8',1)+
 both(()=>p('M59 -16L67 -14L67 11L58 16Z',C,nile,1.2)+ln(curl,'#b96a83',2.1,.8)+ln(curl,'#fff1f6',.91,.91))+
 at(0,-3,butterfly)+ln('M-45 14Q-12 26 39 15',w,2.3,.69);
kit.collar=make(collar,-71,-43,142,75);
let socket=oval(0,24,41,8.7,P,'#c980a0',1.15)+p('M-35 24L-44 36L-42 85Q-40 105 0 104Q40 105 42 85L44 36L35 24Z',P,'#ba7296',1.5)+
 bow(59,1.08,url('ruby'),'#ac1150')+
 p('M-34 48Q0 16 34 48L35 76L21 97H-22L-35 77Z',M,'#c888a4',1.6)+
 at(0,64,sz(1.6,1.6,p(heart,'#e5a5bb','#ac7d94',1.75)+sz(.82,.82,p(heart,P,iv,.83))))+
 oval(0,93,37,7,P,'#b875a0',1.35)+
 p('M-26 97L-34 113L-32 130L-21 146H21L32 130L34 113L26 97Z',P,'#aa6681',1.7)+
 both(()=>p('M7 97L30 112L17 123L31 131L20 143L12 128L1 138Z',L,'#d79ab3',.7,.8)+
 ln('M3 132Q19 140 17 125Q12 120 22 114Q27 100 13 105','#ac7792',2.3)+seq(3,i=>pebble(13+i,108+i*6,2.8)))+
 p('M0 104Q-19 129 -1 135Q19 130 0 104Z',A,'#7195b1',1.3)+p('M0 110L-5 125L1 131L5 124Z',C,'none',1,.76)+star(-4,124,3.2)+
 oval(0,144,24.2,6.4,P,'#b36e91',1.35);
kit.socket=make(socket,-89,14,178,143);
let stem=p('M-17 0H17V348H-17Z',url('stem'),'#ae6e8b',1.1)+ln('M-9 3V347M11 3V347','#fffefa',1.6,.9)+ln('M7 1V348','#ed95b4',1.1,.6);
stem+=seq(6,i=>at(0,i*58+26,diamond(0,0,5,10,'#fff0f8')+both(()=>ln('M4 -4Q17 -15 5 -23M4 4Q17 15 5 23','#d68ba0',1.22))) );
kit.rod=make(stem,-20,0,40,348);
let grip=oval(0,3,24,6,P,plum,1.4)+
 p('M-23 4L-32 23L-29 47L-22 53L-22 108C-52 137 -19 163 0 165C24 162 48 138 22 108L22 53L31 44L34 22L24 4Z',P,'#b9769e',1.8)+
 oval(0,20,31,8,P,plum,1)+oval(0,49,25,6,P,plum,1)+oval(0,110,24,7,P,plum,1)+
 both(()=>ln('M4 88C7 81 21 73 15 67Q11 62 9 70M4 89Q12 95 11 104M3 150Q16 129 27 130',plum,2.2,.62)+ln('M18 123Q32 137 12 151',w,2.8))+
 at(0,82,sz(.83,.83,p(heart,L,plum,2.3)))+jewel(0,28,10.4,'aurora')+diamond(0,147,7,11,L);
kit.grip=make(grip,-42,-7,84,180);
const jewelShape='M0 49C-28 33 -81 -12 -49 -48C-35 -64 -10 -55 0 -42Q26 -68 47 -47C78 -14 35 27 0 49Z';
let glowHeart=at(0,-120,p(jewelShape,url('core'),'#ba4e82',9)+p(jewelShape,'none','#ffd3dc',2.5)+
 both(()=>p('M0 42L-42 -9L-30 -36L-6 -27L0 -14L18 0Z',C,'#a7dbe1',1.2,.5)+ln('M-43 -17Q-44 -59 -8 -37',w,3.6,.93))+
 at(0,0,sz(2.28,2.28,p(heart,'#ffe590','#fffcde',1,.32)))+star(-29,-26,10)+star(12,8,7));
glowHeart+=both(()=>p('M0 -42Q-44 -39 -61 -98C-29 -91 -31 -77 -5 -81Q-21 -74 -18 -66Q-5 -68 0 -59Z',C,'#6dbbca',1.45)+ln('M-47 -88Q-24 -52 -6 -54','#f1ffff',3.4,.7)+dot(-28,-67,4.5,A,w,1.1))+
 p('M-17 -45H17V-17H-17Z',C,nile,1.2)+oval(0,-31,49,11,C,'#6bbace',1.4)+
 jewel(0,-187,24.5,'drop')+crown(0,-173,.8)+pebble(0,-171,5.2);
kit.core=make(glowHeart,-78,-221,156,216);
const pet='M-12 2C-41 -31 -49 -72 -44 -115C-41 -151 -14 -177 -7 -188Q-1 -194 0 -202Q2 -209 8 -205C22 -189 52 -151 52 -110C58 -53 43 -19 23 1Q8 14 -12 2Z';
const contour='M13 -7Q-27 -74 -21 -123Q-17 -161 -4 -172Q-3 -138 4 -117C27 -82 38 -70 18 -17Z';
let petal=p(pet,url('tulip'),'#ba9fbd',1.65)+p(contour,'url(#petal)','#efdfeb',1.1,.78)+
 ln('M5 -205C7 -183 -26 -151 -25 -121C-23 -80 -1 -63 7 -33',w,4.1,.87)+
 ln('M19 -9Q41 -50 31 -115Q23 -161 5 -193','#e6adc5',1.51,.69)+
 ln('M21 -12C15 -60 33 -64 27 -82C23 -99 8 -85 17 -77Q27 -73 23 -82M11 -23Q12 -65 -5 -56Q-14 -50 -5 -43Q3 -42 0 -51M17 -42Q12 -56 19 -66','#c7a2c5',2.7,.52)+
 ln('M21 -13C15 -61 34 -65 27 -81C23 -98 8 -85 17 -76M12 -23Q13 -64 -5 -56Q-14 -50 -5 -43',w,1.38,.92)+
 at(13,-33,sz(.49,.49,p(heart,M,'#e9c0d4',2.5)))+star(25,-105,4.1);
kit.petal=make(petal,-56,-218,117,232);
const petBack=p(pet,url('petal'),'#cab6d4',1.8)+ln('M0 -202Q37 -142 27 -65Q18 -35 12 -9','#fefbff',4,.95)+ln('M-6 -173Q-29 -125 -12 -78T10 -17','#edbad6',2,.72);
kit.inner=make(petBack,-56,-218,117,232);
let rear=oval(0,-6,65,32,P,plum,1)+at(0,-7,sz(1.12,1.12,butterfly))+bow(58,1.05,url('berry'),'#ac1150')+
 p('M-31 22L-38 58Q-36 93 -22 104L-19 148H19L22 104Q36 93 38 58L31 22Z',P,'#b87997',1.65)+at(0,63,sz(1.37,1.37,p(heart,L,plum,1.4)))+diamond(0,120,9,15,C);
kit.back=make(rear,-91,-43,182,200);
const cards=[['#a45bc4','#edd1ff','#dea2fa'],['#d9539a','#ffe0f5','#ff91d5'],['#1caebd','#e0ffff','#6ce4e9']];
for(let i=0;i<3;i++){
 const [edge,main,mid]=cards[i],arc='M-34 -68H34Q43 -68 43 -59V59Q43 68 34 68H-34Q-43 68 -43 59V-59Q-43 -68 -34 -68Z';
 let card=p(arc,main,edge,2.4)+sz(.91,.946,p(arc,'none',edge,1.35))+
 group(2,()=>p('M-35 -60Q-10 -47 .3 -60Q12 -47 35 -60L35 -41Q19 -41 24 -50Q35 -53 31 -46M-35 -41Q-20 -41 -23 -50Q-33 -53 -31 -46','none',edge,1.6)+at(0,-47,sz(.6,.54,p(heart,mid,edge,1.3)))+diamond(-31,-31,2.5,5.4,mid)+diamond(31,-31,2.5,5.4,mid))+
 both(()=>ln('M-35 -28Q-40 -5 -30 -1Q-40 8 -35 23',edge,1.35))+group(4,()=>star(0,-28,4.5,w));
 const face='M0 -32L9 -10L29 -9L13 4L17 24L0 14L-17 24L-13 4L-29 -9L-9 -10Z';
 card+=p(face,mid,edge,2.2)+sz(.72,.72,p(face,main,w,1.3))+group(5,()=>ln('M0 0L0 -20',edge,1.2,.62))+star(-17,-31,3.4)+p('M-40 11L29 -64H38L-40 28Z',w,'none',1,.23);
 kit['card'+i]=make(card,-47,-72,94,144)
}
let pendant=oval(0,112,19,6,P,plum,1)+p('M-15 121L-22 61L-7 43H7L22 61L15 121Z',P,plum,1.5)+
 at(0,88,sz(.74,.74,p(heart,M,plum,2)))+oval(0,49,23,7,P,'#8e6383',1.6)+bow(28,.67,R,'#aa0d59')+
 p('M-4 18C-77 13 -46 -95 0 -120C42 -99 71 -6 -4 18Z',L,'#bc9bb8',1.4)+both(()=>p('M2 18C-29 9 -61 -29 -34 -109Q-8 -104 1 -20Z',M,'#cfa9bd',1.5))+
 at(0,-73,sz(.55,.56,p(jewelShape,C,'#fd8ebd',8)))+crown(0,-104,.42)+
 ln('M-7 -116C-35 -151 35 -151 7 -116',dark,8)+ln('M-7 -116C-35 -151 35 -151 7 -116',G,6)+star(-22,-70,6);
kit.charm=make(pendant,-65,-152,130,288);

 return kit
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

// The figures on the two solo stages and the quartet share the same camera and materials.
function clueProps(win,cast,brief,eco){
 const {sin,cos,min,max,abs,PI}=Math,doc=win.document;
 const pick=atelier(),sheets=Object.create(null),both=cast==='four',bottle=cast!=='arcana',wand=cast!=='eclair';
 let dead=false,sharp=false,serial=0,modeJob=null;
 const part=(name,key,k)=>pick[name]={x:-263*k,y:-206*k,w:480*k,h:424*k,source:makotoJewel(key)};
 part('ocean','eclair',.185);part('frost','arcana',.25);
 const stock=[...(bottle?['bottle','cap','spray','flower','ocean','dancer',...(!brief?['vial']:[])]:[]),...(wand?['core','collar','socket','rod','petal','inner','frost','grip','card0','card1','card2','charm']:[]),'lily'];
 const watches=both?watchMechanism(win,{lite:brief,weak:eco}):null;
 const ratio=brief?1.34:both?1.52:eco?1.86:2.48;
 async function cache(id,s){
    const img=new win.Image(),o=pick[id];
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(o.source);await img.decode();
    if(dead)return;
    const plate=doc.createElement('canvas');plate.width=Math.round(o.w*s);plate.height=Math.round(o.h*s);
    plate.getContext('2d').drawImage(img,0,0,plate.width,plate.height);img.removeAttribute('src');
    if(sheets[id])sheets[id].plate.width=sheets[id].plate.height=1;
    sheets[id]={...o,plate};serial++
 }
 const ready=Promise.all([watches?.loaded,...stock.map(id=>cache(id,ratio))]);
 async function study(){
   if(modeJob)return modeJob;
   modeJob=(async()=>{await ready;if(dead||sharp)return;
     const list=bottle?['bottleBack']:['back'];
     await Promise.all([...list,...(ratio<2.2?stock:[])].map(id=>cache(id,2.58)));
     sharp=true
   })();return modeJob
 }
 function sprite(c,k,x=0,y=0,a=0,sx=1,sy=sx,alpha=1){
   const m=sheets[k];if(!m||alpha<=.001)return;
   c.save();c.translate(x,y);if(a)c.rotate(a);if(sx!==1||sy!==1)c.scale(sx,sy);if(alpha<1)c.globalAlpha*=max(0,alpha);
   c.drawImage(m.plate,m.x,m.y,m.w,m.h);c.restore()
 }
 function halo(c,x,y,r,color,a=1){
   if(r<=.02||a<.004)return;
   const light=c.createRadialGradient(x,y,0,x,y,r);light.addColorStop(0,'#fffdeb');light.addColorStop(.24,color+'c6');light.addColorStop(.6,color+'49');light.addColorStop(1,color+'00');
   c.save();c.globalAlpha*=min(1,a);c.fillStyle=light;c.fillRect(x-r,y-r,2*r,2*r);c.restore()
 }
 function star(c,x,y,r,opacity=1,rad=0,colour='#fffde0'){
   if(opacity<.004||r<=0)return;
   c.save();c.translate(x,y);c.scale(r,r);c.rotate(rad);c.globalAlpha*=min(1,opacity);c.beginPath();c.moveTo(0,-1.24);
   c.quadraticCurveTo(.07,-.085,.83,0);c.quadraticCurveTo(.08,.1,0,1.24);c.quadraticCurveTo(-.08,.075,-.83,0);c.quadraticCurveTo(-.07,-.1,0,-1.24);
   c.fillStyle=colour;c.fill();c.restore()
 }
 function camera(c,opt){
   const {x,y,sc,roll=0,yaw=0,pitch=0,pivot=0,opacity=1}=opt;
   c.save();c.globalAlpha*=opacity;c.translate(x,y);c.rotate(roll);c.scale(sc,sc);
   const cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch);
   function face(z,fn,X=0,Y=0,off=0){
     const q=yaw+off;
     c.save();c.transform(cos(q),sp*sin(q),0,cp,cy*X+sy*z,(Y-pivot)*cp+(sy*X-cy*z)*sp);
     fn();c.restore()
   }
   function pt(X,Y,Z){
      return [cy*X+sy*Z,(Y-pivot)*cp+(sy*X-cy*Z)*sp]
   }
   function stack(k,z,X,Y,depth,palette){
      const layer=sheets[k],sx=pt(X,Y,z),px=sx[0],py=sx[1];
      if(!layer)return;
      const hs=layer.h/2,ys=layer.y+hs;
      const shade=c.createLinearGradient(px,py+layer.y,px,py+layer.y+layer.h);
      palette.forEach((v,i)=>shade.addColorStop(i/(palette.length-1),v));
      c.save();c.beginPath();c.ellipse(px,py+ys*cp,max(1,abs(cy)*layer.w*.37+depth*abs(sy)),hs*.93*cp,0,0,PI*2);c.fillStyle=shade;c.fill();c.restore()
   }
   return {cy,sy,cp,sp,face,pt,stack}
 }
 const pink=['#d994bc','#fff9f7','#f1b4d6','#fff0fb','#b2668d'],blue=['#86faff','#118ad4','#b8fcff','#50dbf2','#0b89b5','#9bf9ff'];
 // Cross-sections are only needed when the user actively turns a prop.
 const contours={};
 function traceShape(id,svg,scale=1,cx=0,cy=0){
   if(contours[id])return contours[id];
   const path=doc.createElementNS('http://www.w3.org/2000/svg','path');
   path.setAttribute('d',svg);const len=path.getTotalLength();
   return contours[id]=Array.from({length:132},(_,j)=>{const v=path.getPointAtLength(j*len/132);return[(v.x-cx)*scale,(v.y-cy)*scale]})
 }
 function band(c,project,shape,levels,rear){
   const rows=rear?levels.slice().reverse():levels;
   const loop=([z,k])=>shape.map(q=>project(q[0]*k,q[1]*k,z));
   let prev=loop(rows[0]);
   for(let j=1;j<rows.length;j++){
     const cur=loop(rows[j]),ribbon=new win.Path2D();
     for(let k=0;k<cur.length;k++){
        const i=(k+1)%cur.length,a=prev[k],b=prev[i],q=cur[i],d=cur[k],z=(b[0]-a[0])*(q[1]-a[1])-(q[0]-a[0])*(b[1]-a[1]);
        ribbon.moveTo(...a);if(z>=0){ribbon.lineTo(...b);ribbon.lineTo(...q);ribbon.lineTo(...d)}else{ribbon.lineTo(...d);ribbon.lineTo(...q);ribbon.lineTo(...b)}
        ribbon.closePath()
     }
     c.lineWidth=.34;c.fillStyle=c.strokeStyle=rows[j][2];c.fill(ribbon);c.stroke(ribbon);prev=cur
   }
 }
 function hardware(c,pt,cy,sy,sp,cp){
   const edge=abs(sy),ac=abs(cy),o=pt(0,0,0);
   const gl=(x,y,w,h,colors)=>{
      const ramp=c.createLinearGradient(x,y,x+w,y+h);colors.forEach((col,i)=>ramp.addColorStop(i/(colors.length-1),col));return ramp
   };
   const gold=['#9e5418','#d69b35','#fff9ba','#f0bc53','#ba782e','#fff0aa','#ca8431'];
   const glazed=['#18517b','#1f98c2','#9feff4','#e5ffff','#3edef1','#1a9cca','#3ebbde','#8deaf4','#17638a'];
   const pale=['#9b6b98','#efb5d4','#ffecf5','#fbe5f0','#f4bad1','#eaa6cb','#fff4f6','#bf7aa3'];
   const claret=['#7b0c46','#fe177b','#ffb1d5','#fd4486','#d81465','#a60c4a'];
   function lathe(cx,rows,col,ink,facets=0){
      const wide=Math.max(...rows.map(t=>t[1]));
      const profile=new win.Path2D();
      for(const [i,[y,w]]of rows.entries()){if(i)profile.lineTo(cx-w,y);else profile.moveTo(cx-w,y)}
      for(const [y,w]of rows.slice().reverse())profile.lineTo(cx+w,y);profile.closePath();
      c.fillStyle=gl(cx-wide,0,wide*2,0,col);c.fill(profile);c.strokeStyle=ink;c.lineWidth=1.05;c.stroke(profile);
      c.save();c.clip(profile);
      if(facets)for(let j=0;j<facets;j++){
        const lo=rows[0][0],hi=rows.at(-1)[0],wide2=wide*2/facets,tx=cx-wide+wide2*j;
        c.fillStyle=j%2?'#ffffff50':'#70266523';
        c.beginPath();c.moveTo(tx,lo);c.lineTo(tx+wide2,lo);c.lineTo(tx+wide2/2,(lo+hi)*.5);c.lineTo(tx+wide2,hi);c.lineTo(tx,hi);c.closePath();c.fill()
      }
      c.restore()
   }
   function disc(x,y,r,h,col,ink){
     c.beginPath();c.ellipse(x,y,r,h,0,0,2*PI);c.fillStyle=gl(0,y-h,0,h*2,col);c.fill();c.lineWidth=1;c.strokeStyle=ink;c.stroke()
   }
   function turn(part,enter){
     c.save();c.translate(...o);c.scale(1,cp);c.globalAlpha*=qEase(edge,.04,.49);
     if(part==='cap'){
        const x=enter*28*cy,y=-94*enter;
        c.translate(x,y);c.rotate(.17*enter*cy);
        lathe(0,[[-238,9],[-232,20],[-214,34],[-190,37],[-176,34]],['#bfbdde','#f9ffff','#d8eefa','#c8eaf3','#fffffc','#98d6ed'],'#82aaca',6);
        lathe(0,[[-209,35],[-192,38],[-174,32],[-166,28]],gold,'#966328');
        disc(0,-207,35,4.4,gold,'#b57932');disc(0,-171,33,5.6,gold,'#b57932');
        disc(21*sy,-203,6,6.4,gold,'#99561a');disc(-21*sy,-203,6,6.4,gold,'#99561a')
     }else if(part==='bottle'){
        const a=ac*95;
        lathe(0,[[-128,22+a],[-117,27+a],[-88,32+a],[-55,33+a],[-24,29+a],[15,23+a],[30,26+a],[73,34+a],[103,32+a],[124,26+a]],glazed,'#21698e',7);
        lathe(0,[[96,25],[116,33],[131,33],[135,27]],glazed,'#2d8ab4',5);
        lathe(0,[[-196,12],[-181,13],[-170,19],[-138,26],[-121,24]],glazed,'#2d89a0',4);
        disc(0,-196,12,4,glazed,'#327f9f');
        lathe(0,[[-164,15],[-151,23],[-130,27],[-112,25],[-96,18]],['#004b98','#2887ce','#4bcfff','#0099cd','#2755b7'],'#004a9b');
        const dir=Math.sign(sy)||1;c.scale(dir,1);
        if(edge>.43){
          c.globalAlpha*=qEase(edge,.43,.94);
          lathe(30,[[-95,1.5],[-74,4.8],[-41,5],[0,4.8],[63,5.6],[89,3.8],[98,1]],gold,'#98621e');
          lathe(34,[[-84,1],[-47,5],[-21,7.5],[0,11],[21,7.5],[47,5],[83,1]],['#a798ba','#fffddd','#f5c6d7','#fff9fd'],'#a980a3',3);
          disc(44,1,4.2,12,gold,'#a96825');
          for(let j=0;j<8;j++)disc(28,-76+j*21,2.65,3.2,gold,'#a77926')
        }
     }else if(part==='socket'){
        lathe(0,[[11,24],[24,32],[28,36],[41,37],[49,39],[82,35],[97,29],[114,31],[137,21],[145,18]],pale,'#ba7594');
        lathe(0,[[26,22],[35,31],[52,34],[70,32],[88,27],[93,20]],claret,'#ac3063');
        lathe(0,[[94,27],[105,32],[122,32],[142,22]],pale,'#bc7198',6);
        for(const pos of [21,94,143])disc(0,pos,pos===143?23:33,5,pale,'#b7728a');
        c.save();c.scale(Math.sign(sy)||1,1);disc(29,61,13,28,pale,'#bb87a7');disc(33,120,5.5,10,glazed,'#a66f94');c.restore()
     }else if(part==='collar'){
        lathe(0,[[-34,32],[-30,52],[-20,61],[4,62],[14,52],[22,34]],pale,'#a8648a');
        disc(0,-27,54,5.4,pale,'#a47489');disc(0,17,47,5,pale,'#af7489');
        c.save();c.globalAlpha*=qEase(edge,.41,.94);
        c.strokeStyle='#c1898f';c.lineWidth=1.75;
        for(let side of[-1,1]){
           c.save();c.scale(side,1);c.stroke(new win.Path2D('M7 -1Q20 -14 30 -7C41 0 23 10 24 1Q25 -7 32 -1M36 -8Q51 -14 54 0Q53 12 42 3'));c.restore()
        }
        disc(0,-4,14,14,glazed,'#8b82ab');disc(0,-4,7.6,7.6,['#e1fbff','#7ed8fc','#fff'],'#91b5c6');c.restore()
     }
     c.restore()
   }
   function gemEdge(isBlue,dx,dy){
      const shape=traceShape(isBlue?'sea':'white',makotoJewel('arcana','outline'),isBlue?.185:.25,435,250);
      const tone=isBlue?glazed:pale,bright=isBlue?'#b6fbff':'#fffef8',dark=isBlue?'#1988b0':'#ac84ab';
      const z=isBlue?41:47,topY=o[1]+dy-48;
      const paint=gl(0,topY,0,96,isBlue?tone:['#baa6cc','#fdfbff','#c3e9f2','#e6cee5','#fff6fd','#b5a6c8']);
      band(c,(x,y,d)=>pt(x+dx,y+dy,d),shape,[[z-16,.90,dark],[z-13,.98,bright],[z-11,.998,dark],[z-3,1,paint],[z-1,1,bright],[z,.99,dark]],cy<0)
   }
   return {turn,gemEdge}
 }

 function vial(c,opt){
    const {flower=0,open=0,insert=1,gemAlpha=1,charge=0,streak=0,studio=false,pendant=false}=opt;
    const {cy,sy,cp,sp,face,pt,stack}=camera(c,opt),rear=cy<0;
    const isSide=studio&&(abs(sy)>.04||abs(sp)>.086);
    const edge=isSide?hardware(c,pt,cy,sy,sp,cp):null;
    if(pendant){
       if(isSide)stack('vial',0,0,0,24,blue);
       face(0,()=>sprite(c,'vial'));c.restore();return
    }
    const gem=(v=0)=>{
      if(gemAlpha<.005)return;
      const d=1-insert,dx=-115*d,dy=-134-32*d,depth=41+d*63;
      if(isSide)edge.gemEdge(true,dx,dy);
      face(depth,()=>sprite(c,'ocean',0,0,-.16*d,1+.46*d,1+.46*d,gemAlpha),dx,dy,.49*d)
    };
    function stopper(){
      if(open>=.999&&!studio)return;
      c.save();
      if(!studio)c.globalAlpha*=1-qEase(open,.54,.99);
      const x=studio?28*open:69*open,y=-(studio?94:86)*open;
      if(isSide)edge.turn('cap',open);
      face(8,()=>sprite(c,'cap',0,0,.17*open),x,y);c.restore()
    }
    if(rear)gem();
    if(isSide)edge.turn('bottle',0);
    face(rear?-27:23,()=>sprite(c,rear?'bottleBack':'bottle'));
    face(3,()=>sprite(c,'spray'));
    stopper();
    if(!rear){
      face(studio?35:24,()=>sprite(c,'flower',0,0,flower));
      if(!studio&&charge>.005){
        halo(c,...pt(0,-4,37),79,'#a4fcff',charge*.62);
        star(c,...pt(1,-2,37),11+20*charge,.37+charge*.6,flower*.6)
      }
      gem()
    }
    if(!studio){
       const ax=cos(streak*PI*2)*86,ay=sin(streak*PI*2)*73;
       star(c,...pt(ax,ay,34),7.5,.18+.61*charge,flower);
       star(c,...pt(-110,-82,21),6.4,.39+.48*charge);
       if(open>.3)halo(c,...pt(0,-195,17),22,'#9bfaff',open*charge)
    }
    c.restore()
 }
// White Arcana's pendant and flower have the same bow. The bow is the tracked
// point (y=28 on the necklace, y=59 on the full staff), not the sprite origin.
// A tucked handle starts exactly inside the pendant. Only the tube section
// between collar and handle is allowed to telescope.
function whitePath(t,frame,hero,mini){
   const E=qEase,M=qMix,clip=qClamp;
   const phase=mini?t*1.71:t;
   const {left,right,top,bottom,pinX,pinY,scale0}=frame;
   const axis=E(phase,.475,1.76),detach=E(phase,.46,1.045);
   const easeOut=E(phase,1.17,2.535);
   const openGrip=E(phase,1.01,1.68),lift=E(phase,.48,1.61);
   const fall=E(phase,3.49,4.915),close=E(phase,3.77,4.94);
   const travel=E(phase,.865,2.49);
   const fallIn=E(phase,3.72,4.955);
   // In the wide view the flower point and the end cap have equal margins.
   // 1475 = 1310 + 165. The lower bound of the bud is -239 at this angle.
   const farScale=min((right-left)/1718,(bottom-top)/361);
   const farBowX=right-302*farScale;
   const farBowY=frame.rail;
   const bob=(.054+.063*sin(phase*1.89+.13))*(1-axis);
   const projected=1.563+.013*sin(phase*1.39)*E(phase,1.5,2.46);
   const angle=M(bob+projected*axis,hero.roll,fall);
   const pitch=hero.pitch*fallIn;
   const yaw=M(.155*sin(1.85*phase)*(1-lift)-.106*lift+.155*E(phase,1.55,2.56),hero.yaw,fall);
   const inertia=sin(PI*lift),spark=qBell(phase,1.103,.235);
   const pin0x=pinX+scale0*(7.2*sin(phase*1.73)-8.5*inertia)*(1-axis);
   const pin0y=pinY-scale0*(3.1*sin(1.63*phase)+22*inertia);
   const lead=M(pin0x,farBowX,axis);
   const flyY=M(pin0y,farBowY,axis)-scale0*12*sin(PI*axis);
   const endX=hero.x-59*hero.sc*sin(hero.roll)*cos(hero.pitch);
   const endY=hero.y+59*hero.sc*cos(hero.roll)*cos(hero.pitch);
   const py=M(flyY,endY,fall);
   // Align the crown, enamel bow and end of the small pendant with the folded
   // staff before the shaft grows. The grip retains its profile at full reach.
   const dress=scale0*(1+.034*lift+.085*inertia);
   const riseScale=dress*.578*(1+.079*openGrip);
   const pre=M(riseScale,farScale,travel);
   const sc=M(pre,hero.sc,close);
   // The crown shares the pendant's tip. Allow for the petals at oblique
   // angles, especially on a narrow phone or the small chorus stage.
   const guard=(307*sin(angle)+42*Math.abs(cos(angle)))*pre;
   const margin=(right-left)*.021;
   const boundary=right+margin*.23-guard;
   const blend=margin*1.32,slack=clip(1-Math.abs(boundary-lead)/blend);
   const flyX=min(lead,boundary)-.25*blend*slack*slack;
   const px=M(flyX,endX,fall);
   const hinge=cos(pitch);
   const charmScale=pre/.578;
   const charm={x:px+28*charmScale*sin(angle),y:py-28*charmScale*cos(angle),sc:charmScale,roll:angle,yaw,pitch:0,pendant:true};
   // Follow the projected handle along the guide. Never animate by shrinking
   // an already full-length pole, or by fading in another displaced prop.
   const grip=.462+.538*openGrip;
   const folded=83+7+165*grip;
   const dist=M(folded*pre,1416*farScale,easeOut);
   // After the extension is locked the camera can move without shortening the tube.
   const stemEnd=phase>=2.535?1310:min(1310,max(144,59+dist/max(.0001,pre)-165*grip));
   const rod={...hero,x:px+59*sc*sin(angle)*hinge,y:py-59*sc*cos(angle)*hinge,sc,roll:angle,pitch,yaw,pendant:false,stemEnd,grip,opacity:1};
   const where=(distance)=>[px-sin(angle)*distance,py+cos(angle)*distance];
   const loop=where(-165*charmScale);
   const flower=where(-290*sc*hinge);
   const tip=where((stemEnd+165*grip-59)*sc*hinge);
   const start=where(83*sc*hinge);
   const metalEnd=where((stemEnd-59)*sc*hinge);
   const energy=E(phase,1.062,1.68)*(1-E(phase,2.59,3.26));
   return {phase,angle,rod,charm,loop,tip,flower,start,metalEnd,px,py,spark,energy,easeOut,detach}
 }
 function awakeRod(g,t,frame,hero,mini){
   const q=whitePath(t,frame,hero,mini);
   const {phase,angle,rod:staff,charm,loop,tip,flower,start,metalEnd,px,py,spark,energy,easeOut,detach}=q;
   const base=frame.scale0,small=frame.small,dirX=-sin(angle),dirY=cos(angle);
   const E=qEase,glow=1-E(phase,.43,1.02),depth=(small?.86:1);
   const r0=base*(small?34:28),warm='#ffe595',rose='#ff83bf';
   if(glow>.002&&frame.chain){
     // The chain threads the bail until it unhooks, then slides out of view.
     const upper=frame.ceiling,ey=loop[1]-(loop[1]-upper)*E(phase,.74,1.09);
     const sideGap=base*(2+16*detach);
     for(const sign of [-1,1]){
       const p=new win.Path2D(),from=frame.pinX+sign*base*131;
       const endX=loop[0]+sign*sideGap;
       p.moveTo(from,upper);p.bezierCurveTo(from*.91+endX*.09,upper+(ey-upper)*.43,
          from*.42+endX*.58,ey-3*base,endX,ey);
       g.save();g.globalAlpha*=glow;g.lineCap='round';g.lineJoin='round';
       g.lineWidth=max(.91,4.42*base);g.strokeStyle='#875936';g.stroke(p);
       g.lineWidth=max(.6,2.64*base);g.strokeStyle='#ffdf88';g.stroke(p);
       g.lineWidth=max(.25,1.1*base);g.strokeStyle='#fff6da';g.stroke(p);g.restore()
     }
     const pulse=qBell(phase,.716,.153);
     halo(g,...loop,r0*1.75,warm,pulse*.64);star(g,...loop,r0*.51,pulse,.09)
   }
   const breath=E(phase,.44,.94)*(1-E(phase,1.28,1.86));
   if(breath>.001){
      halo(g,px,py,base*189,'#ffe69d',.58*breath);
      const spin=phase*1.6;
      for(let n=0;n<(small?4:8);n++){
        const a=n*PI/(small?2:4)+spin;
        const l=(n%2?119:181)*base,dx=l*cos(a),dy=l*sin(a),hw=base*(n%2?3.2:5.7);
        const ray=new win.Path2D();ray.moveTo(px-hw*sin(a),py+hw*cos(a));ray.lineTo(px+dx,py+dy);
        ray.lineTo(px+hw*sin(a),py-hw*cos(a));ray.closePath();
        const fill=g.createLinearGradient(px,py,px+dx,py+dy);fill.addColorStop(0,'#fff8e1');fill.addColorStop(.57,'#ffec9ed1');fill.addColorStop(1,'#fff4a300');
        g.save();g.globalAlpha*=spark*.68;g.fillStyle=fill;g.fill(ray);g.restore()
      }
   }
   // Wash from the shared bow out toward the crown and grip. Both shapes are
   // opaque on their own side of the advancing edge, so the pink bow stays solid.
   const band=E(phase,.902,1.317),spread=band*195*base;
   const clipRegion=inside=>{
     g.save();g.translate(px,py);g.rotate(angle);g.beginPath();
     if(!inside)g.rect(-410*base,-314*base,820*base,700*base);
     g.rect(-348*base,-spread,696*base,spread*2.72);
     g.clip('evenodd');
     g.rotate(-angle);g.translate(-px,-py)
   };
   if(band<1){
      if(band>.0001)clipRegion(false);
      rod(g,charm);
      if(band>.0001)g.restore()
   }
   if(band>.0001){
      if(band<1)clipRegion(true);
      rod(g,staff);
      if(band<1)g.restore()
   }
   if(spark>.001){
      const strength=spark*.91;
      for(const side of [-1,1]){
         const d=side*(side>0?min(spread*1.72,Math.hypot(tip[0]-px,tip[1]-py)*.97):min(spread,Math.hypot(flower[0]-px,flower[1]-py)*.98));
         const x=px+dirX*d,y=py+dirY*d;
         const alpha=strength*(1-E(phase,1.209,1.348));
         halo(g,x,y,base*73,warm,alpha);
         star(g,x,y,base*30,alpha,angle,'#fffdf4');
      }
      halo(g,px,py,base*103,'#ffbdcf',strength*.86);star(g,px,py,base*49,strength*.88,angle*.25);
   }
   if(energy>.002){
     const dx=metalEnd[0]-start[0],dy=metalEnd[1]-start[1],ax=tip[0]-start[0],ay=tip[1]-start[1];
     const surge=E(phase,1.17,1.58)*(1-E(phase,2.30,2.795));
     const volume=base*depth*(small?.87:1);
     const width=max(1.75,volume*(7+18*sin(easeOut*PI)));
     const rx=cos(angle),ry=sin(angle);
     if(surge>.002){
       const sy=dx*dirX+dy*dirY;
       if(sy>.1){
         g.save();g.translate(...start);g.rotate(angle);
         const sheen=g.createLinearGradient(-width,0,width,0);
         ['#ffe6fc00','#ff9ad75a','#ffefd8dc','#ff84cc75','#ffcbf900'].forEach((v,j)=>sheen.addColorStop(j*.25,v));
         g.globalAlpha*=.67*surge;g.fillStyle=sheen;g.fillRect(-width,0,width*2,sy);g.restore()
       }
       const step=small?13:30;
       for(const sign of [-1,1]){
         const ribbon=new win.Path2D();
         for(let i=0;i<=step;i++){
           const u=i/step,h=Math.sin(u*PI);
           const a=sign*h*base*(12+31*sin(easeOut*PI))*sin(phase*PI-u*4.7);
           const x=start[0]+ax*u+rx*a,y=start[1]+ay*u+ry*a;
           if(!i)ribbon.moveTo(x,y);else ribbon.lineTo(x,y)
         }
         g.save();g.lineCap='round';g.globalAlpha*=surge*.45;g.lineWidth=max(1.25,6.6*volume);g.strokeStyle='#ffc06c';g.stroke(ribbon);
         g.globalAlpha=surge*.84;g.lineWidth=max(.66,2.15*volume);g.strokeStyle='#fff6b5';g.stroke(ribbon);g.restore()
       }
     }
     const path=E(phase,1.27,2.51),px1=start[0]+path*ax,py1=start[1]+path*ay;
     const intensity=sin(PI*path);
     halo(g,px1,py1,48*volume,rose,.7*intensity);
     star(g,px1,py1,12*volume,.95*intensity,.35,'#fff7d8');
     const finish=qBell(phase,2.525,.16);
     halo(g,...tip,volume*(35+24*finish),warm,energy*.77);
     star(g,...tip,volume*(12+17*finish),energy*.96,.21);
     star(g,...flower,volume*(8+9*finish),energy*.93,-.25);
     if(!small){
       for(let j=0;j<(eco?7:12);j++){
          const delay=1.30+.071*j,o=qClamp((phase-delay)/.86);
          if(o<=0||o>=1)continue;
          const a=(j%2?-1:1),length=.073+.076*j,reach=min(.98,length);
          const bx=start[0]+ax*reach,by=start[1]+ay*reach;
          const v=sin(PI*o)*energy,wind=(17+58*o)*(1+.4*cos(1.4*j))*base;
          const x=bx+rx*wind*a-12*base*o,y=by+ry*wind*a-6*base*o;
          halo(g,x,y,15*base,rose,.78*v);star(g,x,y,(5+j%3*2.3)*base,v,.14*j,'#fff4dc')
       }
     }
   }
   if(glow>.001){
      const a=glow;
      star(g,px-20*base,py-88*base,9*base,a*.91,phase)
   }
   return q
 }

 const span=1310;
 function rod(c,opt){
   const {open=0,spin=0,charge=0,insert=1,gemAlpha=1,pendant=false,studio=false,streak=0}=opt;
   const {cy,sy,cp,sp,face,pt,stack}=camera(c,opt);
   if(pendant){
     if(studio&&abs(sy)>.1)stack('charm',0,0,0,12,pink);
     face(0,()=>sprite(c,'charm'));c.restore();return
   }
   const rear=cy<0,side=studio&&(abs(sy)>.043||abs(sp)>.12);
   const edge=side?hardware(c,pt,cy,sy,sp,cp):null;
   const root=pt(0,142,0),foot=pt(0,opt.stemEnd??span,0);
   const gripScale=opt.grip??1;
   c.save();c.translate(...root);
   if(opt.stemEnd!=null&&opt.stemEnd<span-.001){
     // Reveal the engraved surface from the ferrule. The relief keeps the
     // same spatial frequency while the handle slides away from the head.
     const stock=sheets.rod,drawHeight=foot[1]-root[1]+3;
     const part=min(1,drawHeight/((span-142)*cp+3));
     c.drawImage(stock.plate,0,0,stock.plate.width,stock.plate.height*part,stock.x,0,stock.w,drawHeight)
   }else sprite(c,'rod',0,0,0,1,(foot[1]-root[1]+3)/348);
   sprite(c,'grip',0,foot[1]-root[1],0,.73+.27*gripScale,cp*gripScale);c.restore();
   const gem=()=>{
     if(gemAlpha<.005)return;
     const d=1-insert,dx=-136*d,dy=61-41*d;
     if(side)edge.gemEdge(false,dx,dy);
     face((studio?47:6)+68*d,()=>sprite(c,'frost',0,0,-.24*d,1+.46*d,1+.46*d,gemAlpha),dx,dy,d*.5)
   };
   if(rear)gem();
   if(side)edge.turn('socket',0);
   face(rear?-21:4,()=>sprite(c,rear?'back':'socket'));
   const flowerYaw=(opt.yaw||0)+spin,closed=1-open;
   // Each tapered petal pivots on a circumferential hinge. Render rear petals, crystal and front petals in depth order.
   const petals=[];
   for(let j=0;j<6;j++){
      const a=(j+.5)*PI/3+flowerYaw,dx=sin(a),dz=cos(a);
      const spread=qMix(dx,Math.tanh(3.9*dx)*(.7+.3*abs(dx)),open);
      const lean=.06+open*.75;
      petals.push({depth:dz,x:dx*29+open*17*spread,y:-29+dz*7,angle:spread*lean,stretch:1-open*.18*dz*dz,width:.60+.38*abs(dz)-.075*open,id:dz<0?'inner':'petal',sign:dx<0?-1:1})
   }
   petals.sort((a,b)=>a.depth-b.depth);
   function wisp(w){
      const {depth,x,y,angle,stretch,width,id,sign}=w;
      c.save();c.translate(x,(y-(opt.pivot||0))*cp-sp*depth*37);
      c.rotate(angle);
      const f=.92+.095*abs(depth);
      sprite(c,id,0,0,0,sign*width*1.11,stretch*f*cp);c.restore()
   }
   for(const v of petals)if(v.depth<0)wisp(v);
   const heartPos=pt(0,-113-12*open,0);
   c.save();c.translate(...pt(0,10*closed,0));c.scale(max(.48,abs(cy)),cp);sprite(c,'core',0,0,0,1,1,.81+.19*open);c.restore();
   if(open>.05){
      const light=.19+charge*.56;
      halo(c,...heartPos,90,charge>.3?'#ffef81':'#9feaff',open*light);
      star(c,...heartPos,14+charge*13,light*open,streak*1.3)
   }
   for(const v of petals)if(v.depth>=0)wisp(v);
   if(open>.69){
     c.save();c.globalAlpha*=qEase(open,.69,.99);
     c.translate(...pt(0,0,0));c.scale(max(.48,abs(cy)),cp);
     c.beginPath();c.moveTo(-72,-222);c.lineTo(72,-222);c.lineTo(72,-100);c.lineTo(1,-61);c.lineTo(-72,-100);c.closePath();c.clip();
     sprite(c,'core');halo(c,-1,-125,75,charge>.34?'#ffeb7a':'#8befff',.21+.44*charge);c.restore()
   }
   if(side)edge.turn('collar',0);
   face(5,()=>sprite(c,'collar'));
   if(!rear)gem();
   if(!studio){star(c,...pt(-42,29,6),6.4,.38+.49*charge);star(c,...pt(15,-173,2),6,.36*open)}
   c.restore()
 }
 function dispose(){
   dead=true;watches?.dispose();for(const v of Object.values(sheets))v.plate.width=v.plate.height=1
 }
 return {sprite,vial,rod,awakeRod,watches,halo,star,ready,study,dispose,get layers(){return serial+(watches?.count||0)}}
}

function qBackdrop(win,kind,width,height,pw,ph,props,small,brief){
 const plate=win.document.createElement('canvas');plate.width=pw;plate.height=ph;
 const c=plate.getContext('2d',{alpha:false}),W=width,H=height;
 c.setTransform(pw/W,0,0,ph/H,0,0);c.lineJoin='round';c.lineCap='round';
 const {PI,cos,sin,min,max,abs}=Math,TAU=2*PI;
 const aqua=kind==='eclair',all=kind==='four',sky=aqua?'#a0edf8':'#ffe6ce',rim=aqua?'#4de9ff':'#ffe6b6',dust=aqua?'#a0bbff':'#f5bcf2';
 const X=W*(all?.5:small?.5:.75),Y=H*(all?.45:small?.31:.475);
 const ramp=(x,y,x1,y1,a)=>{let v=c.createLinearGradient(x,y,x1,y1);a.forEach((q,i)=>v.addColorStop(i/(a.length-1),q));return v};
 const line=(d,col,l=1,alpha=1,fill=null)=>{
   const path=typeof d==='string'?new win.Path2D(d):d;
   c.save();c.globalAlpha*=alpha;if(fill){c.fillStyle=fill;c.fill(path)}if(col){c.lineWidth=l;c.strokeStyle=col;c.stroke(path)}c.restore()
 };
 const ring=(x,y,rx,ry,col,d,a)=>{const q=new win.Path2D();q.ellipse(x,y,rx,ry,0,0,TAU);line(q,col,d,a)};
 const glow=(x,y,r,col,a)=>props.halo(c,x,y,r,col,a);
 let seed=148;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 c.fillStyle=ramp(0,0,W,H*.9,all?['#231738','#4b2257','#582b5b','#213760','#132643']:aqua?['#070e2f','#102354','#242459','#123b75','#16437b','#065176']:['#24122a','#3c1838','#673852','#9f6577','#6d4055']);
 c.fillRect(0,0,W,H);
 if(!all){
   glow(X,Y,H*.84,aqua?'#685ff4':'#ff98ae',.55);
   glow(X,Y*.58,H*.54,aqua?'#358bde':'#ffbb85',.43);
   const ground=H*(small?.51:.788);const wide=max(75,H*(small?.217:.308)),hi=H*(aqua?.468:.77);
   const column=(x,y,w,h)=>{
     const beam=ramp(-w/2,0,w*.5,0,aqua?['#132769','#64eafc','#69cfff','#0f598f','#48dbff','#2f6ace']:['#572944','#f0aa8a','#f5c9c7','#84546b','#eb8a8c','#692f48']);
     c.save();c.translate(x,y);c.globalAlpha=aqua?.52:.48;
     c.fillStyle=beam;c.fillRect(-w/2,-h,w,h);
     for(let i=0;i<4;i++){
       c.fillRect(-w*(.78-i*.053),-4-i*w*.27,w*(1.6-i*.1),w*.21);
       c.fillRect(-w*(.94-i*.063),-h+i*w*.26,w*(1.9-i*.13),w*.24)
     }
     line('M0 0V-'+h,rim,.7,.76);
     c.restore()
   };
   const flatGround=ramp(0,ground,0,H,aqua?['#33bcde','#2064a6','#18529d','#0d3a78','#192557']:['#ffcaad','#985779','#704568','#4a3757','#381d44']);
   c.fillStyle=flatGround;c.fillRect(0,ground,W,H-ground);
   for(let i=-7;i<8;i++){
      const ax=X+i*wide,dep=Math.min(1,Math.abs(i)*.12),y=ground-H*.014*dep;
      c.save();c.translate(ax,y);
      const ah=hi*(aqua?1-.16*cos(i*.48):1.04),aY=-ah+wide*.405;
      for(let n=0;n<3;n++){
         let w=wide*(.45-.024*n),p=new win.Path2D();
         p.moveTo(-w,0);p.lineTo(-w,aY);
         if(aqua)p.bezierCurveTo(-w,aY-wide*.595,w,aY-wide*.595,w,aY);
         else{p.quadraticCurveTo(-w,aY-wide*.36,0,aY-wide*.555);p.quadraticCurveTo(w,aY-wide*.36,w,aY)}
         p.lineTo(w,0);
         line(p,n===0?rim:n===1?sky:dust,n===0?3:1.1,n===0?.57:.45,n?null:ramp(0,-ah,0,0,aqua?['#6ab7ff4a','#17295322','#6bf5fa60']:['#fffadf9d','#ffccdd62','#ffbfb71b']))
      }
      if(!aqua){
        c.save();c.translate(0,-ah+wide*.15);c.scale(wide/115,wide/115);
        for(let m=0;m<6;m++){c.rotate(PI/3);line('M0 0Q-13 -12 0 -27Q13 -12 0 0',rim,1.2,.88,'#ffd9e028')}
        ring(0,0,27,27,rim,1.3,.65);c.restore();
        line('M0 '+(-ah+wide*.4)+'V0',rim,1.1,.41)
      }
      if(aqua){
        for(let u=0;u<3;u++)line('M'+(-wide*.5)+' '+(-ah-u*4)+'h'+wide,sky,u===2?2:.85,.51)
      }
      c.restore();column(ax-wide*.5,y,wide*.116,ah-wide*.38);
      line('M'+ax+' '+ground+'L'+(X+i*wide*1.92)+' '+H,rim,.82,.33)
   }
   for(let j=0;j<10;j++){
     const y=ground+(H-ground)*((j+.1)/10)**1.85;
     line('M0 '+y+'H'+W,sky,.8,.18)
   }
   if(aqua){
     c.save();c.globalCompositeOperation='lighter';
     for(let j=0;j<4;j++)ring(X,ground+(H-ground)*.27,H*(.135+j*.089),H*(.019+j*.017),rim,1.1,.54-j*.072);
     c.restore()
   }
   const scale=min(H*(small?.272:.57),W*(small?.443:.292));
   c.save();c.translate(X,Y);c.rotate(aqua?-.148:.17);
   const gold=ramp(-scale,-scale,scale,scale,[sky,rim,'#fff8cc',dust,'#f7e6d5']);
   c.globalAlpha=.69;
   for(let j=0;j<3;j++)ring(0,0,scale*(.94+j*.03),scale*(.94+j*.03),gold,j===2?1.4:.64,.92);
   for(let i=0;i<96;i++){
      c.rotate(TAU/96);
      if(i%8===0){props.star(c,0,-scale*.969,scale*.032,'1'*.92,0,sky);continue}
      line('M0 '+(-scale*.984)+'V'+(-scale*(i%4?.964:.933)),gold,1,.7)
   }
   c.scale(scale/230,scale/230);
   for(let j=0;j<12;j++){
      c.rotate(TAU/12);
      line('M0 -215Q-31 -186 -29 -137L0 -108L29 -137Q31 -186 0 -215Z',gold,1.2,.85,j%2?'#ffc6db18':'#a1e6fe14');
      line('M0 -196C-46 -184 -12 -150 0 -170C12 -151 45 -183 0 -196M0 -170L0 -111',gold,1.23,.62);
      line('M0 -204L8 -185L0 -177L-8 -185Z',gold,1.3,.9,'#ffeab345')
   }
   c.restore();
   c.fillStyle=small?ramp(0,H*.355,0,H,aqua?['#10296600','#10255595','#091536f8','#0f193a']:['#330f3300','#502036a9','#30182ff8','#30152b']):
   ramp(0,0,W*.715,0,aqua?['#060e2ffb','#0a1535e3','#0e1738b6','#0a1f471c']:['#25112cf5','#391736ee','#431a3baf','#38173300']);
   c.fillRect(0,0,W,H)
 }else{
    glow(W*.34,H*.44,W*.33,'#d066cd',.31);glow(W*.67,H*.35,W*.38,'#3b9ac9',.28);
    for(let j=0;j<4;j++){
      const x=W*(j+.5)/4,r=H*(.48+.16*(j%2));
      ring(x,H*.52,r,r,sky,1.15,.23);ring(x,H*.52,r-4,r-4,rim,.8,.28)
    }
 }
 for(let i=0;i<(small?97:182);i++){
   const u=rand(),v=rand(),r=rand(),amp=.15+.7*rand(),x=W*u,y=H*v;
   if(i%9===0)glow(x,y,6+r*16,i%3?sky:dust,amp*.23);
   props.star(c,x,y,r*(i%6?2.1:5.4)+.48,amp,i*.43,i%3?'#fffacf':'#ddf8ff')
 }
 if(!all){
   const z=min(.81,W/965);
   for(const flip of [-1,1]){
     c.save();c.translate(flip===1?W:0,H);c.scale(flip*z,z);c.globalAlpha=flip===1?.25:.5;
     const d='M-167 8Q-113 -5 -67 -44Q-31 -74 2 -166M-77 -34Q-121 -51 -125 -27C-129 -4 -75 -48 -74 -16M-62 -39Q-88 -62 -60 -76Q-33 -88 -49 -68Q-61 -59 -63 -69M-40 -65C-72 -113 0 -115 -20 -61Q-26 -50 -30 -69';
     line(d,sky,1.4,.61);props.sprite(c,'lily',-17,-12,.17,.41,.41,.87);props.sprite(c,'lily',-88,-11,.6,.18,.18,.64);
     if(aqua)props.sprite(c,'dancer',-19,-79,.39,.22,.22,.67);c.restore()
   }
 }
 return plate
}

// Short cues are keyed to the actual mechanism, not scaled uniformly from the source clip.
const qPlayers={
 answer:{name:'明智安娜',cure:'Answer',jp:'名探偵 キュアアンサー！',tag:'SD-01',claim:'任何谜题都能圆满解决！',poem:'どんな謎でもはなまる解決！',ink:'#c594ff'},
 mystique:{name:'小林未来',cure:'Mystique',jp:'名探偵 キュアミスティック！',tag:'SD-02',claim:'以连环推理让笑容雀跃！',poem:'重ねた推理で笑顔にジャンプ！',ink:'#ff9ecb'},
 arcana:{name:'森亚露露卡',cure:'Arcana',tag:'SD-03',jp:'名探偵 キュアアルカナ！',claim:'照亮真实的白色之光',poem:'真実を照らす白き光',answer:'在此揭示我的答案',answerJP:'私の答え 示します',ink:'#ffe2b5',
 title:'闪耀奥秘杖',titleEN:'Shine Arcana Rod!',invocation:'闪耀吧，纯白之姿！',spell:'Shine, Lily-White!',tap:'繁花踏步！',tapEN:'Flower Tap!',time:18.8,short:4.8,
 starts:[0,3.7,12.58],score:[[[-.13,.62,.43],[1.28,1.12,2.19]],[[3.69,.98,4.78],[5.16,1.12,6.05],[9.20,1.18,9.88]],[[12.57,1.24,13.46],[14.25,.86,15.21],[16.42,1.25,17.53]]]},
 eclair:{name:'帆羽来爱',cure:'Eclair',tag:'SD-04',jp:'名探偵 キュアエクレール！',claim:'释放吧，内心深处真实的香气',poem:'解き放て！ 内なる真実の香り',answer:'来展示我的答案吧',answerJP:'私の答え 示しましょう',ink:'#68eafa',
 title:'臻纯百合香水',titleEN:'Top of Lily Fragrance!',invocation:'繁花回旋！',spell:'Floral Spin!',tap:'绽放！',tapEN:'Bloom!',time:17.8,short:4.8,
 starts:[0,3.33,11.59],score:[[[-.13,.62,.47],[1.39,1.05,2.26]],[[3.32,1.21,4.07],[4.92,1.04,5.82],[8.05,.76,8.52]],[[11.59,1.46,12.63],[13.41,.88,14.45],[15.53,1.26,16.64]]]},
 four:{tag:'SD-ALL',name:'四人合唱',time:21.8,short:6.2}
};
const qNames=['answer','mystique','arcana','eclair'];
const qRaw={eclair:'变身\nSD-04',arcana:'变身\nSD-03\n白衣',four:'合唱\nSD\n四人'};
function qPanel(kind,brief,frame,make){
 const d=qPlayers[kind],isBottle=kind==='eclair';
 const cn=(s)=>'<span class="jd-cn" data-copy="'+s+'">'+Array.from(s,c=>'<span class="jd-letter" data-symbol="'+c+'">'+c+'</span>').join('')+'<i class="jd-lit" aria-hidden="true"></i></span>';
 const sub=(s,jp='')=>'<span class="jd-eyebrow foil '+jp+'">'+s+'</span>';
 const name=s=>'<span class="jd-sign"><span class="sd-detective foil">名侦探</span> <b class="foil">Cure</b> <em class="foil">'+s+'</em></span>';
 const line=(s,b,cls='',j='')=>'<div class="stanza '+cls+'">'+sub(s,j)+cn(b)+'</div>';
 const pair=(s,b,cls='')=>line(s,b,'jd-open '+cls);
 const bar='<div class="jd-divider" aria-hidden="true"></div>';
 const voice='Precure! Wake Up Time!',wake='光之美少女 觉醒时刻！';
 const emblem='<svg class="jd-mark" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke-linejoin="round"><circle cx="24" cy="24" r="21" stroke="#ffecb1" stroke-width="1.4" fill="#23173b6b"/>'+
  (isBottle?'<path d="M24 17C5 6 4 21 14 26Q9 39 24 34Q39 39 34 26C44 21 43 6 24 17Z" stroke="#72f3ff" stroke-width="2" fill="#2178bf"/><path d="M20 14V9H28V14L24 17Z" fill="#efd589"/><path d="M24 19L28 24L34 25L28 29L24 34L21 29L14 25L21 24Z" fill="#fff8f4"/><circle cx="24" cy="26" r="3.6" fill="#ffbc61"/>':'<path d="M23 39V24M24 29C11 19 13 15 12 11C20 11 21 18 24 23Q23 10 24 6Q30 12 29 18Q34 12 37 12Q35 23 24 29Z" stroke="#ffdef7" stroke-width="2" fill="#f0cbd8"/><path d="M14 29L24 32L34 29V36L24 34L14 36Z" fill="#ff4994"/><path d="M24 26L28 31L24 36L20 31Z" fill="#a8f9ff"/>')+'</svg>';
 const badge=make('div','jd-badge',emblem+'<span class="jd-person"><b class="foil">'+d.name+'</b><small class="foil"><span class="sd-id-prefix">名侦探 </span>Cure '+d.cure+'</small></span>');
 const lines=make('div','jd-lines');
 if(brief){
   const heading=make('div','jd-mini-head','<span class="jd-names foil">'+d.name+'</span>'+name(d.cure));
   const list=make('div','jd-mini-list');
   for(const [a,b]of [['Open! '+d.titleEN,'开启！'+d.title+'！'],[voice,wake],[d.spell,d.invocation],[d.tapEN,d.tap],[d.poem,d.claim],[d.jp,'名侦探 Cure '+d.cure],[d.answerJP,d.answer]]){
      list.append(make('div','','<b class="foil">'+a+'</b><span class="foil">'+b+'</span>'))
   }
   frame.append(heading,list);
   return qLyrics(frame,[],true,d)
 }
 const f=make('div','jd-page jd-intro',pair('Open!','开启！')+bar+pair(d.titleEN,d.title+'！'));
 const second=make('div','jd-page jd-action sd-one-call',pair(voice,wake,'q-wide')+pair(d.spell,d.invocation,'q-incant')+pair(d.tapEN,d.tap,'q-finish'));
 const final=make('div','jd-page jd-verdict',
   line(d.poem,d.claim,'q-claim','q-jp')+'<div class="stanza q-signature">'+sub(d.jp,'q-jp')+name(d.cure)+'</div>'+line(d.answerJP,d.answer,'jd-team','q-jp'));
 const pages=[f,second,final];for(const p of pages){p.hidden=true;lines.append(p)}frame.append(badge,lines);
 return qLyrics(frame,pages,false,d)
}
function qLyrics(frame,pages,brief,d){
 const {starts,score}=d;
 const clamp=qClamp,smooth=jdEase;
 const miniRows=Array.from(frame.querySelectorAll('.jd-mini-list>div'));
 if(brief){
   const sig=frame.querySelector('.jd-sign');
   return t=>{
     const p=qClamp((t-.04)/1.19);sig.classList.toggle('inked',p<1);sig.style.setProperty('--pen',(-26+155*p)+'%');sig.style.setProperty('--cue',Math.sin(Math.PI*p));sig.style.setProperty('--tail',p);
     for(let [j,row]of miniRows.entries()){
        const v=qClamp((t-j*.565)/.99),active=v>0&&v<1;
        row.classList.toggle('sung',active);
        if(active){row.style.setProperty('--cue',Math.sin(Math.PI*v));row.style.setProperty('--pen',(-25+145*v)+'%');row.style.transform='translateX('+(3*Math.sin(v*Math.PI))+'px)'}
        else row.style.removeProperty('transform')
     }
   }
 }
 const rows=pages.map((page,i)=>Array.from(page.querySelectorAll('.stanza')).map((row,j)=>({
  row,cn:row.querySelector('.jd-cn'),small:row.querySelector('.jd-eyebrow'),sig:row.querySelector('.jd-sign'),chars:Array.from(row.querySelectorAll('.jd-letter')),spark:row.querySelector('.jd-lit'),clock:score[i][j],done:false
 })));
 let prev=-1;
 return t=>{
   let page=0;while(page+1<starts.length&&t>=starts[page+1])page++;
   if(page!==prev){pages.forEach((p,i)=>{p.hidden=i!==page});prev=page}
   const sheet=pages[page],start=starts[page],up=page?qEase(t,start,start+.19):1,down=page+1<starts.length?1-qEase(t,starts[page+1]-.19,starts[page+1]):1;
   sheet.style.opacity=String(.08+.92*up*down);sheet.style.transform='translateY('+((1-up)*5-(1-down)*3)+'px)';
   const bar=sheet.querySelector('.jd-divider');
   if(bar){const f=qEase(t,score[page][1][0]-.37,score[page][1][0]+.06);bar.style.opacity=f;bar.style.transform='scaleX('+f+')'}
   for(const q of rows[page]){
      const {cn,small,sig,chars,spark,row,clock:[cue,length,peak]}=q;
      const dt=t-cue,progress=qClamp(dt/length);
      if(dt<-.04){q.done=false;row.style.visibility='hidden';continue}
      if(q.done&&dt>1.95)continue;q.done=dt>1.95;
      row.style.visibility='visible';
      const f=jdEase((dt+.04)/.24),alpha=1-f;
      row.style.opacity=String(f);row.style.transform='translateY('+(alpha*6)+'px) scale('+(1-.03*alpha+.008*qBell(t,peak,.19))+')';
      const sweep=qClamp((dt+.045)/(length*.91+.06));
      if(small){
        small.classList.toggle('inked',sweep<1);
        small.style.setProperty('--pen',(-25+156*sweep)+'%');small.style.setProperty('--cue',Math.sin(Math.PI*sweep));
        small.style.clipPath=sweep===1?'none':'inset(-52% '+(101-128*jdEase(sweep/.77))+'% -50% -12%)'
      }
      if(cn){
        const step=Math.min(.12,.58*length/Math.max(1,chars.length-1)),span=Math.max(.24,length-step*(chars.length-1));
        cn.classList.toggle('singing',dt<length+.2);
        for(let j=0;j<chars.length;j++){
          const a=chars[j],m=qClamp((dt-j*step)/span);
          if(m===a._s)continue;a._s=m;
          const h=Math.sin(m*Math.PI),rise=jdEase(m/.49);
          a.style.opacity=rise;a.style.transform=m===1?'none':'translateY('+(10*(1-m)**2-4*h)+'px) scale('+(1-.08*(1-rise)+.08*h)+')';
          a.style.setProperty('--light',h*h)
        }
        spark.style.setProperty('--shine',(-4+107*progress)+'%');spark.style.setProperty('--strength',Math.sin(Math.PI*progress))
      }
      if(sig){
        const r=jdEase((dt-.11)/1.13),v=qClamp((dt-.1)/1.49);
        sig.classList.toggle('inked',v<1);sig.style.setProperty('--cue',Math.sin(v*Math.PI));sig.style.setProperty('--pen',(-26+162*v)+'%');sig.style.setProperty('--tail',r);
        sig.style.opacity=jdEase((dt-.055)/.47);sig.style.clipPath=r===1?'none':'inset(-65% '+(101-124*r)+'% -80% -15%)';
        sig.style.transform='translateY('+(4*(1-r))+'px)'
      }
   }
 }
}

const qClamp=t=>Math.max(0,Math.min(1,t)),qMix=(a,b,t)=>a+(b-a)*t;
function qEase(t,a,b){const f=qClamp((t-a)/(b-a));return f*f*f*(10+f*(6*f-15))}
function qBell(t,m,w){return Math.exp(-(((t-m)/w)**2))}
function qGate(t,a,b,s=.49){return qEase(t,a,a+s)*(1-qEase(t,b-s,b))}
function qCue(kind,t,brief){
 const E=qEase,P=qBell,all=kind==='four',aq=kind==='eclair';
 if(brief&&kind==='arcana'){
   const u=E(t,2.89,3.71);
   return {phase:t,open:u,insert:E(t,2.16,2.86),gemAlpha:E(t,2.05,2.43),pendant:0,wide:0,
     spin:u*.91,charge:Math.max(P(t,.646,.174),P(t,2.825,.184),P(t,3.48,.19)),streak:u}
 }
 if(brief){
   const u=E(t,.16,2.87),charge=P(t,1.75,.38);
   return {phase:t,flower:-Math.PI*2*u+Math.PI*2*E(t,2.65,4.56),open:aq?qGate(t,.42,4.05,.68):u,charge,insert:1,gemAlpha:1,spin:u*.91,streak:u,pendant:0,wide:0}
 }
 if(aq){
   const left=E(t,5.03,7.19),right=E(t,7.77,10.62);
   return {phase:t,flower:-Math.PI*2*left+Math.PI*2*right,open:E(t,3.91,4.84)*(1-E(t,10.47,11.65)),
       insert:E(t,2.25,3.91),gemAlpha:E(t,2.1,2.75),pendant:1-E(t,.66,1.69),wide:0,
       charge:Math.max(P(t,1.25,.38),P(t,3.92,.23),P(t,6.52,.37),P(t,8.43,.48),P(t,10.17,.6),P(t,11.54,.28),P(t,14.47,.44)*.72),
       spin:0,streak:t*.28}
 }
 return {phase:t,open:E(t,5.22,6.33),insert:E(t,4.035,4.95),gemAlpha:E(t,3.91,4.32),pendant:0,wide:0,
     spin:E(t,5.05,6.38)*Math.PI*1.02,charge:Math.max(P(t,1.10,.26),P(t,4.93,.29),P(t,6.07,.39),P(t,8.35,.28),P(t,9.88,.27),P(t,11.43,.32),P(t,14.21,.32)*.67),streak:t*.32}
}
function clueScreen(win,kind,brief,eco,stage,glass,model,box){
 const {PI,sin,cos,min,max,abs,sqrt}=Math,T=PI*2,aq=kind==='eclair',all=kind==='four';
 const E=qEase,P=qBell,G=qGate,mix=qMix;
 const bg=stage.getContext('2d',{alpha:false}),g=glass.getContext('2d',{alpha:true});
 const {vial,rod,star,halo,sprite}=model;
 let width=0,height=0,W=0,H=0,X,Y,k,phone,plate=null,alive=true,frames=0,studio=null,layout=null;
 let seed=1457;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const snow=Array.from({length:90},()=>Array.from({length:6},rand));
 const ink=aq?'#8cefff':'#ffacd5',tint=aq?'#79faff':'#ffdf9f';
 const stroke=(c,d,s,l,a=1,fill=null)=>{
    if(a<.004)return;c.save();c.globalAlpha*=min(1,a);const p=typeof d==='string'?new win.Path2D(d):d;
    if(fill){c.fillStyle=fill;c.fill(p)}if(s){c.strokeStyle=s;c.lineWidth=l;c.stroke(p)}c.restore()
 };
 const orb=(c,x,y,rx,ry,co,l,alpha)=>{
    if(rx<.06||ry<.06||alpha<.005)return;const p=new win.Path2D();p.ellipse(x,y,rx,ry,0,0,T);stroke(c,p,co,l,alpha)
 };
 const satin=(c,x,y,w,h,cols)=>{const gradient=c.createLinearGradient(x,y,w,h);cols.forEach((q,i)=>gradient.addColorStop(i/(cols.length-1),q));return gradient};
 function fit(force=false){
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!alive||w<65||h<65)return false;
    if(!force&&w===width&&h===height&&plate)return false;
    width=W=w;height=H=h;
    phone=w<560;k=min(1.15,phone?w/390:w/790);
    const cap=brief?155000:eco?194000:490000;
    const bRatio=min(eco?1.25:1.59,max(1,win.devicePixelRatio||1),sqrt(cap/(w*h)));
    const high=min(max(1.55,min(eco?2.03:2.86,win.devicePixelRatio||1)),sqrt((brief?595000:eco?680000:1440000)/(w*h)));
    stage.width=Math.ceil(w*bRatio);stage.height=Math.ceil(h*bRatio);glass.width=Math.ceil(w*high);glass.height=Math.ceil(h*high);
    bg.setTransform(stage.width/w,0,0,stage.height/h,0,0);g.setTransform(glass.width/w,0,0,glass.height/h,0,0);g.imageSmoothingQuality='medium';g.lineJoin=bg.lineJoin='round';g.lineCap=bg.lineCap='round';
    X=w*(phone?.5:.751);Y=h*(phone?.335:.5);
    if(brief&&!all){
       const list=box.querySelector('.jd-mini-list'),hel=box.querySelector('.jd-mini-head');
       const low=list.offsetTop-9,top=phone?hel.offsetTop+hel.offsetHeight+6:8;
       X=w*(phone?.50:.774);Y=(low+top)*.5;layout={room:low-top,top,low}
    }
    if(kind==='arcana'){
      const boundary=brief?layout.low:phone?height*.582:height*1.2;
      glass.style.maskImage=studio?'none':'linear-gradient(#000 '+(boundary-(brief?26:16))+'px, transparent '+(boundary+(brief?0:9))+'px)'
    }
    if(plate)plate.width=plate.height=1;
    plate=qBackdrop(win,kind,w,h,stage.width,stage.height,model,phone,brief);return true
 }
 function stream(x,y,rx,ry,time,fade,colour,angle=0,mode=0,target=bg){
   if(fade<.008)return;
   const c=target;c.save();c.globalCompositeOperation='lighter';c.translate(x,y);c.rotate(angle);
   const at=a=>[rx*cos(a),ry*sin(a)*(mode===1?cos(a)*1.77:1)];
   const count=eco?16:28;let last=at(time-2.87);
   for(let i=0;i<count;i++){
      const u=(i+1)/count,a=time-2.87+u*2.87,pt=at(a);
      c.beginPath();c.moveTo(...last);c.lineTo(...pt);
      c.strokeStyle=colour;c.globalAlpha=fade*u*.25;c.lineWidth=(3+u*6)*k;c.stroke();
      c.lineWidth=k*(.64+u*1.16);c.globalAlpha=fade*u*.81;c.strokeStyle='#fff7df';c.stroke();
      if(i%3===0)star(c,pt[0]+7*sin(i),pt[1]+8*cos(i*.72),k*(2+3*u),fade*u,a,colour);last=pt
   }
   c.globalAlpha=1;halo(c,...last,29*k,colour,fade*.71);star(c,...last,11*k,fade,.12*time);c.restore()
 }
 function dust(t,light=0,dest=bg){
    const count=brief?17:eco?31:52;
    for(let i=0;i<count;i++){
       const [a,b,c,d,e,f]=snow[i],x=(W*(a+1)+16*k*sin(t*.68+e*T)+t*3*(c+.1))%W;
       const y=((b*H+H*4-(7+12*d)*t)%(H+9)+(H+9))%(H+9)-4;
       const sw=(phone?y>H*.59:x<W*.50)?.38:1;
       const alpha=(.13+.77*cos(t*(.58+d*.69)+f*T)**2)*sw;
       if(i%6===0)star(dest,x,y,k*(2.5+4.8*e),alpha,t*.1+e*T,i%2?'#fff1ce':ink);
       else if(i%9===0&&aq){orb(dest,x,y,k*(3+2*e),k*(3+2*e),'#97f9ff',1,alpha*.75);star(dest,x-2*k,y-1.3*k,2*k,alpha)}
       else{dest.fillStyle=i%2?'#fff2db':ink;dest.globalAlpha=alpha;dest.beginPath();dest.arc(x,y,k*(.38+1.35*c),0,T);dest.fill()}
    }
    dest.globalAlpha=1;
    if(light>.008)halo(dest,X,Y,min(W,H)*.59,ink,light*.58)
 }
 function gemRing(x,y,r,t,a){
   if(a<.003)return;
   orb(g,x,y,r,r,tint,1.3*k,a*.84);
   for(let i=0;i<9;i++){let v=i*T/9+t*.85;star(g,x+cos(v)*r,y+sin(v)*r,k*(2.8+i%4),a,v,i%2?'#fff9c2':ink)}
 }
 function curtain(t,x,y,scale,level){
    if(level<.01)return;
    const n=eco?9:16;
    for(let i=0;i<n;i++){
       const [a,b,c,d,e,f]=snow[i];
       const turn=t*(.65+.44*b)+T*a,rad=scale*(123+131*d);
       const u=x+cos(turn)*rad,v=y+sin(turn)*rad*.56-(.07+e)*scale*166;
       const z=(.096+.136*f)*scale,dir=sin(t*2.8+i);
       if(aq&&i%2===0)sprite(bg,'dancer',u,v,.48*dir,z*(.24+.76*abs(cos(turn*4.4))),z,level*(.48+f*.5));
       else{
         bg.save();bg.translate(u,v);bg.rotate(turn*.93);bg.scale(z*.53,z*(.4+.4*abs(dir)));
         stroke(bg,'M0 -47C-47 -19 -22 25 2 48C3 22 43 -12 0 -47Z','#fff6fa',2,level*.68,aq?'#83ffff':'#ffb5df');bg.restore()
       }
       star(bg,u+11*k,v+13*k,(3+e*2.8)*k,level*.88,turn,'#fff8cf')
    }
 }
 function rainbow(x,y,sc,u,alpha){
   if(alpha<.004)return;
   bg.save();bg.translate(x,y);bg.scale(sc,sc);bg.globalCompositeOperation='lighter';bg.rotate(-.21);
   for(let [i,v]of ['#ff657d','#ff9954','#ffe575','#8af399','#84d9ff','#888cff','#c688ff'].entries()){
      let p=new win.Path2D();p.ellipse(-37,115,277-i*4.9,242-i*4.9,0,PI*.86,PI*(.86+1.15*u));
      stroke(bg,p,v,6.5,alpha*.39)
   }
   bg.restore()
 }
 function locket(t,ph,s,x,y){
   if(ph.pendant<.002)return;
   const swing=.11*sin(1.78*t+.3),size=s*(aq?.63:phone?1.11:.95),b=s*13*sin(1.7*t);
   const gx=x+b,gy=y+(aq?26:-4)*s;
   const cy=gy-(aq?189:132)*size*cos(swing),cx=gx+(aq?189:132)*size*sin(swing);
   for(let sign of [-1,1]){
      const from=cx+sign*s*152;
      const cord='M'+from+' -8Q'+(cx*.29+from*.71)+' '+cy*.85+' '+cx+' '+cy;
      stroke(bg,cord,'#7b4f46',3.1*k,ph.pendant);stroke(bg,cord,'#ffe2a3',1.38*k,ph.pendant)
   }
   halo(bg,gx,gy,145*s,ink,.72*ph.pendant);
   (aq?vial:rod)(g,{x:gx,y:gy,sc:size,pendant:true,opacity:ph.pendant,roll:swing,yaw:.22*sin(1.9*t)});
   star(g,gx-27*s,gy-10*s,12*s,ph.pendant,t*.81)
 }
 function ocean(t,ph,s){
   const settle=E(t,14.04,17.54),gain=1+G(t,4.64,9.3,1.25)*.033;
   const sc=s*(brief?.93+.07*E(t,0,1.2):.82+.18*E(t,.87,2.37))*gain;
   const x=X+(1-settle)*7*k*sin(t*1.4),y=Y+51*sc+sin(1.37*t)*3.8*k*(1-settle);
   const roll=.024+.084*sin(1.42*t)*(1-settle)-.137*settle;
   const yaw=.15*cos(t*1.8)*(1-settle)-.09*settle;
   locket(t,ph,s,X,Y);
   const spin=brief?G(t,.29,4.6,.71):G(t,4.56,11.93,.56);
   for(let j=0;j<3;j++){
     const v=(t*.58+j*.3333)%1;
     orb(bg,x,y+115*sc,(61+147*v)*sc,(10+20*v)*sc,'#98f9ff',1.36*k,spin*(1-v)*.86)
   }
   stream(x,y,185*sc,74*sc,t*2.02,spin*.81,'#abfffc',.23);
   stream(x,y-61*sc,206*sc,98*sc,-t*1.47+1.54,spin*.59,'#b3cdff',-.48,1);
   const energy=brief?G(t,.35,4.58,.93):G(t,5.25,13.56,1.54)+.38*G(t,13.76,16.91,.93);
   curtain(t,x,y,sc,energy);
   const active=brief?.52*E(t,.47,2.57):G(t,7.47,12.76,1.05);
   if(active>.004){
     const flap=.36+.64*abs(cos(3.61*t));
     sprite(bg,'dancer',x,y-58*sc,.16*sin(1.7*t),sc*2.75*flap,sc*2.18,active*.64)
   }
   if(ph.pendant<1)vial(g,{...ph,x,y,sc,roll,yaw,pitch:.065*sin(t*1.34),opacity:1-ph.pendant});
   if(!brief){
     if(ph.open>.05){
       const tipX=x+199*sc*sin(roll),tipY=y-190*sc*cos(roll);
       for(let sign of [-1,1]){
         const amount=ph.open*G(t,4.51,10.89,.66);
         const plume='M'+tipX+' '+tipY+'q'+(54*sc*sign)+' '+(-76*sc)+' '+(106*sc*sign)+' '+(-34*sc)+'t'+(63*sc*sign)+' '+(-14*sc);
         stroke(g,plume,'#a2faff',5*sc,amount*.14);stroke(g,plume,'#e6ffff',1.32*sc,amount*.71);
         for(let j=0;j<(eco?6:10);j++){
           const u=(t*.63+j*.1)%1,q=tipX+sign*sc*(149*u),r=tipY-sc*(84*u+18*sin(4*u+j*.32));
           star(g,q,r,(2.1+3.95*sin(PI*u))*sc,amount*sin(PI*u),u*2.5)
         }
       }
     }
     const impact=P(t,3.96,.31);gemRing(x+3*k,y-135*sc,sc*(28+70*E(t,3.66,4.47)),t,impact);
     const burst=P(t,8.5,.63);gemRing(x,y,sc*(72+119*E(t,7.93,9.49)),t,burst)
   }
 }
 function blossom(t,ph,s){
   const time=brief?3.93:t,z=E(t,14.45,17.9);
   const sc=s*(1+.037*G(t,5.37,11.77,1.12));
   const r=mix(.121,.075,z)+.068*sin(t*1.54)*(1-z);
   const x=X+4*k*sin(time*.97)*(1-z),y=Y+30*sc;
   const yaw=.15*sin(t*1.43)*(1-z)-z*.142;
   const hero={...ph,sc,x,y,roll:r,yaw,pitch:.028*cos(t*1.71),opacity:1};
   if(t<(brief?2.91:4.98)){
     const top=brief?layout.top:0,bottom=brief?layout.low:phone?H*.549:H;
     const left=brief&&!phone?W*.505:W*(phone?.052:.058);
     const right=W*(phone?.948:.942);
     const rail=brief?Y:phone?H*.334:H*.562;
     const scale0=s*(phone?1.12:1.01);
     const shot=model.awakeRod(g,t,{left,right,top,bottom,rail,pinX:X,pinY:Y+22*scale0,scale0,
        chain:true,ceiling:top-4,small:false},hero,brief);
     if(!brief&&t>4.11){
        const p=shot.rod,match=E(t,4.48,4.948);
        const ox=mix(shot.px,x-5*k,match),oy=mix(shot.py,y+61*sc,match);
        gemRing(ox,oy,p.sc*(33+55*E(t,4.69,5.38)),t,P(t,4.97,.34)*E(t,4.11,4.49))
     }
     return
   }
   const jewel=brief?0:P(t,4.97,.34);
   const bloom=brief?G(t,2.915,4.59,.58):G(t,5.53,13.18,.76);
   rainbow(x,y,sc,E(t,brief?2.95:5.72,brief?3.81:7.71),bloom);
   stream(x,y-40*sc,196*sc,80*sc,1.83*t+.5,bloom*.66,'#ffc1e3',-.36);
   curtain(t,x,y-35*sc,sc,bloom*.91);
   rod(g,hero);
   if(!brief){
      gemRing(x-5*k,y+61*sc,sc*(33+55*E(t,4.69,5.38)),t,jewel);
      // The three star-backed cards touch the illuminated heart one at a time.
      for(let i=0;i<3;i++){
        const hit=8.35+i*1.54,u=E(t,hit-1.07,hit),v=E(t,hit+.045,hit+.68);
        const alpha=G(t,hit-1.15,hit+.66,.27);if(alpha<.01)continue;
        const sign=i===1?1:-1,cx=x+sc*(14+sign*(151*(1-u)+99*v)),cy=y+sc*(-117+133*(1-u)-103*v-34*sin(PI*u));
        const a=(1-u)*sign*.59+.35+.43*v;
        sprite(g,'card'+i,cx,cy,a,sc*(.68+.22*u)*(.53+.47*abs(cos((1-u)*2.97))),sc*(.68+.22*u),alpha);
        const shot=P(t,hit,.19);
        halo(g,x+sc*13,y-121*sc,72*sc,i===0?'#cc8cff':i===1?'#ff8ebc':'#83efff',shot*.96);
        star(g,x+sc*13,y-121*sc,24*sc,shot,.14*i);
        gemRing(x+sc*13,y-121*sc,sc*(37+101*E(t,hit-.16,hit+.6)),t,P(t,hit+.09,.27))
      }
   }
 }
 function inspect(){
   const u=studio,pendant=u.mode==='charm',whole=u.mode==='whole';
   bg.fillStyle=satin(bg,0,0,W,H,aq?['#d9eff9','#fbfcff','#e6f4fd','#d7d5f1']:['#e7dbf3','#fffaf4','#fff2f5','#e8d6ea']);
   bg.fillRect(0,0,W,H);
   const sc=whole?min((W-42)/1732,(H-49)/445):pendant?min((W-51)/(aq?342:177),(H-65)/(aq?375:318)):aq?min((W-38)/395,(H-52)/490):min((W-28)/434,(H-48)/460);
   const pivot=whole?621:pendant?aq?-30:-10:aq?-60-u.open*45:-23;
   const y=H*.49;
   bg.save();bg.translate(W*.5,H*.95);bg.scale(1,.098);halo(bg,0,0,min(W*.38,235),'#9f84c6',.44);bg.restore();
   (aq?vial:rod)(g,{x:W*.5,y,pivot,sc,studio:true,roll:whole?PI*.5:0,yaw:u.yaw,pitch:whole?0:u.pitch,open:u.open,spin:u.spin,flower:u.spin,insert:1,gemAlpha:u.gem?1:0,pendant,charge:.26*u.open})
 }
function sky(bg,wall,age){
   if(!alive||!W||!H||!plate)return;
   bg.setTransform(bg.canvas.width/W,0,0,bg.canvas.height/H,0,0);
   bg.lineJoin=bg.lineCap='round';
   dust(wall,0,bg);
   const pulse=E(age,0,1.1);
   if(all){
     const closedClock=21.8,small=W<560,band=min(W*(small?.190:.208),H*1.09);
     const speed=brief?1.1:.81,accent=.32+.16*sin((closedClock+age)*.72)**2;
     for(let j=0;j<4;j++){
        const side=j<2?-1:1,outer=j===0||j===3,colour=qPlayers[qNames[j]].ink;
        const d=small?(outer?.425:.81):(outer?.387:.934),x=j<2?band*d:W-band*d;
        const y=H*(.5+(small?(outer?-.217:.125):(outer?-.14:.14)));
        const size=min(band*(small?.72:.56),H*(small?.315:.59))*(outer?.95:.9);
        const tilt=side*(outer?.13:-.13),orbital=side*(closedClock*1.15+age*speed)+j*1.42;
        stream(x,y,size*.66,size*.63,orbital,(brief?.29*pulse:accent*(.44+.35*pulse)),colour,tilt,0,bg);
        sdRestGlint(bg,x-.34*size,y-.29*size,(small?5.4:8.5)*k,pulse*(.14+.86*max(0,sin(age*1.65+j*1.54))**5),age,colour)
     }
     if(!eco){
       const a=age*.74,level=.155*pulse;
       stream(W*.5,H*.49,W*.344,H*.394,a,level,'#ffd2e8',-.054,0,bg);
       stream(W*.5,H*.49,W*.344,H*.394,a+PI,.78*level,'#bde7ff',.035,0,bg)
     }
   }else{
     const room=brief?layout.room:phone?H*.55-44:H-27;
     const sc=aq?min(room/423,(phone?W*.68:W*.392)/316):min(room/447,(phone?W*.79:W*.446)/404);
     const y=Y-(aq?2:38)*sc;
     const v=wall*.87;
     stream(X,y,sc*(aq?164:197),sc*(aq?91:86),v,pulse*.49,aq?'#96fdff':'#ffbedf',-.27,0,bg);
     if(!eco)stream(X,y-46*sc,159*sc,sc*108,PI-v,pulse*.26,aq?'#c5a4ff':'#fff5c2',.43,0,bg);
     for(let i=0;i<3;i++){
        const j=age*(.65+.075*i)+2.09*i,x=X+(aq?164:146)*sc*cos(j),dy=y+(aq?123:149)*sc*sin(j);
        sdRestGlint(bg,x,dy,(7.3+2*i)*k,pulse*(.2+.7*max(0,sin(age*1.57+1.53*i))**4),age,aq?'#b0fcff':'#fff0aa')
     }
   }
 }

 function draw(t,separate=false,wall=t){
   if(!alive||!plate&&!fit())return;
   frames++;g.clearRect(0,0,W,H);
   if(studio){inspect();return}
   bg.globalAlpha=1;bg.globalCompositeOperation='source-over';bg.drawImage(plate,0,0,W,H);
   if(all){ensemble(t,separate,wall);return}
   const ph=qCue(kind,t,brief);
   if(brief){
     const edge=layout.low-2;
     bg.fillStyle=satin(bg,0,edge-58,0,edge+100,aq?['#081a3900','#0c2444f2','#0b1838']:['#38173300','#3f203dce','#2c142e']);
     bg.fillRect(0,edge-58,W,H-edge+58)
   }
   if(!separate)dust(wall,ph.charge);
   const room=brief?layout.room:phone?H*.55-44:H-27;
   const sc=aq?min(room/423,(phone?W*.68:W*.392)/316):min(room/447,(phone?W*.79:W*.446)/404);
   if(aq)ocean(t,ph,sc);else blossom(t,ph,sc)
 }
 function ensemble(t,separate=false,wall=t){
    const clock=brief?21.8/6.2*t:t,entry=E(clock,.03,1.48),end=E(clock,18.9,21.7),flash=max(P(clock,.54,.41),P(clock,4.11,.53),P(clock,19.88,.61));
    const small=W<560;
    if(!separate)dust(wall,flash*.33);
    const mid=H*.5;
    const band=min(W*(small?.190:.208),H*1.09);
    const strength=.32+.16*sin(clock*.72)**2;
    for(let j=0;j<4;j++){
       const colour=qPlayers[qNames[j]].ink,side=j<2?-1:1,outer=j===0||j===3;
       const d=small?(outer?.425:.81):(outer?.387:.934);
       const x=j<2?band*d:W-band*d;
       const y=mid+H*(small?(outer?-.217:.125):(outer?-.14:.14))+2.7*sin(clock*1.43+j*.78)*(1-end);
       const size=min(band*(small?.72:.56),H*(small?.315:.59))*(outer?.95:.9),tilt=side*((outer?.13:-.13)+.075*sin(clock*1.39+j)*(1-end));
       const s=size/420;
       halo(bg,x,y,size*.87,colour,.39+flash*.33);
       orb(bg,x,y,size*.6,size*.6,'#ffddac',1,.37);
       orb(bg,x,y,size*.66,size*.66,colour,.8,.39);
       if(!brief&&!separate)stream(x,y,size*.66,size*.63,side*clock*1.15+j*1.42,strength*(1-.56*end),colour,tilt);
       if(j<2){
          const dial=jdDial(qPairTime(t,brief),brief);
          model.watches.draw(g,{x,y,sc:s*.83,yaw:.08*sin(t+j),roll:tilt,side:j,mount:1,hour:dial.hour,glow:flash*.58+dial.flash*.56,light:dial.flash,gleam:entry})
       }else if(j===2){
          const phase=brief?min(4.8,t*.91):min(t,18.8),m=qCue('arcana',phase,brief);
          const hero={...m,x,y:y+17*s,sc:s,roll:tilt,yaw:0,pitch:0,pendant:false};
          g.save();g.beginPath();g.rect(x-size*.67,y-size*.57,size*1.34,size*1.085);g.clip();
          if(phase<(brief?2.91:4.98))model.awakeRod(g,phase,{left:x-size*.60,right:x+size*.60,rail:y,
             top:y-size*.55,bottom:y+size*.51,pinX:x,pinY:y+26*s,scale0:s*1.08,small:true,chain:false},hero,brief);
          else rod(g,hero);
          g.restore()
       }else{
          const m=qCue('eclair',brief?min(4.8,t*.95):min(t,17.8),brief);
          vial(g,{...m,x,y:y+54*s,sc:s*1.06,roll:tilt,yaw:0,pendant:false,gemAlpha:1,insert:1})
       }
       star(g,x-.29*size,y-.25*size,2.6+2.5*flash,.73,tilt)
    }
    if(!brief){
       const f=G(clock,2.96,5.76,.61)*.59+G(clock,18.66,21.27,.47)*.58;
       stream(W*.5,mid,W*.346,H*.42,1.14*clock,f,'#ffc8e4',-.05);
       stream(W*.5,mid,W*.346,H*.42,1.14*clock+PI,f,'#a8daff',-.05)
    }
 }

 return {fit,draw,sky,inspect(o){studio=o},get frames(){return frames},get mobile(){return phone},dispose(){alive=false;stage.width=stage.height=glass.width=glass.height=1;if(plate)plate.width=plate.height=1;plate=null}}
}

// Score for the shared scene. Every caption remains in its speaker's panel after the last cue.
function qPairTime(time,brief){return brief?Math.min(4.8,Math.max(0,(time-1.34)*1.5)):Math.min(18.6,time)}
const qSoloParts={
 answer:{
   call:['Jewel Cure Watch!','宝石Cure怀表！',1.13,1.28],
   moves:[['見つける！','发现！',5.83,.61],['ロク！','六！',6.96,.52],['奇跡のふたり！','奇迹的两个人！',9.56,1.03],['くるっと回して！','划圈拨动！',10.92,.98]],
 },
 mystique:{
   call:['Jewel Cure Watch!','宝石Cure怀表！',1.13,1.28],
   moves:[['サン！','三！',5.23,.51],['向き合う！','面对！',7.60,.71],['キュー！','九！',8.90,.6],['キュートに決めるよ！','换装可爱！',11.78,.88]],
 }
};
function castScore(i){
 const key=qNames[i],d=qPlayers[key];
 const own=qSoloParts[key],isWand=key==='arcana';
 const parts=own||{
    call:[d.titleEN,d.title+'！',isWand?1.42:1.64,1.31],
    moves:[[d.spell,d.invocation,isWand?5.11:5.34,1.47],[d.tapEN,d.tap,isWand?8.16:8.02,1.18]],
 };
 const verse=[12.52,14.23,15.98,17.76][i];
 return {key,d,call:parts.call,moves:parts.moves,verse}
}
function qChorus(win,frame,make,stage,glass,replay,brief,props,weak){
 const {min,max,PI,cos,sin,abs}=Math;
 const head=make('div','q-banner'),rows=make('div','q-parts'),cast=[],score=[];
 const centre=make('div','q-common'),schedule=sdFourScore(brief);
 const threads=make('div','q-cast-bar',qNames.map(k=>'<i style="--who:'+qPlayers[k].ink+'"></i>').join(''));
 const diamond=()=>'<svg class="q-seal" viewBox="0 0 52 14" fill="none" aria-hidden="true"><path d="M0 7H16l4-4 4 4-4 4-4-4M52 7H36l-4-4-4 4 4 4 4-4" stroke="currentColor" stroke-width="1.2"/><path d="M26 0L28.5 7L26 14L23.5 7Z" fill="#ffde97"/></svg>';
 // Common text is immutable. Device-specific calls never cycle through the opening.
 const queue=(el,t,length,type,parent=-1)=>{
    const use=brief?6.2/21.8:1;
    const x={el,t:t*use,length:length*use,type,parent,letters:null,phase:-1};
    if(brief&&type==='q-call'&&parent>=0&&parent<2){
       const map=parent===0?[1.65,2.03,3.19,3.65]:[1.40,2.37,2.88,4.18];
       x.t=map[score.filter(v=>v.parent===parent&&v.type==='q-call').length];x.length=.36
    }
    if(type==='q-claim'||type==='signature'){
      const first=schedule.first+parent*schedule.step,isSign=type==='signature';
      x.t=first+(isSign?schedule.claim:0);
      x.length=isSign?schedule.step-schedule.claim-.05:schedule.claim-.045
    }else if(type==='team'){x.t=schedule.team;x.length=schedule.main-schedule.team-.20}
    else if(brief&&type==='q-wake'){x.t=.86;x.length=.48}
    x.timed=['q-claim','signature','team'].includes(type);
    const reveal=type!=='q-open';
    x.reveal=reveal;
    if(reveal){el.style.visibility='hidden';el.setAttribute('aria-hidden','true')}
    el.dataset.cueTime=String(+x.t.toFixed(3));
    x.a=el.querySelector('.q-original');x.b=el.querySelector('.q-spoken');
    score.push(x);return x
 };
 function lyric(cls,content,id=-1){
    const [origin,txt,start,len]=content;
    const el=make('div','q-cue '+cls);
    const isJP=/[ぁ-んァ-ン一-龥]/.test(origin),a=make('span','q-original foil '+(isJP?'q-jp':'q-en')),b=make('strong','q-spoken foil');
    a.textContent=origin;b.textContent=txt;
    el.append(a,b);queue(el,start,len,cls,id);return el
 }
 centre.append(lyric('q-open',['Open!','开启！',-.12,.95]),make('span','q-split',diamond()),lyric('q-wake',['Precure! Wake Up Time!','光之美少女 觉醒时刻！',3.40,1.62]));
 head.append(stage,glass,centre,replay);
 frame.append(head,threads,rows);
 for(let j=0;j<4;j++){
    const {key,d,call,moves,verse}=castScore(j);
    const row=make('section','q-member member-'+key);row.style.setProperty('--who',d.ink);row.dataset.member=d.tag;
    row.setAttribute('aria-label',d.name+'的变身唱词');
    const id=make('div','q-id');
    const human=make('div','q-person','<i class="q-mark" aria-hidden="true"></i><b class="foil">'+d.name+'</b>');
    const sign=make('div','q-sign','<span class="q-alias q-jp foil">'+d.jp+'</span><div class="q-autograph"><span class="sd-detective foil">名侦探</span> <b class="foil">Cure</b> <em class="foil">'+d.cure+'</em></div>');
    id.append(human);
    const area=make('div','q-voice');
    const pre=make('div','q-activation');
    const obj=lyric('q-object',call,j);id.append(obj);
    const exchange=make('div','q-calls'+(j<2?' watch-calls':''));
    for(const c of moves)exchange.append(lyric('q-call',c,j));
    pre.append(exchange);
    const slogan=lyric('q-claim',[d.poem,d.claim,verse,1.20],j);
    const oath=make('div','q-oath');oath.append(slogan,sign);
    queue(sign,verse+.66,1.06,'signature',j);
    area.append(pre,oath);
    const prop=make('canvas','q-relic');prop.setAttribute('aria-hidden','true');
    const border=make('i','q-progress');border.setAttribute('aria-hidden','true');
    const stageBox=make('div','q-stage-box');stageBox.append(prop,make('i','sd-rim-stone'));
    row.append(id,area,stageBox,border);rows.append(row);
    cast.push({key,d,row,id,area,prop,context:prop.getContext('2d'),verse,stageBox})
 }
 const closing=make('div','q-closing','<span class="q-jp q-team-jp foil">名探偵プリキュア！</span><strong class="q-team-word foil">名侦探光之美少女！</strong><span class="q-en-lower foil">Star Detective Precure!</span>');
 frame.append(closing);
 const endCue=queue(closing,18.92,1.82,'team');endCue.a=closing.querySelector('.q-team-jp');endCue.b=closing.querySelector('.q-team-word');
 let dead=false,lastSize=0,visibility=null,playhead=0,seenHead=true;
 // At phone widths the lower cards can be well outside the visible part of the page.
 // Always paint the entire settled page and any requested still. Time alone drives all four parts.
 if(win.IntersectionObserver&&(weak||win.innerWidth<680)){
   visibility=new win.IntersectionObserver(items=>{
     if(dead)return;
     for(const e of items){
       if(e.target===head){seenHead=e.isIntersecting;continue}
       const item=cast.find(r=>r.row===e.target);if(item)item.visible=e.isIntersecting
     }
   },{rootMargin:'80px 0px 80px 0px'});
   visibility.observe(head);for(const item of cast)visibility.observe(item.row)
 }
 const set=(el,n,v)=>{if(el.style.getPropertyValue(n)!==v)el.style.setProperty(n,v)};
 function highlight(q,t){
    const {el,type}=q;
    const u=qClamp((t-q.t)/q.length),prior=q.phase;
    if(q.reveal){
      const visible=t>=q.t;
      if(q.visible!==visible){
         if(type==='q-claim')el.parentElement.classList.toggle('sd-awaiting',!visible);
         q.visible=visible;el.style.visibility=visible?'visible':'hidden';
         el.setAttribute('aria-hidden',visible?'false':'true')
      }
      if(visible&&(u<.25||prior<.25))el.style.opacity=String(.13+.87*jdEase(Math.min(1,u/.19)));
      else if(visible&&el.style.opacity!=='1')el.style.opacity='1'
    }
    if(prior===u)return;
    q.phase=u;
    const singing=u>0&&u<1;
    el.classList.toggle('q-singing',singing);el.classList.toggle('q-said',u===1);
    if(singing){
      const wave=sin(PI*u),pan=-24+146*jdEase(u);
      set(el,'--trace',pan.toFixed(2)+'%');set(el,'--beat',wave.toFixed(3));
      set(el,'--travel',(jdEase(u)*100).toFixed(2)+'%')
    }else set(el,'--beat','0');
    if(!q.b||brief)return;
    // Cursive Latin words are deliberately kept intact. Han characters lift individually on the beat.
    if(!singing){
      if(q.letters){q.b.textContent=q.plain;q.letters=null}
      return
    }
    if(!q.letters){
      q.plain=q.b.textContent;
      q.letters=Array.from(q.plain,glyph=>{const n=make('span','q-syllable');n.textContent=glyph;return n});
      q.b.replaceChildren(...q.letters)
    }
    for(let i=0;i<q.letters.length;i++){
      const e=q.letters[i],v=qClamp((u-.635*i/max(1,q.letters.length-1))/.365);
      if(e._p===v)continue;e._p=v;
      const k=sin(v*PI);
      e.style.transform=v===0||v===1?'none':'translate3d(0,'+(-3.4*k).toFixed(2)+'px,0) scale('+(1+.098*k).toFixed(3)+')';
      e.style.color=k>.65?'#fff7ae':v<.21?'var(--pending)':'#fffaf7';
      e.style.textShadow=k>.38?'0 0 .31em var(--who,#ff92cd),0 0 .07em #fff1af':'none'
    }
 }
 function captions(t,force=false,wall=t){
    const local=brief?t*21.8/6.2:t;
    const whole=force||t<=.001||t>=(brief?6.2:21.8);
    for(const q of score){
       // The text must stay correct even when its panel has just scrolled into view.
       highlight(q,q.timed?wall:t)
    }
    for(let i=0;i<cast.length;i++){
       const r=cast[i],v=r.verse;
       if(!whole&&r.visible===false)continue;
       const lineStart=schedule.first+i*schedule.step,song=qGate(wall,lineStart-.09,lineStart+schedule.step,.24),early=i<2?max(qGate(local,.97,2.66,.36),qGate(local,5.10,12.78,.43)):i===2?max(qGate(local,1.28,2.95,.41),qGate(local,4.83,11.97,.61)):max(qGate(local,1.42,3.19,.4),qGate(local,5.03,11.7,.56));
       const level=max(early*.53,song,qGate(wall,schedule.team,schedule.main,.38)*.51);
       set(r.row,'--q-gain',level.toFixed(2));set(r.row,'--q-progress',qEase(wall,lineStart,lineStart+schedule.step).toFixed(3));
       r.row.classList.toggle('q-now',song>.02)
    }
    set(closing,'--q-finish',qEase(wall,schedule.team,schedule.main-.2).toFixed(3))
 }
 function fit(force=false){
   if(dead)return false;
   const key=frame.clientWidth+frame.clientHeight*10000;
   if(lastSize===key&&!force)return false;
   lastSize=key;
   for(const item of cast){
      const p=item.prop,W=p.clientWidth,H=p.clientHeight;if(W<1||H<1)continue;
      const dpr=Math.min(weak?1.81:2.54,Math.max(1.68,win.devicePixelRatio||1),Math.sqrt((weak?130000:260000)/(W*H)));
      item.w=W;item.h=H;
      p.width=Math.ceil(W*dpr);p.height=Math.ceil(H*dpr);item.context.setTransform(p.width/W,0,0,p.height/H,0,0);
      item.context.imageSmoothingQuality='medium';item.last=-1;
   }
   return true
 }
 const {star,halo,sprite}=props;
 function haloRing(g,x,y,r,color,alpha,rx=1){
    if(alpha<.01||r<=0)return;g.save();g.globalAlpha*=alpha;g.lineWidth=1;g.strokeStyle=color;g.beginPath();g.ellipse(x,y,r,r*rx,0,0,2*PI);g.stroke();g.restore()
 }
 function ribbon(g,x,y,w,h,v,a,shade,tilt=0){
   if(a<.02)return;
   g.save();g.translate(x,y);g.rotate(tilt);
   for(let i=0;i<12;i++){
      const q=v+(i/12-1)*2.42,curve=1/12*2.42;
      g.beginPath();g.ellipse(0,0,w,h,0,q,q+curve+.025);
      g.strokeStyle=i>9?'#fffad4':shade;g.lineWidth=(i+2)*.16;g.globalAlpha=a*(i+1)/12;g.stroke()
   }
   star(g,w*cos(v),h*sin(v),5.5,a,v);g.restore()
 }
 function watch(g,i,t,dial,x,y,s,ro,light,flash){
    const a=brief?1:qEase(t,.65,1.84),insert=brief?1:qEase(t,2.57,4.21);
    const hand=props.watches,tilt=ro*.86;
    const hit=brief?dial.flash:qBell(t,4.27,.31);
    if(a<1){
       const lid=qEase(t,.19,1.06),size=s*(.89-.23*lid),fy=y-size*84*lid;
       g.save();g.globalAlpha=1-a;
       for(let n of[-1,1]){
          g.strokeStyle='#ffdf94';g.lineWidth=1.12;g.beginPath();g.moveTo(x+s*n*134,0);
          g.quadraticCurveTo(x+n*64*s,fy-size*198,x+size*196*sin(tilt),fy-size*190*cos(tilt));g.stroke()
       }
       hand.draw(g,{x,y:fy,sc:size,side:i,mini:true,lid,hour:0,roll:tilt,gleam:lid});g.restore()
    }
    if(a>.003){
      g.save();g.globalAlpha=a;
      hand.draw(g,{x,y,sc:s,roll:tilt,yaw:.09*sin(t*1.52+i),hour:dial.hour,side:i,mount:insert,gemAlpha:brief?1:qEase(t,2.26,2.8),glow:max(dial.flash*.9,light,hit),light:dial.flash,flash:hit,gleam:brief?qEase(t,.52,2.04):qEase(t,1.98,4.22)});
      g.restore()
    }
    if(hit>.015)haloRing(g,x,y+171*s,s*(35+43*(1-hit)),'#fff3b5',hit);
    if(dial.flash>.012){
       const theta=PI*dial.hour/6+tilt;
       star(g,x+98*s*sin(theta),y-98*s*cos(theta),s*19,dial.flash,theta)
    }
 }
 function flowerRod(g,t,ph,x,y,w,h,s,tilt,charge){
   const ax=x,ay=y+18*s;
   const hero={...ph,x:ax,y:ay,sc:s,roll:tilt,yaw:.113*sin(t*1.33),pitch:0,opacity:1,charge:max(charge,ph.charge),pendant:false};
   if(t<(brief?2.91:4.98)){
     props.awakeRod(g,t,{left:w*.046,right:w*.954,top:0,bottom:h,rail:y,pinX:x,
       pinY:y+26*s,scale0:s*1.15,small:true,chain:true,ceiling:-2},hero,brief);
     return
   }
   if(!brief){
      const aura=qGate(t,5.81,12.45,.57);
      if(aura>.01){
        g.save();g.translate(ax,ay-12*s);g.rotate(-.34);
        ['#ff89a7','#ffce85','#fff991','#95f6c1','#a3f5ff','#b5aaff','#e497ff'].forEach((c,j)=>{
          g.beginPath();g.ellipse(0,0,(252-6*j)*s,(218-5*j)*s,0,PI*.85,PI*(.85+1.21*qEase(t,5.71,7.75)));
          g.globalAlpha=.62*aura;g.lineWidth=max(.5,6*s);g.strokeStyle=c;g.stroke()
        });g.restore()
      }
   }
   props.rod(g,hero);
   if(brief)return;
   for(let n=0;n<3;n++){
     const strike=8.35+1.54*n,alpha=qGate(t,strike-1.12,strike+.66,.25);
     if(alpha<.006)continue;
     const z=qEase(t,strike-1.08,strike),away=qEase(t,strike+.02,strike+.66),side=n===1?1:-1;
     const xx=ax+s*(13+side*((1-z)*142+98*away)),yy=ay+s*(-118+137*(1-z)-99*away-35*sin(PI*z));
     sprite(g,'card'+n,xx,yy,.32+side*(1-z)*.54+away*.48,s*(.65+.28*z)*(.47+.53*abs(cos((1-z)*2.97))),s*(.65+.28*z),alpha);
     const shine=qBell(t,strike,.19);halo(g,ax+12*s,ay-118*s,71*s,['#cea0ff','#ff79c3','#71f1ff'][n],shine);
     star(g,ax+12*s,ay-118*s,28*s,shine,t*.28);
     haloRing(g,ax+12*s,ay-118*s,(36+98*away)*s,'#fff5d3',qBell(t,strike+.08,.28))
   }
 }
 function fragrance(g,t,ph,x,y,s,tilt,charge){
   const energy=brief?qGate(t,.28,4.46,.67):qGate(t,4.48,11.86,.72);
   const fy=y+48*s;
   if(!brief&&ph.pendant>0){
     props.vial(g,{x,y:y+25*s,sc:s*.72,pendant:true,roll:tilt,opacity:ph.pendant});
     star(g,x-25*s,y-37*s,14*s,ph.pendant,t)
   }
   if(energy>.01){
      for(let j=0;j<3;j++){
        const f=(t*.58+j/3)%1;
        haloRing(g,x,fy+111*s,(78+152*f)*s,'#9aeaff',energy*(1-f)*.91,.158)
      }
      for(let n=0;n<(weak?4:7);n++){
        const a=t*(.73+.062*n)+n*2.11,q=(.109+.046*sin(a*.91))*s;
        sprite(g,'dancer',x+cos(a)*(190+17*sin(n))*s,fy+(122*sin(a)-70)*s,sin(a*2)*.81,q*(.35+.65*abs(cos(4.2*a))),q,energy*.91)
      }
   }
   if(ph.pendant<1)props.vial(g,{...ph,x,y:fy,sc:s,roll:tilt,yaw:.124*cos(t*1.35),opacity:1-ph.pendant,charge:max(ph.charge,charge),pendant:false});
   if(energy>.002&&ph.open>.02){
      const cx=x+196*s*sin(tilt),cy=fy-192*s*cos(tilt);
      for(const sign of[-1,1]){
         g.save();g.globalAlpha=energy*.85;g.lineWidth=1;g.strokeStyle='#dcffff';g.beginPath();g.moveTo(cx,cy);
         g.bezierCurveTo(cx+sign*47*s,cy-101*s,cx+sign*102*s,cy-5*s,cx+sign*160*s,cy-63*s);g.stroke();
         for(let j=0;j<5;j++){
           const u=(t*.57+j/5)%1;star(g,cx+sign*145*s*u,cy-(70*u+22*sin(j*.12+3*u))*s,3.6,energy*sin(u*PI),t,'#dcffff')
         }g.restore()
      }
   }
 }
 function draw(t,force=false){
   const duet=qPairTime(t,brief),dial=jdDial(duet,brief),clock=brief?21.8/6.2*t:t;
   const closing=qEase(clock,19.1,21.68);
   const whole=force||t<=.001||t>=(brief?6.2:21.8);
   playhead=t;
   for(let j=0;j<cast.length;j++){
      const item=cast[j],{context:g,w,h}=item;if(!w||!h)continue;
      if(!whole&&item.visible===false&&item.last!==null)continue;
      const actual=brief?min(4.8,t*.91):min(t,j===2?18.8:j===3?17.8:18.6);
      const lit=max(qBell(clock,item.verse+.79,.57),qBell(clock,20.21,.46)*.45);
      const working=j<2?(dial.state!=='home'||(!brief&&duet<4.67)):j===2?(actual<(brief?4.79:12.43)):(actual<(brief?4.57:11.9));
      const state=whole||working||lit>.01;
      const key=state?'playing:'+t:'at-rest';
      if(!state&&item.last===key)continue;item.last=key;
      g.clearRect(0,0,w,h);
      const s=min(w/(j<2?360:j===2?428:366),h/(j<2?522:437))*(.956+.035*lit);
      const x=w*.5,y=h*(j===2?.514:.5),shade=item.d.ink;
      const phase=j<2?duet:actual,spin=state?.09*sin(phase*1.31+j)*(1-closing):0;
      const tilt=(j===0?-.145:j===1?.145:j===2?.09:-.12)+.45*spin;
      halo(g,x,y,213*s,shade,.14+lit*.42);
      const amp=max(lit,j<2?dial.flash*.88:brief?.1:qGate(phase,5.27,11.97,.83)*.6);
      if(amp>.01){
        ribbon(g,x,y,185*s,120*s,t*2.03+j,amp*.88,shade,j%2?-.21:.27);
        for(let a=0;a<5;a++)star(g,x+193*s*cos(a*1.49+t*.36),y+150*s*sin(a*1.49+t*.36),s*(7+a),amp,t*.52,shade)
      }
      if(j<2)watch(g,j,duet,dial,x,y,s,tilt,lit,amp);
      else if(j===2)flowerRod(g,actual,qCue('arcana',actual,brief),x,y,w,h,s,tilt,lit);
      else fragrance(g,actual,qCue('eclair',actual,brief),x,y,s,tilt,lit)
   }
 }

 return {draw,fit,captions,get seenHead(){return seenHead},dispose(){dead=true;visibility?.disconnect();for(const v of cast){v.prop.width=v.prop.height=1;if(v.underlay)v.underlay.width=v.underlay.height=1}}}
}

function mountSDQuint(win,raw,brief=false){
 const pick=sdReadChorus(raw),solver=pick?.solver||null;
 const kind=pick?'four':Object.keys(qRaw).find(k=>k!=='four'&&qRaw[k]===sdCaseNormalize(raw));
 if(!kind)throw new Error('没有对应的名侦探变身条目');
 const d=qPlayers[kind],all=kind==='four',doc=win.document,out=doc.getElementById('hcpcfx-out');if(!out)return;
 out.__pcCleanup?.();
 const make=(t,c,html='')=>{const node=doc.createElement(t);node.className=c;if(html)node.innerHTML=html;return node};
 const weak=!!win.__precurePreference?.economy||(win.navigator.hardwareConcurrency||8)<=4||(win.navigator.deviceMemory||6)<=3;
 const shell=make('div','jd-shell'),box=make('div','pcx jd q-effect q-'+kind+(weak?' eco':'')+(brief?' jd-brief pc75':'')),stage=make('canvas','jd-stage'),glass=make('canvas','jd-watch'),frame=make('div','jd-screen');
 const css=make('style','q-skin');css.textContent=QCSS;doc.head.append(css);
 Object.assign(box.dataset,{t:all?'合唱':'变身',id:d.tag,s:all?'名侦探光之美少女！':'Cure '+d.cure,series:'SD',character:all?'SD-01 SD-02 SD-03 SD-04':d.tag,device:all?'detective-quartet':kind==='arcana'?'shine-arcana-rod':'top-of-lily',edition:brief?'brief':'full'});
 shell.dataset.pc=d.tag;box.setAttribute('role','group');box.setAttribute('aria-label',all?'明智安娜、小林未来、森亚露露卡、帆羽来爱 · 四人合唱':d.name+' · Cure '+d.cure);
 if(brief)box.dataset.brief='';
 stage.setAttribute('aria-hidden','true');glass.setAttribute('aria-hidden','true');
 shell.append(box);out.replaceChildren(shell);
 const rail=make('div','jd-flourish','<svg viewBox="0 0 96 17" fill="none" aria-hidden="true"><g stroke="#ffdfac" stroke-width="1"><path d="M0 9H13L20 2L27 9L20 16L13 9M96 9H83L76 2L69 9L76 16L83 9"/><path d="M32 9Q40 0 48 9T64 9Q56 18 48 9T32 9"/><path d="M48 1L54 9L48 16L42 9Z" fill="#f1b7ee"/></g><path d="M7 5L10 9L7 13L4 9ZM89 5L92 9L89 13L86 9Z" fill="#fff9c9"/></svg>');
 const replay=make('button','jd-replay','<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="M4 9a8.55 8.55 0 1 1 .3 6.5M3.5 3.4v6.1h6.1"/></svg>');
 replay.type='button';replay.title='重放';replay.setAttribute('aria-label',all?'重放四人合唱':'重放');replay.hidden=true;
 const model=clueProps(win,kind,brief,weak);
 let captions,ensemble;
 if(!all){
    box.append(stage,glass,frame,rail,make('div','jd-enclosure'),replay);captions=qPanel(kind,brief,frame,make)
 }else{
    box.append(frame);ensemble=qChorus(win,frame,make,stage,glass,replay,brief,model,weak);captions=ensemble.captions
 }
 const art=clueScreen(win,kind,brief,weak,stage,glass,model,box);
 let time=0,raf=0,resizeRAF=0,prev=null,due=0,playing=true,manual=false,paused=false,visible=!doc.hidden,disposed=false,prepared=false,inspect=null,observer=null,inside=true;
 const timing=all?sdCaseTiming(true,brief,solver):null,answer=all?sdCaseReply(box,solver,true,brief,make):null;
 const duration=all?timing.duration:brief?d.short:d.time,interval=1000/(brief?15:weak?22:30);
 const reduce=win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const inkFinish=sdFinishInk(win,box,frame,false,reduce),restSky=sdRestingSky(win,box,stage,art,weak,brief,reduce);
 function paint(){
    if(disposed)return;
    const still=manual||!playing||time===0,clock=all?sdArtClock(time,brief):time;
    if(prepared){
       if(!ensemble||still||ensemble.seenHead)art.draw(clock,!inspect&&!reduce&&time>=duration,time);
       ensemble?.draw(clock,still)
    }
    if(!inspect){captions(clock,still,time);answer?.(time)}
    const end=!inspect&&time>=duration;
    inkFinish(end);restSky.set(end&&prepared,time);box.classList.toggle('still',paused&&!manual);replay.hidden=!end;
    if(out.dataset.done!=='1')out.dataset.done='1';flow.onprogress?.(time)
 }
 function run(){if(!disposed&&prepared&&!raf&&playing&&!manual&&!paused&&visible&&inside&&!inspect)raf=win.requestAnimationFrame(tick)}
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
 function stopClock(){if(raf)win.cancelAnimationFrame(raf);raf=0;prev=null}
 function hold(v){paused=!!v;restSky.freeze(paused);stopClock();box.classList.toggle('still',paused&&!manual);run()}
 function restart(){if(disposed||inspect)return;stopClock();time=0;playing=true;manual=false;paint();run()}
 function seek(t){if(disposed||inspect)return;stopClock();manual=true;time=Math.max(0,Math.min(duration,+t||0));playing=time<duration;paint()}
 function play(){manual=false;playing=time<duration;prev=null;run()}
 function watch(mode){
   if(disposed||brief||all)return;
   const was=!!inspect;inspect=mode||null;art.inspect(inspect);
   box.classList.toggle('inspecting',!!inspect);rail.hidden=!!inspect;stopClock();
   if(inspect&&!was)model.study().then(paint);
   if(was!==!!inspect&&prepared)art.fit(true);
   paint();run()
 }
 function fit(force=false){if(!disposed&&prepared){const update=art.fit(force);if(ensemble?.fit(force)||update)paint()}}
 const resize=new win.ResizeObserver(()=>{if(!resizeRAF)resizeRAF=win.requestAnimationFrame(()=>{resizeRAF=0;fit()})});
 function visibility(){visible=!doc.hidden;box.classList.toggle('away',!visible||!inside);stopClock();run()}
 function repeat(e){if(disposed||replay.hidden)return;e.stopPropagation();const event=new win.CustomEvent('sd-replay',{bubbles:true,cancelable:true});if(shell.dispatchEvent(event)){hold(false);restart()}}
 function dispose(){
   if(disposed)return;disposed=true;restSky.dispose();inkFinish.dispose();stopClock();if(resizeRAF)win.cancelAnimationFrame(resizeRAF);
   resize.disconnect();observer?.disconnect();doc.removeEventListener('visibilitychange',visibility);win.removeEventListener('pagehide',dispose);replay.removeEventListener('click',repeat);
   art.dispose();ensemble?.dispose();model.dispose();css.remove();shell.remove();
   if(out.__pcCleanup===dispose)delete out.__pcCleanup;if(win.__pc26Flow===flow)delete win.__pc26Flow
 }
 const flow=win.__pc26Flow={get skyFrames(){return restSky.frames},duration,solver:solver?.id||null,answerAt:solver?timing.start:null,suspend:hold,release:dispose,seek,play,restart,inspect:watch,get time(){return time},get paused(){return paused},get mobile(){return art.mobile},get ready(){return prepared},get accel(){return inspect?'layered-3d':'cached-3d'},tier:weak?'compact':'full',model:{device:box.dataset.device,pair:all?['SD-01','SD-02']:undefined,actors:box.dataset.character.split(' '),get sprites(){return model.layers},get paints(){return art.frames},get inspecting(){return!!inspect},get dial(){return all?jdDial(qPairTime(time,brief),brief):null}}};
 out.__pcCleanup=dispose;resize.observe(box);replay.addEventListener('click',repeat);doc.addEventListener('visibilitychange',visibility);win.addEventListener('pagehide',dispose,{once:true});
 if(win.IntersectionObserver){
    observer=new win.IntersectionObserver(([e])=>{if(e&&inside!==e.isIntersecting){inside=e.isIntersecting;visibility()}},{rootMargin:'40px'});observer.observe(box)
 }
 if(reduce){time=duration;playing=false}
 paint();model.ready.then(()=>{if(!disposed){prepared=true;fit(true);paint();run();doc.fonts?.ready.then(()=>{if(!disposed&&brief)fit(true)})}}).catch(e=>{if(!disposed){box.dataset.error='image';win.console.error('道具加载失败',e.message)}});
 return shell
}

export { mountSDQuint as mount };
