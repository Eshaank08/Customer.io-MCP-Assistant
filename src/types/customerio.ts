export interface CustomerIOUser {
  id: string;
  email?: string;
  created_at?: number;
  attributes: Record<string, unknown>;
  last_active_at?: number;
  subscription_value?: number;
}

export interface CustomerIOCampaign {
  id: number;
  name: string;
  type: string;
  active: boolean;
  created: number;
  updated: number;
  tags: string[];
}

export interface CustomerIOCampaignMetrics {
  campaign_id: number;
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  unsubscribed: number;
  open_rate: number;
  click_rate: number;
}

export interface CustomerIOBroadcast {
  id: number;
  name: string;
  type: string;
  created: number;
  updated: number;
  draft_id?: number;
}

export interface CustomerIOSegment {
  id: number;
  name: string;
  description?: string;
}

export interface MessagePerformance {
  message_id: number;
  campaign_id: number;
  subject?: string;
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  open_rate: number;
  click_rate: number;
}

export interface AttributeDistribution {
  attribute: string;
  values: Array<{
    value: string;
    count: number;
    percentage: number;
  }>;
}

export interface ActiveVsChurnedComparison {
  attribute: string;
  active_percentage: number;
  churned_percentage: number;
  delta: number;
}

export interface RevenueLeak {
  total_lost_revenue: number;
  churned_user_count: number;
  average_lost_per_user: number;
  period_days: number;
}
