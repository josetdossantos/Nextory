import {execFile as execFileCallback} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const execFile=promisify(execFileCallback);

export function createAndroidArtifactVerifier({aaptPath,apksignerPath,expectedPackages,expectedCertificateSha256}) {
  if (!aaptPath || !apksignerPath || !expectedPackages) throw new Error("Android SDK verification tools and package allowlist are required.");
  return {
    async verify({apk,request,manifest}) {
      const expectedPackage=expectedPackages[request.projectId];
      if (!expectedPackage || manifest.artifact!== (request.projectId==="nexora"?"app-debug.apk":"ninja-shobu-godot-debug.apk")) {
        throw new Error("Artifact name or project package is not allowlisted.");
      }
      const directory=await mkdtemp(join(tmpdir(),"nexora-apk-"));
      const file=join(directory,"artifact.apk");
      try {
        await writeFile(file,apk,{flag:"wx",mode:0o600});
        const [badging,signature]=await Promise.all([
          execFile(aaptPath,["dump","badging",file],{timeout:15000,maxBuffer:1024*1024}),
          execFile(apksignerPath,["verify","--verbose","--print-certs","-Werr",file],{timeout:30000,maxBuffer:1024*1024})
        ]);
        const packageMatch=badging.stdout.match(/^package: name='([^']+)'/m);
        const certMatch=(signature.stdout+"\n"+signature.stderr).match(/certificate SHA-256 digest:\s*([a-f0-9]{64})/i);
        if (packageMatch?.[1]!==expectedPackage || !certMatch) return {valid:false};
        const certificateSha256=certMatch[1].toLowerCase();
        if (expectedCertificateSha256 && certificateSha256!==expectedCertificateSha256.toLowerCase()) return {valid:false};
        return {valid:true,packageId:packageMatch[1],certificateSha256};
      } finally { await rm(directory,{recursive:true,force:true}); }
    }
  };
}
