from __future__ import annotations

DEFAULT_MARGIN_TYPES = ("fixed", "percentage", "same")

ROOT_REQUIRED_ENV_VARS = (
    "TELEGRAM_API_ID",
    "TELEGRAM_API_HASH",
    "TELEGRAM_SESSION_NAME",
    "TELEGRAM_BOT_TOKEN",
    "CONVEX_URL",
    "CONVEX_API_KEY",
    "GEMINI_API_KEY",
    "DEFAULT_MARGIN",
    "DEFAULT_MARGIN_TYPE",
    "SCRIPTS_PATH",
    "DATA_PATH",
    "N8N_PORT",
)

ROOT_OPTIONAL_ENV_VARS = (
    "TELEGRAM_NOTIFY_CHAT_ID",
    "FACEBOOK_PAGE_ID",
    "FACEBOOK_PAGE_TOKEN",
)

DASHBOARD_ENV_VARS = (
    "NEXT_PUBLIC_CONVEX_URL",
    "N8N_PUBLISH_WEBHOOK",
    "NEXT_PUBLIC_N8N_URL",
    "N8N_API_KEY",
)

N8N_ENV_VARS = (
    "GEMINI_API_KEY",
    "CONVEX_URL",
    "CONVEX_API_KEY",
    "TELEGRAM_BOT_TOKEN",
    "FACEBOOK_PAGE_ID",
    "FACEBOOK_PAGE_TOKEN",
    "DEFAULT_MARGIN",
    "DEFAULT_MARGIN_TYPE",
    "SCRIPTS_PATH",
    "DATA_PATH",
)

POST_STATUSES = (
    "scraped",
    "processing",
    "pending_review",
    "approved",
    "declined",
    "posted",
    "failed",
)

CONVEX_TABLES = ("posts", "flows", "catalogs", "settings")

DASHBOARD_ROUTES = ("/", "/review", "/posts", "/channels", "/catalogs", "/settings")

SCRAPER_JSON_FIELDS = (
    "source_message_id",
    "source_channel",
    "original_caption",
    "photo_paths",
    "photo_count",
    "original_price",
    "price_found",
    "original_currency",
    "scraped_at",
)

PUBLISH_WEBHOOK_FIELDS = (
    "post_id",
    "target_channel",
    "photo_paths",
    "caption",
    "my_price",
    "facebook_enabled",
    "flow_id",
)

CRITICAL_LOG_EVENTS = {
    "python.telethon_auth.start": ("session_stem",),
    "python.telethon_auth.authenticated": ("session_stem", "user_id"),
    "python.telethon_auth.complete": ("session_stem",),
    "python.telethon_auth.config_error": ("reason",),
    "python.telethon_auth.failed": ("session_stem", "reason"),
    "python.telethon_scraper.start": ("channel", "since", "output"),
    "python.telethon_scraper.invalid_input": ("reason",),
    "python.telethon_scraper.config_error": ("reason",),
    "python.telethon_scraper.skip_message": ("channel", "source_message_id", "reason"),
    "python.telethon_scraper.dedupe_hit": ("channel", "source_message_id"),
    "python.telethon_scraper.dedupe_check_failed": ("channel", "source_message_id", "reason"),
    "python.telethon_scraper.downloaded_media": ("channel", "source_message_id", "photo_count"),
    "python.telethon_scraper.complete": ("channel", "item_count"),
    "python.telethon_scraper.failed": ("channel", "reason"),
    "python.telegram_post.start": ("channel", "photo_count"),
    "python.telegram_post.complete": ("channel", "photo_count"),
    "python.telegram_post.invalid_input": ("reason",),
    "python.telegram_post.config_error": ("reason",),
    "python.telegram_post.failed": ("channel", "reason"),
    "python.generate_pdf.start": ("catalog_date", "output_dir", "item_count"),
    "python.generate_pdf.complete": ("catalog_date", "output_path"),
    "python.generate_pdf.invalid_input": ("reason",),
    "python.generate_pdf.not_implemented": ("catalog_date", "output_dir", "phase"),
    "n8n.flow1.ingest.triggered": ("source_channel", "since"),
    "n8n.flow1.ingest.ai_fallback": ("post_id", "reason"),
    "n8n.flow1.ingest.saved_to_review": ("post_id", "status"),
    "n8n.flow1.ingest.failed": ("source_channel", "reason"),
    "n8n.flow2.catalog.triggered": ("catalog_date",),
    "n8n.flow2.catalog.generated": ("catalog_date", "output_path"),
    "n8n.flow2.catalog.sent": ("catalog_date", "telegram_target"),
    "n8n.flow2.catalog.failed": ("catalog_date", "reason"),
    "n8n.flow3.publish.triggered": ("post_id", "target_channel"),
    "n8n.flow3.publish.telegram_posted": ("post_id", "telegram_message_id"),
    "n8n.flow3.publish.convex_updated": ("post_id", "status"),
    "n8n.flow3.publish.failed": ("post_id", "reason"),
    "convex.posts.create.requested": ("source_channel", "source_message_id"),
    "convex.posts.create.succeeded": ("post_id", "status"),
    "convex.posts.create.deduped": ("post_id", "status", "source_channel", "source_message_id"),
    "convex.posts.create.failed": ("source_channel", "source_message_id", "reason"),
    "convex.posts.existsBySourceMsgId.requested": ("source_channel", "source_message_id"),
    "convex.posts.existsBySourceMsgId.succeeded": ("source_channel", "source_message_id", "exists"),
    "convex.posts.existsBySourceMsgId.failed": ("source_channel", "source_message_id", "reason"),
    "convex.posts.decline.requested": ("post_id",),
    "convex.posts.decline.succeeded": ("post_id", "status"),
    "convex.posts.decline.failed": ("post_id", "reason"),
    "convex.posts.markPosted.requested": ("post_id",),
    "convex.posts.markPosted.succeeded": ("post_id", "status"),
    "convex.posts.markPosted.failed": ("post_id", "reason"),
    "convex.posts.markPublishFailed.requested": ("post_id",),
    "convex.posts.markPublishFailed.succeeded": ("post_id", "status"),
    "convex.posts.markPublishFailed.failed": ("post_id", "reason"),
    "convex.posts.updateContent.requested": ("post_id",),
    "convex.posts.updateContent.succeeded": ("post_id",),
    "convex.posts.updateContent.failed": ("post_id", "reason"),
    "convex.posts.markCatalogIncluded.requested": ("catalog_date", "count"),
    "convex.posts.markCatalogIncluded.succeeded": ("catalog_date", "count"),
    "convex.posts.markCatalogIncluded.failed": ("catalog_date", "reason"),
    "dashboard.review.approve.clicked": ("post_id",),
    "dashboard.review.approve.succeeded": ("post_id", "status"),
    "dashboard.review.approve.failed": ("post_id", "reason"),
    "dashboard.review.decline.clicked": ("post_id",),
    "dashboard.review.decline.succeeded": ("post_id", "status"),
    "dashboard.review.decline.failed": ("post_id", "reason"),
    "dashboard.review.save.clicked": ("post_id",),
    "dashboard.review.save.succeeded": ("post_id",),
    "dashboard.review.save.failed": ("post_id", "reason"),
    "dashboard.catalogs.generate_now.clicked": ("catalog_date",),
    "dashboard.catalogs.generate_now.succeeded": ("catalog_date",),
    "dashboard.catalogs.generate_now.failed": ("catalog_date", "reason"),
}
