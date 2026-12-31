const path = require("path");
const fs = require("fs");
const { launch } = require(path.join(__dirname, "cdp_lib.js"));

const HTML = String.raw`d:\Backup\Documents\antigravity\围棋课堂工程\out\第01课_样板.html`;
const OUT = String.raw`d:\Backup\Documents\antigravity\围棋课堂工程\out\shots_sample`;
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await launch(HTML, 19481, path.join(OUT, "prof"));
  try {
    for (let i = 0; i < 30; i++) {
      const ready = await b.evalJS(`!!(window.XXQY_APP && window.__GO_V2__)`);
      if (ready) break;
      await b.sleep(150);
    }
    const viewports = [
      { name: "1440x900", w: 1440, h: 900, mobile: false, dpr: 1 },
      { name: "390x844", w: 390, h: 844, mobile: true, dpr: 2 },
      { name: "844x390", w: 844, h: 390, mobile: true, dpr: 2 }
    ];
    for (const vp of viewports) {
      await b.viewport(vp.w, vp.h, vp.mobile, vp.dpr);
      await b.sleep(350);
      await b.evalJS(`window.XXQY_APP.goView('home');`);
      await b.sleep(250);
      await b.snap(path.join(OUT, `${vp.name}_home.png`));

      await b.evalJS(`window.__GO_V2__.goToStep('T01');`);
      await b.sleep(250);
      await b.snap(path.join(OUT, `${vp.name}_T01_bw.png`));

      await b.evalJS(`window.__GO_V2__.goToStep('T02');`);
      await b.sleep(250);
      const t02Metrics = await b.evalJS(`(function(){
        const bf = document.querySelector('.board-frame');
        const r = bf ? bf.getBoundingClientRect() : {width:0,height:0};
        return { boardW: Math.round(r.width), boardH: Math.round(r.height), vw: window.innerWidth, ratio: Number((r.width/window.innerWidth).toFixed(2)), cellPx: Number((r.width*0.84/8).toFixed(1)) };
      })()`);
      console.log(vp.name, "T02:", JSON.stringify(t02Metrics));
      await b.snap(path.join(OUT, `${vp.name}_T02_tianyuan.png`));

      await b.evalJS(`window.__GO_V2__.goToStep('T06');`);
      await b.sleep(250);
      await b.snap(path.join(OUT, `${vp.name}_T06_fifth.png`));
    }
    console.log("ERRORS:", b.errors);
    if (b.errors.length) process.exitCode = 1;
  } finally {
    b.close();
  }
})();
