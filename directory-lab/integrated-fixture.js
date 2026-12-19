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
  folder('documents','shared',{lotkeysVehicleDocuments:id});
  if(!lake){
    // The same Pine vehicle uses the processor's property layout for both reps.
    for(const file of files.filter(f=>['profile','shared','photos','videos','documents'].includes(f.id))){
      file.properties={lotkeysRole:'vehicle'+file.id[0].toUpperCase()+file.id.slice(1),lotkeysVehicleId:id};
      file.appProperties={};
    }
  }
  folder('group',moreId,{lotkeysMoreVehicleId:id});
  folder('customer','group',{lotkeysRole:'moreClientMedia'});
  folder('personal','customer',{lotkeysRole:'morePhotos'});
  folder('clips','customer',{lotkeysRole:'moreVideos'});
  folder('sender-documents','customer',{lotkeysRole:'moreDocuments',lotkeysVehicleId:id});
  function doc(key,parent,author,hash=key,fields={}){
    files.push({id:key,parents:[parent],trashed:false,ownedByMe:!!author,md5Checksum:hash,
      mimeType:'application/pdf',permissions:[{type:'anyone',role:'reader'}],
      appProperties:{lotkeysVehicleId:id,lotkeysAssetKind:'document',
        ...(author?{lotkeysContributionUser:author}:{}),...fields}});
  }
  if(!lake){
    doc('SyntheticInspection01','documents','');
    doc('SyntheticMoreFile-'+sender,'sender-documents',sender);
    doc('SyntheticDuplicate01','sender-documents',sender,'SyntheticInspection01');
  }
  doc('SyntheticStaffFile01','documents','','internal',{visibility:'private'});
  doc('SyntheticOtherUser01','sender-documents',sender==='sam'?'alex':'sam');
  doc('SyntheticInternal001','sender-documents',sender,'hidden',{internal:true});
  function media(key,parent,blob,props={},hash=key){
    const kind=blob.type.startsWith('video')?'video':'photo';
    files.push({id:key,parents:[parent],ownedByMe:true,trashed:false,mimeType:blob.type,md5Checksum:hash,
      appProperties:{lotkeysAssetKind:kind,lotkeysVehicleId:id,...props},permissions:[{type:'anyone',role:'reader'}]});
    bytes[key]=blob;
    return {id:key,driveFileId:key,blob,name:key};
  }
  const pics=await Promise.all([0,1,2,3].map(i=>sample(i,user.profileDisplayName)));
  const vehicle={id,createdByUserName:'alex',storeFolderId:storeId,name:'2024 Honda CR-V Sport',stock:'DEMO-12',year:2024,make:'Honda',model:'CR-V',
    trim:'Sport',odometer:24680,price:34900,syncStatus:'synced',originalListingUrl:'https://example.invalid/'+storeId+'/DEMO-12',
    carfaxUrl:'https://example.invalid/'+storeId+'/history',sharedFolderUrl:'https://example.invalid/shared',
    drive:{directoryPdfUrl:'https://example.invalid/sheet.pdf',profileFolderId:'profile',sharedFolderId:'shared',photosFolderId:'photos',videosFolderId:'videos',documentsFolderId:'documents'},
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
LotKeysDirectory.snapshot=(auth,vehicle,store,media,include)=>{
  const page=originalSnapshot(auth,vehicle,store,media,include,
    auth.store==='pine'?{status:'approved',vehicleId:vehicle.id,reportUrl:vehicle.carfaxUrl,conflict:false,
      oneOwner:true,noAccidentsReported:true}:null);
  page.documents=page.documents.map(item=>({more:item.more,sample:item.more?
    'Sample · '+page.info.rep+' · Additional vehicle notes':'Sample · Dealership inspection summary'}));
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
  if(!target.closest('a') && target.closest('.open-vehicle,#account,#inventory-page-search,#inventory-sort,.filter-check,#modal .close,#copy-directory-link,#open-directory-link,#directory-fb-option,#view-my-more-media,.lk-gallery,.lk-customer,.lk-dialog summary,.lk-dialog button:not(.lk-pdf),#issued-links button'))return;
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
