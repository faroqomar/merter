import type { Metadata } from "next";

import PostsBrowser from "@/components/posts-browser";

export const metadata: Metadata = {
  title: "Posts",
  description: "Search history, inspect publish outcomes, and jump pending items back into review.",
};

export default function PostsPage() {
  return <PostsBrowser />;
}
