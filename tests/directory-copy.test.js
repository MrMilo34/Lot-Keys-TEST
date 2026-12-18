'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {copyDirectory}=require('../lotkeys-directory.js');
const request={vehicle:'demo',includeFacebook:true};
const receipt={token:'x'.repeat(43),ready:true};
const service={origin:'https://directory.fixture.arpa',current:()=>true,issue:async()=>receipt,matches:r=>r===receipt};
test('no clipboard writes without configured hosting, fresh context and matching opaque receipt',async()=>{
  let writes=0;
  for(const s of [null,...['http://example.org','file:///tmp','https://localhost','https://127.0.0.1',
    'https://demo.invalid','https://drive.google.com','https://example.com','https://directory.fixture.arpa/?id=1']
    .map(origin=>({...service,origin})),{...service,matches:()=>false},{...service,current:()=>false},
    {...service,issue:async()=>{throw Error('Offline')}},
    {...service,issue:async()=>({...receipt,ready:false}),matches:()=>true},
    {...service,issue:async()=>({...receipt,token:'file:///tmp/sample'}),matches:()=>true}]){
    assert.match(await copyDirectory(s,request,()=>writes++),/No link copied|Could not copy/);
  }
  let fresh=true;
  const switched={...service,current:()=>fresh,issue:async()=>{fresh=false;return receipt}};
  await copyDirectory(switched,request,()=>writes++);
  assert.equal(writes,0);
});
test('injected host contract sends only vehicle and FB choice and waits for clipboard confirmation',async()=>{
  const adapter={...service,issue:async args=>{assert.deepEqual(args,request);return receipt}};
  let value;
  assert.match(await copyDirectory(adapter,{...request,sender:'ignored'},async v=>{value=v}),/link copied/);
  assert.equal(value,service.origin+'/d/'+receipt.token);
  assert.match(await copyDirectory(adapter,request,async()=>{throw Error('Clipboard denied')}),/Could not copy/);
});
test('short pilot token copies only through the configured HTTPS issuer, never a live-to-loopback substitution',async()=>{
  const small={token:'z'.repeat(22),ready:true};
  const stage={...service,origin:'https://directory-test.lot-keys.ca',issue:async()=>small,matches:r=>r===small};
  const values=[];
  await copyDirectory(stage,request,url=>values.push(url));
  await copyDirectory({...stage,origin:'http://127.0.0.1:5000',simulation:true},request,url=>values.push(url));
  await copyDirectory(null,request,url=>values.push(url));
  assert.deepEqual(values,[stage.origin+'/d/'+small.token]);
});
test('pilot startup rejects production and unapproved hosts before starting a listener',async()=>{
  const {start}=require('../directory-lab/pilot.cjs');
  for(const origin of ['https://lot-keys.ca','https://mrmilo34.github.io','https://unrelated.invalid'])
    await assert.rejects(start({origin}),/Unapproved origin/);
});
