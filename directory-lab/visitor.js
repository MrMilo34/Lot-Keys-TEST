'use strict';
(async()=>{
  const id=location.hash.slice(1),target=document.querySelector('article');
  if(!/^[a-f0-9]{48}$/.test(id))return;
  const response=await fetch('/page/'+id);
  if(!response.ok)return;
  const {info,video}=await response.json();
  LotKeysDirectory.render(target,info,video?'/media/'+id:'',(event,device)=>{
    fetch('/event/'+id,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({event,device}),keepalive:true}).catch(()=>{});
  });
})();
