const crypto = require("crypto");
const config = require("../config");
const { Payment } = require("../models");
const { HttpError } = require("../middleware");

// Khalti ePayment v2 (https://docs.khalti.com/khalti-epayment/).
// Without KHALTI_SECRET_KEY a local mock checkout stands in for the sandbox.
const isMock = () => !config.khaltiSecret;

async function call(path, body) {
  const res = await fetch(`${config.khaltiBase}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Key ${config.khaltiSecret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new HttpError(
      502,
      data.detail || data.error_key || "Khalti request failed",
    );
  return data;
}

// amount is in NPR; Khalti expects paisa.
async function initiate({ amount, orderId, orderName, customer }) {
  if (isMock()) {
    const pidx = `mock_${crypto.randomBytes(12).toString("hex")}`;
    return {
      pidx,
      payment_url: `${config.clientUrl}/payment/mock?pidx=${pidx}`,
    };
  }
  return call("/epayment/initiate/", {
    return_url: `${config.clientUrl}/payment/callback`,
    website_url: config.clientUrl,
    amount: Math.round(amount * 100),
    purchase_order_id: orderId,
    purchase_order_name: orderName,
    customer_info: customer,
  });
}

// Returns { status: 'Completed' | 'Pending' | 'Initiated' | 'Expired' | 'User canceled' | ..., total_amount, transaction_id }
async function lookup(pidx) {
  if (isMock()) {
    const payment = await Payment.findOne({ providerRef: pidx });
    if (!payment) throw new HttpError(404, "Payment not found");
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
  return call("/epayment/lookup/", { pidx });
}

module.exports = { initiate, lookup, isMock };
