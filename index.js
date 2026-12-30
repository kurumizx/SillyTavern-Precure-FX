/**
 * Precure FX. Only the selected card's existing, locally rendered reply nodes are
 * candidates. A registry resolves a tag to a fixed scene before anything is loaded.
 */
import { reserve, titleArt, freeAll } from './assets.js?v=1.1.0';
const KEY = 'precure_fx';
const REV = '1.1.0';
const ownName = decodeURIComponent(new URL('.', import.meta.url).pathname.split('/').filter(Boolean).at(-1));
const supported = new Set(['auto', 'full', 'brief', 'off']);
const ctx = () => window.SillyTavern?.getContext?.();
const cardName = '光之美少女·全系列2.6（双特效切换版）';
const base = new URL('.', import.meta.url);
const localUrl = file => new URL(file + '?v=' + REV, base).href;
const tagged = /[【\[]\s*((?:技能|净化|变身|合唱|最终|形态|强化)\s*[:：]\s*[^【】\[\]<>\r\n]{1,200}?)\s*[】\]]/gu;
const quick = /[【\[]\s*(?:技能|净化|变身|合唱|最终|形态|强化)\s*[:：]/u;
const exclude = 'textarea,input,code,pre,script,style,button,select,a,iframe,details,summary,[contenteditable="true"],.mes_reasoning,.mes_edit,.pc26fx-scene';
const records = new Set();
const registered = new WeakMap();
const pending = new Set();
const events = [];
const runtime = { alive: false, mode: 'auto', economy: false, init: false };
const active = new Set();
let routes, routeTask, seasons, art, artTask, widthQuery, observer, edge;
let execution = 0, due = 0, scanAll = false, scheduled = 0, generation = 0;
let session = '', readyTick, waitingSettings = false, balanceTick = 0, picked = null;
const groups = new Map();
const dirty = new Set();
const i18n = (id, fallback) => {
    const s = ctx()?.translate?.(fallback, 'pc26fx_' + id);
    return s && s !== 'pc26fx_' + id ? s : fallback;
};
function isCard() {
    const c = ctx();
    if (!c || c.groupId != null || c.characterId == null) return false;
    const a = c.characters?.[c.characterId];
    const data = a?.data || a;
    return data?.extensions?.[KEY]?.edition === 'pc26' || data?.name === cardName || a?.name === cardName;
}
function idNow() {
    const c = ctx();
    return isCard() ? [c.characterId, c.getCurrentChatId?.() || c.chatId || ''].join('/') : '';
}
function low() {
    return Number(navigator.deviceMemory || 8) <= 4 || Number(navigator.hardwareConcurrency || 8) <= 4;
}
function isTouch() {
    return !!widthQuery?.matches || (navigator.maxTouchPoints > 0 && /Mobile|Android|iPhone|iPad/i.test(navigator.userAgent));
}
function effective() {
    if (runtime.mode !== 'auto') return runtime.mode;
    return low() || isTouch() ? 'brief' : 'full';
}
function saveSettings() {
    const c = ctx();
    if (!c?.extensionSettings) return;
    c.extensionSettings[KEY] = { ...c.extensionSettings[KEY], mode: runtime.mode, economy: runtime.economy };
    c.saveSettingsDebounced?.();
}
async function getJson(file) {
    const response = await fetch(localUrl(file), { credentials: 'same-origin', cache: 'default' });
    if (!response.ok) throw new Error('Missing extension asset ' + file);
    return response.json();
}
const logoProvider = Object.freeze({
    async get(n) {
        if (!Number.isInteger(n) || n < 0 || n >= 23 || !runtime.alive) return '';
        if (n === 22) return localUrl('detective/title.webp');
        if (!artTask) artTask = titleArt().catch(e => { artTask = null; throw e; });
        art = await artTask;
        return art[n] || '';
    },
});
function status() {
    const label = document.getElementById('pc26fx-status');
    const helper = document.getElementById('pc26fx-helper');
    const names = { full: i18n('full','完整特效'), brief: i18n('brief','简略特效'), off: i18n('off','关闭特效') };
    if (label) label.textContent = (isCard() ? names[effective()] : i18n('standby','等待打开双特效角色卡')) + ' · v' + REV;
    if (helper) helper.textContent = window.TavernHelper?.setChatMessages ? i18n('helperReady','酒馆助手已就绪') : i18n('helperMissing','开场选择和卡内脚本需要启用酒馆助手。');
}
function syncControls() {
    const m = document.getElementById('pc26fx-mode'), e = document.getElementById('pc26fx-economy');
    if (m) m.value = runtime.mode;
    if (e) e.checked = runtime.economy;
    status();
}
async function settingsPanel() {
    if (waitingSettings || document.getElementById('pc26fx-settings')) return;
    const parent = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (!parent) return;
    waitingSettings = true;
    try {
        const c = ctx();
        const html = await c.renderExtensionTemplateAsync('third-party/' + ownName, 'settings');
        if (!runtime.alive || document.getElementById('pc26fx-settings')) return;
        const template = document.createElement('template');
        template.innerHTML = html;
        const panel = template.content.querySelector('#pc26fx-settings');
        if (!panel) return;
        const m = panel.querySelector('#pc26fx-mode'), e = panel.querySelector('#pc26fx-economy');
        m.addEventListener('change', () => {
            runtime.mode = supported.has(m.value) ? m.value : 'auto';
            saveSettings(); redraw();
        });
        e.addEventListener('change', () => {
            runtime.economy = e.checked;
            saveSettings(); redraw();
        });
        panel.querySelector('#pc26fx-reload').addEventListener('click', redraw);
        parent.appendChild(panel);
        syncControls();
    } catch (e) {
        console.warn('[Precure FX] Settings failed to load', e.message);
    } finally { waitingSettings = false; }
}
function loadRoutes() {
    if (!routeTask) routeTask = Promise.all([import('./routes.js?v=1.1.0'),getJson('seasons.json')])
        .then(([engine, ids]) => { routes = engine; seasons = ids; })
        .catch(error => { routeTask = null; throw error; });
    return routeTask;
}
function artBundle(sid) {
    if (!groups.has(sid)) {
        const file = 'brief-' + String(sid).padStart(2,'0') + '.json';
        const work = getJson(file).then(pack => {
            if (pack.sid !== sid || !pack.data?.units) throw new Error('Invalid scene pack');
            return pack;
        }).catch(error => { groups.delete(sid); throw error; });
        groups.set(sid,work);
        if (groups.size > 3) groups.delete(groups.keys().next().value);
    }
    return groups.get(sid);
}
const detectiveScenes = Object.freeze({
    shadow: () => import('./detective/shadow.js?v=1.1.0'),
    pair: () => import('./detective/pair.js?v=1.1.0'),
    lilies: () => import('./detective/lilies.js?v=1.1.0'),
    skills: () => import('./detective/skills.js?v=1.1.0'),
    forms: () => import('./detective/forms.js?v=1.1.0'),
});
async function prepare(row, mode) {
    const id = row.sid;
    if (id === 22 && Object.hasOwn(detectiveScenes, row.part)) {
        const scene = await detectiveScenes[row.part]();
        return w => scene.mount(w,row.raw,mode === 'brief');
    }
    if (!Number.isInteger(id) || id < 1 || id > 21) throw new Error('Unknown season');
    if (mode === 'brief') {
        const [engine,pack] = await Promise.all([import('./brief-runtime.js?v=1.1.0'),artBundle(id)]);
        return w => engine.mount(w,row.raw,pack);
    }
    const file = 'full-' + String(id).padStart(2,'0') + '.js';
    const assets=reserve(row);row.lease=assets;
    const [engine,common,images] = await Promise.all([
        import(localUrl(file)), import('./full-runtime.js?v=1.1.0'),
        assets.loaded,
    ]);
    return w => { w.__pc26Art=images;return engine.mount(w,row.raw,common.default); };
}
function valid(row) {
    return runtime.alive && row.el.isConnected && records.has(row) && row.session === session;
}
function release(row) {
    row.ticket++;
    pending.delete(row); active.delete(row);
    clearTimeout(row.timer); row.timer = 0;
    row.lease?.release();row.lease=null;
    row.size?.disconnect(); row.size = null;
    const f = row.frame;
    if (f) {
        try {
            const w = f.contentWindow;
            w?.__pc26Flow?.release?.();
            w?.document.getElementById('hcpcfx-out')?.__pcCleanup?.();
        } catch {}
        f.remove(); row.frame = null;
    }
    row.loading = false;
    row.el.dataset.pc26fxStatus = 'idle';
    row.plate.style.minHeight = Math.max(82,row.height) + 'px';
}
function forget(row, restore) {
    if (!records.delete(row)) return;
    observer?.unobserve(row.el); edge?.unobserve(row.el);
    registered.delete(row.el); release(row);
    if (restore && row.el.isConnected) row.el.replaceWith(document.createTextNode(row.original));
}
function trim() {
    for (const row of records) if (!row.el.isConnected) forget(row,false);
}
// Preserve the reader's position when a line of text expands to a card.
function preservePosition() {
    const chat = document.getElementById('chat');
    if (!chat || !chat.clientHeight) return () => {};
    if (chat.scrollHeight - chat.scrollTop - chat.clientHeight < 24) {
        return () => { chat.scrollTop = chat.scrollHeight; };
    }
    const top = chat.getBoundingClientRect().top;
    const first = Array.from(chat.querySelectorAll('.mes')).find(m => m.getBoundingClientRect().bottom > top+12);
    if (!first) return () => {};
    const before = first.getBoundingClientRect().top;
    return () => {
        if (!first.isConnected) return;
        const change = first.getBoundingClientRect().top - before;
        if (Math.abs(change) > 1) chat.scrollTop += change;
    };
}
function balance() {
    if (balanceTick || !active.size) return;
    balanceTick=requestAnimationFrame(()=>{
        balanceTick=0;
        const limit=runtime.economy?1:(low()||isTouch()?2:3);
        const list=[...active].filter(r=>valid(r)&&r.visible&&r.frame);
        const view=document.getElementById('chat')?.getBoundingClientRect();
        if(!view)return;
        const scored=list.map(r=>{
            const b=r.el.getBoundingClientRect();
            const area=Math.max(0,Math.min(b.bottom,view.bottom)-Math.max(b.top,view.top));
            return [r,(r===picked?1e6:0)+area-.1*Math.abs(b.top+b.bottom-view.top-view.bottom)]
        }).sort((a,b)=>b[1]-a[1]);
        scored.forEach(([r],n)=>freeze(r,document.hidden || n>=limit));
    });
}
function freeze(row, locked) {
    const w = row.frame?.contentWindow;
    if (!w) return;
    // Do not strand a secondary card at the zero-opacity frame of its introduction.
    if (locked) for(const a of w.document.getAnimations?.() || []) {
        if (/^(?:fadeup|fadeUp|fadeIn)$/i.test(a.animationName || '')) {
            try { a.finish(); } catch {}
        }
    }
    if (w.__pc26Flow) {
        if (row.sid===22) w.document.documentElement.classList.toggle('pc-paused',locked);
        w.__pc26Flow.suspend(locked);
    }
    else {
        if (locked) w.document.documentElement.classList.add('pc26fx-frozen');
        else w.document.documentElement.classList.remove('pc26fx-frozen');
    }
}
function updateVisibility(row) {
    if (!row || !valid(row)) return;
    if (row.visible && !document.hidden) {
        clearTimeout(row.timer); row.timer = 0;
        if (row.frame && !row.loading) { active.add(row); freeze(row,false); }
        else if (!row.loading && !row.failed) enqueue(row);
    } else {
        pending.delete(row); active.delete(row); if(picked===row)picked=null; freeze(row,true);
        if (row.frame && !row.timer) row.timer = setTimeout(() => {
            row.timer = 0;
            if (!row.visible || document.hidden) release(row);
        }, (low() || runtime.economy || isTouch()) ? 3300 : 11500);
    }
    balance();
}
function enqueue(row) {
    if (row.loading || row.frame || row.failed || !valid(row)) return;
    pending.add(row);
    pump();
}
function pump() {
    if (due || execution || !pending.size || document.hidden) return;
    due = requestAnimationFrame(() => {
        due = 0;
        let row;
        for (const item of pending) {
            if (!valid(item) || !item.visible || item.frame || item.loading) { pending.delete(item); continue; }
            if (!row || (item.priority && !row.priority)) row = item;
        }
        if (!row) return;
        pending.delete(row); row.priority = false;
        execution++;
        mount(row).finally(() => { execution--; pump(); });
    });
}
function placeholder(row, error) {
    row.plate.replaceChildren();
    const label=document.createElement('span');
    label.textContent = error ? i18n('failure','特效加载失败') + ' · ' + row.original : row.original;
    row.plate.append(label);
    if (error) {
        const retry=document.createElement('button');
        retry.type='button';retry.className='interactable';retry.textContent=i18n('retry','重试');
        retry.addEventListener('click',()=>{row.failed=false;row.priority=true;placeholder(row,false);enqueue(row)});
        row.plate.append(retry);
    }
}
async function mount(row) {
    const turn=++row.ticket,mode=effective();
    row.loading=true;row.el.dataset.pc26fxStatus='loading';
    try {
        const draw=await prepare(row,mode);
        if (turn!==row.ticket || !valid(row) || mode!==effective() || !row.visible || document.hidden) return;
        const f=document.createElement('iframe');
        // Only a resolved, bundled renderer can populate this empty document.
        // A scripting-disabled sandbox renders canvas fallback content in Chromium.
        f.referrerPolicy = 'no-referrer';
        f.setAttribute('scrolling','no');
        f.setAttribute('title',row.original);f.className='pc26fx-frame';
        f.style.height='1px';f.style.position='absolute';f.style.visibility='hidden';f.style.inset='0 auto auto 0';
        row.frame=f;row.el.appendChild(f);
        const w=f.contentWindow,d=w.document;
        const policy=d.createElement('meta');
        policy.httpEquiv='Content-Security-Policy';
        policy.content="default-src 'none'; script-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; connect-src 'none'";
        d.head.prepend(policy);
        const pref=runtime.economy || low();
        w.__precurePreference={economy:pref};
        const baseStyle=d.createElement('style');
        baseStyle.textContent='html,body{margin:0;padding:0;background:transparent;overflow:hidden;min-width:0;-webkit-text-size-adjust:100%;text-size-adjust:100%}#hcpcfx-out{display:flow-root;min-width:0}.pc26fx-frozen *,.pc26fx-frozen *::before,.pc26fx-frozen *::after{animation-play-state:paused!important}#hcpcfx-out[data-pc-sleep] .pcx :is(.bk,.skgrp,.ww-team){opacity:1!important}';
        d.head.appendChild(baseStyle);
        const output=d.createElement('div');output.id='hcpcfx-out';d.body.appendChild(output);
        await draw(w);
        if (turn!==row.ticket || !valid(row) || f!==row.frame) return;
        const art=output.querySelector('.pcx') || output.querySelector('.t6-pc')?.shadowRoot?.querySelector('.pcx');
        if (!art || output.dataset.error) throw new Error('Empty card');
        function fit() {
            if (row.frame!==f || !f.isConnected) return;
            const height=Math.ceil(output.getBoundingClientRect().height)+2;
            if (height>24 && height<18000 && f.style.height!==height+'px'){
                const restore = f.style.position==='absolute'?null:preservePosition();
                row.height=height;f.style.height=height+'px';restore?.();
            }
        }
        fit();
        const reposition=preservePosition();
        f.style.removeProperty('position');f.style.removeProperty('inset');f.style.removeProperty('visibility');
        row.el.dataset.pc26fxStatus='live';row.el.dataset.pc26fxMode=mode;
        reposition();
        d.addEventListener('pointerdown',()=>{if(row.visible){picked=row;balance()}},{passive:true});
        row.size=new ResizeObserver(fit);row.size.observe(output);
        d.fonts?.ready.then(fit).catch(()=>{});
        if (row.visible) active.add(row);
        freeze(row,!row.visible || document.hidden);
        balance();
    } catch (e) {
        if (!valid(row) || turn!==row.ticket) return;
        release(row);row.failed=true;
        row.el.dataset.pc26fxStatus='failure';placeholder(row,true);
        console.warn('[Precure FX] Scene unavailable',row.sid,e.message);
    } finally {
        if (row.ticket===turn){row.loading=false;if(!row.frame){row.lease?.release();row.lease=null}}
        if (row.frame && !row.visible)updateVisibility(row);
    }
}
function createScene(original,hit) {
    const sid=seasons[hit.engine],el=document.createElement('span'),plate=document.createElement('span');
    const estimate=routes.heights[hit.id] || [240,280];
    const mobile=isTouch();
    const height=effective()==='brief' && sid!==22?150:Math.max(80,estimate[mobile?0:1]);
    el.className='pc26fx-scene';el.dataset.pc26fxStatus='idle';el.dataset.pc26fxId=String(hit.id);
    el.setAttribute('role','group');el.setAttribute('aria-label',original);
    plate.className='pc26fx-plate';plate.style.minHeight=height+'px';
    el.append(plate);
    const row={el,plate,sid,original,raw:hit.raw,part:hit.part,session,height,visible:false,frame:null,loading:false,timer:0,ticket:0,failed:false,priority:false};
    placeholder(row,false);registered.set(el,row);records.add(row);
    return row;
}
function scanText(area) {
    if (!quick.test(area.textContent)) return;
    const walker=document.createTreeWalker(area,NodeFilter.SHOW_TEXT);
    const todo=[];
    for(let n=walker.nextNode();n;n=walker.nextNode()){
        if(quick.test(n.nodeValue) && !n.parentElement?.closest(exclude))todo.push(n);
    }
    for(const n of todo){
        const value=n.nodeValue,frag=document.createDocumentFragment(),added=[];
        let end=0;
        for(const token of value.matchAll(tagged)){
            const hit=routes.resolve(token[1]);
            if(!hit||!seasons[hit.engine])continue;
            if(token.index>end)frag.append(document.createTextNode(value.slice(end,token.index)));
            const row=createScene(token[0],hit);frag.append(row.el);added.push(row);end=token.index+token[0].length;
        }
        if(!added.length)continue;
        if(end<value.length)frag.append(document.createTextNode(value.slice(end)));
        n.replaceWith(frag);
        for(const r of added){observer.observe(r.el);edge.observe(r.el)}
    }
}
function watch() {
    if(observer)return;
    observer=new IntersectionObserver(entries=>{
        for(const rec of entries){
            const row=registered.get(rec.target);if(!row)continue;
            row.visible=rec.isIntersecting && rec.intersectionRect.height>0;
            updateVisibility(row);
        }
        const cap=(runtime.economy||low()||isTouch())?3:6;
        const retained=[...records].filter(r=>r.frame&&!r.visible&&!r.loading);
        while(retained.length>Math.max(1,cap-active.size))release(retained.shift());
    },{root:null,threshold:0});
    edge=new IntersectionObserver(entries=>{
        for(const e of entries){
            const r=registered.get(e.target);
            if(!r || e.isIntersecting || r.visible)continue;
            if(r.frame&&!r.loading)release(r);
        }
    },{root:document.getElementById('chat'),rootMargin:'650px 0px'});
}
function clearAll(restore=true) {
    generation++;
    pending.clear();dirty.clear();scanAll=false;picked=null;
    if(balanceTick)cancelAnimationFrame(balanceTick);balanceTick=0;
    if(due)cancelAnimationFrame(due);due=0;
    for(const r of [...records])forget(r,restore);
    observer?.disconnect();edge?.disconnect();observer=null;edge=null;
}
async function scan() {
    scheduled=0;const id=idNow();
    if(session!==id){clearAll();session=id;scanAll=true}
    trim();
    if(!id||!runtime.alive||effective()==='off')return;
    const turn=generation;
    const all=scanAll||!dirty.size,ids=[...dirty];dirty.clear();scanAll=false;
    const chat=document.getElementById('chat');if(!chat)return;
    const list=all?[...chat.querySelectorAll('.mes .mes_text')]:ids.flatMap(i=>Array.from(chat.querySelectorAll('.mes[mesid="'+i+'"] .mes_text')));
    const target=list.filter(t=>{
        const m=t.closest('.mes');const msg=ctx()?.chat?.[Number(m.getAttribute('mesid'))];
        if(m.getAttribute('is_user')==='true'||m.getAttribute('is_system')==='true'||msg?.is_user||msg?.is_system)return false;
        return quick.test(t.textContent)
    });
    if(!target.length)return;
    try{
        await loadRoutes();
        if(turn!==generation||!runtime.alive||idNow()!==session||effective()==='off')return;
        watch();
        const restore=preservePosition();
        for(const el of target)if(el.isConnected)scanText(el);
        restore();
    }catch(e){console.warn('[Precure FX] Registry unavailable',e.message)}
}
function schedule(id) {
    if(!runtime.alive)return;
    if(Number.isInteger(id)&&id>=0)dirty.add(id);else scanAll=true;
    if(!scheduled)scheduled=requestAnimationFrame(scan)
}
function redraw() {
    const restore=preservePosition();
    if (effective()!=='off' && isCard() && idNow()===session && records.size) {
        generation++;
        for(const row of records){
            release(row);row.failed=false;placeholder(row,false);
            if(row.visible)enqueue(row)
        }
    }else clearAll(true);
    restore();syncControls();schedule()
}
function visibility() {
    for(const r of records)if(r.visible)updateVisibility(r);
    if(!document.hidden)pump()
}
function viewportChange() {if(runtime.mode==='auto')redraw()}
function init() {
    const c=ctx();
    if(!c?.eventSource||!c?.eventTypes||!c?.extensionSettings||runtime.init)return;
    runtime.init=true;runtime.alive=true;
    const prefs=c.extensionSettings[KEY]||{};
    runtime.mode=supported.has(prefs.mode)?prefs.mode:'auto';runtime.economy=prefs.economy===true;
    widthQuery=matchMedia('(max-width: 700px)');widthQuery.addEventListener?.('change',viewportChange);
    const listen=(type,fn)=>{
        if(c.eventTypes[type]){c.eventSource.on(c.eventTypes[type],fn);events.push([c.eventSource,c.eventTypes[type],fn])}
    };
    const refresh=()=>{status();schedule()};
    for(const type of ['APP_READY','CHAT_CHANGED','CHAT_LOADED','MORE_MESSAGES_LOADED','CHARACTER_FIRST_MESSAGE_SELECTED'])listen(type,refresh);
    for(const type of ['CHARACTER_MESSAGE_RENDERED','MESSAGE_UPDATED','MESSAGE_SWIPED','MESSAGE_EDITED'])listen(type,schedule);
    listen('MESSAGE_DELETED',trim);listen('GENERATION_ENDED',()=>schedule());
    document.addEventListener('visibilitychange',visibility);
    window.PrecureFXAssets=logoProvider;
    window.dispatchEvent(new Event('precure-fx-assets'));
    settingsPanel();schedule();
    readyTick=setTimeout(()=>{if(runtime.alive){settingsPanel();status();schedule()}},1200)
}
export function activate(){init()}
export function disable(){
    runtime.alive=false;runtime.init=false;clearTimeout(readyTick);
    if(scheduled)cancelAnimationFrame(scheduled);scheduled=0;
    clearAll(true);groups.clear();freeAll();artTask=null;art=null;
    if(window.PrecureFXAssets===logoProvider)delete window.PrecureFXAssets;
    for(const [src,name,fn]of events.splice(0))src.removeListener?.(name,fn);
    widthQuery?.removeEventListener?.('change',viewportChange);
    document.removeEventListener('visibilitychange',visibility);
    document.getElementById('pc26fx-settings')?.remove()
}
export function clean(){
    const c=ctx();
    if(c?.extensionSettings){delete c.extensionSettings[KEY];c.saveSettingsDebounced?.()}
    runtime.mode='auto';runtime.economy=false;
    if(runtime.alive)redraw()
}
// Older clients load the module without calling lifecycle hooks.
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
else queueMicrotask(init);
