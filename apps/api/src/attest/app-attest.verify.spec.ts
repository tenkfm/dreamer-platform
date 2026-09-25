import { describe, expect, it } from 'vitest';
import { fakeApple, TEST_APP_ID } from '../../test/app-attest';
import { requestClientData, verifyAssertion, verifyAttestation } from './app-attest.verify';

describe('App Attest verification', () => {
  it('accepts a key attested by the root and then its signed, increasing assertions', async () => {
    const apple = await fakeApple();
    const device = await apple.device();
    const attested = verifyAttestation({
      attestation: await device.attest('challenge-1'),
      keyId: device.keyId,
      challenge: 'challenge-1',
      appId: TEST_APP_ID,
      rootPem: apple.rootPem,
    });
    expect(attested.environment).toBe('development');

    const clientData = requestClientData('POST', '/v1/dreams', Buffer.from('{"a":1}'));
    const counter = verifyAssertion({
      assertion: device.assert(clientData),
      clientData,
      publicKeyPem: attested.publicKeyPem,
      appId: TEST_APP_ID,
      lastCounter: 0,
    });
    expect(counter).toBe(1);
    // Replayed, or signed for another body: refused.
    expect(() =>
      verifyAssertion({
        assertion: device.assert(clientData, 1),
        clientData,
        publicKeyPem: attested.publicKeyPem,
        appId: TEST_APP_ID,
        lastCounter: 1,
      }),
    ).toThrow(/replay/);
    expect(() =>
      verifyAssertion({
        assertion: device.assert(clientData),
        clientData: requestClientData('POST', '/v1/dreams', Buffer.from('{"a":2}')),
        publicKeyPem: attested.publicKeyPem,
        appId: TEST_APP_ID,
        lastCounter: 1,
      }),
    ).toThrow(/Signature/);
  });

  it('refuses attestations that are not ours or not fresh', async () => {
    const apple = await fakeApple();
    const other = await fakeApple();
    const device = await apple.device();
    const base = {
      keyId: device.keyId,
      challenge: 'c',
      appId: TEST_APP_ID,
      rootPem: apple.rootPem,
    };
    await expect(async () =>
      verifyAttestation({ ...base, attestation: await device.attest('other-challenge') }),
    ).rejects.toThrow(/Nonce/);
    await expect(async () =>
      verifyAttestation({ ...base, rootPem: other.rootPem, attestation: await device.attest('c') }),
    ).rejects.toThrow(/chain/);
    await expect(async () =>
      verifyAttestation({ ...base, appId: 'OTHER.app', attestation: await device.attest('c') }),
    ).rejects.toThrow(/another app/);
    await expect(async () =>
      verifyAttestation({ ...base, attestation: await device.attest('c', { counter: 3 }) }),
    ).rejects.toThrow(/Counter/);
    const stranger = await apple.device();
    await expect(async () =>
      verifyAttestation({ ...base, keyId: stranger.keyId, attestation: await device.attest('c') }),
    ).rejects.toThrow(/Key id/);
  });
});
