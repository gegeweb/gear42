import { BrowserWindow, dialog } from "electron";
import { asset, original } from "./image-store";
import { basename } from "node:path";

export async function chooseImage(owner: BrowserWindow) {
  const result = await dialog.showOpenDialog(owner, {
    properties: ["openFile"],
    filters: [{ name: "JPEG / PNG", extensions: ["jpg", "jpeg", "png"] }],
  });
  if (result.canceled) return;
  const path = result.filePaths[0],
    bytes = original(path);
  const decoder = new BrowserWindow({
    show: false,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  try {
    await decoder.loadURL(
      "data:text/html," +
        encodeURIComponent(
          '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:">',
        ),
    );
    // Chromium applies EXIF orientation before drawing into the two canvases.
    const [thumb, large] = await decoder.webContents
      .executeJavaScript(`(async()=>{
 const img=new Image();
 img.src="data:image/${bytes[0] === 255 ? "jpeg" : "png"};base64,${bytes.toString("base64")}";
 await img.decode();
 const w=img.naturalWidth,h=img.naturalHeight;
 if(!w||!h||w*h>48000000)throw Error("Image dimensions");
 return [220,1100].map(max=>{
 const canvas=document.createElement("canvas"),ratio=Math.min(1,max/Math.max(w,h));
 canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));
 const ctx=canvas.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.imageSmoothingQuality="high";ctx.drawImage(img,0,0,canvas.width,canvas.height);
 return canvas.toDataURL("image/jpeg",.86).split(",")[1];
 });
 })()`);
    return {
      source: basename(path),
      file: asset(
        bytes,
        Buffer.from(thumb, "base64"),
        Buffer.from(large, "base64"),
      ),
    };
  } finally {
    decoder.destroy();
  }
}
