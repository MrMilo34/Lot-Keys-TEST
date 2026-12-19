/* Only the fields in this projection can enter the customer page. */
(function(root){
  'use strict';
  const text = value=>typeof value==='string'||typeof value==='number'?String(value).trim().slice(0,150):'';
  function https(value){
    try{
      const url = new URL(value);
      if(/(^|\.)(drive|docs)\.google\.com$/i.test(url.hostname) && /(?:folders|folderview|open)(?:\/|$)/i.test(url.pathname))return '';
      if(url.protocol==='https:' && !url.username && !url.password && url.href.length<2048) return url.href;
    }catch{}
    return '';
  }
  // Never infer history from an unchecked box, odometer threshold or absence of claims.
  // A verified caller must supply an independently approved, report-bound summary.
  function historyBadges(v,report,proof){
    if(!report || !v.id || !proof || proof.vehicleId!==v.id ||
       proof.reportUrl!==report || proof.status!=='approved' || proof.conflict!==false)return [];
    const result=[];
    if(proof.oneOwner===true && v.carfaxOneOwner!==false)result.push('One Owner');
    if(proof.noAccidentsReported===true && v.carfaxNoAccidents!==false)result.push('No accidents reported');
    return result;
  }
  function project(v,rep,store,proof=null){
    const mileage=text(v.odometer), number=Number(mileage.replace(/,/g,''));
    const info={
      dealer:text(store.storeName),
      rep:text(rep.profileDisplayName || rep.userName),
      title:[v.year,v.make,v.model,v.trim].map(text).filter(Boolean).join(' ') || 'Vehicle details',
      stock:text(v.stock),mileage:mileage && Number.isFinite(number) && number>=0 ?
        number.toLocaleString('en-CA')+' '+(text(v.odometerUnit)||'km'):'',
      accent:/^#[0-9a-f]{6}$/i.test(store.accent)?store.accent:'#14624e',
      badges:[],links:[],report:https(v.carfaxUrl),directions:'',map:''
    };
    info.badges=historyBadges(v,info.report,proof);
    // Generate the map and destination from one saved address. Never infer an origin.
    const address=typeof store.directoryStoreAddress==='string'?store.directoryStoreAddress.trim():'';
    info.address=address.length<=320 && !/^(?:n\/?a|unknown|none|null|tbd|-+)$/i.test(address)?address:'';
    if(info.address){
      const encoded=encodeURIComponent(info.address);
      info.directions='https://www.google.com/maps/dir/?api=1&destination='+encoded+'&travelmode=driving&dir_action=navigate';
      info.map='https://www.google.com/maps?q='+encoded+'&z=15&output=embed';
    }
    if(/^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/.test(store.logo||''))info.logo=store.logo;
    const link=(label,url)=>{if(https(url))info.links.push([text(label),https(url)])};
    link('Vehicle Listing',v.originalListingUrl);
    // Links to Drive folders are not part of the customer projection.
    return info;
  }
  // Only verified individual image bytes reach this view. Never pass a folder URL.
  function galleryItems(scope,profiles,extras,include){
    const out=[],seen=new Set();
    const eligible=row=>!!(scope.vehicle && scope.store && row.store===scope.store &&
      row.vehicle===scope.vehicle && row.public===true && row.id && row.hash);
    const add=(row,more)=>{
      if(!eligible(row) || seen.has('id:'+row.id) || seen.has('hash:'+row.hash))return;
      seen.add('id:'+row.id);seen.add('hash:'+row.hash);
      out.push({more,load:row.load});
    };
    for(const row of profiles)add(row,false);
    for(const row of extras)if(include.has(row.id) && scope.sender && row.owner===scope.sender)add(row,true);
    return out;
  }

  // Scope and de-duplicate before exposing only loaders to the local renderer.
  function compose({scope,profiles=[],extras=[],facebook=[]},includeFacebook=false){
    const photos=[],videos=[],documents=[],ids=new Set(),hashes=new Set();
    const accept=(row,source)=>{
      if(!scope?.store || !scope.sender || !scope.vehicle || !row?.id || !row.hash ||
         row.store!==scope.store || row.vehicle!==scope.vehicle || row.public!==true ||
         row.private || row.internal || (row.visibility && row.visibility!=='public') ||
         (source!=='profile' && row.owner!==scope.sender) ||
         (source==='profile' && row.owner && row.owner!==scope.sender) ||
         (source==='facebook' && (includeFacebook!==true || row.kind!=='photo')) ||
         !['photo','video','document'].includes(row.kind) || typeof row.load!=='function' ||
         ids.has(row.id) || hashes.has(row.hash))return;
      ids.add(row.id);hashes.add(row.hash);
      (row.kind==='photo'?photos:row.kind==='video'?videos:documents).push({more:source==='more',load:row.load});
    };
    profiles.forEach(row=>accept(row,'profile'));
    extras.forEach(row=>accept(row,'more'));
    if(includeFacebook===true)facebook.forEach(row=>accept(row,'facebook'));
    return {photos,videos,documents};
  }
  // Local immutable snapshot. Only a trusted resolver supplies the current session.
  // Never read a sender from a vehicle, recipient, forwarded URL or options.
  function snapshot(session,vehicle,store,media,includeFacebook=false,proof=null){
    const {scope}=media;
    if(!session?.subject || !session.name || session.name.includes('@') || session.store!==scope.store ||
       session.subject!==scope.sender || vehicle.id!==scope.vehicle)throw Error('Invalid Directory binding');
    const info=project(vehicle,{profileDisplayName:session.name},store,proof);
    const selected=compose(media,includeFacebook);
    return {info,...selected};
  }
  // A local dry run must never put a URL, Store ID or media path on the clipboard.
  async function copySample(media,write=value=>navigator.clipboard.writeText(value)){
    const value='SAMPLE ONLY · LotKeys Directory · '+media.photos.length+' photos · '+media.videos.length+' videos · No customer link created';
    try{await write(value);return 'Sample copied. No customer link was created.'}
    catch{return 'Clipboard unavailable. Preview only. No customer link was created.'}
  }
  function mountGallery(host,items,signal){
    const cache=new Map(),urls=[];
    let album=null,selected=0;
    function get(i){
      if(!cache.has(i))cache.set(i,Promise.resolve().then(()=>items[i].load()).then(file=>{
        if(signal.aborted || !(file instanceof Blob) || !/^image\/(jpeg|png|webp|avif|gif)$/i.test(file.type))throw Error();
        const url=URL.createObjectURL(file);urls.push(url);return url;
      }));
      return cache.get(i);
    }
    const caption=i=>(items[i].more?'More Photos':'Vehicle photos')+' · '+(i+1)+' / '+items.length;
    function gallery(el,large){
      el.innerHTML='<div class="lk-frame"><div class="lk-slides" tabindex="0" role="group" aria-label="Photos"></div><button type="button" aria-label="Previous photo">‹</button><button type="button" aria-label="Next photo">›</button></div><strong aria-live="polite"></strong>';
      const slides=el.querySelector('.lk-slides'),[prev,next]=el.querySelectorAll('.lk-frame>button');
      const thumbs=document.createElement('div');thumbs.className='lk-thumbs';
      if(large)el.append(thumbs);
      function load(i,thumb=false){
        const slot=(thumb?thumbs:slides).children[i];
        if(!slot || slot.dataset.loaded)return;
        slot.dataset.loaded='1';
        get(i).then(url=>{
          if(signal.aborted)return;
          const image=document.createElement('img');image.src=url;image.alt=thumb?'':caption(i);
          image.onerror=()=>{slot.textContent=thumb?String(i+1):'Photo unavailable'};
          slot.replaceChildren(image);
        }).catch(()=>slot.textContent=thumb?String(i+1):'Photo unavailable');
      }
      items.forEach((_,i)=>{
        const slot=document.createElement(large?'div':'button');
        if(!large){
          slot.type='button';slot.setAttribute('aria-label','Enlarge '+caption(i));slot.onclick=()=>expand(i);
        }else{
          const small=document.createElement('button');small.type='button';small.textContent=String(i+1);
          small.setAttribute('aria-label','Show '+caption(i));small.onclick=()=>go(i);thumbs.append(small);
        }
        slot.textContent='Loading…';slides.append(slot);
      });
      const observer=large && new IntersectionObserver(entries=>{
        entries.forEach(e=>{if(e.isIntersecting)load(Array.prototype.indexOf.call(thumbs.children,e.target),true)});
      },{root:thumbs});
      if(observer)for(const child of thumbs.children)observer.observe(child);
      let pos=0;
      function paint(i){
        pos=i;
        if(large || !album)selected=i;
        el.querySelector('strong').textContent=caption(i);
        prev.hidden=next.hidden=items.length<2;prev.disabled=!i;next.disabled=i===items.length-1;
        if(large){
          for(const [n,b] of Array.from(thumbs.children).entries())b.setAttribute('aria-current',String(n===i));
          thumbs.children[i].scrollIntoView({block:'nearest',inline:'nearest'});
        }else for(const [n,b] of Array.from(slides.children).entries())b.tabIndex=n===i?0:-1;
        if(!host.hidden){load(i);load(i+1);load(i-1)}
      }
      function go(i){
        i=Math.max(0,Math.min(items.length-1,i));paint(i);
        slides.scrollLeft=slides.clientWidth*i;
      }
      prev.onclick=()=>go(pos-1);next.onclick=()=>go(pos+1);
      slides.onscroll=()=>{
        if(!slides.clientWidth)return;
        const i=Math.max(0,Math.min(items.length-1,Math.round(slides.scrollLeft/slides.clientWidth)));
        if(i!==pos)paint(i);
      };
      el.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
        e.preventDefault();go(pos+(e.key==='ArrowRight'?1:-1));
        if(!large)slides.children[pos].focus({preventScroll:true});
      };
      const resize=new ResizeObserver(()=>{if(slides.clientWidth)go(pos)});
      resize.observe(slides);
      function destroy(){resize.disconnect();if(observer)observer.disconnect()}
      if(large)el.addEventListener('close',destroy,{once:true});
      else signal.addEventListener('abort',destroy,{once:true});
      go(selected);
      return go;
    }
    const sync=gallery(host,false);
    function expand(i){
      if(album)return;
      selected=i;
      const box=document.createElement('dialog');album=box;box.className='lk-gallery';
      box.setAttribute('aria-label','Enlarged vehicle photos');document.body.append(box);
      const go=gallery(box,true);
      const close=document.createElement('button');close.type='button';close.className='lk-dismiss';
      close.setAttribute('aria-label','Close gallery');close.textContent='×';close.onclick=()=>box.close();
      box.prepend(close);
      box.onclose=()=>{album=null;box.remove();if(!signal.aborted){sync(selected);host.querySelector('.lk-slides').children[selected].focus({preventScroll:true})}};
      box.showModal();go(i);close.focus();
    }
    signal.addEventListener('abort',()=>{album?.close();urls.forEach(u=>URL.revokeObjectURL(u))},{once:true});
    return ()=>sync(selected);
  }
  // A cross-origin frame cannot reliably tell us that playback started.
  // Removing it also stops audio if the user chooses photos or another clip.
  function drivePlayer(movie,items,add,signal){
    const holder=add('div','',movie,'lk-drive-player');
    const note=add('p','',movie,'lk-note');
    let generation=0,index=0;
    function pause(){generation++;holder.replaceChildren()}
    async function show(i){
      pause();index=i;
      const turn=generation;
      note.textContent='Checking video access…';
      try{
        const file=await items[i].driveFile();
        if(signal.aborted || turn!==generation)return;
        if(typeof file!=='string'||!/^[A-Za-z0-9_-]{16,128}$/.test(file))throw Error();
        const frame=document.createElement('iframe');
        frame.title='Walk-around video '+(i+1);
        frame.referrerPolicy='no-referrer';
        frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation');
        frame.allow='fullscreen';frame.allowFullscreen=true;
        frame.src='https://drive.google.com/file/d/'+file+'/preview';
        holder.append(frame);
        note.textContent='If the video won’t play here, you can still view the vehicle details below.';
      }catch{
        if(!signal.aborted && turn===generation)note.textContent='Video unavailable. The vehicle details are still below.';
      }
    }
    signal.addEventListener('abort',pause,{once:true});
    return {pause,show,resume:()=>show(index)};
  }
  function simpleDevice(width){return width<650?'small screen':width<1050?'medium screen':'large screen'}
  function render(el,info,videoUrl='',notify=null,items=[],documents=null){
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
    if(info.logo){
      const logo=add('img','',top,'lk-logo');logo.alt='';logo.src=info.logo;
      logo.onerror=()=>logo.remove();
    }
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
    const videos=(Array.isArray(videoUrl)?videoUrl:[videoUrl]).filter(Boolean);
    const movie=add('div','',main),photos=add('div','',main,'lk-photos-area');
    movie.hidden=!videos.length;photos.hidden=!!videos.length || !items.length;
    let video=null,switchClip;
    if(videos.length && videos.every(item=>typeof item?.driveFile==='function')){
      video=drivePlayer(movie,videos,add,abort.signal);
      switchClip=video.show;
      switchClip(0);
    }else if(videos.length){
      video=add('video','',movie);
      video.preload='metadata';video.playsInline=true;video.controls=true;
      const play=add('button','▶   Play walkaround',movie);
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
      const problem=add('p','Video unavailable. The vehicle details are still below.',movie);problem.hidden=true;
      video.addEventListener('error',()=>{play.hidden=true;problem.hidden=false},options);
      switchClip=i=>{
        video.pause();intent=false;started=false;problem.hidden=true;play.hidden=false;
        play.textContent='▶   Play walkaround';source(i);
      };
      let generation=0,owned='';
      async function source(index){
        const request=++generation,item=videos[index];
        if(owned){URL.revokeObjectURL(owned);owned=''}
        if(typeof item==='string'){video.src=item;return}
        video.removeAttribute('src');video.load();play.disabled=true;play.textContent='Loading video…';
        try{
          const blob=await item.load();
          if(signalEnded() || request!==generation)return;
          if(!(blob instanceof Blob) || !blob.type.startsWith('video/'))throw Error();
          video.src=owned=URL.createObjectURL(blob);
          play.disabled=false;play.textContent='▶   Play walkaround';
        }catch{if(!signalEnded() && request===generation){play.hidden=true;problem.hidden=false}}
      }
      const signalEnded=()=>abort.signal.aborted;
      abort.signal.addEventListener('abort',()=>{if(owned)URL.revokeObjectURL(owned)});
      source(0);
      abort.signal.addEventListener('abort',()=>{video.pause();video.removeAttribute('src');video.load()});
    }
    {
      let active=0;
      if(videos.length>1){
        const row=add('div','',movie,'lk-switch'),prev=add('button','‹',row);
        const strip=add('div','',row,'lk-thumbs'),next=add('button','›',row);
        prev.setAttribute('aria-label','Previous video');next.setAttribute('aria-label','Next video');
        function select(i){
          if(i!==active){
            active=i;
            switchClip(i);
          }
          prev.disabled=i===0;next.disabled=i===videos.length-1;
          Array.from(strip.children).forEach((b,n)=>b.setAttribute('aria-current',String(n===i)));
          strip.scrollLeft=strip.children[i].offsetLeft-strip.offsetLeft;
        }
        videos.forEach((url,i)=>{add('button','Video '+(i+1),strip).onclick=()=>select(i)});
        prev.onclick=()=>select(active-1);next.onclick=()=>select(active+1);select(0);
      }
      const nav=add('nav','',main);
      let gallery;
      abort.signal.addEventListener('abort',()=>gallery?.abort());
      function setPhotos(nextItems){
        gallery?.abort();gallery=new AbortController();
        nav.querySelector('.lk-photos')?.remove();
        photos.replaceChildren();photos.hidden=!!video || !nextItems.length;movie.hidden=!video;
        if(!nextItems.length)return;
        const reveal=mountGallery(photos,nextItems,gallery.signal);
        if(!video)return;
        const button=add('button','View Photos',nav,'lk-photos');
        button.type='button';button.setAttribute('aria-label',button.textContent);nav.prepend(button);
        button.onclick=()=>{
          video.pause();movie.hidden=!movie.hidden;photos.hidden=!movie.hidden;
          button.textContent=movie.hidden?'View Video':'View Photos';
          button.setAttribute('aria-label',button.textContent);
          if(movie.hidden)reveal();else video.resume?.();
        };
      }
      setPhotos(items);
      el.setPhotos=setPhotos;
      for(const [label,url] of info.links)link(label,url,nav);
      if(info.report && !info.badges.length)link('View CARFAX',info.report,nav);
      if(info.report && info.badges.length){
        const strip=add('a','',nav,'lk-report');
        strip.href=info.report;strip.target='_blank';strip.rel='noopener noreferrer';
        strip.setAttribute('aria-label',['View CARFAX',...info.badges].join(' · '));
        // The private preview may bundle the original report art. The public draft uses text.
        const art=(label,key,src)=>{
          const wrap=add('span','',strip);
          const embedded=document.getElementById('lk-art-'+key)?.content?.querySelector('img')?.src;
          if(embedded||src){
            const image=add('img','',wrap);
            image.alt='';image.onerror=()=>{wrap.textContent=label};image.src=embedded||src;
          }else wrap.textContent=label;
        };
        art('View CARFAX','report','');
        if(info.badges.includes('One Owner'))art('One Owner','owner','./assets/carfax-one-owner.png');
        if(info.badges.includes('No accidents reported'))art('No accidents reported','history','./assets/carfax-no-reported-accidents.png');
      }
      if(Array.isArray(documents) && documents.length){
        const button=add('button','Documents',nav,'lk-documents');
        button.type='button';button.setAttribute('aria-expanded','false');
        const list=add('div','',nav,'lk-document-list');list.hidden=true;
        const counts=[0,0];
        for(const doc of documents){
          const n=++counts[Number(doc.more)];
          const name=(doc.more?'More document':'Vehicle document')+' '+n;
          if(doc.sample){
            const sample=add('details','',list);
            add('summary',name,sample);add('p',doc.sample,sample);
          }else if(Number.isSafeInteger(doc.slot) && doc.slot>=0 && /^\/d\/[\w-]{22}$/.test(location.pathname)){
            const a=add('a',name,list);
            a.href=location.pathname+'/documents/'+doc.slot;
            a.target='_blank';a.rel='noopener noreferrer';
            add('span','↗',a).setAttribute('aria-hidden','true');
          }else if(typeof doc.load==='function'){
            const open=add('button',name,list);open.type='button';
            open.onclick=async()=>{
              open.disabled=true;
              try{
                const href=await doc.load();
                if(abort.signal.aborted || !open.isConnected)return;
                if(!/^https:\/\/drive\.google\.com\/file\/d\/[\w-]{16,128}\/view$/.test(href))throw Error();
                const a=add('a',name,list);a.href=href;a.target='_blank';a.rel='noopener noreferrer';
                a.hidden=true;a.click();a.remove();
              }catch{open.textContent='Document unavailable'}
              finally{open.disabled=false}
            };
          }
        }
        button.onclick=()=>{
          list.hidden=!list.hidden;button.setAttribute('aria-expanded',String(!list.hidden));
          if(!list.hidden)el.querySelector('video')?.pause();
        };
      }
    }
    const footer=add('footer','',main);
    if(info.address){
      add('p',info.address,footer,'lk-address');
      // The private fixture has an offline map for exactly one public sample address.
      const sample=document.getElementById('lk-civic');
      if(sample?.dataset.address===info.address)footer.append(sample.content.cloneNode(true));
      else{
      const map=add('iframe','',footer,'lk-map');
      map.title='Map of '+info.address;
      map.loading='lazy';map.referrerPolicy='no-referrer';
      map.allow="geolocation 'none'";map.tabIndex=-1;
      map.src=info.map;
      }
      link('Get directions',info.directions,footer);
    }else add('p','Store address unavailable.',footer,'lk-note');
    if(notify){
      document.addEventListener('visibilitychange',visibility,options);visibility();
    }
    return ()=>{clearTimeout(timer);delete el.setPhotos;abort.abort()};
  }
  // Reserved for a trusted, authenticated issuer. The draft has no host.
  // A request identifies a vehicle and optional FB choice, never a sender or folder.
  async function copyDirectory(service,request,write=url=>navigator.clipboard.writeText(url)){
    if(!service)return 'No link copied. Directory hosting is not connected. Private preview only.';
    try{
      const {origin,issue,current}=service;
      const host=new URL(origin);
      const local=service.simulation===true && root.location?.origin===origin &&
        /^https?:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin);
      if(!request.vehicle || (!local && (host.protocol!=='https:' || origin!==host.origin || host.port ||
        !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(host.hostname) ||
        /(^|\.)(localhost|local|invalid|test|internal|example|example\.(com|net|org)|google\.com)$/i.test(host.hostname))) ||
        current()!==true)throw Error();
      const receipt=await issue({vehicle:request.vehicle,includeFacebook:request.includeFacebook===true});
      // The adapter must verify the server receipt against the original authenticated
      // context and this exact request. Never accept a redirect or arbitrary URL.
      if(!receipt || receipt.ready!==true || !/^(?:[A-Za-z0-9_-]{22}|[A-Za-z0-9_-]{43})$/.test(receipt.token) ||
        typeof receipt.token!=='string' || service.matches(receipt,request)!==true || current()!==true)throw Error();
      await write(origin+'/d/'+receipt.token);
      return local?'Local test link copied. This computer only.': 'Vehicle Directory link copied.';
    }catch{return 'Could not copy a verified Directory link. Preview only.'}
  }
  function customerPage(dialog){
    const page=document.createElement('dialog'),article=dialog.querySelector('article');
    const marker=document.createComment('Directory');
    page.className='lk-customer';page.setAttribute('aria-label','Customer Directory');
    const close=document.createElement('button');
    close.type='button';close.className='lk-return';close.textContent='×';
    close.setAttribute('aria-label','Close customer page');close.onclick=()=>page.close();
    // Keep the same media and gallery position. No staff header or actions in the page.
    article.before(marker);page.append(close,article);document.body.append(page);
    const end=()=>page.close();
    dialog.addEventListener('close',end,{once:true});
    page.onclose=()=>{
      dialog.removeEventListener('close',end);
      article.querySelector('video')?.pause();
      if(dialog.open)marker.replaceWith(article);
      page.remove();
    };
    page.showModal();
  }
  function preview(info,existing,openPdf,loadMedia,includeFacebook=false,copy=false,copyPdf=null,vehicle='',issuer=null){
    const dialog=document.createElement('dialog');
    dialog.className='lk-dialog';
    dialog.innerHTML='<form method="dialog"><strong>Directory preview</strong><button>Close</button></form><small role="status">Checking shareable media…</small><article></article>';
    if(openPdf){
      const button=document.createElement('button');
      button.textContent='Open PDF';button.type='button';button.onclick=openPdf;
      dialog.querySelector('form').prepend(button);
      if(copyPdf){
        const secondary=document.createElement('button');secondary.type='button';
        secondary.textContent='Copy PDF link';secondary.className='lk-pdf';secondary.onclick=copyPdf;dialog.append(secondary);
      }
    }
    document.body.append(dialog);
    let stop=()=>{};
    const status=dialog.querySelector('small'),end=()=>dialog.close();
    window.addEventListener('lotkeys-compare-scope-change',end);
    dialog.onclose=()=>{window.removeEventListener('lotkeys-compare-scope-change',end);stop();dialog.remove()};
    dialog.showModal();
    async function show(){
      // Never substitute an unchecked local video or a staff folder if verification fails.
      let media;
      try{media=await loadMedia()}
      catch{
        if(!dialog.open)return;
        status.textContent='Media could not be verified. Nothing copied.';
        stop=render(dialog.querySelector('article'),info);return;
      }
      if(!dialog.open)return;
      stop=render(dialog.querySelector('article'),info,media.videos,null,media.photos,media.documents);
      const service=copy && issuer?issuer(dialog,status):null;
      status.textContent=copy?await copyDirectory(service,{vehicle,includeFacebook}):'Private preview only. No customer link or alerts.';
      const view=document.createElement('button');
      view.type='button';view.className='lk-view';view.textContent='View customer page';
      view.onclick=()=>customerPage(dialog);status.after(view);
    }
    if(loadMedia)show();
    else{status.textContent='Private preview only.';stop=render(dialog.querySelector('article'),info)}
  }
  const api={project,render,preview,galleryItems,compose,copySample,copyDirectory,snapshot};
  if(typeof module==='object')module.exports=api;else root.LotKeysDirectory=api;
})(globalThis);
