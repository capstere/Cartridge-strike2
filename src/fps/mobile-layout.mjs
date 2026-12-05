// Adapted from Riposte 09qb-tactile-layout. Store normalized anchors, size and opacity.
import {normalizeTouchProfile, TOUCH_DEFAULTS} from './mobile-profile.mjs';

const controls={
  fire:['Fire',.90,.56],aim:['Aim',.80,.56],jump:['Jump',.80,.76],crouch:['Crouch',.90,.76],
  interact:['Use',.69,.76],reload:['Reload',.80,.91],weapon:['Weapon',.91,.91],
  grenade:['Grenade',.92,.34],grenadeType:['Grenade type',.84,.34],
  sneak:['Sneak',.06,.40],drop:['Drop',.14,.40],inspect:['Inspect',.22,.40],
  run:['Run',.28,.62],stick:['Fixed stick',.22,.75],bonuses:['Bonuses',.49,.87]
};
// Marker centers for the icon layout in the landscape editor's reference viewport.
const iconDefaults={
  fire:[.947,.889,66],aim:[.870,.754,47],jump:[.959,.726,47],crouch:[.871,.915,47],
  interact:[.676,.774,47],reload:[.806,.915,47],weapon:[.741,.915,47],
  grenade:[.806,.774,47],grenadeType:[.741,.774,47],bonuses:[.904,.587,44]
};
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
function defaultRow(key,version){
  if(version===2 && iconDefaults[key]){
    const [x,y,size]=iconDefaults[key];
    return {x,y,size,opacity:1};
  }
  return {x:controls[key][1],y:controls[key][2],size:key==='stick'?100:54,opacity:1};
}
const numeric=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
const isObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const bounds={x:[0,1],y:[0,1],size:[44,112],opacity:[.35,1]};

// Older partial maps need the original defaults for every omitted control.
function layoutVersion(layout,version){
  if(version===1 || version===2)return version;
  return isObject(layout)?1:2;
}

export function validateLayout(layout,version=1) {
  if (!isObject(layout)) throw Error('Choose a valid touch layout.');
  const result={};
  for (const [key,row] of Object.entries(layout)) {
    if (!Object.hasOwn(controls,key) || !isObject(row)) throw Error('A touch control is invalid.');
    // V1 stores a complete rectangle. V2 can inherit each unedited layout
    // setting from the responsive HUD; x and y always describe one anchor.
    const values={};
    for (const [field,[min,max]] of Object.entries(bounds)) {
      if (version===2 && !Object.hasOwn(row,field)) continue;
      if (!numeric(row[field],min,max)) throw Error('A control has an invalid position, size or opacity.');
      values[field]=row[field];
    }
    if (!Object.keys(values).length || Object.hasOwn(values,'x')!==Object.hasOwn(values,'y')) throw Error('A control needs a complete position or appearance setting.');
    result[key]=values;
  }
  return result;
}

export function exportTouchProfile(settings,layout) {
  const fields={};
  for(const key of [...Object.keys(TOUCH_DEFAULTS),'mobileAutoFire','mobileAimAssist']) if (Object.hasOwn(settings,key)) fields[key]=settings[key];
  const version=layoutVersion(layout,settings.touchLayoutVersion);
  return JSON.stringify({version,settings:fields,layout:validateLayout(layout,version)});
}

export function importTouchProfile(text) {
  if (typeof text!=='string'||text.length>8192) throw Error('The touch profile exceeds the size limit.');
  let profile;
  try {profile=JSON.parse(text);} catch {throw Error('Enter a valid touch profile.');}
  if (!isObject(profile)||![1,2].includes(profile.version)||!isObject(profile.settings)) throw Error('Unsupported touch profile version.');
  const settings=normalizeTouchProfile({});
  for (const [key,value] of Object.entries(profile.settings)) {
    if (!Object.hasOwn(TOUCH_DEFAULTS,key) && !['mobileAutoFire','mobileAimAssist'].includes(key)) throw Error('Unrecognized touch setting.');
    if (key==='mobileAutoFire'||key==='mobileAimAssist') {
      if (typeof value!=='boolean') throw Error('Invalid touch setting.');
    } else if (normalizeTouchProfile({[key]:value})[key]!==value) throw Error('Invalid touch setting.');
    settings[key]=value;
  }
  settings.touchLayoutVersion=profile.version;
  return {settings,layout:validateLayout(profile.layout,profile.version)};
}

export function applyTouchLayout(root,saved,version) {
  if (!root) return;
  let layout={};
  let base=layoutVersion(saved,version);
  try {layout=validateLayout(saved,base);} catch {base=2;} // Invalid data falls back to the shipped layout.
  root.ownerDocument.documentElement.dataset.touchLayout=base===1?'legacy':'icons';
  for (const key of Object.keys(controls)) {
    const selector=key==='aim'?'[data-tactical-aim]':key==='stick'?'[data-mobile-stick]':`[data-mobile-action="${key}"]`;
    const button=key==='bonuses'?root.ownerDocument.getElementById('bonus-controls'):root.querySelector(selector);
    if (!button) continue;
    const row=layout[key]||{};
    button.classList.toggle('touch-custom',row.x!==undefined);
    button.classList.toggle('touch-sized',row.size!==undefined && row.x===undefined);
    button.classList.toggle('touch-opacity',row.opacity!==undefined && row.x===undefined);
    for (const field of Object.keys(bounds)) {
      const property='--touch-'+field;
      if (row[field]===undefined) button.style.removeProperty(property);
      else if (field==='x'||field==='y') button.style.setProperty(property,row[field]*100+'%');
      else button.style.setProperty(property,String(row[field])+(field==='size'?'px':''));
    }
  }
}

