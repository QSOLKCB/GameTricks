"""Capture the scored ground masks around the default turn's worst crossing."""
import base64
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CROP = """() => {
  const {surface,measureShadows}=GameTricks;
  const c=surface(1504,470);
  c.fillStyle='#101216';
  c.fillRect(0,0,c.canvas.width,c.canvas.height);
  c.imageSmoothingEnabled=false;
  c.font='bold 20px monospace';
  for(const [row,frame] of [41,42].entries()) {
    const top=14+row*209;
    const masks=[surface(240,88),surface(240,88),surface(240,88)];
    for(const [col,snapped] of [false,true].entries()) {
      const stats=measureShadows({path:'turn',frame,travel:.85,size:128,count:3},snapped,
        (k,x,z,d,a,exact,delta,visible,crossed)=>{
          const u=k%600,v=Math.floor(k/600)-126;
          if(u>=240 || v<0 || v>=88) return;
          const mask=masks[col];
          mask.fillStyle=delta>1/255 ? (crossed?'#acff73':'#ffb72a') : a?'#14122e':'#676593';
          mask.fillRect(u,v,1,1);
          if(!snapped) {
            masks[2].fillStyle=exact?'#14122e':'#676593';
            masks[2].fillRect(u,v,1,1);
          }
        });
      if(frame===42 && snapped && stats.crossChanged!==41) throw Error('Recheck the worst split');
    }
    for(const [col,title] of ['Free grid','Snapped grid','Exact box intersections'].entries()) {
      const left=16+496*col;
      c.fillStyle='#eeeeff';
      c.fillText('Frame '+frame+'   /   '+title,left,top+16);
      c.drawImage(masks[col].canvas,left,top+25,480,176);
    }
  }
  c.fillStyle='#acff73';
  c.fillText('Changed at a split',16,454);
  c.fillStyle='#ffb72a';
  c.fillText('Changed within a slice',512,454);
  c.fillStyle='#c4c4d0';
  c.fillText('Dark areas are in shadow',1008,454);
  return c.canvas.toDataURL().split(',')[1];
}"""

if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu", "--disable-webgl"])
        page = browser.new_page(offline=True, reduced_motion="reduce")
        page.goto((ROOT / "index.html").as_uri()+"#stable")
        png = page.evaluate(CROP)
        (ROOT / "docs" / "r001-crossing.png").write_bytes(base64.b64decode(png))
        browser.close()
