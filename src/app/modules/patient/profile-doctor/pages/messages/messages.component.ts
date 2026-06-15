import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
} from "@angular/core";
import { Subscription, interval } from "rxjs";
import {
  ChatMessage,
  ChatPeer,
  ChatService,
  Conversation,
} from "src/app/services/chat.service";
import { PaymentService } from "src/app/services/payment.service";

@Component({
  selector: "app-messages",
  standalone: false,
  templateUrl: "./messages.component.html",
  styleUrls: ["./messages.component.scss"],
})
export class MessagesComponent implements OnInit, OnDestroy {
  @ViewChild("thread") threadEl?: ElementRef<HTMLDivElement>;

  meId = "";
  conversations: Conversation[] = [];
  loadingConvos = false;
  searchTerm = "";

  activeId: string | null = null;
  active: Conversation | null = null;

  messages: ChatMessage[] = [];
  loadingMessages = false;
  sending = false;
  draft = "";

  /** True when the patient must pay before they can send another message. */
  paywall = false;
  paying = false;
  payError = "";

  /** Inline payment history (per active conversation). */
  historyOpen = false;
  historyLoading = false;
  historyError = "";
  history: Array<{
    _id: string;
    amount: number;
    currency: string;
    razorpayPaymentId: string;
    extendedTo: string;
    createdAt: string;
  }> = [];

  // doctor finder modal
  showFinder = false;
  finderQuery = "";
  finderLoading = false;
  finderResults: ChatPeer[] = [];
  private finderTimer: any;

  private pollSub?: Subscription;

  constructor(private chat: ChatService, private paymentSvc: PaymentService) {}

  ngOnInit(): void {
    // Bridge auth + initial load
    this.chat.ensureToken().subscribe({
      next: () => {
        const cu = this.chat.getChatUser();
        this.meId = cu?.userId || "";
        this.refreshConversations(true);
      },
    });

    this.pollSub = interval(15_000).subscribe(() => {
      this.refreshConversations();
      if (this.activeId) this.loadMessages(this.activeId, false);
    });
  }

  ngOnDestroy(): void {
    this.pollSub?.unsubscribe();
  }

  // ---------------- conversations ----------------
  refreshConversations(initial = false): void {
    if (initial) this.loadingConvos = true;
    this.chat.listConversations(1, 50).subscribe({
      next: (res) => {
        this.conversations = res?.result?.items || [];
        this.loadingConvos = false;
        if (!this.activeId && this.conversations.length > 0) {
          this.openConversation(this.conversations[0]._id);
        } else if (this.activeId) {
          this.active =
            this.conversations.find((c) => c._id === this.activeId) || null;
        }
      },
      error: () => {
        this.loadingConvos = false;
      },
    });
  }

  get filtered(): Conversation[] {
    const t = this.searchTerm.trim().toLowerCase();
    if (!t) return this.conversations;
    return this.conversations.filter((c) =>
      (c.peer?.fullName || "").toLowerCase().includes(t)
    );
  }

  openConversation(id: string): void {
    if (this.activeId === id) return;
    this.activeId = id;
    this.active = this.conversations.find((c) => c._id === id) || null;
    this.messages = [];
    this.paywall = !!this.active?.requiresPayment;
    this.payError = "";
    this.historyOpen = false;
    this.history = [];
    this.historyError = "";
    this.loadMessages(id, true);
  }

  toggleHistory(): void {
    if (!this.activeId) return;
    this.historyOpen = !this.historyOpen;
    if (this.historyOpen) this.loadHistory();
  }

  loadHistory(): void {
    const id = this.activeId;
    if (!id) return;
    this.historyLoading = true;
    this.historyError = "";
    this.chat.listChatPayments(id, 1, 20).subscribe({
      next: (res) => {
        this.history = res?.result?.items || [];
        this.historyLoading = false;
      },
      error: () => {
        this.historyLoading = false;
        this.historyError = "Could not load payment history.";
      },
    });
  }

  private loadMessages(id: string, scrollAfter: boolean): void {
    if (scrollAfter) this.loadingMessages = true;
    this.chat.listMessages(id, 1, 100).subscribe({
      next: (res) => {
        this.messages = res?.result?.items || [];
        this.loadingMessages = false;

        this.chat.markRead(id).subscribe({
          next: () => {
            const idx = this.conversations.findIndex((c) => c._id === id);
            if (idx >= 0) {
              this.conversations[idx] = {
                ...this.conversations[idx],
                unread: 0,
              };
            }
          },
          error: () => {},
        });

        if (scrollAfter) setTimeout(() => this.scrollToBottom(), 30);
      },
      error: () => {
        this.loadingMessages = false;
      },
    });
  }

  // ---------------- send ----------------
  send(): void {
    const id = this.activeId;
    const text = this.draft.trim();
    if (!id || !text || this.sending) return;
    if (this.paywall) return;
    this.sending = true;
    this.chat.sendMessage(id, text).subscribe({
      next: (res) => {
        const msg = res?.result;
        if (msg) {
          this.messages = [...this.messages, msg];
          const idx = this.conversations.findIndex((c) => c._id === id);
          if (idx >= 0) {
            this.conversations[idx] = {
              ...this.conversations[idx],
              lastMessage: {
                body: msg.body,
                senderId: msg.senderId,
                createdAt: msg.createdAt,
              },
              updatedAt: msg.createdAt,
            };
            // resort by updatedAt desc
            this.conversations = [...this.conversations].sort(
              (a, b) =>
                new Date(b.updatedAt).getTime() -
                new Date(a.updatedAt).getTime()
            );
          }
        }
        this.draft = "";
        this.sending = false;
        setTimeout(() => this.scrollToBottom(), 20);
      },
      error: (err) => {
        this.sending = false;
        // Backend returns HTTP 402 with { message, result: { requiresPayment, chatExpiresAt } }
        // when the patient's 7-day chat window has expired.
        if (err?.status === 402) {
          this.paywall = true;
          const exp = err?.error?.result?.chatExpiresAt;
          if (this.active) {
            this.active = { ...this.active, requiresPayment: true, chatExpiresAt: exp };
          }
        }
      },
    });
  }

