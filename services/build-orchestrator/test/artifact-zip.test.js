import test from "node:test";
import assert from "node:assert/strict";
import {deflateRawSync} from "node:zlib";
import {createHash} from "node:crypto";
import {inspectArtifactZip} from "../src/artifact-zip.js";
import {createArtifactManager} from "../src/artifact-manager.js";

function crc32(buffer){
 let crc=0xffffffff;
 for(const byte of buffer){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
 return (crc^0xffffffff)>>>0;
}
function zip(entries){
 const locals=[],centrals=[];let offset=0;
 for(const entry of entries){
  const name=Buffer.from(entry.name),data=Buffer.from(entry.data),compressed=deflateRawSync(data),crc=crc32(data);
  const local=Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(8,8);
  local.writeUInt32LE(crc,14);local.writeUInt32LE(compressed.length,18);local.writeUInt32LE(data.length,22);
  local.writeUInt16LE(name.length,26);local.writeUInt16LE(0,28);
  locals.push(local,name,compressed);
  const central=Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(0x0314,4);central.writeUInt16LE(20,6);central.writeUInt16LE(8,10);
  central.writeUInt32LE(crc,16);central.writeUInt32LE(compressed.length,20);central.writeUInt32LE(data.length,24);
  central.writeUInt16LE(name.length,28);central.writeUInt16LE(0,30);central.writeUInt16LE(0,32);
  central.writeUInt32LE(((entry.mode??0o100644)<<16)>>>0,38);central.writeUInt32LE(offset,42);
  centrals.push(central,name);offset+=local.length+name.length+compressed.length;
 }
 const centralSize=centrals.reduce((n,b)=>n+b.length,0),end=Buffer.alloc(22);
 end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);
 end.writeUInt32LE(centralSize,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...locals,...centrals,end]);
}
const apk=Buffer.from("APK test fixture");
const digest=createHash("sha256").update(apk).digest("hex");
const manifest={schema:"nexora.build-manifest.v1",requestId:"request-1",projectId:"nexora",target:"android-debug",workflowRunId:"55",sourceSha:"a".repeat(40),sourceRef:"refs/heads/main",workflowRunAttempt:"1",artifact:"app-debug.apk",sha256:digest};
const entries=[{name:"app-debug.apk",data:apk},{name:"build-manifest.json",data:JSON.stringify(manifest)},{name:"SHA256SUMS.txt",data:`${digest}  app-debug.apk\n`}];

test("artifact ZIP parser extracts only expected APK and manifest",async()=>{
 const result=await inspectArtifactZip(zip(entries),{apkName:"app-debug.apk"});
 assert.deepEqual(result.apk,apk);assert.equal(result.manifest.sha256,digest);
});
test("artifact ZIP parser rejects traversal and symbolic links",async()=>{
 await assert.rejects(inspectArtifactZip(zip([...entries,{name:"../escape.txt",data:"no"}]),{apkName:"app-debug.apk"}),/traversal|canonical|Unsafe/);
 await assert.rejects(inspectArtifactZip(zip([...entries,{name:"link",data:"target",mode:0o120777}]),{apkName:"app-debug.apk"}),/symbolic links/);
});
test("artifact manager verifies manifest, checksum and package before private storage",async()=>{
 let stored=null,attached=null;
 const manager=createArtifactManager({
  github:{async downloadArtifactZip(){return zip(entries);}},
  store:{async attachArtifact(v){attached=v;},async recordAudit(){}},
  storage:{async put(v){stored=v;}},
  verifier:{async verify(){return {valid:true,packageId:"com.nexora.superapp",certificateSha256:"d".repeat(64)};}},
  operationGateway:{async execute({operation}){return operation();}},
  retentionDays:30
 });
 const request={id:"request-1",actorId:"owner",projectId:"nexora",target:"android-debug",status:"succeeded",workflowRunId:55,sourceSha:"a".repeat(40),workflowRunAttempt:1,ref:"main"};
 await manager.processSuccessfulBuild(request);
 assert.equal(stored.key,`builds/request-1/${digest}.apk`);
 assert.equal(attached.sha256,digest);
});
