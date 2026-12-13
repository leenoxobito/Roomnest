import crypto from "node:crypto";
import config from "../config/env";
import AppError from "../utils/AppError";
import Payment from "../models/Payment";

type KhaltiCustomer = {
  name: string;
  email: string;
  phone?: string;
};

type InitiateInput = {
  amount: number;
  orderId: string;
  orderName: string;
  customer: KhaltiCustomer;
};

type KhaltiInitiateResponse = {
  pidx: string;
  payment_url: string;
};

type KhaltiLookupResponse = {
  pidx: string;
  status: string;
  total_amount: number;
  transaction_id: string | null;
};

export const isMock = () => !config.khaltiSecret;

async function call<T>(path: string, body: object): Promise<T> {
  const response = await fetch(`${config.khaltiBase}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Key ${config.khaltiSecret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = data as {
      detail?: string;
      error_key?: string;
    };

    throw new AppError(
      error.detail || error.error_key || "Khalti request failed",
      502,
    );
  }

  return data as T;
}

export async function initiate({
  amount,
  orderId,
  orderName,
  customer,
}: InitiateInput): Promise<KhaltiInitiateResponse> {
  if (isMock()) {
    const pidx = `mock_${crypto.randomBytes(12).toString("hex")}`;

    return {
      pidx,
      payment_url: `${config.clientUrl}/payment/mock?pidx=${pidx}`,
    };
  }

  return call<KhaltiInitiateResponse>("/epayment/initiate/", {
    return_url: `${config.clientUrl}/payment/callback`,
    website_url: config.clientUrl,
    amount: Math.round(amount * 100),
    purchase_order_id: orderId,
    purchase_order_name: orderName,
    customer_info: customer,
  });
}

export async function lookup(pidx: string): Promise<KhaltiLookupResponse> {
  if (isMock()) {
    const payment = await Payment.findOne({ providerRef: pidx });

    if (!payment) {
      throw new AppError("Payment not found", 404);
    }

    return {
      pidx,
      status: payment.mockStatus || "Initiated",
      total_amount: Math.round(payment.amount * 100),
      transaction_id:
        payment.mockStatus === "Completed"
          ? `mocktx_${pidx.slice(5, 15)}`
          : null,
    };
  }

  return call<KhaltiLookupResponse>("/epayment/lookup/", { pidx });
}
