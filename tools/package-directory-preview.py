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
.lk-demo .lk-controls button{margin:0}.lk-demo .lk-controls{display:grid;gap:8px}
.lk-demo .lk-controls>button{background:white;border:1px solid #c2d5ce;color:#1d4a40;font-size:15px}
.lk-demo .lk-controls #directory-copy-note{color:#435b53;text-align:center}
.lk-demo h1{margin:10px 0;font-size:28px}
.lk-demo #who{margin:8px 0 18px;font-size:15px}
.lk-demo #status{margin:10px 0;font-size:14px}.lk-demo .guide{font-size:13px;color:#49635a}
.lk-demo details{margin:14px 0}.lk-demo summary{font-weight:600}
#example-note{color:#154d43;font-weight:600;text-align:center}
</style>''')
# Synthetic video fixtures only. No production clips or network dependencies.
import subprocess, tempfile
def clip(label,color):
    options=f"drawtext=text='{label}':fontcolor=white:fontsize=31:x=36:y=120,drawtext=text='DEMO-12    /    SAMPLE VIDEO':fontcolor=white:fontsize=16:x=36:y=78,drawtext=text='>':fontcolor=0x93dfc7:fontsize=27:x=36+t*85:y=198"
    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp)/'sample.webm'
        subprocess.run(['ffmpeg','-loglevel','error','-f','lavfi','-i',f'color=c={color}:s=576x324:r=12:d=5','-vf',options,'-c:v','libvpx','-b:v','160k','-an','-f','webm',str(path)],check=True)
        raw=path.read_bytes()
    return base64.b64encode(raw).decode()
clips = '<script type="application/json" id="clips">["'+clip('Vehicle walk-around','0x164441')+'","'+clip('More Videos','0x304668')+'"]</script>'
images = art('owner',root/'assets/carfax-one-owner.png')+art('history',root/'assets/carfax-no-reported-accidents.png')
if len(sys.argv)>2:
    images += art('report',Path(sys.argv[2]))
output.write_text(head+read('directory-lab/sample.html')+clips+images+read('directory-lab/civic-map.html')+'<script>'+read('lotkeys-directory.js')+
                  '</script><script>'+read('directory-lab/sample.js')+'</script></html>')
