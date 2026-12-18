'use strict';
const $=id=>document.getElementById(id);
const store={storeName:'Pine Ridge Motors',directoryStoreAddress:'1 Sir Winston Churchill Square NW, Edmonton, AB T5J 2R7',accent:'#14624e'};
const scope={store:'sample',sender:'me',vehicle:'demo-12'};
const vehicle={id:scope.vehicle,year:2024,make:'Honda',model:'CR-V',trim:'Sport',stock:'DEMO-12',odometer:24680,
  originalListingUrl:'https://example.com/vehicles/DEMO-12',carfaxUrl:'https://example.com/history/DEMO-12'};
function sample(n,seller){
  return new Promise(resolve=>{
    const c=document.createElement('canvas');c.width=960;c.height=660;
    const g=c.getContext('2d'),gradient=g.createLinearGradient(0,0,0,660);
    gradient.addColorStop(0,['#8baeb7','#d0ad87','#87b4ac','#c89887'][n]);
    gradient.addColorStop(.7,'#f4f2e1');g.fillStyle=gradient;g.fillRect(0,0,960,660);
    g.fillStyle='#31444c';g.fillRect(0,450,960,210);
    g.fillStyle='#17333d';g.font='bold 32px system-ui';g.fillText('DEMO-12    /    '+['Profile 01','Profile 02',seller+' / More',seller+' / FB'][n],52,74);
    g.fillStyle='#1c2e31';g.beginPath();g.ellipse(480,492,385,35,0,0,Math.PI*2);g.fill();
    g.save();if(n%2){g.translate(960,0);g.scale(-1,1)}
    function poly(points,col){g.fillStyle=col;g.beginPath();for(const [x,y] of points)g.lineTo(x,y);g.closePath();g.fill()}
    poly([[111,437],[119,296],[185,211],[493,211],[649,313],[820,360],[849,452],[824,470],[133,470]],'#f6f9fb');
    poly([[154,315],[205,230],[332,230],[332,315]],'#345267');
    poly([[348,230],[485,230],[614,315],[348,315]],'#234256');
    poly([[112,431],[812,433],[841,454],[817,467],[125,467]],'#202e36');
    g.fillStyle='#bd3537';g.fillRect(119,329,56,28);
    for(const x of [247,702]){
      for(const [r,col] of [[73,'#10191f'],[45,'#adbcc0'],[24,'#374953']]){
        g.beginPath();g.arc(x,447,r,0,2*Math.PI);g.fillStyle=col;g.fill();
      }
    }
    g.restore();g.font='24px system-ui';g.fillStyle='white';g.fillText('Illustration for gallery testing only',52,609);
    c.toBlob(resolve,'image/png');
  });
}
const clips=JSON.parse($('clips').textContent);
function session(){
  const value=$('account').value;
  return {subject:value==='sam'?'second':'first',name:value==='sam'?'Sam Lee':'Alex Morgan',store:value==='other'?'lake':'pine'};
}
function create(){
  const auth=session(),mode=$('example').value,other=auth.store==='lake';
  const car={...vehicle},shop={...store},hasPhotos=mode!=='empty',hasVideos=mode!=='photos';
  const hasListing=auth.subject==='first' && !other && hasPhotos;
  if(other){shop.storeName='Lakeview Motors';shop.directoryStoreAddress='';car.originalListingUrl='https://example.com/lake/DEMO-12';car.carfaxUrl='https://example.com/lake/report/DEMO-12'}
  if(!hasPhotos){car.carfaxUrl='';shop.directoryStoreAddress=''}
  const proof={status:'approved',conflict:mode==='conflict',vehicleId:car.id,reportUrl:car.carfaxUrl,
    oneOwner:['approved','conflict'].includes(mode),noAccidentsReported:['approved','conflict'].includes(mode)};
  const row=(id,n,props={})=>({id,kind:'photo',hash:'photo-'+n,store:auth.store,vehicle:car.id,
    public:true,load:()=>sample(n,auth.name.split(' ')[0]),...props});
  const movie=n=>row('movie'+n,n,{kind:'video',hash:'movie-'+n,owner:n?auth.subject:'',
    load:()=>new Blob([Uint8Array.from(atob(clips[n]),c=>c.charCodeAt(0))],{type:'video/webm'})});
  const profiles=hasPhotos?[row('p1',0),row('p2',1)]:[];
  if(hasVideos)profiles.push(movie(0));
  const extras=hasPhotos?[row('more',2,{owner:auth.subject}),row('repeat',1,{owner:auth.subject}),
    row('private',3,{owner:auth.subject,public:false}),row('unverified',3,{owner:auth.subject,public:undefined}),
    row('wrong',3,{owner:'unrelated'}),row('mismatch',3,{owner:auth.subject,store:'elsewhere'})]:[];
  if(hasPhotos && hasVideos && mode!=='single')extras.push(movie(1));
  const facebook=hasListing?[row('fb',3,{owner:auth.subject})]:[];
  const media={profiles,extras,facebook,scope:{vehicle:car.id,store:auth.store,sender:auth.subject}};
  return {snapshot:LotKeysDirectory.snapshot(auth,car,shop,media,hasListing && $('directory-fb').checked,
    mode==='report'?null:mode==='unknown'?{...proof,oneOwner:null,noAccidentsReported:null}:proof),hasListing};
}
let stop=()=>{},last=null;
function display(snapshot,jump=false){
  stop();$('events').replaceChildren();$('example-note').textContent='';
  const article=document.querySelector('article');
  function notify(event,device){
    const p=document.createElement('p');
    p.textContent='Sample alert · '+(event==='opened'?'Directory opened':'Video started')+' · '+device;
    $('events').append(p);
  }
  stop=LotKeysDirectory.render(article,snapshot.info,snapshot.videos,jump?notify:null,snapshot.photos);
  if(jump){
    article.querySelector('.lk-note')?.remove();
    article.scrollIntoView({behavior:'smooth'});
  }
}
function reset(){
  $('directory-fb').checked=false;
  const {snapshot,hasListing}=create();
  $('who').textContent=snapshot.info.rep+' · '+snapshot.info.dealer+' · DEMO-12';
  $('directory-fb-option').hidden=$('listing').hidden=!hasListing;
  $('status').textContent='';display(snapshot);
}
$('account').onchange=$('example').onchange=reset;
$('directory-fb').onchange=()=>display(create().snapshot);
$('copy-directory-link').onclick=async()=>{
  const current=last=create().snapshot;
  $('reopen').disabled=false;display(current,true);
  const message=await LotKeysDirectory.copySample(current);
  if(last===current)$('status').textContent=message;
};
$('open-directory-link').onclick=()=>display(create().snapshot,true);
$('reopen').onclick=()=>{if(last)display(last,true)};
for(const [id,message] of Object.entries({listing:'Listing Photos · FB 01',more:'More Media · Photo 01 and Video 01',shared:'Shared Folder · profile photos and video',sync:'Sync is disabled in the private preview.'})){
  $(id).onclick=()=>{$('status').textContent='Sample · '+session().name+' · '+message};
}
document.querySelector('article').addEventListener('click',e=>{
  const a=e.target.closest('a');
  if(a && a.hostname==='example.com'){
    e.preventDefault();
    $('example-note').textContent=(/history|report/.test(a.href)?'CARFAX report':'Vehicle listing')+' for DEMO-12 · synthetic example only';
  }
});
reset();
