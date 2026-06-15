// src/app/services/chat.service.ts
import { Injectable, inject } from "@angular/core";
import { HttpClient, HttpHeaders, HttpParams } from "@angular/common/http";
import { Observable, of } from "rxjs";
import { switchMap, tap } from "rxjs/operators";
import { LocalStorageService } from "./storage.service";
import { environment } from "src/environments/environment";

/**
 * Chat backend lives in Doctor_V21 backend (chatApiUrl in environment).
 * The patient app obtains a chat-specific JWT via /chat/auth/bridge using
 * the patient's phone (already known from the login flow), then uses that
 * token for all subsequent chat API calls.
 */
const CHAT_API = `${environment.chatApiUrl}/api/v1/chat`;
const CHAT_TOKEN_KEY = "nplus_chat_token";
const CHAT_USER_KEY = "nplus_chat_user";

export interface ChatPeer {
  _id: string;
  fullName: string;
  phone?: string;
}

export interface ChatLastMessage {
  body: string;
  senderId: string;
  createdAt: string;
}

export interface Conversation {
  _id: string;
  peer: ChatPeer;
  peerType?: number;
  lastMessage: ChatLastMessage | null;
  unread: number;
  /** ISO date — patient chat window expires here. After this the patient must pay. */
  chatExpiresAt?: string | null;
  /** True when the patient has already crossed chatExpiresAt. */
  requiresPayment?: boolean;
  updatedAt: string;
  createdAt: string;
}

export interface ChatMessage {
  _id: string;
  conversationId: string;
  senderId: string;
  senderType: number;
  body: string;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

interface BridgeResult {
  token: string;
  userId: string;
  fullName: string;
  phone: string;
  userType: number;
}

@Injectable({ providedIn: "root" })
export class ChatService {
  private http = inject(HttpClient);
  private storage = inject(LocalStorageService);

  /** In-memory current chat user (decoded from bridge response). */
  private chatUser: BridgeResult | null = null;

  // ------------------------------------------------------------------
  // Auth bridge
  // ------------------------------------------------------------------

  /** Read current chat token from sessionStorage (fast, sync). */
  private readToken(): string | null {
    if (typeof sessionStorage === "undefined") return null;
    return sessionStorage.getItem(CHAT_TOKEN_KEY);
  }

  /** Cache the bridge result. */
  private writeToken(result: BridgeResult): void {
    if (typeof sessionStorage === "undefined") return;
    sessionStorage.setItem(CHAT_TOKEN_KEY, result.token);
    sessionStorage.setItem(CHAT_USER_KEY, JSON.stringify(result));
    this.chatUser = result;
  }

  getChatUser(): BridgeResult | null {
    if (this.chatUser) return this.chatUser;
    if (typeof sessionStorage === "undefined") return null;
    const raw = sessionStorage.getItem(CHAT_USER_KEY);
    if (!raw) return null;
    try {
      this.chatUser = JSON.parse(raw);
      return this.chatUser;
    } catch {
      return null;
    }
  }

  /**
   * Ensure we have a chat token. Reuses sessionStorage cache; otherwise
   * calls /chat/auth/bridge with the patient's phone+fullName from
   * the logged-in user details in localStorage.
   */
  ensureToken(): Observable<string> {
    const existing = this.readToken();
    if (existing) return of(existing);

    // Pull patient identity from existing Nectar login
    let phone = this.storage.getItem("phone") as string | null;
    let fullName = "";
    let countryCode = "+91";
    try {
      const detailRaw = this.storage.getItem("userDetail");
      const detail =
        typeof detailRaw === "string" ? JSON.parse(detailRaw) : detailRaw;
      if (detail) {
        phone = phone || detail.phone || "";
        fullName = detail.fullName || "";
        countryCode = detail.countryCode || "+91";
      }
    } catch {
      // ignore
    }

    if (!phone) {
      return of(""); // can't bridge without a phone
    }

    const body = {
      phone,
      fullName,
      countryCode,
      userType: 1, // PATIENT
    };

    return this.http
      .post<{ result: BridgeResult }>(`${CHAT_API}/auth/bridge`, body)
      .pipe(
        tap((res) => {
          if (res?.result?.token) this.writeToken(res.result);
        }),
        switchMap((res) => of(res?.result?.token || ""))
      );
  }

  private headers(token: string): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  /** Helper: ensure token then call fn(token) */
  private withToken<T>(fn: (h: HttpHeaders) => Observable<T>): Observable<T> {
    return this.ensureToken().pipe(
      switchMap((token) => fn(this.headers(token)))
    );
  }

  // ------------------------------------------------------------------
  // Chat APIs
  // ------------------------------------------------------------------

