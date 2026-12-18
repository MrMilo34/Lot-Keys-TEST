"""Standalone synthetic review. Optional private art stays outside the public checkout."""
from pathlib import Path
import sys, base64
root = Path(__file__).resolve().parents[1]
output = Path(sys.argv[1]).resolve()
if output.is_relative_to(root):
    raise SystemExit('Choose a private output outside the repository.')
def read(path):
    return (root/path).read_text()
def art(key, path):
    data = path.read_bytes()
    if not data.startswith(b'\x89PNG\r\n\x1a\n'):
        raise ValueError('Expected original PNG')
    return '<template id="lk-art-'+key+'"><img alt="" src="data:image/png;base64,'+base64.b64encode(data).decode()+'"></template>'
head = read('directory-lab/studio.html').split('<main>')[0]
head = head.replace('<link rel="stylesheet" href="/lotkeys-directory.css">','<style>'+read('lotkeys-directory.css')+'''
aside select{width:100%;background:white;border:1px solid #bbc9c2;border-radius:9px;padding:10px;font:inherit}
aside input[type=checkbox]{display:inline;width:20px;height:20px;vertical-align:middle}
#example-note{color:#154d43;font-weight:600;text-align:center}
</style>''')
images = art('owner',root/'assets/carfax-one-owner.png')+art('history',root/'assets/carfax-no-reported-accidents.png')
if len(sys.argv)>2:
    images += art('report',Path(sys.argv[2]))
output.write_text(head+read('directory-lab/sample.html')+images+read('directory-lab/civic-map.html')+'<script>'+read('lotkeys-directory.js')+
                  '</script><script>'+read('directory-lab/sample.js')+'</script></html>')
