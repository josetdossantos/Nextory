import yauzl from "yauzl";
import {basename,posix} from "node:path";

const MAX_APK=200*1024*1024;
const MAX_TOTAL=220*1024*1024;

function readEntry(zip,entry,limit) {
  return new Promise((resolve,reject)=>{
    zip.openReadStream(entry,(error,stream)=>{
      if(error)return reject(error);
      const chunks=[];let size=0;
      stream.on("data",chunk=>{
        size+=chunk.length;
        if(size>limit){stream.destroy(new Error("ZIP entry exceeds size limit."));return;}
        chunks.push(chunk);
      });
      stream.on("error",reject);
      stream.on("end",()=>resolve(Buffer.concat(chunks,size)));
    });
  });
}

export function inspectArtifactZip(buffer,{apkName}) {
  if(!Buffer.isBuffer(buffer)||buffer.length===0||buffer.length>250*1024*1024) {
    throw new Error("Artifact ZIP is empty or exceeds the compressed size limit.");
  }
  return new Promise((resolve,reject)=>{
    yauzl.fromBuffer(buffer,{lazyEntries:true,validateEntrySizes:true,decodeStrings:true},(openError,zip)=>{
      if(openError)return reject(openError);
      const found=new Map();const names=new Set();let total=0;let entryCount=0;let settled=false;
      const fail=error=>{if(settled)return;settled=true;zip.close();reject(error);};
      zip.on("error",fail);
      zip.on("end",()=>{
        if(settled)return;settled=true;
        const apk=found.get(apkName),manifest=found.get("build-manifest.json");
        if(!apk||!manifest)return reject(new Error("Artifact ZIP is missing the expected APK or build manifest."));
        try{resolve({apk,manifest:JSON.parse(manifest.toString("utf8"))});}
        catch{reject(new Error("Build manifest is invalid JSON."));}
      });
      zip.on("entry",async entry=>{
        try{
          const name=entry.fileName;
          entryCount++;
          if(entryCount>1000||name.length>1024)throw new Error("Artifact ZIP contains too many entries or an overlong path.");
          if(typeof name!=="string"||name.includes("\\")||name.startsWith("/")||name.includes("\0")) throw new Error("Unsafe ZIP entry path.");
          const normalized=posix.normalize(name);
          if(normalized===".."||normalized.startsWith("../")||normalized!==name.replace(/\/$/,"") && !name.endsWith("/")) throw new Error("ZIP path traversal or non-canonical path rejected.");
          const mode=(entry.externalFileAttributes>>>16)&0xffff;
          if((mode&0o170000)===0o120000) throw new Error("ZIP symbolic links are not allowed.");
          if(names.has(name)) throw new Error("Duplicate ZIP entry rejected.");
          names.add(name);
          if(name.endsWith("/")){zip.readEntry();return;}
          total+=entry.uncompressedSize;
          if(total>MAX_TOTAL||entry.uncompressedSize>MAX_APK) throw new Error("Artifact ZIP expands beyond configured limits.");
          const base=basename(name);
          if([apkName,"build-manifest.json","SHA256SUMS.txt"].includes(base)){
            if(found.has(base)) throw new Error("Artifact contains duplicate critical file names.");
            found.set(base,await readEntry(zip,entry,base===apkName?MAX_APK:1024*1024));
          } else {
            await readEntry(zip,entry,Math.min(entry.uncompressedSize,1024*1024));
          }
          zip.readEntry();
        }catch(error){fail(error);}
      });
      zip.readEntry();
    });
  });
}
