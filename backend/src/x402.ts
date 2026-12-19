import type { Request, Response } from "express";
import { config } from "./config.js";

/**
 * Optional Monad x402 Facilitator integration (https://x402-facilitator.molandak.org).
 * Issues a $0.01 anonymous entry pass or returns HTTP 402 payment requirements.
 */
export async function handleX402AnonPass(req: Request, res: Response): Promise<void> {
  const paymentHeader = req.header("x-payment") ?? req.header("payment-signature");
  if (!paymentHeader) {
    res.status(402).json({
      error: "Payment Required",
      x402Version: 1,
      accepts: [
        {
          scheme: "exact",
          network: `eip155:${config.chainId}`,
          maxAmountRequired: "10000", // $0.01 USDC (6 decimals)
          resource: `${req.protocol}://${req.get("host")}/api/x402/anon-pass`,
          description: "Initium $0.01 anonymous bidding pass (optional demo gate)",
          payTo: config.relayerAddress,
          facilitatorUrl: config.x402FacilitatorUrl,
        },
      ],
    });
    return;
  }

  try {
    const verifyResp = await fetch(`${config.x402FacilitatorUrl}/verify`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        paymentHeader,
        network: `eip155:${config.chainId}`,
        payTo: config.relayerAddress,
      }),
    });
    if (!verifyResp.ok) {
      res.status(402).json({ ok: false, error: "Facilitator verification failed", status: verifyResp.status });
      return;
    }
    const data = (await verifyResp.json()) as { txHash?: string; paymentTxHash?: string; valid?: boolean };
    res.json({
      ok: true,
      paymentTxHash: data.paymentTxHash ?? data.txHash ?? null,
      facilitatorUrl: config.x402FacilitatorUrl,
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to reach x402 facilitator",
      facilitatorUrl: config.x402FacilitatorUrl,
    });
  }
}
