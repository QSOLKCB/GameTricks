"""Save six full-scene software captures from the R002 controls, offline."""
import base64
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CAPTURE = """() => {
  const {labs,scenes,surface}=GameTricks;
  const c=surface(1008,1010),stage=surface();
  c.fillStyle='#101216';
  c.fillRect(0,0,1008,1010);
  c.font='bold 16px monospace';
  function pair(row,id,changes,options,caption) {
    const settings=Object.fromEntries(labs.find(l=>l.id===id).fields.map(f=>[f.key,f.value]));
    options.forEach((option,col)=>{
      const p={...settings,...changes,...option};
      const view=scenes[id](p);
      view.paint(stage,0);
      const x=16+496*col,y=332*row;
      c.fillStyle=col?'#c0fa72':'#eff0fc';
      c.fillText(caption(view.stats,col),x,y+30);
      c.drawImage(stage.canvas,x,y+42,480,280);
    });
  }
  pair(0,'reuse',{frame:40},[{camera:'keep'},{camera:'reset'}],
    (s,i)=>'19  '+(i?'Reset':'Keep')+'   /   '+s.ghostPixels+' residual pixels');
  pair(1,'contact',{lift:.25,view:'errors'},[{blocker:'edge'},{blocker:'outside'}],
    (s,i)=>'23  '+(i?'Outside':'Edge')+'   /   '+s.missed+' missed, '+s.falseHits+' false');
  pair(2,'ssgi',{panel:'orange',wall:true},[{probe:'open'},{probe:'local'}],
    (s,i)=>'24  '+(i?'Local':'Open')+'   /   '+s.wallLeaks+' fills behind wall');
  return c.canvas.toDataURL().split(',')[1];
}"""

if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu", "--disable-webgl"])
        page = browser.new_page(offline=True, reduced_motion="reduce")
        page.goto((ROOT / "index.html").as_uri()+"#reuse")
        png = page.evaluate(CAPTURE)
        (ROOT / "docs" / "r002-lighting.png").write_bytes(base64.b64decode(png))
        browser.close()
