'use client';
/* eslint-disable */
/**
 * App Studio: the layout pieces of 2026-12-22 as the phone preview draws them, and the two
 * settings that are lists (a bar's items, the icon of each menu). Everything they use is
 * defined in the backend's appStudioCatalog.js. Colours arrive resolved for light or dark.
 */
import React,{useId,useLayoutEffect,useRef,useState} from 'react';
import {ChevronDown,ChevronRight,ChevronUp,Heart,Plus,Trash2,Wand2} from 'lucide-react';

const isSet=v=>Array.isArray(v)?v.length>0:v!==undefined&&v!==null&&v!=='';
/** Does this setting matter now? (`showIf`: another setting has one of these values) */
export const applies=(p,w)=>Object.entries(p.showIf||{}).every(([k,values])=>values.includes(w[k])||(values.includes('set')&&isSet(w[k])));
/** The first of these icons the theme's library has. */
export const pickIcon=(names,lib)=>(names||[]).find(n=>lib.iconNames.includes(n))||'';
const baseSlug=s=>s.replace(/-\d+$/,'');

/** Every menu the library has a fitting icon for. */
export const suggestedMenuIcons=(menus,lib)=>Object.fromEntries(Object.entries(menus).map(([slug,m])=>[slug,pickIcon(m.icons,lib)]).filter(([,icon])=>icon).map(([slug,icon])=>[slug,{icon}]));

/** The items a new bar or a new pair of floating buttons starts with. */
export function startItems(type,lib,screens){
 const any=lib.iconNames[0]||'star',icon=(...names)=>pickIcon(names,lib)||any;
 const page=(target)=>({type:'open_app_page',target});
 if(type==='top_buttons')return [{side:'left',icon:icon('back','arrow-left','chevron-left'),label:'Back',action:{type:'go_back',target:null}},{side:'right',icon:icon('bell'),label:'Notifications',action:page('notifications')}];
 return [
  {icon:icon('home'),activeIcon:icon('home_filled','home'),label:'Home',action:{type:'navigate',target:screens[0].id}},
  {icon:icon('my_events','calendar-days'),activeIcon:icon('my_events_filled','calendar-days'),label:'My Events',action:page('my_events')},
  {icon:icon('scan_qr','qr-code','scan'),label:'Scan QR',raised:true,action:page('scan_qr')},
  {icon:icon('bell'),activeIcon:icon('bell_filled','bell'),label:'Notifications',action:page('notifications')},
  {icon:icon('settings'),activeIcon:icon('settings_filled','settings'),label:'Settings',action:page('settings')},
 ];
}

/* ------------------------------------------------------------- preview -- */

/** The curve of AppCurvedPhotoHero in the mobile app, in shares of the width and height. */
function curvePath(curve,right){
 const a=Math.min(1,Math.max(0,curve/100)),inner=.47,top=inner+.2*a,bottom=inner+.14*a;
 const x=v=>(right?v:1-v).toFixed(4),mix=(p,q,t)=>p+(q-p)*t;
 return {free:inner,edge:`M${x(top)} 0C${x(mix(top,inner,.7))} .07 ${x(inner)} .22 ${x(inner)} .4C${x(inner)} .62 ${x(mix(inner,bottom,.6))} .72 ${x(bottom)} 1`,close:right?'L1 1L1 0Z':'L0 1L0 0Z'};
}
/** "A & B" on two lines, the & kept with the first name. */
const nameLines=raw=>{const t=(raw||'').trim(),i=t.indexOf(' & ');return i>0?[t.slice(0,i)+'\u00A0&',t.slice(i+3)]:t?[t]:[]};

/** Preview only, never saved: what an event's own pictures look like (free Pexels photos). */
const SAMPLE_PHOTO='/images/app-studio/sample-couple.webp',SAMPLE_VENUE='/images/app-studio/sample-venue.webp';

/** Runs `measure` now, and again when the theme's font has loaded. */
function useMeasure(measure,deps){
 useLayoutEffect(()=>{measure();document.fonts.addEventListener('loadingdone',measure);return()=>document.fonts.removeEventListener('loadingdone',measure)},deps);
}
/** Words on one line: smaller when the column is too narrow for them. */
function OneLine({children,width,size,style}){
 const ref=useRef(null);
 useMeasure(()=>{const el=ref.current;el.style.fontSize=size+'px';if(el.offsetWidth>width)el.style.fontSize=size*width/(el.offsetWidth+1)+'px'},[children,width,size,style.fontFamily]);
 return <div style={style}><span ref={ref} style={{display:'inline-block',whiteSpace:'nowrap'}}>{children}</span></div>;
}
/** Wrapped words in a box as wide as their longest line, so an icon beside them stays close. */
function Hug({children,font,width}){
 const ref=useRef(null);
 useMeasure(()=>{const el=ref.current;el.style.width='';const range=document.createRange();range.selectNodeContents(el);const scale=el.getBoundingClientRect().width/el.offsetWidth||1;el.style.width=Math.ceil(Math.max(0,...[...range.getClientRects()].map(b=>b.width))/scale)+1+'px'},[children,font,width]);
 return <span ref={ref}>{children}</span>;
}

