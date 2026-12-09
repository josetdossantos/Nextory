import {createHash} from "node:crypto";
import {inspectArtifactZip} from "./artifact-zip.js";

const artifactNames={
  nexora:{name:"NEXORA-Android-debug",apk:"app-debug.apk"},
  "ninja-shobu-godot":{name:"Ninja-Shobu-Godot4-Android-debug",apk:"ninja-shobu-godot-debug.apk"}
};

export function createArtifactManager({github,store,storage,verifier,operationGateway,retentionDays=30}) {
  for(const [name,value] of Object.entries({github,store,storage,verifier,operationGateway}))if(!value)throw new Error(`Missing artifact dependency: ${name}`);
  if(!Number.isInteger(retentionDays)||retentionDays<1||retentionDays>90)throw new Error("Artifact retention must be between 1 and 90 days.");
  return {
    async processSuccessfulBuild(request) {
      if(request.status!=="succeeded"||!request.workflowRunId||!request.sourceSha)throw new Error("Only a completed, source-verified build can produce an artifact.");
      const expected=artifactNames[request.projectId];
      if(!expected)throw new Error("Project does not have an approved artifact type.");
      const archive=await github.downloadArtifactZip({runId:request.workflowRunId,artifactName:expected.name});
      const {apk,manifest}=await inspectArtifactZip(archive,{apkName:expected.apk});
      const digest=createHash("sha256").update(apk).digest("hex");
      if(manifest.schema!=="nexora.build-manifest.v1"||manifest.requestId!==request.id||
        manifest.projectId!==request.projectId||manifest.target!==request.target||
        String(manifest.workflowRunId)!==String(request.workflowRunId)||
        manifest.sourceSha!==request.sourceSha||manifest.sha256!==digest||
        manifest.sourceRef!==`refs/heads/${request.ref}`||
        (!Number.isSafeInteger(request.workflowRunAttempt) || Number(manifest.workflowRunAttempt)!==request.workflowRunAttempt)) {
        throw new Error("Artifact manifest, source revision or checksum does not match the authorized workflow run.");
      }
      const verified=await verifier.verify({apk,request,manifest});
      if(verified?.valid!==true||!verified.packageId||!verified.certificateSha256)throw new Error("APK signature or package identity verification failed.");
      const key=`builds/${request.id}/${digest}.apk`;
      const expiresAt=new Date(Date.now()+retentionDays*86400000);
      await operationGateway.execute({
        actor:{id:request.actorId},capability:"artifact:store",resource:"build-artifacts",
        authorization:{allow:true,provenanceVerified:true},requestId:request.id,
        operation:async()=>{
          await storage.put({key,body:apk,sha256:digest});
          await store.attachArtifact({
            requestId:request.id,objectKey:key,sha256:digest,size:apk.length,
            packageId:verified.packageId,certificateSha256:verified.certificateSha256,expiresAt
          });
          await store.recordAudit({
            requestId:request.id,actorId:request.actorId,type:"build.artifact_verified",
            decision:"ready",metadata:{sha256:digest,size:apk.length,packageId:verified.packageId,certificateSha256:verified.certificateSha256}
          });
        }
      });
      return {sha256:digest,size:apk.length,packageId:verified.packageId,certificateSha256:verified.certificateSha256,expiresAt};
    }
  };
}
