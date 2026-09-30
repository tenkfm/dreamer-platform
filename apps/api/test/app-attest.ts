import 'reflect-metadata';
import { createHash, KeyObject, sign, webcrypto } from 'node:crypto';
import * as x509 from '@peculiar/x509';
import { encode } from 'cbor-x';

/*
  A stand-in for Apple and the device: a test root CA, an intermediate, and
  per-key credential certificates carrying the nonce - so the whole App
  Attest verification runs for real in tests.
*/

x509.cryptoProvider.set(webcrypto as unknown as Parameters<typeof x509.cryptoProvider.set>[0]);
const ALG = { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' } as const;
const sha256 = (...parts: Buffer[]) => createHash('sha256').update(Buffer.concat(parts)).digest();

export const TEST_APP_ID = 'TEAM123456.com.braincode.dreamer.io';

async function keys() {
  return (await webcrypto.subtle.generateKey(ALG, true, [
    'sign',
    'verify',
  ])) as webcrypto.CryptoKeyPair;
}

export async function fakeApple() {
  const notBefore = new Date(Date.now() - 86_400_000);
  const notAfter = new Date(Date.now() + 365 * 86_400_000);
  const rootKeys = await keys();
  const root = await x509.X509CertificateGenerator.createSelfSigned({
    serialNumber: '01',
    name: 'CN=Test App Attestation Root CA',
    notBefore,
    notAfter,
    keys: rootKeys,
    signingAlgorithm: ALG,
    extensions: [new x509.BasicConstraintsExtension(true, 1, true)],
  });
  const interKeys = await keys();
  const intermediate = await x509.X509CertificateGenerator.create({
    serialNumber: '02',
    subject: 'CN=Test App Attestation CA 1',
    issuer: root.subject,
    notBefore,
    notAfter,
    publicKey: interKeys.publicKey,
    signingKey: rootKeys.privateKey,
    signingAlgorithm: ALG,
    extensions: [new x509.BasicConstraintsExtension(true, 0, true)],
  });

  /** A device key: attest it, then sign requests with it. */
  async function device(
    options: { appId?: string; environment?: 'development' | 'production' } = {},
  ) {
    const deviceKeys = await keys();
    const jwk = (await webcrypto.subtle.exportKey('jwk', deviceKeys.publicKey)) as {
      x: string;
      y: string;
    };
    const point = Buffer.concat([
      Buffer.from([4]),
      Buffer.from(jwk.x, 'base64url'),
      Buffer.from(jwk.y, 'base64url'),
    ]);
    const keyIdBytes = sha256(point);
    const keyId = keyIdBytes.toString('base64');
    const rpIdHash = sha256(Buffer.from(options.appId ?? TEST_APP_ID));
    const privateKey = KeyObject.from(deviceKeys.privateKey);
    let counter = 0;

    async function attest(challenge: string, tamper: { nonce?: Buffer; counter?: number } = {}) {
      const aaguid =
        options.environment === 'production'
          ? Buffer.concat([Buffer.from('appattest'), Buffer.alloc(7)])
          : Buffer.from('appattestdevelop');
      const counterBytes = Buffer.alloc(4);
      counterBytes.writeUInt32BE(tamper.counter ?? 0);
      const idLength = Buffer.alloc(2);
      idLength.writeUInt16BE(keyIdBytes.length);
      const authData = Buffer.concat([
        rpIdHash,
        Buffer.from([0x40]),
        counterBytes,
        aaguid,
        idLength,
        keyIdBytes,
        Buffer.from(encode({ 1: 2, 3: -7 })),
      ]);
      const nonce = tamper.nonce ?? sha256(authData, sha256(Buffer.from(challenge)));
      const leaf = await x509.X509CertificateGenerator.create({
        serialNumber: String(Date.now()),
        subject: `CN=${keyIdBytes.toString('hex')}`,
        issuer: intermediate.subject,
        notBefore,
        notAfter,
        publicKey: deviceKeys.publicKey,
        signingKey: interKeys.privateKey,
        signingAlgorithm: ALG,
        extensions: [
          new x509.Extension(
            '1.2.840.113635.100.8.2',
            false,
            Buffer.concat([Buffer.from([0x30, 0x24, 0xa1, 0x22, 0x04, 0x20]), nonce]),
          ),
        ],
      });
      return Buffer.from(
        encode({
          fmt: 'apple-appattest',
          attStmt: {
            x5c: [Buffer.from(leaf.rawData), Buffer.from(intermediate.rawData)],
            receipt: Buffer.from('receipt'),
          },
          authData,
        }),
      );
    }

    /** The assertion for one request; `counter` repeats a used value to test replays. */
    function assert(clientData: Buffer, at?: number) {
      counter = at ?? counter + 1;
      const counterBytes = Buffer.alloc(4);
      counterBytes.writeUInt32BE(counter);
      const authenticatorData = Buffer.concat([rpIdHash, Buffer.from([0x00]), counterBytes]);
      const nonce = sha256(authenticatorData, sha256(clientData));
      const signature = sign('sha256', nonce, privateKey);
      return Buffer.from(encode({ signature, authenticatorData }));
    }

    return { keyId, attest, assert };
  }

  return { rootPem: root.toString('pem'), device };
}
