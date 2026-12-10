import Stripe from 'stripe';

let stripe: Stripe | undefined;

export function getStripe(): Stripe {
  if (!stripe) {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) {
      throw new Error('Missing STRIPE_SECRET_KEY');
    }

    stripe = new Stripe(secretKey, {
      typescript: true,
      apiVersion: '2025-12-15.clover',
    });
  }

  return stripe;
}
