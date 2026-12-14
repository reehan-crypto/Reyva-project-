// Website payment gateways, one module each behind the same small interface, so a gateway is
// switched on (config/billing.gateways) once its merchant approval and testing are done.
// Keys live in the functions environment (functions/.env, never in the repo):
//   BML_API_KEY, BML_APP_ID   from the BML Merchant Portal (sandbox keys while testing)
//   MIB_...                   once MIB shares its merchant API documents
import { createHash } from 'node:crypto';

import { getFirestore } from 'firebase-admin/firestore';

import { minorUnits, type BillingConfig, type Currency, type GatewayId } from './plans';

export type PaymentState = 'paid' | 'pending' | 'failed';

export interface Gateway {
  id: GatewayId;
  currencies: Currency[];
  /** Starts a payment and returns the gateway's payment page and its reference. */
  createPayment(order: {
    orderId: string;
    amount: number;
    currency: Currency;
    returnUrl: string;
  }): Promise<{ ref: string; url: string }>;
  /** Asks the gateway itself whether a payment went through (never trust the return link). */
  status(ref: string): Promise<PaymentState>;
}

export class GatewayNotReady extends Error {}

/**
 * Bank of Maldives: BML Connect API v2 (transactions). Written from BML's published client
 * library; check it against BML's current merchant docs (docs.merchants.bankofmaldives.com.mv)
 * with sandbox keys before switching it on.
 */
export function bml(sandbox: boolean): Gateway {
  const base = sandbox
    ? 'https://api.uat.merchants.bankofmaldives.com.mv/public/'
    : 'https://api.merchants.bankofmaldives.com.mv/public/';
  const key = () => {
    const k = process.env.BML_API_KEY;
    if (!k) throw new GatewayNotReady('BML_API_KEY is not set.');
    return k;
  };
  const headers = () => ({
    'content-type': 'application/json',
    accept: 'application/json',
    authorization: key(),
  });
  return {
    id: 'bml',
    currencies: ['MVR', 'USD'],
    async createPayment({ orderId, amount, currency, returnUrl }) {
      const minor = minorUnits(amount);
      const signature = createHash('sha1')
        .update(`amount=${minor}&currency=${currency}&apiKey=${key()}`)
        .digest('hex');
      const res = await fetch(`${base}transactions`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({
          amount: minor,
          currency,
          localId: orderId,
          redirectUrl: returnUrl,
          signature,
          signMethod: 'sha1',
          apiVersion: '2.0',
          appVersion: 'reyva',
          ...(process.env.BML_APP_ID ? { appId: process.env.BML_APP_ID } : {}),
        }),
      });
      if (!res.ok) throw new Error(`BML create failed: ${res.status}`);
      const body = (await res.json()) as { id?: string; url?: string };
      if (!body.id || !body.url) throw new Error('BML create: no id or url');
      return { ref: body.id, url: body.url };
    },
    async status(ref) {
      const res = await fetch(`${base}transactions/${encodeURIComponent(ref)}`, {
        headers: headers(),
      });
      if (!res.ok) throw new Error(`BML status failed: ${res.status}`);
      const { state } = (await res.json()) as { state?: string };
      if (state === 'CONFIRMED') return 'paid';
      if (state && ['CANCELLED', 'FAILED', 'EXPIRED', 'DECLINED'].includes(state)) return 'failed';
      return 'pending';
    },
  };
}

/** Maldives Islamic Bank: waiting for MIB's merchant API documents. */
export function mib(): Gateway {
  const notReady = () => {
    throw new GatewayNotReady('MIB payments are not set up yet.');
  };
  return { id: 'mib', currencies: ['MVR', 'USD'], createPayment: notReady, status: notReady };
}

/**
 * Emulator only: a pretend gateway for the tests and local trials. A test can make a payment
 * fail by writing testGateway/{orderId} { state: 'failed' }.
 */
export function testGateway(): Gateway {
  return {
    id: 'test',
    currencies: ['MVR', 'USD'],
    async createPayment({ orderId, returnUrl }) {
      return {
        ref: `test_${orderId}`,
        url: `${returnUrl}${returnUrl.includes('?') ? '&' : '?'}test=1`,
      };
    },
    async status(ref) {
      const snap = await getFirestore()
        .doc(`testGateway/${ref.replace(/^test_/, '')}`)
        .get();
      return (snap.data()?.state as PaymentState | undefined) ?? 'paid';
    },
  };
}

export const inEmulator = () => process.env.FUNCTIONS_EMULATOR === 'true';

/** The gateway to use, or null when it is switched off. */
export function gatewayFor(id: GatewayId, config: BillingConfig): Gateway | null {
  if (id === 'test') return inEmulator() ? testGateway() : null;
  if (id === 'bml') return config.gateways.bml.enabled ? bml(config.gateways.bml.sandbox) : null;
  if (id === 'mib') return config.gateways.mib.enabled ? mib() : null;
  return null;
}
