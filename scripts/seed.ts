import "dotenv/config";

const SITE_ID = process.env.CUSTOMERIO_SITE_ID!;
const API_KEY = process.env.CUSTOMERIO_APP_API_KEY!;
const TRACK_URL = "https://track.customer.io/api/v1";

const auth = Buffer.from(`${SITE_ID}:${API_KEY}`).toString("base64");

function daysAgo(days: number): number {
  return Math.floor((Date.now() - days * 86400000) / 1000);
}

interface SeedUser {
  id: string;
  email: string;
  created_at: number;
  last_active_at: number;
  plan: string;
  subscription_value: number;
  lead_score: number;
  region: string;
  company_size: string;
}

const USERS: SeedUser[] = [
  // ---- ACTIVE users (last active within 30 days) ----
  {
    id: "user_001",
    email: "alice@acmecorp.com",
    created_at: daysAgo(365),
    last_active_at: daysAgo(1),
    plan: "enterprise",
    subscription_value: 499,
    lead_score: 92,
    region: "us-east",
    company_size: "500+",
  },
  {
    id: "user_002",
    email: "bob@startupxyz.io",
    created_at: daysAgo(200),
    last_active_at: daysAgo(3),
    plan: "pro",
    subscription_value: 99,
    lead_score: 78,
    region: "us-west",
    company_size: "11-50",
  },
  {
    id: "user_003",
    email: "carol@bigretail.com",
    created_at: daysAgo(180),
    last_active_at: daysAgo(7),
    plan: "enterprise",
    subscription_value: 499,
    lead_score: 85,
    region: "eu-west",
    company_size: "500+",
  },
  {
    id: "user_004",
    email: "dave@freelance.dev",
    created_at: daysAgo(90),
    last_active_at: daysAgo(2),
    plan: "starter",
    subscription_value: 29,
    lead_score: 45,
    region: "us-east",
    company_size: "1-10",
  },
  {
    id: "user_005",
    email: "eve@saasco.com",
    created_at: daysAgo(400),
    last_active_at: daysAgo(10),
    plan: "pro",
    subscription_value: 99,
    lead_score: 71,
    region: "apac",
    company_size: "51-200",
  },

  // ---- AT-RISK users (last active 31-90 days) ----
  {
    id: "user_006",
    email: "frank@mediaco.com",
    created_at: daysAgo(300),
    last_active_at: daysAgo(45),
    plan: "pro",
    subscription_value: 99,
    lead_score: 60,
    region: "eu-west",
    company_size: "51-200",
  },
  {
    id: "user_007",
    email: "grace@oldschool.org",
    created_at: daysAgo(500),
    last_active_at: daysAgo(60),
    plan: "enterprise",
    subscription_value: 499,
    lead_score: 55,
    region: "us-east",
    company_size: "201-500",
  },
  {
    id: "user_008",
    email: "hank@tinyshop.co",
    created_at: daysAgo(150),
    last_active_at: daysAgo(35),
    plan: "starter",
    subscription_value: 29,
    lead_score: 40,
    region: "apac",
    company_size: "1-10",
  },

  // ---- CHURNED users (last active > 90 days) ----
  {
    id: "user_009",
    email: "irene@lostclient.com",
    created_at: daysAgo(600),
    last_active_at: daysAgo(120),
    plan: "enterprise",
    subscription_value: 499,
    lead_score: 30,
    region: "us-west",
    company_size: "500+",
  },
  {
    id: "user_010",
    email: "jack@goneco.io",
    created_at: daysAgo(400),
    last_active_at: daysAgo(150),
    plan: "pro",
    subscription_value: 99,
    lead_score: 25,
    region: "eu-west",
    company_size: "11-50",
  },
  {
    id: "user_011",
    email: "karen@defunct.biz",
    created_at: daysAgo(350),
    last_active_at: daysAgo(100),
    plan: "starter",
    subscription_value: 29,
    lead_score: 15,
    region: "us-east",
    company_size: "1-10",
  },
  {
    id: "user_012",
    email: "leo@silentuser.com",
    created_at: daysAgo(250),
    last_active_at: daysAgo(95),
    plan: "pro",
    subscription_value: 99,
    lead_score: 50,
    region: "apac",
    company_size: "51-200",
  },

  // ---- EDGE CASES ----
  {
    id: "user_013",
    email: "maya@noplan.com",
    created_at: daysAgo(60),
    last_active_at: daysAgo(5),
    plan: "free",
    subscription_value: 0,
    lead_score: 88,
    region: "us-west",
    company_size: "1-10",
  },
  {
    id: "user_014",
    email: "nick@borderline.co",
    created_at: daysAgo(100),
    last_active_at: daysAgo(30),
    plan: "pro",
    subscription_value: 99,
    lead_score: 70,
    region: "eu-west",
    company_size: "11-50",
  },
  {
    id: "user_015",
    email: "olivia@whale.enterprise",
    created_at: daysAgo(700),
    last_active_at: daysAgo(2),
    plan: "enterprise",
    subscription_value: 999,
    lead_score: 95,
    region: "us-east",
    company_size: "500+",
  },
];

async function seedUser(user: SeedUser): Promise<void> {
  const { id, ...attributes } = user;

  const res = await fetch(`${TRACK_URL}/customers/${id}`, {
    method: "PUT",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(attributes),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Failed to seed ${id}: ${res.status} ${res.statusText} — ${body}`);
  }

  console.log(`  Seeded ${id} (${user.email}) — ${user.plan}, active ${Math.round((Date.now() / 1000 - user.last_active_at) / 86400)}d ago`);
}

async function main(): Promise<void> {
  console.log("Seeding Customer.io with 15 test users...\n");
  console.log(`  Site ID: ${SITE_ID.slice(0, 8)}...`);
  console.log(`  Track URL: ${TRACK_URL}\n`);

  for (const user of USERS) {
    await seedUser(user);
  }

  console.log("\nDone! Users should appear in Customer.io within a few seconds.");
  console.log("\nBreakdown:");
  console.log("  Active (<=30d):   5 users  (user_001–005)");
  console.log("  At-risk (31-90d): 3 users  (user_006–008)");
  console.log("  Churned (>90d):   4 users  (user_009–012)");
  console.log("  Edge cases:       3 users  (user_013–015)");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
