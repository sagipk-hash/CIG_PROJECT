const AWS = require("aws-sdk");

function requireBucketName() {
  const bucketName = process.env.AWS_S3_BUCKET;

  if (!bucketName) {
    throw new Error("AWS_S3_BUCKET is required for media operations");
  }

  return bucketName;
}

function createDefaultS3Client() {
  return new AWS.S3({
    region: process.env.AWS_REGION || "us-east-1",
    signatureVersion: "v4"
  });
}

function buildS3Url(bucketName, objectKey) {
  const region = process.env.AWS_REGION || "us-east-1";

  if (region === "us-east-1") {
    return `https://${bucketName}.s3.amazonaws.com/${objectKey}`;
  }

  return `https://${bucketName}.s3.${region}.amazonaws.com/${objectKey}`;
}

function createS3Service(s3Client = createDefaultS3Client()) {
  return {
    async createPresignedUploadUrl({ objectKey, contentType }) {
      const bucketName = requireBucketName();
      const expiresIn = Number(process.env.AWS_S3_PRESIGN_EXPIRES_SECONDS || 300);
      const uploadUrl = await s3Client.getSignedUrlPromise("putObject", {
        Bucket: bucketName,
        Key: objectKey,
        ContentType: contentType,
        Expires: expiresIn
      });

      return {
        uploadUrl,
        objectKey,
        s3Url: buildS3Url(bucketName, objectKey),
        expiresIn,
        headers: {
          "Content-Type": contentType
        }
      };
    },

    async verifyObjectExists({ objectKey }) {
      const bucketName = requireBucketName();
      const result = await s3Client
        .headObject({
          Bucket: bucketName,
          Key: objectKey
        })
        .promise();

      return {
        contentLength: result.ContentLength,
        contentType: result.ContentType
      };
    },

    async getObjectBuffer({ objectKey }) {
      const bucketName = requireBucketName();
      const result = await s3Client
        .getObject({
          Bucket: bucketName,
          Key: objectKey
        })
        .promise();

      return Buffer.isBuffer(result.Body) ? result.Body : Buffer.from(result.Body);
    }
  };
}

module.exports = {
  createS3Service,
  buildS3Url
};
