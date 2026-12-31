// Render one static frame of each local guide for the library and no-canvas fallback.
import {chromium} from "playwright-core";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {exercises} from "../src/components/crimson/catalog.js";
const browser=await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage();
  const source=await readFile("src/components/crimson/avatar.js","utf8");
  await page.addScriptTag({content:source.replace("export function mountAvatar","function mountAvatar")});
  await mkdir("public/guides",{recursive:true});
  for(const {kind} of Object.values(exercises)){
    const image=await page.evaluate(kind=>{
      const canvas=document.createElement("canvas");
      canvas.width=canvas.height=384;
      drawModel(canvas.getContext("2d"),384,384,kind,.74,"male",["pushup","plank","lunge"].includes(kind)?-1.12:-.55);
      return canvas.toDataURL("image/webp",.86);
    },kind);
    await writeFile("public/guides/"+kind+".webp",Buffer.from(image.split(",")[1],"base64"));
  }
}finally{await browser.close()}