  listConversations(
    page = 1,
    limit = 50
  ): Observable<{ result: { items: Conversation[]; total: number } }> {
    const params = new HttpParams()
      .set("page", String(page))
      .set("limit", String(limit));
    return this.withToken((headers) =>
      this.http.get<{ result: { items: Conversation[]; total: number } }>(
        `${CHAT_API}/conversations`,
        { headers, params }
      )
    );
  }

  startConversation(
    peerId: string,
    peerType: number
  ): Observable<{ result: Conversation }> {
    return this.withToken((headers) =>
      this.http.post<{ result: Conversation }>(
        `${CHAT_API}/conversation/start`,
        { peerId, peerType },
        { headers }
      )
    );
  }

  listMessages(
    conversationId: string,
    page = 1,
    limit = 100
  ): Observable<{ result: { items: ChatMessage[]; total: number } }> {
    const params = new HttpParams()
      .set("page", String(page))
      .set("limit", String(limit));
    return this.withToken((headers) =>
      this.http.get<{ result: { items: ChatMessage[]; total: number } }>(
        `${CHAT_API}/messages/${conversationId}`,
        { headers, params }
      )
    );
  }

  sendMessage(
    conversationId: string,
    body: string
  ): Observable<{ result: ChatMessage }> {
    return this.withToken((headers) =>
      this.http.post<{ result: ChatMessage }>(
        `${CHAT_API}/messages`,
        { conversationId, body },
        { headers }
      )
    );
  }

  markRead(conversationId: string): Observable<any> {
    return this.withToken((headers) =>
      this.http.put(
        `${CHAT_API}/conversation/${conversationId}/read`,
        {},
        { headers }
      )
    );
  }

  /**
   * Create a Razorpay order for the patient chat extension.
   */
  createPaymentOrder(
    conversationId: string
  ): Observable<{
    result: {
      orderId: string;
      amount: number;
      currency: string;
      keyId: string;
      conversationId: string;
    };
  }> {
    return this.withToken((headers) =>
      this.http.post<{
        result: {
          orderId: string;
          amount: number;
          currency: string;
          keyId: string;
          conversationId: string;
        };
      }>(
        `${CHAT_API}/conversation/${conversationId}/payment-order`,
        {},
        { headers }
      )
    );
  }

  /**
   * Verify the Razorpay checkout result and extend the patient's 7-day chat
   * window for this conversation.
   */
  payToExtend(
    conversationId: string,
    verification: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    }
  ): Observable<{ result: { chatExpiresAt: string; requiresPayment: boolean } }> {
    return this.withToken((headers) =>
      this.http.post<{ result: { chatExpiresAt: string; requiresPayment: boolean } }>(
        `${CHAT_API}/conversation/${conversationId}/pay`,
        verification,
        { headers }
      )
    );
  }

  /**
   * Patient chat-extension payment history. Optionally filter to a single
   * conversation. Backend infers patient/doctor scope from the JWT.
   */
  listChatPayments(
    conversationId?: string,
    page = 1,
    limit = 20
  ): Observable<{
    result: {
      items: Array<{
        _id: string;
        conversationId: string;
        amount: number;
        currency: string;
        razorpayOrderId: string;
        razorpayPaymentId: string;
        extendedTo: string;
        status: string;
        createdAt: string;
      }>;
      total: number;
      page: number;
      limit: number;
    };
  }> {
    let params = new HttpParams()
      .set("page", String(page))
      .set("limit", String(limit));
    if (conversationId) params = params.set("conversationId", conversationId);
    return this.withToken((headers) =>
      this.http.get<any>(`${CHAT_API}/payments`, { headers, params })
    );
  }

  unreadCount(): Observable<{ result: { count: number } }> {
    return this.withToken((headers) =>
      this.http.get<{ result: { count: number } }>(
        `${CHAT_API}/unread-count`,
        { headers }
      )
    );
  }

  searchUsers(
    q: string,
    userType?: number,
    limit = 25
  ): Observable<{ result: { items: ChatPeer[] } }> {
    let params = new HttpParams().set("q", q).set("limit", String(limit));
    if (userType) params = params.set("userType", String(userType));
    return this.withToken((headers) =>
      this.http.get<{ result: { items: ChatPeer[] } }>(
        `${CHAT_API}/users/search`,
        { headers, params }
      )
    );
  }

  /** Clear cached chat token (call on logout). */
  clear(): void {
    if (typeof sessionStorage === "undefined") return;
    sessionStorage.removeItem(CHAT_TOKEN_KEY);
    sessionStorage.removeItem(CHAT_USER_KEY);
    this.chatUser = null;
  }
}