export function editTouchLayout(root,settings,save,refresh) {
  const dialog=document.createElement('dialog');
  dialog.className='touch-layout-editor';
  dialog.setAttribute('aria-label','Edit touch layout');
  dialog.innerHTML=`<h2>Touch layout</h2><p>Drag a control or move it with the arrow keys. Size and opacity apply to the selected control.</p>
    <div class="touch-layout-surface" aria-label="Control positions"></div>
    <label>Control <select data-control></select></label>
    <label>Size <input type="range" data-field="size" min="44" max="112" step="1"></label>
    <label>Opacity <input type="range" data-field="opacity" min=".35" max="1" step=".05"></label>
    <details><summary>Import or export profile</summary><textarea aria-label="Touch profile" maxlength="8192"></textarea>
    <button type="button" data-export>Export</button><button type="button" data-import>Import</button><p role="status"></p></details>
    <footer><button type="button" data-defaults>Reset to new default layout</button><button type="button" data-cancel>Cancel</button><button type="button" data-save>Save layout</button></footer>`;
  const surface=dialog.querySelector('.touch-layout-surface'),select=dialog.querySelector('select'),fields=dialog.querySelectorAll('[data-field]');
  const markers={},originalFocus=document.activeElement;
  let draft={},imported={},selected='fire',drag=null,version=2;
  try {
    const base=layoutVersion(settings.touchLayout,settings.touchLayoutVersion);
    draft=validateLayout(settings.touchLayout,base);version=base;
  } catch {}
  const row=key=>({...defaultRow(key,version),...draft[key]});
  function render(){
    for(const [key,marker] of Object.entries(markers)){
      const r=row(key);
      marker.style.left=r.x*100+'%';marker.style.top=r.y*100+'%';marker.style.opacity=String(r.opacity);
      marker.style.setProperty('--preview-size',r.size+'px');
      marker.setAttribute('aria-pressed',String(key===selected));
    }
    select.value=selected;
    for(const field of fields)field.value=String(row(selected)[field.dataset.field]);
  }
  function change(values){
    draft[selected]={...(version===1?row(selected):draft[selected]),...values};
    render();
  }
  function move(x,y){change({x:clamp(x,.015,.985),y:clamp(y,.02,.98)});}
  for(const [key,[label]] of Object.entries(controls)){
    select.add(new Option(label,key));const marker=document.createElement('button');
    marker.type='button';marker.textContent=label;markers[key]=marker;surface.append(marker);
    marker.addEventListener('pointerdown',e=>{
      if (drag||e.button!==0) return;
      selected=key;drag={id:e.pointerId,key,startX:e.clientX,startY:e.clientY,moved:false};render();marker.setPointerCapture(e.pointerId);
    });
    marker.addEventListener('pointermove',e=>{
      if (drag?.id!==e.pointerId || drag.key!==key)return;
      if (!drag.moved && Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<3)return;
      drag.moved=true;
      const rect=surface.getBoundingClientRect();move((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height);
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture'])marker.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null;});
    marker.addEventListener('focus',()=>{selected=key;render();});
    marker.addEventListener('keydown',e=>{
      const steps={ArrowLeft:[-.01,0],ArrowRight:[.01,0],ArrowUp:[0,-.01],ArrowDown:[0,.01]};
      if(!Object.hasOwn(steps,e.key))return;
      e.preventDefault();const v=row(selected);move(v.x+steps[e.key][0],v.y+steps[e.key][1]);
    });
  }
  select.onchange=()=>{selected=select.value;render();};
  for(const field of fields)field.oninput=()=>change({[field.dataset.field]:Number(field.value)});
  const text=dialog.querySelector('textarea'),status=dialog.querySelector('[role=status]');
  dialog.querySelector('[data-export]').onclick=()=>{text.value=exportTouchProfile({...settings,...imported,touchLayoutVersion:version},draft);text.select();status.textContent='Profile ready to copy.';};
  dialog.querySelector('[data-import]').onclick=()=>{
    try {const profile=importTouchProfile(text.value);draft=profile.layout;imported=profile.settings;version=imported.touchLayoutVersion;render();status.textContent='Profile imported. Save to apply it.';}
    catch(error){status.textContent=error.message;}
  };
  dialog.querySelector('[data-defaults]').onclick=()=>{version=2;draft={};render();status.textContent='New default layout selected. Save to apply it.';};
  dialog.querySelector('[data-save]').onclick=()=>{
    Object.assign(settings,imported,{touchLayoutVersion:version,touchLayout:draft});
    applyTouchLayout(root,draft,version);save();dialog.close();refresh?.();
  };
  dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{dialog.remove();if(originalFocus?.isConnected)originalFocus.focus();},{once:true});
  document.body.append(dialog);render();dialog.showModal();
}
