// Only included by the private HTTP bundle. No client-supplied account in publish calls.
function sample(i){
  return new Blob([Uint8Array.from(atob(pilot.photos[i]),c=>c.charCodeAt(0))],{type:'image/png'});
}
async function staffRequest(path,method='GET',body){
  const r=await fetch('/staff/'+path,{method,redirect:'error',cache:'no-store',
    headers:{'X-Pilot-Session':pilot.binding,'Content-Type':'application/json'},
    body:body && JSON.stringify(body)});
  if(!r.ok)throw Error('Session unavailable');
  return r.json();
}
function privateIssuer(dialog,status){
  const profile=document.querySelector('#modal'),profileToken=profile.dataset.openToken;
  let issued;
  function revokeButton(row,host){
    const button=document.createElement('button');button.type='button';button.className='lk-view';
    button.textContent='Revoke link';status.after(button);
    button.onclick=async()=>{
      button.disabled=true;
      try{
        await staffRequest('shares/'+row.handle,'DELETE');
        button.textContent='Link revoked';if(dialog.open)status.textContent='Link revoked.';
      }catch{button.textContent='Retry revoke';button.disabled=false}
    };
  }
  return {origin:location.origin,simulation:location.hostname==='127.0.0.1',
    current:()=>dialog.open && profile.open && profile.dataset.openToken===profileToken,
    async issue(body){
      issued=await staffRequest('shares','POST',body);
      revokeButton(issued,dialog);
      return issued;
    },
    matches:(r,q)=>issued===r && r.binding===pilot.binding && r.vehicle===q.vehicle &&
      r.includeFacebook===q.includeFacebook && r.until>Date.now()
  };
}
// A reload or a denied clipboard write must not strand an issued share.
document.addEventListener('DOMContentLoaded',async()=>{
  const list=document.createElement('details');list.id='issued-links';
  list.innerHTML='<summary>Manage temporary links</summary>';
  document.querySelector('.test-notice').append(list);
  list.ontoggle=async()=>{
    if(!list.open)return;
    list.querySelectorAll('p').forEach(x=>x.remove());
    try{
      for(const row of await staffRequest('shares')){
        const line=document.createElement('p');line.textContent='DEMO-12 · expires '+new Date(row.until).toLocaleTimeString()+' ';
        const button=document.createElement('button');button.type='button';button.textContent='Revoke';
        button.onclick=async()=>{
          try{await staffRequest('shares/'+row.handle,'DELETE');line.remove()}
          catch{button.textContent='Retry revoke'}
        };
        line.append(button);list.append(line);
      }
    }catch{const p=document.createElement('p');p.textContent='Reopen the staff session.';list.append(p)}
  };
});
