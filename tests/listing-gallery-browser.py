"""Check phone-selected Inventory photos on a cold PC. All Drive responses are fixtures."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
origin = f'http://127.0.0.1:{server.server_port}/'
try:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv('LOTKEYS_CHROMIUM'))
        page = browser.new_page(service_workers='block')
        page.set_default_timeout(12000)
        page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(origin) else route.abort())
        page.goto(origin, wait_until='domcontentloaded')
        page.wait_for_selector('#lotkeys-auth-overlay')
        page.evaluate("""async()=>{
          const b=LotKeysMessagingBridge;
          for(const [id,value] of Object.entries({userName:'Gallery QA',currentAccountEmail:'qa@example.test',
            currentAccountSub:'fixture',storeFolderId:'store',personalProfileDriveFolderId:'personal',
            driveStoreStructure:{rootId:'store',userId:'user',rootWritable:false},storeName:'Gallery QA Store',
            lastInventoryRefreshAt:Date.now(),lastListingsRefreshAt:Date.now(),onboardingSeen:true}))
            await b.DB.put('settings',{id,value});
          const v={id:'fixture-car',name:'Fixture Honda',year:'2023',make:'Honda',model:'CR-V',stock:'QA1',
            updatedAt:1234,syncStatus:'synced',photos:[],videos:[],attachments:[],drive:{profileFolderId:'fixture-folder'}};
          const photos=Array.from({length:47},(_,i)=>({id:'PH-'+i,name:i+'.jpg',driveFileId:'file-'+i}));
          const order=photos.slice(28).reverse().map(p=>p.id);
          window.expectedOrder=order;
          await b.DB.put('vehicles',v);
          await b.DB.put('listings',{id:'gallery-list',vehicleId:v.id,marketplaceTitle:'Fixture Honda',ownerUserName:'Gallery QA',
            year:'2023',make:'Honda',model:'CR-V',price:12345,status:'Draft',syncStatus:'synced',photoOrderCustomized:true,
            photoOrder:order,photoPickerOrder:[...order,...photos.slice(0,28).map(p=>p.id)],listingAssets:[]});
          b.DriveSync.ready=async()=>{await new Promise(r=>setTimeout(r,850));return true;};
          b.DriveSync.hydrateVehicleAssets=async(row,{onUpdate})=>{
            if(window.holdGallery)await new Promise(resolve=>{window.releaseGallery=resolve;});
            else await new Promise(r=>setTimeout(r,2650));
            const fresh={...v,photos,videos:[{id:'video'}],mediaHydration:{status:'ready'}};
            onUpdate(fresh);
            const canvas=document.createElement('canvas');canvas.width=1;canvas.height=1;
            const blob=await new Promise(resolve=>canvas.toBlob(resolve));
            const loaded={...fresh,photos:photos.map(p=>({...p,blob}))};
            onUpdate(loaded);return loaded;
          };
          for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
          await b.rerender();
          document.querySelector('#lotkeys-auth-overlay').hidden=true;
          document.body.dataset.lotkeysSigningIn='false';
        }""")
        page.locator('button[data-route=listings]').click()
        page.wait_for_selector('.open-listing[data-id=gallery-list]')
        page.evaluate("LotKeysMessagingBridge.DriveSync.connected=()=>true")
        page.locator('.open-listing[data-id=gallery-list]').click()
        page.wait_for_function("document.querySelector('#post-photo-summary')?.textContent.includes('19 photos selected')")
        page.wait_for_function("document.querySelectorAll('#post-photo-editor .posting-photo').length===19")
        page.wait_for_function("document.querySelectorAll('#post-photo-editor img').length===19&&[...document.querySelectorAll('#post-photo-editor img')].every(img=>img.naturalWidth===1)")
        assert page.locator('#post-photo-editor img').evaluate_all('(imgs)=>imgs.map(i=>i.alt)') == [f'{i}.jpg' for i in range(46,27,-1)]
        page.evaluate("window.holdGallery=true")
        page.locator('#edit-l').click()
        page.wait_for_selector('#listing-form',timeout=10000)
        page.wait_for_function("document.querySelector('#listing-photos')?.textContent.includes('19 saved selections')")
        # Save a text-only edit while gallery metadata is still outstanding.
        page.locator('[name=marketplaceTitle]').fill('Updated fixture title')
        page.evaluate("LotKeysMessagingBridge.DriveSync.connected=()=>false")
        page.locator('#listing-form button[type=submit]:not([data-action=post])').click()
        page.wait_for_function("""async()=>{
          const l=await LotKeysMessagingBridge.DB.get('listings','gallery-list');
          return l.marketplaceTitle==='Updated fixture title'&&
            JSON.stringify(l.photoOrder)===JSON.stringify(expectedOrder)&&l.photoPickerOrder.length===47;
        }""")
        page.evaluate("window.releaseGallery()")
        print('PASS: cold desktop listing opened, 19 delayed selections appeared, text-only save retained all selections and picker order.')
        browser.close()
finally:
    server.shutdown()
