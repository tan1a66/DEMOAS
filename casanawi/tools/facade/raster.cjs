// rasterizza il SVG (inchiostro seppia su carta crema) per field.py: node raster.cjs facade.svg k5.png 924 818 2
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [svgFile, out, w = 924, h = 818, scale = 2] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +scale });
  const svg = fs.readFileSync(svgFile, 'utf8');
  await p.setContent(`<style>html,body{margin:0;background:#F2E8DA;color:#4A3328}svg{display:block;width:${w}px;height:${h}px}</style>${svg}`);
  await p.screenshot({ path: out });
  await b.close();
})();
