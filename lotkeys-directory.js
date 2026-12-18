/* Only the fields in this projection can enter the customer page. */
(function(root){
  'use strict';
  const text = value=>typeof value==='string'||typeof value==='number'?String(value).trim().slice(0,150):'';
  function https(value){
    try{
      const url = new URL(value);
      if(url.protocol==='https:' && !url.username && !url.password && url.href.length<2048) return url.href;
    }catch{}
    return '';
  }
  function project(v,rep,store){
    const mileage=text(v.odometer), number=Number(mileage.replace(/,/g,''));
    const info={
      dealer:text(store.storeName), address:text(store.directoryStoreAddress),
      rep:text(rep.profileDisplayName || rep.userName),
      title:[v.year,v.make,v.model,v.trim].map(text).filter(Boolean).join(' ') || 'Vehicle details',
      stock:text(v.stock),mileage:mileage && Number.isFinite(number) && number>=0 ?
        number.toLocaleString('en-CA')+' '+(text(v.odometerUnit)||'km'):'',
      accent:/^#[0-9a-f]{6}$/i.test(store.accent)?store.accent:'#14624e',
      badges:[], links:[],directions:https(store.directoryDirectionsUrl)
    };
    for(const [key,label] of [['carfaxOneOwner','One owner'],['carfaxLowKm','Low kilometres'],['carfaxNoAccidents','No reported accidents']]){
      if(v[key]===true) info.badges.push(label);
    }
    const link=(label,url)=>{if(https(url))info.links.push([text(label),https(url)])};
    link('Vehicle listing',v.originalListingUrl);
    // Never include contributors' folders or personal links in a customer page.
    if(store.publicShareEnabled===true && v.drive?.publicShareReady===true && !v.shareWarning){
      for(const [key,label] of [['photos','Photos'],['videos','Videos'],['documents','Inspections & documents']]){
        const id=v.drive[key+'FolderId'];
        if(typeof id==='string' && /^[\w-]+$/.test(id))link(label,'https://drive.google.com/drive/folders/'+id);
      }
    }
    link('CARFAX report',v.carfaxUrl);
    for(const a of (store.actions||[]).slice(0,6))if(text(a.label))link(a.label,a.url);
    return info;
  }
  function simpleDevice(width){return width<650?'small screen':width<1050?'medium screen':'large screen'}
  function render(el,info,videoUrl='',notify=null){
    el.replaceChildren();el.className='lk-page';
    el.style.setProperty('--lk-ink',info.accent);
    function add(tag,txt,parent=el,cls=''){
      const n=document.createElement(tag);n.textContent=txt;n.className=cls;parent.append(n);return n;
    }
    function link(label,href,parent){
      const a=add('a',label,parent);
      a.href=https(href);a.target='_blank';a.rel='noopener noreferrer';
      add('span','↗',a).setAttribute('aria-hidden','true');
    }
    const top=add('header','');
    add('b',info.dealer || 'LotKeys',top);
    add('small','VEHICLE DIRECTORY',top);
    const main=add('section','');
    if(info.rep)add('p','Prepared by '+info.rep,main,'lk-by');
    add('h1',info.title,main);
    const details=[info.stock?'Stock #'+info.stock:'',info.mileage].filter(Boolean);
    if(details.length)add('p',details.join('   ·   '),main);
    const abort=new AbortController(), options={signal:abort.signal};
    let timer,seen=false,started=false;
    function emit(kind){
      if(notify)notify(kind,simpleDevice(window.innerWidth));
    }
    function opened(){
      if(seen || document.visibilityState!=='visible')return;
      seen=true;emit('opened');
    }
    function visibility(){
      clearTimeout(timer);
      if(!seen && document.visibilityState==='visible')timer=setTimeout(opened,1200);
    }
    if(notify)add('p','This page reports opens, video starts and approximate screen size to the sender.',main,'lk-note');
    if(videoUrl){
      const video=add('video','',main);
      video.preload='metadata';video.playsInline=true;video.controls=true;
      const play=add('button','▶   Play walkaround',main);
      play.type='button';
      let intent=false;
      const arm=()=>{intent=true};
      for(const event of ['pointerdown','keydown','click'])video.addEventListener(event,arm,options);
      play.onclick=()=>{arm();video.play().catch(()=>{play.textContent='Try playback again'})};
      video.addEventListener('playing',()=>{
        play.hidden=true;
        if(intent && !started && document.visibilityState==='visible'){
          started=true;opened();emit('playing');
        }
      },options);
      video.addEventListener('error',()=>{play.hidden=true;add('p','Video unavailable. The vehicle details are still below.',main)},options);
      video.src=videoUrl;
      abort.signal.addEventListener('abort',()=>{video.pause();video.removeAttribute('src');video.load()});
    }
    if(info.badges.length){
      const badges=add('div','',main,'lk-tags');
      for(const badge of info.badges)add('span',badge,badges);
    }
    if(info.links.length){
      const nav=add('nav','',main);
      for(const [label,url] of info.links)link(label,url,nav);
    }
    if(info.address || info.directions){
      const footer=add('footer','',main);
      if(info.address)add('p',info.address,footer);
      if(info.directions)link('Get directions',info.directions,footer);
    }
    if(notify){
      document.addEventListener('visibilitychange',visibility,options);visibility();
    }
    return ()=>{clearTimeout(timer);abort.abort()};
  }
  function preview(info,existing,openPdf){
    const dialog=document.createElement('dialog');
    dialog.className='lk-dialog';
    dialog.innerHTML='<form method="dialog"><strong>Directory preview</strong><button>Close</button></form><label>Optional walkaround <input type="file" accept="video/*"></label><small>Only on this device. No upload or alerts.</small><article></article>';
    if(openPdf){
      const button=document.createElement('button');
      button.textContent='Open PDF';button.type='button';button.onclick=openPdf;
      dialog.querySelector('form').prepend(button);
    }
    document.body.append(dialog);
    let object='',stop=()=>{};
    const reset=()=>{stop();if(object)URL.revokeObjectURL(object);object=''};
    function update(file){
      reset();
      if(file instanceof Blob && file.type.startsWith('video/'))object=URL.createObjectURL(file);
      stop=render(dialog.querySelector('article'),info,object);
    }
    const input=dialog.querySelector('input');
    input.onchange=()=>update(input.files[0]);
    dialog.onclose=()=>{reset();dialog.remove()};
    update(existing);dialog.showModal();
  }
  const api={project,render,preview};
  if(typeof module==='object')module.exports=api;else root.LotKeysDirectory=api;
})(globalThis);
