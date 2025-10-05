import crypto from "crypto";

const privateKey = crypto.generateKeyPairSync("rsa", {
  modulusLength: 2048,
}).privateKey;

let publicKey;

// Generate and export
export function signData(data) {
  const { privateKey: priv, publicKey: pub } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  publicKey = pub;
  const sign = crypto.createSign("SHA256");
  sign.update(data);
  sign.end();
  const signature = sign.sign(priv, "base64");
  return { signature, publicKey: pub.export({ type: "spki", format: "pem" }) };
}

export function verifySignature(data, signature) {
  if (!publicKey) return false;
  const verify = crypto.createVerify("SHA256");
  verify.update(data);
  verify.end();
  return verify.verify(publicKey, signature, "base64");
}
