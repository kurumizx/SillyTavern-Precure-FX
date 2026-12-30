/** Binary packs contain a small JSON index followed by original image bytes.
 * Each $ entry maps to [start,end,mime]. Only the referenced pack is fetched.
 * Frames share object URLs while mounted. A bounded grace period covers scrolling back.
 */
const packs = new Map();
const revive = async (name) => {
    if (!/^(?:hc-(?:bell|orchestra)|hp-cards|tr-(?:sea|compact|concert|banner|ring[0-4])|gp-palace|title-logos)$/.test(name)) throw Error('Unknown image pack');
    const url = new URL('./' + name + '.bin?v=1.1.0', import.meta.url);
    const response = await fetch(url, {credentials:'same-origin'});
    if (!response.ok) throw Error(name+' '+response.status);
    const data = await response.blob();
    if (data.size < 8 || data.size > 5000000) throw Error('Unexpected pack size');
    const header = new DataView(await data.slice(0,4).arrayBuffer()).getUint32(0,true);
    if (header<2 || header>data.size-4 || header>180000) throw Error('Invalid image index');
    const base=4+header, refs=new Map(), free=()=>{for(const url of refs.values())URL.revokeObjectURL(url);refs.clear()};
    try {
        const content=JSON.parse(await data.slice(4,base).text(),(key,part)=>{
            if(!Array.isArray(part?.$))return part;
            const [lo,hi,kind]=part.$;
            if(!Number.isSafeInteger(lo)||!Number.isSafeInteger(hi)||lo<0||hi<=lo||hi+base>data.size||!['webp','png','jpeg'].includes(kind))throw Error('Invalid image range');
            if(!refs.has(lo))refs.set(lo,URL.createObjectURL(data.slice(base+lo,base+hi,'image/'+kind)));
            return refs.get(lo);
        });
        return {content,free};
    }catch(error){free();throw error}
};
function acquire(name,lease){
    let slot=packs.get(name);
    if(!slot){
        slot={users:0,timer:0,load:revive(name)};
        packs.set(name,slot);
        slot.load.catch(()=>{if(packs.get(name)===slot)packs.delete(name)});
    }
    clearTimeout(slot.timer);slot.users++;
    lease.push(()=>{
        if(--slot.users>0)return;
        slot.timer=setTimeout(()=>{
            if(slot.users||packs.get(name)!==slot)return;
            packs.delete(name);slot.load.then(v=>v.free(),()=>{});
        },4300);
    });
    return slot.load.then(handle=>handle.content);
}
export function freeAll(){
    for(const item of packs.values()){clearTimeout(item.timer);item.load.then(v=>v.free(),()=>{})}
    packs.clear();
}
export function titleArt(){
    return acquire('title-logos',[]);
}
export function reserve(scene) {
    const lease=[],data={};
    let closed=false;
    const use=(name,field)=>acquire(name,lease).then(value=>{if(!closed)data[field]=value});
    const release=()=>{if(!closed){closed=true;for(const fn of lease)fn()}};
    const tasks=[];
    const tag=scene.raw.replace(/^净化/,'技能').replace(/\n/g,':');
    if(scene.sid===5 && /黄金强力爆发|闪耀超强音波|撼心交响曲/.test(tag)){
        tasks.push(use('hc-bell','bell'));
        if(tag.includes('撼心交响曲'))tasks.push(use('hc-orchestra','orchestra'));
    }
    if(scene.sid===9)tasks.push(use('hp-cards','hp'));
    if(scene.sid===10 && /樱花湍流|珊瑚漩涡|银河合唱|赤红日珥|辉煌希望|宏伟之春|宏伟解放|万圣闪电/.test(tag))tasks.push(use('gp-palace','studio'));
    if(scene.sid===16){
        if(tag==='合唱:TR'||/^变身:TR-0[1-5]$/.test(tag)){
            const cast=tag==='合唱:TR'?[0,1,2,3,4]:[Number(tag.slice(-1))-1];
            const need=cast.map(i=>'tr-ring'+i);
            if(cast.some(n=>n<4))need.push('tr-compact');
            if(cast.includes(4))need.push('tr-sea');
            if(cast.length>1)tasks.push(use('tr-banner','depth'));
            tasks.push(Promise.all(need.map(k=>acquire(k,lease))).then(parts=>{data.rings=Object.assign({},...parts)}));
        }
        if(/^技能:TR:(?:混合热带|陆地活力节拍|超级热情天堂|海洋活力节拍)$/.test(tag)){
            tasks.push(acquire('tr-concert',lease).then(part=>{Object.assign(data,part)}));
        }
    }
    return {loaded:Promise.all(tasks).then(()=>data),release};
}
