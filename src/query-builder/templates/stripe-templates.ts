/**
 * Stripe Query Templates
 *
 * Pre-defined query templates for common Stripe API patterns.
 */

import type { RestQuery, ParsedIntent } from '../../types/query-builder.js';

/**
 * Parameters for Stripe queries
 */
export interface StripeQueryParams {
  customerId?: string;
  status?: string;
  timeRange?: {
    start: string;
    end: string;
  };
  limit?: number;
  [key: string]: any;
}

/**
 * Stripe query template library
 */
export const StripeTemplates = {
  /**
   * Customer Templates
   */
  customers: {
    /**
     * List customers
     */
    listCustomers: (params: StripeQueryParams): RestQuery => ({
      method: 'GET',
      path: '/v1/customers',
      queryParams: {
        limit: params.limit || 100,
        created: params.timeRange ? {
          gte: Math.floor(new Date(params.timeRange.start).getTime() / 1000),
          lte: Math.floor(new Date(params.timeRange.end).getTime() / 1000)
        } : undefined
      }
    }),

    /**
     * Get customer details
     */
    getCustomer: (params: StripeQueryParams): RestQuery => {
      if (!params.customerId) {
        throw new Error('customerId is required');
      }
      return {
        method: 'GET',
        path: `/v1/customers/${params.customerId}`,
        queryParams: {}
      };
    }
  },

  /**
   * Charge Templates
   */
  charges: {
    /**
     * List charges
     */
    listCharges: (params: StripeQueryParams): RestQuery => ({
      method: 'GET',
      path: '/v1/charges',
      queryParams: {
        limit: params.limit || 100,
        customer: params.customerId,
        created: params.timeRange ? {
          gte: Math.floor(new Date(params.timeRange.start).getTime() / 1000),
          lte: Math.floor(new Date(params.timeRange.end).getTime() / 1000)
        } : undefined
      }
    }),

    /**
     * List failed charges
     */
    failedCharges: (params: StripeQueryParams): RestQuery => ({
      method: 'GET',
      path: '/v1/charges',
      queryParams: {
        limit: params.limit || 100,
        customer: params.customerId,
        status: 'failed',
        created: params.timeRange ? {
          gte: Math.floor(new Date(params.timeRange.start).getTime() / 1000),
          lte: Math.floor(new Date(params.timeRange.end).getTime() / 1000)
        } : undefined
      }
    }),

    /**
     * Get charge details
     */
    getCharge: (params: StripeQueryParams, chargeId: string): RestQuery => ({
      method: 'GET',
      path: `/v1/charges/${chargeId}`,
      queryParams: {}
    })
  },

  /**
   * Invoice Templates
   */
  invoices: {
    /**
     * List invoices
     */
    listInvoices: (params: StripeQueryParams): RestQuery => ({
      method: 'GET',
      path: '/v1/invoices',
      queryParams: {
        limit: params.limit || 100,
        customer: params.customerId,
        status: params.status,
        created: params.timeRange ? {
          gte: Math.floor(new Date(params.timeRange.start).getTime() / 1000),
          lte: Math.floor(new Date(params.timeRange.end).getTime() / 1000)
        } : undefined
      }
    }),

    /**
     * List unpaid invoices
     */
    unpaidInvoices: (params: StripeQueryParams): RestQuery => ({
      method: 'GET',
      path: '/v1/invoices',
      queryParams: {
        limit: params.limit || 100,
        customer: params.customerId,
        status: 'open',
        created: params.timeRange ? {
          gte: Math.floor(new Date(params.timeRange.start).getTime() / 1000),
          lte: Math.floor(new Date(params.timeRange.end).getTime() / 1000)
        } : undefined
      }
    }),

    /**
     * Get invoice details
     */
    getInvoice: (params: StripeQueryParams, invoiceId: string): RestQuery => ({
      method: 'GET',
      path: `/v1/invoices/${invoiceId}`,
      queryParams: {}
    })
  },

  /**
   * Subscription Templates
   */
  subscriptions: {
    /**
     * List subscriptions
     */
    listSubscriptions: (params: StripeQueryParams): RestQuery => ({
      method: 'GET',
      path: '/v1/subscriptions',
      queryParams: {
        limit: params.limit || 100,
        customer: params.customerId,
        status: params.status,
        created: params.timeRange ? {
          gte: Math.floor(new Date(params.timeRange.start).getTime() / 1000),
          lte: Math.floor(new Date(params.timeRange.end).getTime() / 1000)
        } : undefined
      }
    }),

    /**
     * List active subscriptions
     */
    activeSubscriptions: (params: StripeQueryParams): RestQuery => ({
      method: 'GET',
      path: '/v1/subscriptions',
      queryParams: {
        limit: params.limit || 100,
        customer: params.customerId,
        status: 'active'
      }
    }),

    /**
     * Get subscription details
     */
    getSubscription: (params: StripeQueryParams, subscriptionId: string): RestQuery => ({
      method: 'GET',
      path: `/v1/subscriptions/${subscriptionId}`,
      queryParams: {}
    })
  },

  /**
   * Payment Intent Templates
   */
  paymentIntents: {
    /**
     * List payment intents
     */
    listPaymentIntents: (params: StripeQueryParams): RestQuery => ({
      method: 'GET',
      path: '/v1/payment_intents',
      queryParams: {
        limit: params.limit || 100,
        customer: params.customerId,
        created: params.timeRange ? {
          gte: Math.floor(new Date(params.timeRange.start).getTime() / 1000),
          lte: Math.floor(new Date(params.timeRange.end).getTime() / 1000)
        } : undefined
      }
    }),

    /**
     * List failed payment intents
     */
    failedPaymentIntents: (params: StripeQueryParams): RestQuery => ({
      method: 'GET',
      path: '/v1/payment_intents',
      queryParams: {
        limit: params.limit || 100,
        customer: params.customerId,
        status: 'requires_payment_method',  // Payment failed
        created: params.timeRange ? {
          gte: Math.floor(new Date(params.timeRange.start).getTime() / 1000),
          lte: Math.floor(new Date(params.timeRange.end).getTime() / 1000)
        } : undefined
      }
    })
  }
};

