import type {
  CustomerIOUser,
  CustomerIOCampaign,
  CustomerIOCampaignMetrics,
  CustomerIOBroadcast,
  MessagePerformance,
} from "../types/customerio.js";

type HttpMethod = "GET" | "POST";
const ALLOWED_METHODS = new Set<HttpMethod>(["GET", "POST"]);

const READ_ONLY_POST_PATHS = new Set(["/customers"]);

interface RequestOptions {
  method?: HttpMethod;
  path: string;
  params?: Record<string, string>;
  body?: unknown;
  api?: "app" | "beta";
}

interface CustomerIdentifier {
  cio_id: string;
  id: string;
  email: string;
}

export class CustomerIOService {
  private readonly appApiKey: string;
  private readonly appBaseUrl: string;
  private readonly betaBaseUrl: string;

  constructor() {
    const appApiKey = process.env.CUSTOMERIO_APP_API_KEY;
    if (!appApiKey) throw new Error("CUSTOMERIO_APP_API_KEY is required");

    this.appApiKey = appApiKey;
    this.appBaseUrl =
      process.env.CUSTOMERIO_BASE_URL ?? "https://api.customer.io/v1";
    this.betaBaseUrl =
      process.env.CUSTOMERIO_BETA_URL ?? "https://beta-api.customer.io/v1";
  }

  private async request<T>(options: RequestOptions): Promise<T> {
    const method = options.method ?? "GET";
    if (!ALLOWED_METHODS.has(method)) {
      throw new Error(`Method ${method} is not allowed. Read-only mode.`);
    }

    if (method === "POST" && !READ_ONLY_POST_PATHS.has(options.path)) {
      throw new Error(
        `POST to ${options.path} is not allowed. Only search queries are permitted.`
      );
    }

    const baseUrl =
      options.api === "beta" ? this.betaBaseUrl : this.appBaseUrl;
    const url = new URL(`${baseUrl}${options.path}`);

    if (options.params) {
      for (const [key, value] of Object.entries(options.params)) {
        url.searchParams.set(key, value);
      }
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.appApiKey}`,
      "Content-Type": "application/json",
    };

    const fetchOptions: RequestInit = { method, headers };
    if (options.body) {
      fetchOptions.body = JSON.stringify(options.body);
    }

    const response = await fetch(url.toString(), fetchOptions);

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(
        `Customer.io API error: ${response.status} ${response.statusText} — ${body}`
      );
    }

    return response.json() as Promise<T>;
  }

  private normalizeUser(raw: Record<string, unknown>): CustomerIOUser {
    const attrs = (raw.attributes ?? raw) as Record<string, unknown>;
    return {
      id: String(attrs.id ?? raw.id ?? ""),
      email: attrs.email != null ? String(attrs.email) : undefined,
      created_at: toNumber(attrs.created_at),
      last_active_at: toNumber(attrs.last_active_at),
      subscription_value: toNumber(attrs.subscription_value),
      attributes: attrs,
    };
  }

  async getUserByEmail(email: string): Promise<CustomerIOUser | null> {
    const data = await this.request<{ results: Record<string, unknown>[] }>({
      path: "/customers",
      params: { email },
      api: "beta",
    });
    if (!data.results?.length) return null;

    const stub = data.results[0];
    const id = String(stub.id ?? stub.cio_id);
    return this.getUserById(id);
  }

  async getUserById(id: string): Promise<CustomerIOUser> {
    const data = await this.request<{
      customer: { attributes: Record<string, unknown> };
    }>({
      path: `/customers/${encodeURIComponent(id)}/attributes`,
      api: "beta",
    });
    return this.normalizeUser(data.customer);
  }

  async getUsersBySegment(
    segmentId: number
  ): Promise<{ users: CustomerIOUser[] }> {
    const data = await this.request<{
      identifiers: CustomerIdentifier[];
      next: string;
    }>({
      path: `/segments/${segmentId}/membership`,
      api: "beta",
    });

    const users = await this.hydrateUsers(
      data.identifiers.map((i) => i.id)
    );
    return { users };
  }

  async getCustomers(): Promise<CustomerIOUser[]> {
    const data = await this.request<{
      identifiers: CustomerIdentifier[];
      next: string;
    }>({
      method: "POST",
      path: "/customers",
      body: {
        filter: {
          and: [
            {
              attribute: {
                field: "email",
                operator: "exists",
              },
            },
          ],
        },
      },
      api: "app",
    });

    return this.hydrateUsers(data.identifiers.map((i) => i.id));
  }

  private async hydrateUsers(ids: string[]): Promise<CustomerIOUser[]> {
    const batchSize = 10;
    const users: CustomerIOUser[] = [];

    for (let i = 0; i < ids.length; i += batchSize) {
      const batch = ids.slice(i, i + batchSize);
      const results = await Promise.all(
        batch.map((id) =>
          this.getUserById(id).catch((err) => {
            process.stderr.write(
              `Warning: failed to hydrate user ${id}: ${err}\n`
            );
            return null;
          })
        )
      );
      for (const u of results) {
        if (u) users.push(u);
      }
    }

    return users;
  }

  async getCampaigns(): Promise<CustomerIOCampaign[]> {
    const data = await this.request<{ campaigns: CustomerIOCampaign[] }>({
      path: "/campaigns",
      api: "beta",
    });
    return data.campaigns ?? [];
  }

  async getCampaignMetrics(
    campaignId: number
  ): Promise<CustomerIOCampaignMetrics> {
    return this.request<CustomerIOCampaignMetrics>({
      path: `/campaigns/${campaignId}/metrics`,
      api: "beta",
    });
  }

  async getBroadcasts(): Promise<CustomerIOBroadcast[]> {
    const data = await this.request<{ broadcasts: CustomerIOBroadcast[] }>({
      path: "/broadcasts",
      api: "beta",
    });
    return data.broadcasts ?? [];
  }

  async getMessagePerformance(
    campaignId: number
  ): Promise<MessagePerformance[]> {
    const data = await this.request<{ messages: MessagePerformance[] }>({
      path: `/campaigns/${campaignId}/messages`,
      api: "beta",
    });
    return data.messages ?? [];
  }
}

function toNumber(val: unknown): number | undefined {
  if (val === undefined || val === null) return undefined;
  const n = Number(val);
  return isNaN(n) ? undefined : n;
}

let _instance: CustomerIOService | null = null;

export function getCustomerIOService(): CustomerIOService {
  if (!_instance) {
    _instance = new CustomerIOService();
  }
  return _instance;
}
