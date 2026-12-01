import {networkMenu} from './network/menu.mjs';
import {accountRequest} from './account-profile.mjs';
import {FAMILY_ROOM_ALIAS} from '../../shared/multiplayer/family-room.mjs';

// The shell can be interactive before the renderer and its input handlers are ready.
let provideRuntime;
const ready=new Promise(resolve=>{provideRuntime=resolve;});
export function registerRoomRuntime(runtime){provideRuntime(runtime);}
export const privateScreens=['family','join','create'];

export function mountPrivateRoomPanel(panel,{leave,openRoom}){
  const title=panel.querySelector('h1'),notice=panel.querySelector('[data-room-notice]');
  const slot=panel.querySelector('[data-room-form]'),invite=panel.querySelector('[data-pilot-form]');
  const exchange=panel.querySelector('[data-exchange-form]');
  let request=null,runtime=null,room='',kind='',networkForm=null;

  function reset(){
    request?.abort();request=null;
    runtime?.cancel();runtime=null;
    networkForm=null;slot.replaceChildren();
    invite.reset();exchange.reset();invite.hidden=exchange.hidden=true;
    notice.textContent='';
  }
  function message(text){notice.textContent=text;}
  async function check(signal,forceInvite=false){
    try{
      const access=await accountRequest('/api/pilot/session',undefined,signal);
      if(signal.aborted)return;
      const scope=kind==='family'?FAMILY_ROOM_ALIAS:room;
      if(forceInvite||(!access.authenticated && !(scope&&access.rooms.includes(scope)))){
        slot.replaceChildren();invite.hidden=false;message('Enter your server invitation to continue.');
        invite.querySelector('input').focus({preventScroll:true});
        return;
      }
      invite.hidden=true;message('');slot.replaceChildren();
      async function join(options){
        const engine=await ready;signal.throwIfAborted();runtime=engine;
        return engine.join(options,(...args)=>networkForm?.status(...args));
      }
      networkForm=networkMenu(join,()=>{},true,leave,{container:slot,kind,room,rooms:access.rooms,reauthorize:()=>check(signal,true)});
      slot.querySelector('#network-name')?.focus({preventScroll:true});
    }catch(error){if(!signal.aborted){message(error.message);panel.querySelector('[data-room-retry]').hidden=false;}}
  }
  async function redeem(code,signal){
    const button=exchange.querySelector('button');button.disabled=true;
    message('Checking invitation…');
    try{
      const result=await accountRequest('/api/room/exchange',{code},signal);
      if(signal.aborted)return;
      openRoom(result.room);
    }catch(error){if(!signal.aborted)message(error.message);}
    finally{if(!signal.aborted)button.disabled=false;}
  }
  function show(next){
    reset();request=new AbortController();const {signal}=request;
    kind=next;const url=new URL(location.href);
    room=kind==='join' ? url.searchParams.get('room')||'' : '';
    title.textContent={family:'Family play',join:'Join room',create:'Create room'}[kind];
    panel.querySelector('[data-room-retry]').hidden=true;
    invite.querySelector('button').disabled=exchange.querySelector('button').disabled=false;
    if(kind==='join'&&!room){
      exchange.hidden=false;const code=url.hash.slice(1);
      if(code){url.hash='';history.replaceState(history.state,'',url);void redeem(code,signal);}
      else exchange.querySelector('input').focus({preventScroll:true});
    }else{message('Checking room access…');void check(signal);}
  }
  invite.onsubmit=async event=>{
    event.preventDefault();const {signal}=request;
    const field=invite.elements.invite,button=invite.querySelector('button');button.disabled=true;
    try{
      const response=await fetch('/api/pilot/session',{method:'POST',credentials:'same-origin',cache:'no-store',
        headers:{Accept:'application/json'},body:new URLSearchParams({invite:field.value.trim()}),signal});
      const result=await response.json();if(signal.aborted)return;
      if(!response.ok||!result.authenticated)throw Error(result.error||'The server invitation was not accepted.');
      field.value='';await check(signal);
    }catch(error){if(!signal.aborted){message(error.message);field.focus();}}
    finally{if(!signal.aborted)button.disabled=false;}
  };
  exchange.onsubmit=e=>{e.preventDefault();void redeem(exchange.elements.code.value.trim(),request.signal);};
  panel.querySelector('[data-room-retry]').onclick=()=>show(kind);
  function resume(){
    if(!networkForm)return;
    networkForm.status('');
    void networkForm.refreshRoomAccess();
    slot.querySelector('#network-name')?.focus({preventScroll:true});
  }
  return {show,reset,resume};
}
