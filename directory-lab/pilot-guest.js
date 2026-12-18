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
    const videos=Array.from({length:data.videos},(_,i)=>data.drive?
      {driveFile:async()=>(await (await read('e/'+i)).json()).file}:base+'/v/'+i);
    const folders={};
    for(const kind of ['photos','videos','documents']){
      if(data.drive && data.folders?.includes(kind))folders[kind]=base+'/files/'+kind;
    }
    stop=window.renderDirectory(target,data.info,videos,null,photos,folders);
    if(data.drive && !videos.length){
      const note=document.createElement('p');note.className='lk-note';
      note.textContent='Video unavailable. No approved clip was found.';
      target.querySelector('section nav').before(note);
    }
    timer=setTimeout(unavailable,data.remaining);
    const check=async()=>{try{await read('status')}catch{unavailable()}};
    window.addEventListener('pageshow',e=>{if(e.persisted)check()});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
  }catch{unavailable()}
})();
