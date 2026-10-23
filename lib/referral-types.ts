/** Types only, safe to import from client components (no server code in here). */
export type ReferralFriend = {
  label: string;
  stage: "registered" | "form_created" | "published" | "review";
  joinedAt: string;
};

export type ReferralSummary = {
  code: string;
  link: string;
  target: number;
  discountPercent: number;
  allowMultiple: boolean;
  invited: number;
  successful: number;
  pending: number;
  underReview: number;
  progress: number;
  reward: {
    state: "none" | "available" | "reserved" | "redeemed" | "expired";
    percent: number;
    earnedCount: number;
    earnedAt: string | null;
    redeemedAt: string | null;
    redeemedPlan: string | null;
    expiresAt: string | null;
  };
  friends: ReferralFriend[];
};