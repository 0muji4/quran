'use client';

import { setSignedInGate } from '../lib/storage';

interface Props {
  signedIn: boolean;
}

/**
 * Sets the gate during render, not in an effect, so the first paint of the
 * storage readers below sees it.
 */
export function StorageSessionBridge({ signedIn }: Props) {
  setSignedInGate(signedIn);
  return null;
}
