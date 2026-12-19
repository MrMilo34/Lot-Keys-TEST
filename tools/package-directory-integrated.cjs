// Bundle only the actual Inventory -> Vehicle Profile -> Directory slice.
// Input is the previously approved PRIVATE Galaxy file, never part of this repo.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const read=path=>fs.readFileSync(path,'utf8');
function bundle(original,pilot=null){
if(!pilot && crypto.createHash('sha256').update(original).digest('hex')!=='d849b6921cd37c200fbc7f3783093b57bdf2f64f9f86cef0618d0dfe687f9050')throw Error('Expected approved artwork and fixtures');
function slice(s,start,end){
  const a=s.indexOf(start),b=s.indexOf(end,a);
  if(a<0||b<a)throw Error('Missing '+start);
  return s.slice(a,b);
}
const assets=pilot?'<script type="application/json" id="clips">'+JSON.stringify(pilot.clips)+'</script>'+read('directory-lab/civic-map.html'):slice(original,'<script type="application/json" id="clips">','<template id="lk-civic"')+
  slice(original,'<template id="lk-civic"','</template>')+'</template>';
const html=read('index.html'),app=slice(html,'const App = (()=>{','  return {boot}');
function fn(s,name){
  const lines=s.split('\n'),i=lines.findIndex(l=>new RegExp('^ *(async )?function '+name+'\\(').test(l));
  if(i<0)throw Error(name);
  for(let j=i+1;j<=Math.min(lines.length,i+140);j++){
    if(!lines[j-1].trimEnd().endsWith('}'))continue;
    const code=lines.slice(i,j).join('\n');
    try{new vm.Script('('+code+')');return code}catch{}
  }
  throw Error('Incomplete '+name);
}
const declarations=['uid','esc','money','fmtOdo','sortOptions'].map(n=>app.split('\n').find(l=>l.startsWith('  const '+n+'=')));
const functions='sortVehicleLike toast blobUrl empty normalizedAdminLevel vehicleCard setCardOpening bindVehicleCards renderVehicles applyVehiclePageSearch showVehicle isLegacyVehicleProfile isVehicleProfileOwner getOpenDeletionRequests pendingDealHeaderHtml videoGalleryHtml attachmentGalleryHtml carfaxBrandHtml carfaxFindingsHtml vehicleThumbHtml mediaStateForVehicle mediaProgressText vehicleDriveSyncPresentation nativeHandoffTimingHtml sameUserName vehicleContributionReviewHtml pendingDealReviewHtml vehicleCreatorStripHtml userFavoriteBadge cleanTagline userLotLevel awardAvatarHtml taglineValid placementClass safeAccentColor profileInitials syncCardClass viewerVehicleFlagHtml scoreVehicleSearch getDeletionRequests assetViewUrl vehiclePlaceholderHtml mediaBytesText liveProgressIsActive openVehicleContributionRequests pendingContributionRequests contributionResolutionIds getOpenPendingDealRequests normalizeVehicleSearchText getPendingDealRequests'.split(' ').map(n=>fn(app,n));
const source=[
  slice(app,'  const $=','  // DriveSync'),
  ...declarations,...functions,fn(html,'comparisonContext'),fn(html,'workspaceIdsForAccount'),
  slice(html,'  async function directoryIdentity()','  async function syncListingAssets('),
  pilot?'const pilot='+JSON.stringify(pilot)+';\n'+read('directory-lab/pilot-staff.js'):slice(read('directory-lab/sample.js'),'function sample(','const clips='),
  read('directory-lab/integrated-fixture.js')
].join('\n');
const scripts=[read('lotkeys-listing-storage.js'),read('lotkeys-directory.js'),'(async()=>{\n'+source+'\n})()'];
const js=scripts.map(code=>{new vm.Script(code);if(/<\/script/i.test(code))throw Error('Inline script terminator');return '<script>'+code+'</script>'}).join('\n');
const css=[...html.slice(0,html.indexOf('<body>')).matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
const shell=slice(html,'<body>','      <div class="top-actions">')+
  '<label class="test-account">Test sender<select id="account"><option value="alex">Alex · Pine</option><option value="sam">Sam · Pine</option><option value="other">Alex · Lake</option></select></label></header>'+
  '<div class="test-notice">PRIVATE · .57 DIR.3 · Synthetic data only<br>Open the vehicle, then scroll to Copy Vehicle Directory Link. Hosting, folders and sync are offline.</div>'+
  '<main id="main"></main></div>'+slice(html,'  <dialog id="modal">','  <script>');
const page='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'+
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; media-src blob: data:; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; connect-src \'none\'; frame-src \'none\'; form-action \'none\'; base-uri \'none\'">'+
  '<title>LotKeys · Inventory · .57 DIR.3 private test</title><style>'+css+read('lotkeys-directory.css')+
  '.test-account{font:600 11px system-ui;display:grid;gap:3px}.test-account select{font:600 14px system-ui;background:white;color:#18443e;padding:5px;border:1px solid #c0d3cf;border-radius:7px}.test-notice{font:500 13px/1.5 system-ui;padding:12px 16px;background:#e2f2ef;color:#17473d}#main{padding-bottom:40px}'+
  '</style></head>'+shell+assets+js+'</body></html>';
if(/apps\.googleusercontent\.com|AIza[\w-]{30}|BEGIN PRIVATE|<script[^>]+src=/i.test(page))throw Error('Unexpected configuration');
const output=page.replaceAll('./assets/lotkeys-default-logo.png','data:image/png;base64,'+fs.readFileSync('assets/lotkeys-default-logo.png').toString('base64'));
if(!pilot)return output.replaceAll('.57 DIR.3','.57 DIR.9')
  .replace('Hosting, folders and sync are offline.','Try Alex and Sam at Pine, then Lake with no documents. No link is sent.');
return output.replace("connect-src 'none'","connect-src 'self'")
  .replaceAll('.57 DIR.3','.57 DIR.9')
  .replace('Hosting, folders and sync are offline.','Temporary pilot links only. Folders and sync are offline.')
  .replaceAll('Private preview only · hosting unavailable. No link will be copied.', 'Synthetic pilot · temporary link · expires in 30 minutes.')
  .replace('Private test · only verified shareable listing photos qualify. No live link.', 'Synthetic pilot · includes verified listing photos.');
}
if(require.main===module)fs.writeFileSync(process.argv[3],bundle(read(process.argv[2])));
module.exports={bundle};
