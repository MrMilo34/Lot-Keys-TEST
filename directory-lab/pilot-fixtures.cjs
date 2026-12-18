'use strict';
// Build synthetic media once before listening. No Drive, uploads, or caller URLs.
const {execFileSync}=require('node:child_process');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const read=file=>readFileSync(file,'utf8');
const directory=require('../lotkeys-directory.js');
const storage=require('../lotkeys-listing-storage.js');
function clip(label,color,video){
  const draw=[...(label.includes('02')||label.includes('bonus')?['hflip']:[]),
    'drawbox=x=0:y=0:w=640:h=66:c='+color+'@0.89:t=fill',
    "drawtext=text='"+label+"':x=26:y=21:fontsize=24:fontcolor=white",
    "drawtext=text='DEMO-12   /   LOTKEYS   /   SAMPLE':x=26:y=316:fontsize=16:fontcolor=white"];
  if(video)draw.push("drawtext=text='●':x=28+t*143:y=282:fontsize=18:fontcolor=0x9dddd3");
  return execFileSync('ffmpeg',['-nostdin','-loglevel','error','-loop','1','-framerate','12','-i','directory-lab/pilot-car.svg','-t','4','-pix_fmt',video?'yuv420p':'rgb24',
    '-vf',draw.join(','),'-threads','1',...(video?['-c:v','libvpx','-an','-f','webm']:['-frames:v','1','-c:v','png','-f','image2pipe']),'pipe:1']).toString('base64');
}
function media(){
  const cache=new Map();
  function make(label,color,video=false){
    if(!cache.has(label))cache.set(label,clip(label,color,video));return cache.get(label);
  }
  return account=>{
    const lake=account==='other',name=account==='sam'?'Sam':'Alex',store=lake?'Lakeview':'Pine Ridge';
    return {clips:[make(store+' walk-around','0x196658',true),make(name+' / '+store+' bonus video','0x38577c',true)],
      photos:[make(store+' / Profile 01','0x306564'),make(store+' / Profile 02','0x8a6647'),
        make(name+' / '+store+' More','0x4c6789'),make(name+' / '+store+' FB','0x684968')]};
  };
}
// Execute the same account, personal-listing and media checks as the staff build.
// The code is exclusively from the pinned checkout. No request data becomes code.
function resolveFixture(drive=null){
  const html=read('index.html'),adapter=read('directory-lab/integrated-fixture.js');
  const lines=html.split('\n');
  const code=['(async()=>{',...['comparisonContext','workspaceIdsForAccount'].map(n=>lines.find(l=>l.includes('function '+n+'('))),
    html.slice(html.indexOf('  async function directoryIdentity()'),html.indexOf('  async function syncListingAssets(')),
    adapter.slice(adapter.indexOf('const FOLDER_MIME'),adapter.indexOf('// Supply approved synthetic history')),
    'data=await fixture(account);',
    'if(bindSample)bindSample(data);',
    'const v=data.vehicles.find(x=>x.id===vehicle);if(!v)throw Error();',
    'const scope=await comparisonContext();',
    'if(include && !await existingListingPhotos(v.id,data.user.userName))throw Error();',
    'const result=await prepareDirectory(v,scope,include);',
    'return {result,scope,destinations:v.drive};})()'].join('\n');
  const script=new vm.Script(code);
  return async(account,assets,vehicle,include)=>{
    const rows=new WeakMap();
    const scoped=drive?{snapshot(session,v,store,media,...rest){
      for(const row of [...media.profiles,...media.extras])if(row.kind==='video')rows.set(row.load,row);
      return directory.snapshot(session,v,store,media,...rest);
    }}:directory;
    const {scope,result,destinations}=await script.runInNewContext({window:{LotKeysDirectory:scoped,LotKeysListingStorage:storage},
      bindSample:drive?.bindSample,account,vehicle,include,clips:assets.clips,Blob,atob,sample:async i=>new Blob([Buffer.from(assets.photos[i],'base64')],{type:'image/png'})});
    // This pilot has no real dealership listing or CARFAX destination.
    const info={...result.info,links:[],report:'',badges:[]};
    const load=async item=>{
      const blob=await item.load();
      if(!['image/png','video/webm'].includes(blob.type)||!blob.size)throw Error();
      return {type:blob.type,body:Buffer.from(await blob.arrayBuffer())};
    };
    const p=await Promise.all(result.photos.map(load));
    if(drive){
      // Reference mode is exclusive. No video loads, upload, relay or silent byte fallback.
      const refs=[];
      for(const item of result.videos){
        const ref=require('./pilot-drive.cjs').reference(drive.lookup,scope,vehicle,rows.get(item.load),item.more);
        if(ref && await ref())refs.push(ref);
      }
      const folders={};
      for(const kind of ['photos','videos','documents']){
        const check=require('./pilot-drive.cjs').folderReference(drive.lookupFolder,scope,vehicle,destinations,kind);
        if(check && await check())folders[kind]=check;
      }
      return {store:scope.store,subject:scope.sub,vehicle,p,v:[],refs,folders,
        details:{info,photos:result.photos.map(item=>item.more),videos:refs.length,drive:true,folders:Object.keys(folders)}};
    }
    const v=await Promise.all(result.videos.map(load));
    if(!p.length||!v.length)throw Error();
    return {store:scope.store,subject:scope.sub,vehicle,p,v,
      details:{info,photos:result.photos.map(item=>item.more),videos:v.length}};
  };
}
module.exports={media,resolveFixture};