  /** Razorpay checkout: create order, open modal, on success verify on backend. */
  payNow(): void {
    const id = this.activeId;
    if (!id || this.paying) return;
    this.paying = true;
    this.payError = "";
    this.chat.createPaymentOrder(id).subscribe({
      next: (orderRes) => {
        const order = orderRes?.result;
        if (!order?.orderId || !order?.keyId) {
          this.paying = false;
          this.payError = "Could not start payment.";
          return;
        }
        this.loadRazorpayScript()
          .then(() => this.openRazorpayCheckout(id, order))
          .catch(() => {
            this.paying = false;
            this.payError = "Could not load payment SDK.";
          });
      },
      error: () => {
        this.paying = false;
        this.payError = "Could not start payment.";
      },
    });
  }

  /** Reuse the shared Razorpay script loader from PaymentService. */
  private loadRazorpayScript(): Promise<void> {
    return this.paymentSvc.loadScript();
  }

  private openRazorpayCheckout(
    conversationId: string,
    order: {
      orderId: string;
      amount: number;
      currency: string;
      keyId: string;
    }
  ): void {
    const cu = this.chat.getChatUser();
    const peer = this.active?.peer?.fullName || "Doctor";
    const opts: any = {
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      order_id: order.orderId,
      name: "Nectar Plus",
      description: `Chat extension with ${peer}`,
      prefill: {
        name: cu?.fullName || "",
        contact: cu?.phone || "",
      },
      theme: { color: "#0f7b6c" },
      handler: (resp: any) => {
        this.chat
          .payToExtend(conversationId, {
            razorpay_order_id: resp.razorpay_order_id,
            razorpay_payment_id: resp.razorpay_payment_id,
            razorpay_signature: resp.razorpay_signature,
          })
          .subscribe({
            next: (res) => {
              this.paying = false;
              this.paywall = false;
              const exp = res?.result?.chatExpiresAt;
              if (this.active) {
                this.active = {
                  ...this.active,
                  requiresPayment: false,
                  chatExpiresAt: exp,
                };
              }
              if (this.historyOpen) this.loadHistory();
            },
            error: () => {
              this.paying = false;
              this.payError = "Payment verification failed.";
            },
          });
      },
      modal: {
        ondismiss: () => {
          this.paying = false;
        },
      },
    };
    const rzp = new (window as any).Razorpay(opts);
    rzp.on("payment.failed", () => {
      this.paying = false;
      this.payError = "Payment failed. Please try again.";
    });
    rzp.open();
  }

  onKey(event: KeyboardEvent): void {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      this.send();
    }
  }

  isMine(m: ChatMessage): boolean {
    return !!this.meId && m.senderId?.toString() === this.meId;
  }

  initials(name: string | undefined): string {
    if (!name) return "?";
    const parts = name.trim().split(/\s+/);
    return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase() || "?";
  }

  trackByConv = (_: number, c: Conversation) => c._id;
  trackByMsg = (_: number, m: ChatMessage) => m._id;
  trackByUser = (_: number, u: { _id: string }) => u._id;

  // ---------------- doctor finder ----------------
  openFinder(): void {
    this.showFinder = true;
    this.finderQuery = "";
    this.finderResults = [];
    this.runFinderSearch("");
  }

  closeFinder(): void {
    this.showFinder = false;
  }

  onFinderInput(value: string): void {
    this.finderQuery = value;
    clearTimeout(this.finderTimer);
    this.finderTimer = setTimeout(() => this.runFinderSearch(value), 250);
  }

  private runFinderSearch(q: string): void {
    this.finderLoading = true;
    // userType=2 -> doctors
    this.chat.searchUsers(q, 2, 25).subscribe({
      next: (res) => {
        this.finderResults = res?.result?.items || [];
        this.finderLoading = false;
      },
      error: () => {
        this.finderLoading = false;
      },
    });
  }

  startWith(user: ChatPeer): void {
    this.chat.startConversation(user._id, 2).subscribe({
      next: (res) => {
        const conv: any = res?.result;
        if (!conv?._id) return;
        if (!this.conversations.find((c) => c._id === conv._id)) {
          this.conversations = [
            {
              _id: conv._id,
              peer: conv.peer,
              peerType: 2,
              lastMessage: conv.lastMessage ?? null,
              unread: conv.unread ?? 0,
              updatedAt: conv.updatedAt,
              createdAt: conv.createdAt,
            } as Conversation,
            ...this.conversations,
          ];
        }
        this.closeFinder();
        this.activeId = null;
        setTimeout(() => this.openConversation(conv._id), 0);
      },
    });
  }

  private scrollToBottom(): void {
    const el = this.threadEl?.nativeElement;
    if (el) el.scrollTop = el.scrollHeight;
  }
}