/** Is this #RRGGBB a dark colour? */
const isDark=hex=>{const n=parseInt((hex||'#ffffff').slice(1),16);return (.299*(n>>16)+.587*(n>>8&255)+.114*(n&255))<128};

export function CurvedHero({w,lib,hasButton}){
 const id=useId().replace(/[^a-zA-Z0-9]/g,''),right=w.photoSide!=='left',c=curvePath(w.curve??100,right);
 const lines=nameLines(w.text),longest=Math.max(1,...lines.join(' ').split(' ').map(s=>s.length)),column=lib.width*c.free-32;
 const size=Math.min(36,column/(longest*.56)),night=isDark(w.background),shade=w.topShade==='on'||(w.topShade!=='off'&&night);
 return <div className="part-hero">
  <svg width="0" height="0" aria-hidden="true" style={{position:'absolute'}}><clipPath id={id} clipPathUnits="objectBoundingBox"><path d={c.edge+c.close}/></clipPath></svg>
  <div className="part-hero-photo" style={{clipPath:'url(#'+id+')'}}>
   <div style={{position:'absolute',top:0,bottom:0,width:(1-c.free)*100+'%',[right?'right':'left']:0}}>
    <img src={w.asset||SAMPLE_PHOTO} alt=""/>
    {shade&&<div className="part-hero-shade" style={{'--shade':night?'#000':w.background}}/>}
   </div>
  </div>
  {w.showAccentLine!==false&&<svg className="part-hero-line" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true" style={{transform:'translateX('+(right?-6:6)+'px)'}}><path d={c.edge} fill="none" stroke={w.accentColor} strokeWidth={w.accentLineWidth??1.5} vectorEffect="non-scaling-stroke"/></svg>}
  {w.bottomFade!==false&&<div className="part-hero-fade" style={{background:'linear-gradient(to bottom,transparent,'+w.background+')'}}/>}
  <div className="part-hero-words" style={{width:column,[right?'left':'right']:16,paddingTop:hasButton?48:0,color:w.textColor}}>
   {lines.length>0&&<div style={{fontFamily:lib.fonts.heading,fontSize:size,lineHeight:1.15,fontWeight:600,color:w.namesColor}}>{lines.map(l=><div key={l}>{l}</div>)}</div>}
   {lines.length>0&&(w.dateText||w.venueText)&&<div className="part-heart" style={{color:w.accentColor}}><i/><Heart size={13} style={{color:w.namesColor}}/><i/></div>}
   {w.dateText&&<OneLine width={column} size={15} style={{fontFamily:lib.fonts.heading,fontWeight:600}}>{w.dateText}</OneLine>}
   {w.venueText&&<div className="part-hero-venue">{w.icon&&<span style={{color:w.namesColor}}>{lib.icon(w.icon,15)}</span>}<Hug font={lib.fonts.body} width={column}>{w.venueText}</Hug></div>}
  </div>
 </div>;
}

export function CountdownCard({w,lib}){
 return <>{w.showPill!==false&&<div className="part-pill" style={{background:w.pillBackground,color:w.pillColor,fontFamily:lib.fonts.heading}}>{w.icon&&lib.icon(w.icon,17)}{w.title}</div>}
  <div className="part-count">{[['12','Days'],['08','Hours'],['45','Mins'],['10','Secs']].map(([n,l],i)=><div key={l} style={i&&w.separators!==false?{borderLeft:'1px solid '+w.lineColor}:undefined}><b style={{fontSize:w.fontSize*1.75}}>{n}</b><span style={{color:w.labelColor,fontSize:w.fontSize*.82}}>{l}</span></div>)}</div></>;
}

export function VenueCard({w,lib}){
 const side=w.photoSide||'right',photo=side!=='none',end=photo?(side==='right'?'paddingRight':'paddingLeft'):null;
 return <div className="part-venue" style={{minHeight:Math.max(56,(w.height||0)-w.padding*2)}}>
  {photo&&<div className="part-venue-photo" style={{[side]:-w.padding,top:-w.padding,bottom:-w.padding,borderRadius:side==='right'?`0 ${w.radius}px ${w.radius}px 0`:`${w.radius}px 0 0 ${w.radius}px`}}>
   <img src={w.asset||SAMPLE_VENUE} alt="" style={{maskImage:`linear-gradient(to ${side},transparent 2%,#000 55%)`}}/>
  </div>}
  <div className="part-venue-words" style={end?{[end]:'38%'}:undefined}>
   {w.icon&&<span style={{color:w.iconColor,alignSelf:'flex-start'}}>{lib.icon(w.icon,24)}</span>}
   <div><b style={{color:w.titleColor,fontFamily:lib.fonts.heading}}>{w.title}</b><span>{[w.text,w.subtitle].filter(Boolean).join(', ')}</span></div>
   {w.chevron!==false&&<ChevronRight size={18} style={{color:w.chevronColor}}/>}
  </div>
 </div>;
}

export function SectionTitle({w}){
 const line=w.showLines!==false&&<i style={{height:w.lineWidth??1,background:w.lineColor}}/>;
 return <div className="part-title">{line}<span>{w.text}</span>{line}</div>;
}

/** The menus of the preview: a sample of what a client could have switched on. */
const SAMPLE=['agenda','gallery','venue','wishes','family','live-streaming'];
export function MenuCards({w,lib,onTap}){
 const chosen=w.menuIcons||{},fallback=w.defaultIcon||pickIcon(lib.defaultMenuIcons,lib)||lib.iconNames[0];
 return <>{w.showTitle&&<div className="widget-head">{w.title}</div>}<div style={{display:'grid',gridTemplateColumns:'repeat('+w.columns+',minmax(0,1fr))',gap:w.gap??12}}>{SAMPLE.map(slug=>{const own=chosen[slug]||{},circle=w.iconStyle!=='plain';return <div key={slug} className="part-menu" onClick={onTap&&(e=>onTap(e,{type:'open_module',target:slug}))} style={{background:w.cardBackground,borderRadius:w.cardRadius??16,boxShadow:w.cardShadow!==false?'0 2px 8px #0000001f':'none'}}><span className="part-menu-icon" style={circle?{background:w.iconColor,color:w.circleIconColor}:{color:w.iconColor}}>{lib.icon(own.icon||fallback,circle?20:30)}</span><span>{own.label||lib.menus[slug]?.label||slug}</span></div>})}</div></>;
}

export function BottomBar({w,lib,onTap}){
 const own=w.items.findIndex(x=>x.action.type==='navigate'&&x.action.target===lib.screenId),current=own<0?0:own;
 return <div className="part-bottom">{w.items.map((x,i)=><div key={i} onClick={onTap&&(e=>onTap(e,x.action))} aria-current={i===current?'page':undefined} style={{color:i===current||x.raised?w.color:w.inactiveColor,fontWeight:i===current||x.raised?600:500}}>{x.raised?<b className="part-raised" style={{background:w.color,color:w.background}}>{lib.icon(x.icon,24)}</b>:lib.icon((i===current&&x.activeIcon)||x.icon,21)}<span>{x.label}</span>{w.indicator!==false&&!x.raised&&<i style={{background:i===current?w.color:'transparent'}}/>}</div>)}</div>;
}

export function TopButtons({w,lib,onTap}){
 return (w.items||[]).map(x=><span key={x.side} title={x.label} onClick={onTap&&(e=>onTap(e,x.action))} className="part-round" style={{[x.side]:0,width:w.size,height:w.size,background:w.background,color:w.color,boxShadow:w.shadow?'0 2px 8px #00000026':'none'}}>{lib.icon(x.icon,w.size*.5)}</span>);
}

/* ------------------------------------------------------------- settings -- */

/** An icon that opens the picker when pressed. */
function IconButton({label,value,onChange,lib,Picker,optional}){
 const [open,setOpen]=useState(false);
 return <div className="field"><button type="button" className="icon-open" aria-expanded={open} onClick={()=>setOpen(!open)}>{value?lib.icon(value,18):<Plus size={16}/>}<span>{label}{value?': '+value:optional?' (optional)':': choose'}</span><ChevronDown size={13}/></button>{open&&<Picker label={label} value={value} lib={lib} onChange={v=>{onChange(v);setOpen(false)}}/>}</div>;
}

const ACTION_NAMES={go_back:'Go back',navigate:'Open a screen of this design',open_module:'Open an event menu',open_app_page:'Open an app page',share:'Share'};
export function ItemsEditor({p,value,onChange,lib,screens,Picker,onStart}){
 const list=value||[],has=f=>p.fields.includes(f);
 const patch=(i,next)=>onChange(list.map((x,k)=>k===i?{...x,...next}:x));
 const move=(i,d)=>{const a=[...list];[a[i],a[i+d]]=[a[i+d],a[i]];onChange(a)};
 const add=()=>{const side=has('side')?{side:list.some(x=>x.side==='left')?'right':'left'}:{};onChange([...list,{...side,icon:lib.iconNames[0]||'',label:'New',action:{type:'open_app_page',target:'home'}}])};
 const targets=t=>t==='navigate'?screens.map(s=>[s.id,s.name]):t==='open_app_page'?Object.entries(lib.appPages):t==='open_module'?Object.entries(lib.menus).map(([k,m])=>[k,m.label]):null;
 if(!list.length)return <div className="field"><span>{p.label}</span><small>The bar has its old fixed look. Choose your own items to change it.</small><button type="button" className="btn" onClick={onStart}><Plus size={15}/> Choose own items</button></div>;
 return <div className="field"><span>{p.label} ({list.length} of {p.max})</span>{list.map((x,i)=>{const options=targets(x.action?.type);const from=p.fields.includes('side')&&list.some((o,k)=>k!==i);return <fieldset className="item-box" key={i}><legend>{x.label||'Item '+(i+1)}</legend>
  <label>Name<input aria-label={'Name of item '+(i+1)} maxLength={24} value={x.label} onChange={e=>patch(i,{label:e.target.value})}/></label>
  {has('side')&&<label>Side<select value={x.side} onChange={e=>{const side=e.target.value;onChange(list.map((o,k)=>k===i?{...o,side}:from?{...o,side:side==='left'?'right':'left'}:o))}}><option value="left">Left</option><option value="right">Right</option></select></label>}
  <IconButton label="Icon" value={x.icon} lib={lib} Picker={Picker} onChange={icon=>patch(i,{icon})}/>
  {has('activeIcon')&&<IconButton label="When open" optional value={x.activeIcon} lib={lib} Picker={Picker} onChange={activeIcon=>patch(i,{activeIcon})}/>}
  {has('raised')&&<label className="check"><input type="checkbox" checked={x.raised===true} onChange={e=>onChange(list.map((o,k)=>{const {raised,...rest}=o;return k===i&&e.target.checked?{...rest,raised:true}:rest}))}/> Raised button</label>}
  <label>On tap<select value={x.action?.type} onChange={e=>{const type=e.target.value;patch(i,{action:{type,target:targets(type)?.[0]?.[0]??null}})}}>{p.actions.map(a=><option key={a} value={a}>{ACTION_NAMES[a]||a}</option>)}</select></label>
  {options&&<label>Opens<select value={x.action.target||''} onChange={e=>patch(i,{action:{...x.action,target:e.target.value}})}>{!options.some(([k])=>k===x.action.target)&&<option value={x.action.target||''}>{x.action.target||'Choose'}</option>}{options.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>}
  <div className="item-tools">{!has('side')&&<><button type="button" className="icon-btn" title="Move left" aria-label={'Move '+x.label+' left'} disabled={!i} onClick={()=>move(i,-1)}><ChevronUp size={15}/></button><button type="button" className="icon-btn" title="Move right" aria-label={'Move '+x.label+' right'} disabled={i===list.length-1} onClick={()=>move(i,1)}><ChevronDown size={15}/></button></>}<button type="button" className="icon-btn" title={list.length<=p.min?'At least '+p.min+' needed':'Remove'} aria-label={'Remove '+x.label} disabled={list.length<=p.min} onClick={()=>onChange(list.filter((_,k)=>k!==i))}><Trash2 size={15}/></button></div>
 </fieldset>})}{list.length<p.max&&<button type="button" className="btn" onClick={add}><Plus size={15}/> Add</button>}</div>;
}

export function MenuIconsEditor({p,value,onChange,lib,Picker}){
 const map=value||{},slugs=[...Object.keys(lib.menus),...Object.keys(map).filter(s=>!lib.menus[s])];
 const set=(slug,next)=>{const {[slug]:old,...rest}=map,one={...old,...next};if(!one.label)delete one.label;onChange(one.icon?{...rest,[slug]:one}:rest)};
 return <div className="field"><span>{p.label}</span><small>Only the menus the client switched on are shown to guests. The preview shows six samples.</small><button type="button" className="btn" onClick={()=>onChange({...suggestedMenuIcons(lib.menus,lib),...map})}><Wand2 size={15}/> Fill in the missing ones</button><div className="menu-list">{slugs.map(slug=>{const name=lib.menus[slug]?.label||lib.menus[baseSlug(slug)]?.label||slug;return <div key={slug}><IconButton label={name} optional value={map[slug]?.icon||''} lib={lib} Picker={Picker} onChange={icon=>set(slug,{icon})}/>{map[slug]&&<input aria-label={'Other name for '+name} placeholder={'Other name for '+name} maxLength={24} value={map[slug].label||''} onChange={e=>set(slug,{label:e.target.value})}/>}</div>})}</div></div>;
}
