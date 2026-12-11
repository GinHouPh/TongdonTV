import { createHash, createHmac } from "node:crypto";

const bucket = process.env.S3_BUCKET ?? "tongdontv-media";
const accessKey = process.env.S3_ACCESS_KEY ?? "minioadmin";
const secretKey = process.env.S3_SECRET_KEY ?? "minioadmin_dev";
const endpoint = process.env.S3_ENDPOINT ?? "http://localhost:9000";

const host = new URL(endpoint).host;
const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
const dateStamp = amzDate.slice(0, 8);
const payloadHash = createHash("sha256").update("").digest("hex");
const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
const canonicalRequest = ["PUT", `/${bucket}`, "", canonicalHeaders, signedHeaders, payloadHash].join(
  "\n",
);
const scope = `${dateStamp}/us-east-1/s3/aws4_request`;
const stringToSign = [
  "AWS4-HMAC-SHA256",
  amzDate,
  scope,
  createHash("sha256").update(canonicalRequest).digest("hex"),
].join("\n");
const hmac = (key, data) => createHmac("sha256", key).update(data).digest();
const kSigning = hmac(
  hmac(hmac(hmac(`AWS4${secretKey}`, dateStamp), "us-east-1"), "s3"),
  "aws4_request",
);
const signature = createHmac("sha256", kSigning).update(stringToSign).digest("hex");
const auth = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

const res = await fetch(`${endpoint}/${bucket}`, {
  method: "PUT",
  headers: {
    "x-amz-date": amzDate,
    "x-amz-content-sha256": payloadHash,
    Authorization: auth,
  },
});

if (![200, 409].includes(res.status)) {
  console.error(`Bucket init failed: HTTP ${res.status} ${await res.text()}`);
  process.exit(1);
}
console.log(`S3 bucket '${bucket}' ready (HTTP ${res.status}).`);
