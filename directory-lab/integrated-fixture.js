// Private offline adapter, assembled only by tools/package-directory-integrated.cjs.
// No Google SDK, real account, persistent DB, worker, write or network transport.
const clips=JSON.parse($('#clips').textContent);
const FOLDER_MIME='application/vnd.google-apps.folder';
const objectUrls=[],liveMediaProgress=new Map(),vehicleHydrationJobs=new Map(),inventoryRefreshBusy=false;
const queueVehicleHydration=()=>{},hydrateStoreProfileThumbs=async()=>{};
const connected=()=>true,qEscape=x=>x,getListingDeleteTombstones=async()=>({});
const getStoreLogoDataUrl=async()=>'',contributionFolderUrl=id=>'https://example.invalid/'+id;
let data,epoch=0;
const DB={comparisonEpoch:()=>epoch,all:async table=>data[table]||[],
  get:async(table,id)=>data[table]?.find(x=>x.id===id)};
const setting=async(k,fallback)=>data.settings[k]??fallback;
const setSetting=async(k,v)=>{data.settings[k]=v};
const currentUserCan=async k=>['useListings','createVehicleProfiles'].includes(k);
const currentUserRecord=async()=>data.user,config=async()=>data.store;
const apiFetch=async()=>({email:data.user.email,sub:data.user.googleSub,email_verified:true});
const findChildByAppProperty=async(parent,k,v)=>data.files.find(f=>f.parents.includes(parent)&&f.appProperties[k]===v);
const driveGet=async id=>data.files.find(f=>f.id===id);
const fetchFileBlob=async id=>id==='roster'?new Blob([JSON.stringify(data.roster)]):data.bytes[id];
const listFiles=async query=>data.files.filter(f=>f.parents.includes(query.split("'")[1]));
const DriveSync={comparisonContext,connected,existingListingPhotos,directoryMoreFolder,prepareDirectory};
const makeClip=i=>new Blob([Uint8Array.from(atob(clips[i]),ch=>ch.charCodeAt(0))],{type:'video/webm'});
async function fixture(account){
  const lake=account==='other',storeId=lake?'lake':'pine',sender=account==='sam'?'sam':'alex';
  const users=['alex','sam'].map(k=>({userName:k,email:k+'@example.invalid',googleSub:'subject-'+k,
    profileDisplayName:k==='sam'?'Sam Lee':'Alex Morgan',adminLevel:k==='sam'?0:1,status:'active',
    drive:{moreFolderId:storeId+'-more-'+k}}));
  const user=users.find(u=>u.userName===sender),id='vehicle-'+storeId;
  const hasListing=!lake && sender==='alex',moreId=user.drive.moreFolderId;
  const tree={rootId:storeId,inventoryId:'inventory',moreId,workspaceEmail:user.email,userName:sender,
    listingStorageVersion:1,personalListingRootId:'root-'+sender,personalStoreListingsId:'dealer-'+sender,listingAssetsId:'library-'+sender};
  const settings={userName:sender,currentAccountSub:user.googleSub,currentAccountEmail:user.email,storeFolderId:storeId,
    driveStoreStructure:tree,storeUsers:users,publicShareEnabled:true,personalProfileDriveFolderId:tree.personalListingRootId};
  const files=[],bytes={};
  function folder(key,parent,props={}){
    files.push({id:key,parents:[parent],appProperties:props,ownedByMe:true,trashed:false,mimeType:FOLDER_MIME});
  }
  folder('roster',storeId,{lotkeysRole:'storeAccess'});
  folder('profile','inventory',{lotkeysVehicleId:id});
  folder('shared','profile',{lotkeysVehicleShared:id});
  folder('photos','shared',{lotkeysVehiclePhotos:id});
  folder('videos','shared',{lotkeysVehicleVideos:id});
  folder('group',moreId,{lotkeysMoreVehicleId:id});
  folder('customer','group',{lotkeysRole:'moreClientMedia'});
  folder('personal','customer',{lotkeysRole:'morePhotos'});
  folder('clips','customer',{lotkeysRole:'moreVideos'});
  function media(key,parent,blob,props={},hash=key){
    const kind=blob.type.startsWith('video')?'video':'photo';
    files.push({id:key,parents:[parent],ownedByMe:true,trashed:false,mimeType:blob.type,md5Checksum:hash,
      appProperties:{lotkeysAssetKind:kind,lotkeysVehicleId:id,...props},permissions:[{type:'anyone',role:'reader'}]});
    bytes[key]=blob;
    return {id:key,driveFileId:key,blob,name:key};
  }
  const pics=await Promise.all([0,1,2,3].map(i=>sample(i,user.profileDisplayName)));
  const vehicle={id,storeFolderId:storeId,name:'2024 Honda CR-V Sport',stock:'DEMO-12',year:2024,make:'Honda',model:'CR-V',
    trim:'Sport',odometer:24680,price:34900,syncStatus:'synced',originalListingUrl:'https://example.invalid/'+storeId+'/DEMO-12',
    carfaxUrl:'https://example.invalid/'+storeId+'/history',sharedFolderUrl:'https://example.invalid/shared',
    drive:{directoryPdfUrl:'https://example.invalid/sheet.pdf',profileFolderId:'profile',sharedFolderId:'shared',photosFolderId:'photos',videosFolderId:'videos'},
    photos:[media('front','photos',pics[0]),media('back','photos',pics[1])],videos:[media('walk','videos',makeClip(0))]};
  const mine={lotkeysContributionUser:sender};
  media('extra-'+sender,'personal',pics[2],mine);
  media('repeat','personal',pics[0],mine,'front');
  media('hidden','personal',pics[3],{...mine,visibility:'private'});
  media('different','personal',pics[3],{lotkeysContributionUser:'other'});
  if(!lake)media('second-'+sender,'clips',makeClip(1),mine);
  const listings=[];
  if(hasListing){
    folder(tree.personalListingRootId,'personalRoot');
    folder(tree.personalStoreListingsId,tree.personalListingRootId,{lotkeysRole:'personalStoreListings',lotkeysStoreId:storeId});
    folder(tree.listingAssetsId,tree.personalStoreListingsId,{lotkeysRole:'userListingAssets'});
    folder('fbgroup',tree.listingAssetsId,{lotkeysListingAssetGroup:id});
    folder('fbphotos','fbgroup',{lotkeysRole:'listingAssetPhotos'});
    media('listing-image','fbphotos',pics[3],{lotkeysAssetKind:'listingPhoto',lotkeysListingAssetId:'asset'});
    listings.push({vehicleId:id,id:'post',ownerUserName:sender,listingAssets:[{id:'asset'}]});
  }
  return {settings,store:{storeName:lake?'Lakeview Motors':'Pine Ridge Motors',
    directoryStoreAddress:lake?'':'1 Sir Winston Churchill Square NW, Edmonton, AB T5J 2R7'},
    user,roster:{storeFolderId:storeId,accessUsers:users},vehicles:[vehicle],listings,files,bytes};
}
// Supply approved synthetic history only for the Pine sample, never to the app.
const originalSnapshot=LotKeysDirectory.snapshot;
// Offline Galaxy preview only. A customer folder contains profile files only.
// Sender media and Facebook opt-in remain in the personalized gallery.
function sampleFolder(label,items){
  const dialog=document.createElement('dialog');
  dialog.className='lk-sample-files';
  dialog.setAttribute('aria-label',label);
  dialog.style.cssText='color:#173b36;background:#fff;border:0;border-radius:17px;padding:18px;width:min(86vw,520px);max-height:80dvh;overflow:auto;box-sizing:border-box';
  const urls=[];
  const add=(tag,value='')=>{
    const el=document.createElement(tag);el.textContent=value;dialog.append(el);return el;
  };
  const close=add('button','Close');
  close.style.cssText='float:right;padding:10px 14px;border:0;color:white;background:#164f46;border-radius:10px';
  close.onclick=()=>dialog.close();
  add('strong',label).style.cssText='font:700 21px/40px system-ui';
  add('p','DEMO-12 · View only · Sample files').style.cssText='color:#536d69;font:14px system-ui';
  if(label==='Documents'){
    add('h3','Sample inspection summary');
    add('p','2024 Honda CR-V Sport');
    add('p','This example shows where an approved inspection document opens. It contains no real inspection results.');
  }
  dialog.onclose=()=>{for(const url of urls)URL.revokeObjectURL(url);dialog.remove()};
  document.body.append(dialog);dialog.showModal();
  for(const item of items){
    const el=add(label==='Photos'?'img':'video');
    el.style.cssText='width:100%;border-radius:10px;margin:6px 0';
    if(label==='Photos')el.alt='Vehicle photo '+(items.indexOf(item)+1);
    else{el.controls=true;el.playsInline=true}
    item.load().then(blob=>{
      if(!dialog.open)return;
      const url=URL.createObjectURL(blob);urls.push(url);el.src=url;
    }).catch(()=>{if(dialog.open){el.remove();add('p','File unavailable.')}});
  }
}
LotKeysDirectory.snapshot=(auth,vehicle,store,media,include)=>{
  const page=originalSnapshot(auth,vehicle,store,media,include,
    auth.store==='pine'?{status:'approved',vehicleId:vehicle.id,reportUrl:vehicle.carfaxUrl,conflict:false,
      oneOwner:true,noAccidentsReported:true}:null);
  if(typeof pilot==='undefined' && auth.store==='pine'){
    const profile=LotKeysDirectory.compose({scope:media.scope,profiles:media.profiles});
    page.folders={photos:()=>sampleFolder('Photos',profile.photos),
      videos:()=>sampleFolder('Videos',profile.videos),documents:()=>sampleFolder('Documents',[])};
  }
  return page;
};
function offline(){
  const root=document.querySelector('dialog.lk-customer[open],dialog.lk-dialog[open]')|| (modal.open?modal:document.body);
  const item=document.createElement('div');item.setAttribute('role','status');
  item.textContent='Private test only · external actions are disabled.';
  item.style.cssText='position:fixed;inset:auto 6% 30px;padding:12px;background:#163b36;color:white;border-radius:12px;z-index:99999;text-align:center';
  root.append(item);setTimeout(()=>item.remove(),2300);
}
window.open=offline;
document.addEventListener('click',e=>{
  const target=e.target.closest('button,a,[role=button],input,select,label');
  if(!target)return;
  if(!target.closest('a') && target.closest('.open-vehicle,#account,#inventory-page-search,#inventory-sort,.filter-check,#modal .close,#copy-directory-link,#open-directory-link,#directory-fb-option,#view-my-more-media,.lk-gallery,.lk-customer,.lk-sample-files,.lk-dialog button:not(.lk-pdf),#issued-links button'))return;
  if(target.textContent.trim()==='Open Vehicle Listing Photos'||target.id==='open-share')return;
  e.preventDefault();e.stopImmediatePropagation();offline();
},true);
async function start(){
  const select=$('#account');select.disabled=true;epoch++;
  dispatchEvent(new Event('lotkeys-compare-scope-change'));
  modal.dataset.openToken='';modal.close();modalBody.replaceChildren();main.replaceChildren();
  objectUrls.splice(0).forEach(url=>URL.revokeObjectURL(url));
  data=await fixture(select.value);
  $('#store-name').textContent=data.store.storeName;$('#page-title').textContent='Inventory';
  await renderVehicles();select.disabled=false;
}
if(typeof pilot!=='undefined'){
  $('#account').value=pilot.account;
  const preview=LotKeysDirectory.preview;
  LotKeysDirectory.preview=(...args)=>preview(...args,privateIssuer);
}else $('#account').onchange=start;
await start();
if(typeof pilot!=='undefined')$('#account').disabled=true;
