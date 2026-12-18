'use strict';
(async()=>{
  const target=document.querySelector('article'),base=location.pathname;
  let stop,timer;
  const unavailable=()=>{
    clearTimeout(timer);stop?.();target.replaceChildren();target.textContent='This Directory is unavailable or has expired.';
    document.title='Directory unavailable';
  };
  try{
    const read=async part=>{
      const r=await fetch(base+'/'+part,{credentials:'omit',cache:'no-store',redirect:'error'});
      if(!r.ok)throw Error();
      return r;
    };
    const data=await (await read('details')).json();
    document.title=data.info.title+' · '+data.info.dealer;
    const photos=data.photos.map((more,i)=>({more,load:async()=>(await read('p/'+i)).blob()}));
    const videos=Array.from({length:data.videos},(_,i)=>base+'/v/'+i);
    stop=window.renderDirectory(target,data.info,videos,null,photos);
    timer=setTimeout(unavailable,data.remaining);
    const check=async()=>{try{await read('status')}catch{unavailable()}};
    window.addEventListener('pageshow',e=>{if(e.persisted)check()});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
  }catch{unavailable()}
})();
