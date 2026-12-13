"use client";

import { useEffect } from "react";
import { recordNewsView } from "@/lib/articles";
import { trackGrowthEvent } from "@/lib/tracker";

interface NewsTrackerProps {
  newsId: number;
  title: string;
  slug: string;
  category?: string;
}

export default function NewsTracker({ newsId, title, slug, category }: NewsTrackerProps) {
  useEffect(() => {
    recordNewsView(newsId, title, slug);
    trackGrowthEvent({
      event_type: "page_view",
      content_type: "news",
      content_id: String(newsId),
      slug,
      category,
    });

    const timer = window.setTimeout(() => {
      if (!document.hidden) {
        trackGrowthEvent({
          event_type: "engaged_read",
          content_type: "news",
          content_id: String(newsId),
          slug,
          category,
          duration_seconds: 30,
        });
      }
    }, 30000);

    return () => window.clearTimeout(timer);
  }, [newsId, title, slug, category]);

  return null;
}
