// services/payment.service.ts
//
// Razorpay Checkout integration for the patient web app.
//
// Flow:
//   1. createOrderAndCheckout(input)
//      → calls backend /payment/create-order
//      → loads https://checkout.razorpay.com/v1/checkout.js (once)
//      → opens Razorpay modal
//      → on success: posts to /payment/verify with the signature
//      → resolves with { appointmentId, paymentRecordId }
//
// The Razorpay Checkout script attaches `Razorpay` to window.

import { Inject, Injectable, PLATFORM_ID } from "@angular/core";
import { isPlatformBrowser } from "@angular/common";
import { firstValueFrom } from "rxjs";
import { ApiService } from "./api.service";
import { environment } from "src/environments/environment";

declare const window: any;

const CREATE_ORDER_URL = `${environment.baseUrl}v1/payment/create-order`;
const VERIFY_URL = `${environment.baseUrl}v1/payment/verify`;
const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

export interface CreateOrderInput {
  doctorId: string;
  establishmentId: string;
  consultationFees: number; // rupees
  date: string;
  time: string;
  slot: number;
  self: boolean;
  consultationType?: string;
  fullName?: string;
  phone?: string;
  email?: string;
}

export interface PaymentResult {
  appointmentId: string;
  paymentRecordId: string;
  slotConflict?: boolean;
}

@Injectable({ providedIn: "root" })
export class PaymentService {
  private scriptPromise: Promise<void> | null = null;

  constructor(
    private api: ApiService,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  /** Load the Razorpay Checkout script (idempotent, cached). */
  loadScript(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return Promise.reject(new Error("Razorpay can only run in the browser"));
    }
    if (window.Razorpay) return Promise.resolve();
    if (this.scriptPromise) return this.scriptPromise;

    this.scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = CHECKOUT_SRC;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        this.scriptPromise = null;
        reject(new Error("Failed to load Razorpay checkout script"));
      };
      document.head.appendChild(s);
    });
    return this.scriptPromise;
  }

  /**
   * Full happy-path: create order → open checkout → verify → resolve.
   * Rejects on cancel / failure / signature mismatch.
   */
  async createOrderAndCheckout(input: CreateOrderInput): Promise<PaymentResult> {
    await this.loadScript();

    const orderRes: any = await firstValueFrom(this.api.post(CREATE_ORDER_URL, input));
    const order = orderRes?.result;
    if (!order || !order.orderId || !order.keyId || !order.paymentRecordId) {
      throw new Error("Invalid order response");
    }

    return new Promise<PaymentResult>((resolve, reject) => {
      const options: any = {
        key: order.keyId,
        amount: order.amount,
        currency: order.currency || "INR",
        name: "NectarPlus",
        description: "Doctor consultation",
        order_id: order.orderId,
        prefill: order.prefill || {},
        theme: { color: "#1a73e8" },
        modal: {
          ondismiss: () => reject(new Error("PAYMENT_CANCELLED")),
          escape: true,
          confirm_close: true,
        },
        handler: async (rzpRes: any) => {
          try {
            const verifyRes: any = await firstValueFrom(
              this.api.post(VERIFY_URL, {
                paymentRecordId: order.paymentRecordId,
                razorpay_payment_id: rzpRes.razorpay_payment_id,
                razorpay_order_id: rzpRes.razorpay_order_id,
                razorpay_signature: rzpRes.razorpay_signature,
              })
            );
            if (!verifyRes?.success) {
              return reject(new Error(verifyRes?.msgCode || "VERIFICATION_FAILED"));
            }
            const r = verifyRes.result || {};
            resolve({
              appointmentId: r.appointmentId,
              paymentRecordId: r.paymentRecordId,
              slotConflict: !!r.slotConflict,
            });
          } catch (e: any) {
            reject(e);
          }
        },
      };

      try {
        const rzp = new window.Razorpay(options);
        rzp.on("payment.failed", (resp: any) => {
          reject(new Error(resp?.error?.description || "PAYMENT_FAILED"));
        });
        rzp.open();
      } catch (e) {
        reject(e);
      }
    });
  }
}
