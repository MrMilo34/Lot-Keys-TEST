'use strict';
const {reference}=require('../directory-lab/pilot-drive.cjs');
const {start}=require('../directory-lab/pilot.cjs');
const test=require('node:test'),assert=require('node:assert/strict');
const user={store:'test-store',sub:'alex'};
const row={id:'SyntheticFileId1234',hash:'revision',store:user.store,vehicle:'car',kind:'video',owner:'',
  public:true,load(){throw Error('unexpected media read')}};
const record={id:row.id,hash:row.hash,store:user.store,vehicle:row.vehicle,source:'profile',authorizedSender:'alex',
  public:true,approved:true,signedOutVerified:true,trashed:false,mimeType:'video/mp4',
  permissions:[{type:'anyone',role:'reader'}]};
const check=async (changes={},input=row,session=user,more=false)=>{
  const ref=reference(async()=>({...record,...changes}),session,'car',input,more);
  return ref?ref():null;
};
test('file references require the approved video revision in the current Store, vehicle and sender',async()=>{
  assert.equal(await check(),row.id);
  for(const patch of [{store:'foreign'},{vehicle:'other'},{authorizedSender:'sam'},{source:'more'},
    {hash:'new'},{id:'other'},{mimeType:'application/vnd.google-apps.folder'},{owner:'sam'},
    {shortcutDetails:{}},{resourceKey:'secret'},{signedOutVerified:false},{approved:undefined},
    {public:false},{customerVisible:false},{visibility:'staff'},{trashed:true},{internal:true},
    {permissions:[]},{permissions:[{type:'anyone',role:'reader',deleted:true}]}]){
    assert.equal(await check(patch),null,JSON.stringify(patch));
  }
  for(const id of ['','../folders/a','https://drive.google.com/file/d/example','token?key=secret'])
    assert.equal(await check({id},{...row,id}),null);
  assert.equal(await check({},row,{store:'elsewhere',sub:'alex'}),null);
  assert.equal(await check({},row,{store:user.store,sub:'sam'}),null);
});
test('personal clips stay sender-scoped and every display rechecks current access',async()=>{
  const mine={...row,owner:user.sub};let metadata={...record,source:'more',owner:user.sub};
  const ref=reference(async()=>metadata,user,'car',mine,true);
  assert.equal(await ref(),row.id);
  metadata.owner='other';assert.equal(await ref(),null);
  metadata=null;assert.equal(await ref(),null);
  const offline=reference(async()=>{throw Error('offline')},user,'car',mine,true);
  assert.equal(await offline(),null);
});
test('private Drive rehearsal cannot bind an external pilot origin',async()=>{
  await assert.rejects(start({origin:'https://directory-test.lot-keys.ca',port:8787,drive:{}}),/loopback only/);
});
