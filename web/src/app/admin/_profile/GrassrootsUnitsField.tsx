"use client";

import { useMemo, useState } from "react";
import type { HsvProfileOptions } from "@/server/integrations/hsvId";
import type { ProfileFormUi } from "./ProfileForm";

type Unit = NonNullable<HsvProfileOptions["grassrootsUnits"]>[number];

/** Grassroots units under the chosen school (unit). */
export function unitsUnder(units: Unit[], organizationId: string): Unit[] {
  return organizationId ? units.filter((u) => u.ancestorIds.includes(organizationId)) : [];
}

const OTHER_TYPE_LABEL: Record<string, string> = { CLUB: "CLB", TEAM: "Đội/Nhóm" };

/**
 * "Cấp cơ sở" in the shared profile (hsv-id 2026-10-22): no field is required. Liên chi hội (one) -> the Chi hội field lists only the chi hội
 * of that liên chi hội (with none chosen: chi hội directly under the school); CLB/đội/nhóm are unlimited: pick one, press "Thêm", remove each
 * with ✕. Only units under the chosen school. hsv-id re-validates.
 */
export function GrassrootsUnitsField({ units, organizationId, value, onChange, ui }: { units: Unit[]; organizationId: string; value: string[]; onChange: (ids: string[]) => void; ui: ProfileFormUi }) {
  const available = useMemo(() => unitsUnder(units, organizationId), [units, organizationId]);
  const byId = useMemo(() => new Map(available.map((u) => [u.id, u])), [available]);
  const [pendingOther, setPendingOther] = useState("");

  const selected = value.map((id) => byId.get(id)).filter((u): u is Unit => Boolean(u));
  const lch = selected.find((u) => u.type === "LIEN_CHI_HOI") ?? null;
  const ch = selected.find((u) => u.type === "CHI_HOI") ?? null;
  const others = selected.filter((u) => u.type === "CLUB" || u.type === "TEAM");

  const lchOfUnit = (unit: Unit) => (unit.parentId && byId.get(unit.parentId)?.type === "LIEN_CHI_HOI" ? byId.get(unit.parentId)! : null);
  const lchOptions = available.filter((u) => u.type === "LIEN_CHI_HOI");
  const allCh = available.filter((u) => u.type === "CHI_HOI");
  const chOptions = lch ? allCh.filter((u) => lchOfUnit(u)?.id === lch.id) : allCh.filter((u) => !lchOfUnit(u));
  const otherOptions = available.filter((u) => (u.type === "CLUB" || u.type === "TEAM") && !others.some((o) => o.id === u.id));
  const hasOthers = available.some((u) => u.type === "CLUB" || u.type === "TEAM");

  const emit = (nextLch: Unit | null, nextCh: Unit | null, nextOthers: Unit[]) =>
    onChange([nextLch?.id, nextCh?.id, ...nextOthers.map((u) => u.id)].filter((id): id is string => Boolean(id)));

  if (!organizationId) return null;
  if (available.length === 0) {
    return (
      <div className={ui.field}>
        <span className={ui.label}>Cấp cơ sở</span>
        <p className={ui.hint}>Trường này chưa có liên chi hội, chi hội, CLB, đội, nhóm nào trong hệ thống.</p>
      </div>
    );
  }

  return (
    <>
      <div className={ui.field}>
        <span className={ui.label}>Cấp cơ sở (không bắt buộc)</span>
        <p className={ui.hint}>Chọn nếu bạn sinh hoạt ở liên chi hội, chi hội, CLB, đội, nhóm của trường — có thể bỏ trống ô nào cũng được. Đơn vị cơ sở có thể rà soát và gỡ nếu khai nhầm.</p>
      </div>

      {lchOptions.length > 0 && (
        <div className={ui.field}>
          <label className={ui.label} htmlFor="grassroots-lch">
            Liên chi hội
          </label>
          <select
            id="grassroots-lch"
            className={ui.select}
            value={lch?.id ?? ""}
            onChange={(e) => {
              const next = e.target.value ? (byId.get(e.target.value) ?? null) : null;
              // Drop the chosen chi hội if it does not belong to the new liên chi hội.
              emit(next, ch && (next ? lchOfUnit(ch)?.id === next.id : !lchOfUnit(ch)) ? ch : null, others);
            }}
          >
            <option value="">— Không chọn —</option>
            {lchOptions.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {chOptions.length > 0 ? (
        <div className={ui.field}>
          <label className={ui.label} htmlFor="grassroots-ch">
            Chi hội
          </label>
          <select id="grassroots-ch" className={ui.select} value={ch?.id ?? ""} onChange={(e) => emit(lch, e.target.value ? (byId.get(e.target.value) ?? null) : null, others)}>
            <option value="">— Không chọn —</option>
            {chOptions.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
          {!lch && allCh.some((u) => lchOfUnit(u)) && <p className={ui.hint}>Chi hội thuộc liên chi hội: chọn liên chi hội trước để hiện danh sách.</p>}
        </div>
      ) : (
        allCh.length > 0 && (
          <div className={ui.field}>
            <p className={ui.hint}>{lch ? `Liên chi hội “${lch.name}” chưa có chi hội nào trong hệ thống.` : "Chọn liên chi hội để hiện các chi hội thuộc liên chi hội đó."}</p>
          </div>
        )
      )}

      {hasOthers && (
        <div className={ui.field}>
          <label className={ui.label} htmlFor="grassroots-other">
            CLB, đội, nhóm
          </label>
          {others.length > 0 && (
            <ul style={{ display: "flex", flexWrap: "wrap", gap: 8, listStyle: "none", padding: 0, margin: "0 0 8px" }}>
              {others.map((u) => (
                <li key={u.id} className={`${ui.badge} ${ui.badgeNeutral}`} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <span>
                    {u.name} · {OTHER_TYPE_LABEL[u.type ?? ""]}
                  </span>
                  <button
                    type="button"
                    aria-label={`Bỏ ${u.name}`}
                    onClick={() => emit(lch, ch, others.filter((o) => o.id !== u.id))}
                    style={{ border: 0, background: "transparent", cursor: "pointer", padding: 0, lineHeight: 1, fontSize: 14 }}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
          {otherOptions.length > 0 ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <select id="grassroots-other" className={ui.select} style={{ flex: "1 1 220px", minWidth: 0 }} value={pendingOther} onChange={(e) => setPendingOther(e.target.value)}>
                <option value="">— Chọn CLB, đội, nhóm —</option>
                {otherOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({OTHER_TYPE_LABEL[u.type ?? ""]})
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={ui.submit}
                style={{ width: "auto", flexShrink: 0 }}
                disabled={!pendingOther}
                onClick={() => {
                  const unit = byId.get(pendingOther);
                  if (!unit) return;
                  emit(lch, ch, [...others, unit]);
                  setPendingOther("");
                }}
              >
                + Thêm
              </button>
            </div>
          ) : (
            <p className={ui.hint}>Đã thêm tất cả CLB, đội, nhóm của trường.</p>
          )}
        </div>
      )}
    </>
  );
}