/**
 * Template matcher for Stripe
 * Returns the appropriate template based on parsed intent
 */
export function matchStripeTemplate(intent: ParsedIntent): {
  template: (params: StripeQueryParams) => RestQuery;
  category: string;
} | null {
  // Match customers
  if (intent.entity === 'customer') {
    return {
      template: StripeTemplates.customers.listCustomers,
      category: 'customers'
    };
  }

  // Match charges
  if (intent.entity === 'charge' || intent.entity === 'payment') {
    // Failed charges
    if (intent.filters.some(f => f.field === 'status' && f.value === 'failed')) {
      return {
        template: StripeTemplates.charges.failedCharges,
        category: 'charges'
      };
    }
    // All charges
    return {
      template: StripeTemplates.charges.listCharges,
      category: 'charges'
    };
  }

  // Match invoices
  if (intent.entity === 'invoice') {
    // Unpaid invoices
    if (intent.filters.some(f => f.field === 'status' && (f.value === 'unpaid' || f.value === 'open'))) {
      return {
        template: StripeTemplates.invoices.unpaidInvoices,
        category: 'invoices'
      };
    }
    // All invoices
    return {
      template: StripeTemplates.invoices.listInvoices,
      category: 'invoices'
    };
  }

  // Match subscriptions
  if (intent.entity === 'subscription') {
    // Active subscriptions
    if (intent.filters.some(f => f.field === 'status' && f.value === 'active')) {
      return {
        template: StripeTemplates.subscriptions.activeSubscriptions,
        category: 'subscriptions'
      };
    }
    // All subscriptions
    return {
      template: StripeTemplates.subscriptions.listSubscriptions,
      category: 'subscriptions'
    };
  }

  // No template match
  return null;
}
