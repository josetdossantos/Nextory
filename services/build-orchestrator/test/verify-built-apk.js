import {readFile} from "node:fs/promises";
import {createAndroidArtifactVerifier} from "../src/artifact-verifier.js";

const [apkPath,projectId,artifact]=process.argv.slice(2);
if(!apkPath||!projectId||!artifact)throw new Error("Usage: node verify-built-apk.js <apk-path> <project-id> <artifact-name>");
const apk=await readFile(apkPath);
const verifier=createAndroidArtifactVerifier({
  aaptPath:`${process.env.ANDROID_HOME}/build-tools/35.0.0/aapt`,
  apksignerPath:`${process.env.ANDROID_HOME}/build-tools/35.0.0/apksigner`,
  expectedPackages:{nexora:"com.nexora.superapp","ninja-shobu-godot":"com.ninjashobu.game3d"}
});
const result=await verifier.verify({apk,request:{projectId},manifest:{artifact}});
if(result.valid!==true)throw new Error("Build Orchestrator APK verifier rejected the actual CI APK.");
process.stdout.write(JSON.stringify({packageId:result.packageId,certificateSha256:result.certificateSha256})+"\n");
