'use strict';
const $=id=>document.getElementById(id);
const store={storeName:'Pine Ridge Motors',directoryStoreAddress:'1 Sir Winston Churchill Square NW, Edmonton, AB T5J 2R7',accent:'#14624e'};
const scope={store:'sample',sender:'me',vehicle:'demo-12'};
const vehicle={id:scope.vehicle,year:2024,make:'Honda',model:'CR-V',trim:'Sport',stock:'DEMO-12',odometer:24680,
  originalListingUrl:'https://example.com/vehicles/DEMO-12',carfaxUrl:'https://example.com/history/DEMO-12'};
function sample(n){
  return new Promise(resolve=>{
    const c=document.createElement('canvas');c.width=960;c.height=660;
    const g=c.getContext('2d'),gradient=g.createLinearGradient(0,0,0,660);
    gradient.addColorStop(0,['#8baeb7','#d0ad87','#87b4ac','#c89887'][n]);
    gradient.addColorStop(.7,'#f4f2e1');g.fillStyle=gradient;g.fillRect(0,0,960,660);
    g.fillStyle='#31444c';g.fillRect(0,450,960,210);
    g.fillStyle='#17333d';g.font='bold 32px system-ui';g.fillText('DEMO-12    /    '+['Profile 01','Profile 02','More 01','More 02'][n],52,74);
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
const row=(id,n,extra={})=>({id,hash:'sample-'+n,store:scope.store,vehicle:scope.vehicle,owner:scope.sender,
  public:true,load:()=>sample(n),...extra});
const profiles=[row('p1',0),row('p2',1)];
const extras=[row('m1',2),row('m2',3),row('duplicate',0),row('other',3,{owner:'other'}),row('private',3,{public:false})];
let url=[],stop=()=>{};
function draw(simulate=false){
  stop();url.forEach(u=>URL.revokeObjectURL(u));
  const mode=$('example').value,car={...vehicle},shop={...store};
  if(mode==='empty'){car.carfaxUrl='';shop.directoryStoreAddress=''}
  const proof={status:'approved',conflict:mode==='conflict',vehicleId:car.id,reportUrl:car.carfaxUrl,
    oneOwner:['approved','conflict'].includes(mode),noAccidentsReported:['approved','conflict'].includes(mode)};
  const picked=new Set(['duplicate','other','private']);
  for(const id of ['m1','m2'])if($(id).checked)picked.add(id);
  const items=LotKeysDirectory.galleryItems(scope,mode==='empty'?[]:profiles,mode==='empty'?extras.slice(3):extras,picked);
  const info=LotKeysDirectory.project(car,{profileDisplayName:$('rep').value},shop,
    mode==='report'?null:mode==='unknown'?{...proof,oneOwner:null,noAccidentsReported:null}:proof);
  url=Array.from($('video').files,f=>URL.createObjectURL(f));
  $('events').replaceChildren();
  $('status').textContent=simulate?'Private simulation • no link sent':'';
  const article=document.querySelector('article');
  function notify(event,device){
    const p=document.createElement('p');
    p.textContent='Sample alert · '+(event==='opened'?'Directory opened':'Video started')+' · '+device;
    $('events').append(p);
  }
  stop=LotKeysDirectory.render(article,info,url,simulate?notify:null,items);
  if(simulate)article.querySelector('.lk-note')?.remove();
  if(simulate)article.scrollIntoView({behavior:'smooth'});
}
$('example').onchange=()=>{for(const id of ['m1','m2']){$(id).checked=false;$(id).disabled=$('example').value==='empty'}};
document.querySelector('aside').onchange=()=>draw();
document.querySelector('article').addEventListener('click',e=>{
  const a=e.target.closest('a');
  if(a && a.hostname==='example.com'){
    e.preventDefault();
    $('example-note').textContent=(a.href.includes('/history/')?'CARFAX report':'Vehicle listing')+' for DEMO-12 · synthetic example only';
  }
});
$('make').onclick=()=>draw(true);
draw();
