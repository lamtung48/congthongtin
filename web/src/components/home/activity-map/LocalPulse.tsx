"use client";

import { useState } from "react";
import Link from "next/link";
import styles from "./LocalPulse.module.css";
import { MediaImage } from "@/components/ui/MediaImage";
import { IconActivity, IconArrowRight, IconExternal, IconNews } from "@/components/icons";
import type { ActivityMapLatestArticle, PlatformActivityItem } from "@/domain/activity";
import type { MediaAsset } from "@/domain/media";
import { HOAT_DONG_URL } from "@/lib/siteChrome";
import { articleHref } from "@/lib/routes";
import { formatDateVi } from "@/lib/formatDate";

/** One "Tin cơ sở mới" card. `media: null` renders the placeholder tile. */
export interface PulseNewsItem {
  key: string;
  href: string;
  title: string;
  excerpt: string | null;
  publishedAt: string;
  place: string | null;
  organizationName: string | null;
  media: MediaAsset | null;
}

export function toPulseNews(a: ActivityMapLatestArticle): PulseNewsItem {
  return {
    key: a.id,
    href: articleHref(a.slug),
    title: a.title,
    excerpt: a.excerpt,
    publishedAt: a.published_at,
    place: a.place,
    organizationName: a.organization_name,
    media: a.media,
  };
}

const FALLBACK_MEDIA: MediaAsset = {
  id: "local-pulse-fallback",
  provider: "local-placeholder",
  type: "image",
  status: "missing",
  placeholder: "Ảnh bài viết",
};

const HOUR = 3_600_000;
const STATUS_LABEL: Record<string, string> = { UPCOMING: "Sắp diễn ra", ONGOING: "Đang diễn ra", COMPLETED: "Đã kết thúc" };
const FILTERS = ["ONGOING", "UPCOMING"] as const;

const DAY_MONTH = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "numeric" });

/** "12 phút trước" / "5 giờ trước" / "Hôm qua" / dd.MM.yyyy — how fresh a
 *  post is reads faster than its date. `now` is fixed at mount. */
function timeAgo(iso: string, now: number): string {
  const diff = now - new Date(iso).getTime();
  if (Number.isNaN(diff)) return "—";
  if (diff < HOUR) return `${Math.max(1, Math.round(diff / 60_000))} phút trước`;
  if (diff < 24 * HOUR) return `${Math.floor(diff / HOUR)} giờ trước`;
  if (diff < 48 * HOUR) return "Hôm qua";
  return formatDateVi(iso);
}

function NewsMeta({ n, now }: { n: PulseNewsItem; now: number }) {
  return (
    <span className={styles.meta}>
      <time dateTime={n.publishedAt} className={styles.metaTime}>
        {timeAgo(n.publishedAt, now)}
      </time>
      {n.organizationName && <span>· {n.organizationName}</span>}
    </span>
  );
}

function ActivityCard({ a }: { a: PlatformActivityItem }) {
  const [imgBroken, setImgBroken] = useState(false);
  const showImg = !!a.thumbnail_url && !imgBroken;
  const parts = DAY_MONTH.formatToParts(new Date(a.start_at));
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  return (
    <a href={a.url} target="_blank" rel="noopener noreferrer" className={styles.act}>
      <span className={styles.date}>
        <span className={styles.dateDay}>{day}</span>
        <span className={styles.dateMonth}>Th{month}</span>
      </span>
      <span className={styles.actBody}>
        <span className={styles.status} data-status={a.status}>
          {STATUS_LABEL[a.status] ?? a.status}
        </span>
        <span className={styles.actTitle}>{a.title}</span>
        <span className={styles.actMeta}>
          {a.organization_name}
          {a.place ? ` · ${a.place}` : ""}
        </span>
      </span>
      <span className={styles.actThumb} aria-hidden>
        {showImg ? (
          // eslint-disable-next-line @next/next/no-img-element -- external image (Hoạt động / Google Drive), unoptimized on purpose
          <img src={a.thumbnail_url!} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setImgBroken(true)} />
        ) : (
          <IconActivity size={20} />
        )}
      </span>
    </a>
  );
}

/**
 * "Tin cơ sở mới" + "Hoạt động cơ sở mới" — the full-width band under the
 * map. They used to be two small lists at the bottom of the aside; here the
 * news gets a lead card with a real cover and the activities get date
 * blocks and a status filter. On narrow screens the two panels become tabs.
 * Either panel removes itself when it has nothing to show.
 */
