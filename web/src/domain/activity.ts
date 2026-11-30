import type { ID, ISODateTime } from "./common";
import type { MediaAsset } from "./media";

/**
 * Reported activity numbers for one subject (a `Province` or an
 * `OverseasOrganization`) within one reporting period. This is the
 * normalized domain shape a real backend would store.
 *
 * The activity map UI does NOT consume this shape directly — it renders the
 * denormalized `ActivityMapData` projection below. Per the "chỉ tách data
 * source, không rewrite logic" constraint on the map feature, that
 * projection is kept field-for-field identical to the pre-existing
 * `lib/types.ts` shapes so none of the map's rendering/filtering/sorting
 * logic had to change — only where the data comes from did. A real backend
 * would assemble `ActivityMapData` by joining `Province`/`OverseasOrganization`
 * with `ActivityStatistic` rows for the active period.
 */
export interface ActivityStatistic {
  id: ID;
  subjectId: ID;
  period: { label: string; from: ISODateTime; to: ISODateTime };
  activityCount: number | null;
  articleCount: number | null;
  studentCount: number | null;
  categoryDistribution: Record<string, number> | null;
  latestArticle: { title: string; publishedAt: ISODateTime } | null;
  reported: boolean;
  updatedAt: ISODateTime;
}

/* ---------- Activity map read-model (unchanged wire shape) ---------- */

export interface ActivityMapCategory {
  slug: string;
  label: string;
}

export interface ActivityMapArchipelago {
  id: string;
  name: string;
  administered_by: string;
  lat: number;
  lon: number;
  islet_offsets: [number, number][];
  illustrative: boolean;
}

/**
 * One activity from the Hoạt động platform, shown on the map like an article
 * but linking out to its landing page there (`url`). Mirrored by
 * `scripts/syncPlatformActivities.ts` (model `PlatformActivity`).
 */
export interface PlatformActivityItem {
  id: string;
  title: string;
  url: string;
  thumbnail_url: string | null;
  organization_name: string;
  start_at: string;
  end_at: string;
  /** UPCOMING / ONGOING / COMPLETED */
  status: string;
  /** Province or overseas association it is filed under — set on the nationwide "latest" list only. */
  place: string | null;
}

/**
 * A newly published article of a province / its units, for the homepage's
 * nationwide "Tin cơ sở mới" list — enough to render a card and link to the
 * article itself (`articleHref(slug)`).
 */
export interface ActivityMapLatestArticle {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  published_at: string;
  /** Province it is filed under (directly or through its unit). */
  place: string | null;
  organization_name: string | null;
  /** Cover image; null when the article has none. */
  media: MediaAsset | null;
}

export interface ActivityMapProvince {
  province_id: string;
  province_name: string;
  slug: string;
  lat: number;
  lon: number;
  activity_count: number | null;
  article_count: number | null;
  unit_count: number | null;
  latest_article: { title: string; published_at: string } | null;
  category_distribution: Record<string, number> | null;
  student_count: number | null;
  reported: boolean;
  unit_url: string;
  period: string;
  /** Activities on the Hoạt động platform organised in this province (optional: absent in the static fixture). */
  platform_activity_count?: number;
  /** Its newest few (up to 3). */
  platform_activities?: PlatformActivityItem[];
}

export interface ActivityMapOverseasCountry {
  name: string;
  /** Real figure: its Hoạt động activities + published articles of its unit. */
  activity_count: number;
  platform_activity_count?: number;
  platform_activities?: PlatformActivityItem[];
  article_count?: number;
}

export interface ActivityMapData {
  note: string;
  updated_at: string;
  summary: {
    total_activities: number;
    total_articles: number;
    participating_students: number;
    provinces_total: number;
    provinces_reported: number;
    period: string;
    total_platform_activities?: number;
  };
  categories: ActivityMapCategory[];
  /** Newest published articles of provinces / their units, nationwide, newest first (up to 4; absent in the static fixture). */
  articles_latest?: ActivityMapLatestArticle[];
  /** Newest Hoạt động activities filed under a province / overseas association, nationwide (up to 5). */
  platform_activities_latest?: PlatformActivityItem[];
  archipelagos: ActivityMapArchipelago[];
  provinces: ActivityMapProvince[];
  overseas: {
    label: string;
    countries: ActivityMapOverseasCountry[];
    note: string;
  };
  source: string;
  planned_endpoint: string;
  geometry_source: { name: string; unit_codes: string; verified: boolean };
  reporting_period: { label: string; from: string; to: string };
}

/** Return type of `getActivityMap()` — named for the service boundary. */
export type ActivityMapDataset = ActivityMapData;

/**
 * The data contract shared between the Homepage's `ActivityMap` and
 * `/dia-phuong/[slug]` — both read the same per-province record
 * (`ActivityMapProvince`, above); this is its camelCase, page-shaped
 * projection, field-for-field the same set the map itself renders. A
 * province the reporting cycle hasn't received data from yet still gets
 * one of these — `reported` is `false` and the numeric/content fields are
 * `null` — never a fabricated `0` or an empty string standing in for "not
 * reported". `LocalityProfile` (in `data-access/types.ts`) embeds this as
 * `activity`, alongside `latestActivity`/`organizations` — content the map
 * doesn't need and that isn't limited to the 34 tracked provinces, so it
 * lives at the `LocalityProfile` level instead of in here. See
 * `docs/LOCALITY_PAGE.md`.
 */
export interface ProvinceActivityProfile {
  provinceId: string;
  provinceName: string;
  slug: string;
  reported: boolean;
  period: string;
  /** When the whole dataset was last compiled — not per-province (the
   *  source report doesn't break it down further than this). */
  updatedAt: ISODateTime;
  articleCount: number | null;
  activityCount: number | null;
  studentCount: number | null;
  /** Resolved against the map dataset's own `categories` labels at the
   *  data-access layer, so the page never has to hardcode a slug→label
   *  mapping itself. `null`, not `[]`, when the province hasn't reported —
   *  an empty array would look identical to "reported zero everything". */
  categoryDistribution: { slug: string; label: string; count: number }[] | null;
  latestArticle: { title: string; publishedAt: string } | null;
}
