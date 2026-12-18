'use strict';
const $=id=>document.getElementById(id), key=location.hash.slice(1);
history.replaceState(null,'','/');
const vehicle={year:2024,make:'Honda',model:'CR-V',trim:'Sport',stock:'DEMO-12',odometer:24680,carfaxOneOwner:true,
  originalListingUrl:'https://example.com/vehicle',carfaxUrl:'https://example.com/history'};
function values(){
  return {vehicle,rep:{profileDisplayName:$('rep').value},store:{storeName:$('store').value,
    directoryStoreAddress:$('address').value,directoryDirectionsUrl:$('map').value,accent:$('accent').value,
    actions:[{label:$('label').value,url:$('url').value}]},video:!!$('video').files.length};
}
let stop=()=>{},blob='',id='',timer;
function preview(){
  stop();if(blob)URL.revokeObjectURL(blob);
  const {rep,store,video}=values();
  blob=video?URL.createObjectURL($('video').files[0]):'';
  stop=LotKeysDirectory.render(document.querySelector('article'),LotKeysDirectory.project(vehicle,rep,store),blob);
}
document.querySelector('aside').onchange=preview;
preview();
async function api(path,method='GET',body){
  const res=await fetch(path,{method,body,headers:{Authorization:'Bearer '+key}});
  if(!res.ok)throw Error(String(res.status));
  return res.json();
}
async function poll(current){
  if(!current||id!==current)return;
  try{
    const events=await api('/activity/'+current);
    if(id!==current)return;
    for(const [event,label] of [['opened','Directory opened'],['playing','Video started']]){
      const row=events[event];
      if(row && !$(event)){
        const p=document.createElement('p');p.id=event;
        p.textContent=label+' · '+row.device+' · '+new Date(row.at).toLocaleTimeString();
        $('events').append(p);
      }
    }
  }catch{if(id===current)$('status').textContent='Activity unavailable. Check the server or link expiry.';return}
  timer=setTimeout(()=>poll(current),1200);
}
$('make').onclick=async()=>{
  $('make').disabled=true;
  const file=$('video').files[0];
  $('status').textContent='Preparing page…';
  try{
    if(file && (file.size>64*1024*1024 || !['video/mp4','video/webm'].includes(file.type)))throw Error();
    id=(await api('/pages','POST',JSON.stringify(values()))).id;
    if(file){
      $('status').textContent='Transferring local video…';
      await api('/media/'+id,'PUT',file);
    }
    $('visit').href=location.origin+'/directory.html#'+id;
    $('result').hidden=false;$('status').textContent='Page ready. Activity will appear here while this tab is open.';
    poll(id);
  }catch{
    if(id)await api('/page/'+id,'DELETE').catch(()=>{});
    id='';$('make').disabled=false;
    $('status').textContent='Use the private studio link and an MP4 or WebM up to 64 MB.';
  }
};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('visit').href);$('status').textContent='Local link copied.'}
  catch{$('status').textContent=$('visit').href}
};
$('remove').onclick=async()=>{
  try{await api('/page/'+id,'DELETE')}
  catch(e){if(e.message!=='404'){$('status').textContent='Could not verify revocation.';return}}
  clearTimeout(timer);id='';$('events').replaceChildren();$('result').hidden=true;
  $('visit').removeAttribute('href');$('make').disabled=false;$('status').textContent='Link closed.';
};
