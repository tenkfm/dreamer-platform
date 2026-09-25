import {
  createHash,
  createPublicKey,
  verify as verifySignature,
  X509Certificate,
} from 'node:crypto';
import 'reflect-metadata';
import { X509Certificate as PeculiarCertificate } from '@peculiar/x509';
import { decode } from 'cbor-x';

/*
  Apple App Attest, verified as Apple documents it ("Validating apps that
  connect to your server"). Pure functions: the service stores keys and
  counters around them.
*/

/** OID of the extension holding the attestation nonce in the credential certificate. */
const NONCE_OID = '1.2.840.113635.100.8.2';
const AAGUID_DEVELOPMENT = Buffer.from('appattestdevelop');
const AAGUID_PRODUCTION = Buffer.concat([Buffer.from('appattest'), Buffer.alloc(7)]);

export class AttestationError extends Error {}

const sha256 = (...parts: Buffer[]) => createHash('sha256').update(Buffer.concat(parts)).digest();

export interface AuthData {
  rpIdHash: Buffer;
  counter: number;
  aaguid?: Buffer;
  credentialId?: Buffer;
}

export function parseAuthData(data: Buffer): AuthData {
  if (data.length < 37) throw new AttestationError('authData too short');
  const parsed: AuthData = { rpIdHash: data.subarray(0, 32), counter: data.readUInt32BE(33) };
  // Attested credential data follows when flag AT (0x40) is set.
  if (data[32]! & 0x40 && data.length >= 55) {
    parsed.aaguid = data.subarray(37, 53);
    const idLength = data.readUInt16BE(53);
    parsed.credentialId = data.subarray(55, 55 + idLength);
  }
  return parsed;
}

/**
 * The nonce inside the credential certificate: the extension's value is
 * SEQUENCE { [1] { OCTET STRING (32 bytes) } }.
 */
function certificateNonce(certificate: Buffer): Buffer {
  const extension = new PeculiarCertificate(certificate).getExtension(NONCE_OID);
  if (!extension) throw new AttestationError(`Certificate has no ${NONCE_OID} extension`);
  const value = Buffer.from(extension.value);
  const at = value.indexOf(Buffer.from([0x04, 0x20]));
  if (value[0] !== 0x30 || at < 0 || at + 34 > value.length)
    throw new AttestationError('Malformed nonce extension');
  return value.subarray(at + 2, at + 34);
}

export interface AttestedKey {
  publicKeyPem: string;
  environment: 'development' | 'production';
}

/**
 * Registration: the attestation object from `attestKey(keyId, SHA256(challenge))`.
 * `rootPem` is Apple's App Attest root CA.
 */
export function verifyAttestation(input: {
  attestation: Buffer;
  keyId: string;
  challenge: string;
  appId: string;
  rootPem: string;
}): AttestedKey {
  const object = decode(input.attestation) as {
    fmt?: string;
    attStmt?: { x5c?: Uint8Array[]; receipt?: Uint8Array };
    authData?: Uint8Array;
  };
  if (object.fmt !== 'apple-appattest' || !object.attStmt?.x5c?.length || !object.authData)
    throw new AttestationError('Not an App Attest attestation');
  const [leafDer, ...intermediates] = object.attStmt.x5c.map((c) => Buffer.from(c));
  const leaf = new X509Certificate(leafDer!);
  const chain = [leaf, ...intermediates.map((c) => new X509Certificate(c))];
  const root = new X509Certificate(input.rootPem);
  // 1. The chain ends at Apple's root.
  for (let i = 0; i < chain.length; i++) {
    const issuer = chain[i + 1] ?? root;
    if (!chain[i]!.verify(issuer.publicKey))
      throw new AttestationError('Certificate chain does not verify');
  }
  const now = new Date();
  for (const cert of [...chain, root])
    if (new Date(cert.validFrom) > now || new Date(cert.validTo) < now)
      throw new AttestationError('A certificate in the chain is not valid now');

  const authData = Buffer.from(object.authData);
  // 2-4. The nonce binds this attestation to our challenge.
  const clientDataHash = sha256(Buffer.from(input.challenge));
  if (!certificateNonce(leafDer!).equals(sha256(authData, clientDataHash)))
    throw new AttestationError('Nonce mismatch');
  // 5. The key id is the hash of the attested public key.
  const publicKey = leaf.publicKey.export({ format: 'jwk' }) as { x: string; y: string };
  const point = Buffer.concat([
    Buffer.from([0x04]),
    Buffer.from(publicKey.x, 'base64url'),
    Buffer.from(publicKey.y, 'base64url'),
  ]);
  const keyId = Buffer.from(input.keyId, 'base64');
  if (!sha256(point).equals(keyId))
    throw new AttestationError('Key id does not match the certificate');
  // 6-9. Our app, a fresh key, Apple's AAGUID, the same credential.
  const parsed = parseAuthData(authData);
  if (!parsed.rpIdHash.equals(sha256(Buffer.from(input.appId))))
    throw new AttestationError('Attested for another app');
  if (parsed.counter !== 0) throw new AttestationError('Counter must start at 0');
  const environment = parsed.aaguid?.equals(AAGUID_PRODUCTION)
    ? 'production'
    : parsed.aaguid?.equals(AAGUID_DEVELOPMENT)
      ? 'development'
      : null;
  if (!environment) throw new AttestationError('Unknown AAGUID');
  if (!parsed.credentialId?.equals(keyId)) throw new AttestationError('Credential id mismatch');

  return {
    publicKeyPem: leaf.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    environment,
  };
}

/**
 * A request's assertion: `generateAssertion(keyId, SHA256(clientData))`.
 * Returns the new counter; the caller stores it and refuses anything not above it.
 */
export function verifyAssertion(input: {
  assertion: Buffer;
  clientData: Buffer;
  publicKeyPem: string;
  appId: string;
  lastCounter: number;
}): number {
  const object = decode(input.assertion) as {
    signature?: Uint8Array;
    authenticatorData?: Uint8Array;
  };
  if (!object.signature || !object.authenticatorData)
    throw new AttestationError('Not an assertion');
  const authenticatorData = Buffer.from(object.authenticatorData);
  const nonce = sha256(authenticatorData, sha256(input.clientData));
  const ok = verifySignature(
    'sha256',
    nonce,
    createPublicKey(input.publicKeyPem),
    Buffer.from(object.signature),
  );
  if (!ok) throw new AttestationError('Signature does not verify');
  const parsed = parseAuthData(authenticatorData);
  if (!parsed.rpIdHash.equals(sha256(Buffer.from(input.appId))))
    throw new AttestationError('Assertion for another app');
  if (parsed.counter <= input.lastCounter)
    throw new AttestationError('Counter did not increase (replay)');
  return parsed.counter;
}

/** What the app signs for a request: method, path and the exact body bytes. */
export function requestClientData(method: string, path: string, body: Buffer | undefined): Buffer {
  return Buffer.concat([Buffer.from(`${method.toUpperCase()} ${path}\n`), body ?? Buffer.alloc(0)]);
}