export function LocalPulse({ news, activities }: { news: PulseNewsItem[]; activities: PlatformActivityItem[] }) {
  const [now] = useState(() => Date.now());
  const [tab, setTab] = useState<"news" | "acts">("news");
  const [filter, setFilter] = useState<string>("ALL");

  const hasNews = news.length > 0;
  const hasActs = activities.length > 0;
  if (!hasNews && !hasActs) return null;

  const both = hasNews && hasActs;
  const [lead, ...rest] = news;
  const filters = FILTERS.filter((s) => activities.some((a) => a.status === s));
  // A filter is only worth showing when it would actually narrow the list.
  const showFilters = filters.length > 0 && activities.some((a) => a.status !== filters[0]);
  const shownActs = filter === "ALL" ? activities : activities.filter((a) => a.status === filter);

  return (
    <div className={styles.wrap}>
      {both && (
        <div className={styles.tabs} role="group" aria-label="Chọn mục hiển thị">
          <button type="button" aria-pressed={tab === "news"} onClick={() => setTab("news")} className={styles.tab}>
            Tin cơ sở mới
          </button>
          <button type="button" aria-pressed={tab === "acts"} onClick={() => setTab("acts")} className={styles.tab}>
            Hoạt động mới
          </button>
        </div>
      )}

      <div className={styles.pulse} data-tab={tab} data-single={both ? undefined : ""}>
        {hasNews && (
          <section aria-labelledby="pulse-news-title" className={`${styles.panel} ${styles.news}`}>
            <div className={styles.head}>
              <span className={styles.headIcon} aria-hidden>
                <IconNews size={20} />
              </span>
              <span className={styles.headText}>
                <h3 id="pulse-news-title" className={styles.title}>
                  Tin cơ sở mới
                </h3>
                <span className={styles.sub}>Tin bài mới nhất từ Hội Sinh viên các tỉnh, thành, trường</span>
              </span>
              <Link href="/tin-tuc" className={styles.more}>
                Xem tất cả <IconArrowRight size={14} />
              </Link>
            </div>

            <div className={styles.newsGrid} data-solo={rest.length === 0 ? "" : undefined}>
              <Link href={lead.href} className={styles.lead}>
                <span className={styles.leadMedia}>
                  <MediaImage media={lead.media ?? FALLBACK_MEDIA} sizes="(max-width: 900px) 100vw, 420px" />
                  <span className={styles.badges}>
                    {now - new Date(lead.publishedAt).getTime() < 24 * HOUR && <span className={styles.badgeNew}>Mới</span>}
                    {lead.place && <span className={styles.badgePlace}>{lead.place}</span>}
                  </span>
                </span>
                <span className={styles.leadTitle}>{lead.title}</span>
                {lead.excerpt && <span className={styles.leadExcerpt}>{lead.excerpt}</span>}
                <NewsMeta n={lead} now={now} />
              </Link>

              {rest.length > 0 && (
                <div className={styles.rows}>
                  {rest.map((n) => (
                    <Link key={n.key} href={n.href} className={styles.row}>
                      <span className={styles.rowMedia}>
                        <MediaImage media={n.media ?? FALLBACK_MEDIA} sizes="96px" />
                      </span>
                      <span className={styles.rowBody}>
                        {n.place && <span className={styles.rowPlace}>{n.place}</span>}
                        <span className={styles.rowTitle}>{n.title}</span>
                        <NewsMeta n={n} now={now} />
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {hasActs && (
          <section aria-labelledby="pulse-acts-title" className={`${styles.panel} ${styles.acts}`}>
            <div className={styles.head}>
              <span className={styles.headIcon} aria-hidden>
                <IconActivity size={20} />
              </span>
              <span className={styles.headText}>
                <h3 id="pulse-acts-title" className={styles.title}>
                  Hoạt động cơ sở mới
                </h3>
                <span className={styles.sub}>Từ nền tảng Hoạt động</span>
              </span>
              <a href={HOAT_DONG_URL} target="_blank" rel="noopener noreferrer" className={styles.more}>
                Xem tất cả <IconExternal size={13} />
              </a>
            </div>

            {showFilters && (
              <div className={styles.chips} role="group" aria-label="Lọc hoạt động theo trạng thái">
                <button type="button" aria-pressed={filter === "ALL"} onClick={() => setFilter("ALL")} className={styles.chip}>
                  Tất cả
                </button>
                {filters.map((s) => (
                  <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)} className={styles.chip}>
                    {STATUS_LABEL[s]}
                  </button>
                ))}
              </div>
            )}

            <div className={styles.actList}>
              {shownActs.map((a) => (
                <ActivityCard key={a.id} a={a} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
