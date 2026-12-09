import {S3Client,PutObjectCommand,GetObjectCommand} from "@aws-sdk/client-s3";
import {getSignedUrl} from "@aws-sdk/s3-request-presigner";

export function createPrivateS3ArtifactStore({bucket,region,endpoint,forcePathStyle=false}) {
  if(!bucket||!region)throw new Error("Private artifact bucket and region are required.");
  const client=new S3Client({region,endpoint: endpoint||undefined,forcePathStyle});
  return {
    async put({key,body,sha256,contentType="application/vnd.android.package-archive"}) {
      await client.send(new PutObjectCommand({
        Bucket:bucket,Key:key,Body:body,ContentType:contentType,
        ServerSideEncryption:"AES256",
        Metadata:{"sha256":sha256}
      }));
      return {key};
    },
    async createDownloadUrl(key,{expiresIn=60}={}) {
      if(!key || !key.startsWith("builds/") || key.includes(".."))throw new Error("Artifact object key is invalid.");
      return getSignedUrl(client,new GetObjectCommand({Bucket:bucket,Key:key}),{expiresIn});
    },
    async close(){await client.destroy();}
  };
}
