import type { Metadata } from "next";

import ReviewDashboard from "@/components/review-dashboard";

export const metadata: Metadata = {
  title: "Review Queue",
  description: "Compare source and generated content, edit the caption and price, then approve or decline through the publish-safe workflow.",
};

type ReviewPageProps = {
  searchParams?: {
    postId?: string;
  };
};

export default function ReviewPage({ searchParams }: ReviewPageProps) {
  return <ReviewDashboard requestedPostId={searchParams?.postId} />;
}
