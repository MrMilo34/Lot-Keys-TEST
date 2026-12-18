'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {folderReference}=require('../directory-lab/pilot-drive.cjs');
const {destinations,inventory}=require('./directory-folders.fixture.cjs');
const scope={store:'pine',sub:'subject-alex'};
const check=(data,kind='photos',drive=destinations)=>folderReference(async()=>data,scope,'vehicle-pine',drive,kind);
test('Directory admits only the three verified customer collections and exact approved contents',async()=>{
  for(const kind of ['photos','videos','documents']){
    const data=inventory(kind),read=check(data,kind);
    assert.equal(await read(),destinations[kind+'FolderId']);
    data.files.push({...data.files[0],id:'ExtraSyntheticItem'});
    assert.equal(await read(),null);
  }
  assert.equal(check({},'shared'),null);
  assert.equal(check({},'photos',{...destinations,photosFolderId:destinations.videosFolderId}),null);
  for(const change of [{complete:false},{bindingVerified:false},{files:[]}]){
    assert.equal(await check({...inventory('photos'),...change})(),null);
  }
});
test('Folder and every child must remain approved, signed-out and read-only for the same scope',async()=>{
  for(const target of ['folder','item']){
    for(const patch of [{private:true},{internal:true},{shareable:false},{trashed:true},{approved:false},
      {customerVisible:false},{public:false},{signedOutVerified:false},{owner:'other'},{source:'more'},
      {source:'facebook'},{vehicle:'different'},{store:'lake'},{authorizedSender:'subject-sam'},
      {parent:'other'},{kind:'documents'},{shortcutDetails:{}},{resourceKey:'x'},
      {mimeType:'application/x-binary'},{permissions:[]},
      ...['writer','commenter','organizer'].map(role=>({permissions:[{type:'anyone',role}]})),
      {permissions:[{type:'anyone',role:'reader'},{type:'anyone',role:'writer'}]},
      {permissions:[{type:'anyone',role:'reader',allowFileDiscovery:true}]}]){
      const data=inventory('videos'),read=check(data,'videos');
      assert.ok(await read());
      const obj=target==='folder'?data.folder:data.files[0];
      Object.assign(obj,patch);assert.equal(await read(),null,JSON.stringify(patch));
    }
  }
  const data=inventory('documents');
  data.folder.customerOnly=false;assert.equal(await check(data,'documents')(),null);
  data.folder.customerOnly=true;data.files[0].hash='changed';assert.equal(await check(data,'documents')(),null);
  const mixed=inventory('photos');
  mixed.files.push({...mixed.files[0],id:'ExcludedStaffItem01',private:true});
  assert.equal(await check(mixed)(),null);
});
