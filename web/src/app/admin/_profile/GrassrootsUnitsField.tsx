"use client";

import { useMemo } from "react";
import type { HsvProfileOptions } from "@/server/integrations/hsvId";
import type { ProfileFormUi } from "./ProfileForm";

type Unit = NonNullable<HsvProfileOptions["grassrootsUnits"]>[number];

/** Grassroots units under the chosen school (unit). */
export function unitsUnder(units: Unit[], organizationId: string): Unit[] {
  return organizationId ? units.filter((u) => u.ancestorIds.includes(organizationId)) : [];
}

/**
 * "Cấp cơ sở" in the shared profile (hsv-id 2026-10-22): three fields — Liên chi hội (one), Chi hội (one), CLB/đội/nhóm (many); only units
 * under the chosen school, optional. Picking a chi hội that belongs to a liên chi hội selects that liên chi hội too. hsv-id re-validates.
 */
export function GrassrootsUnitsField({ units, organizationId, value, onChange, ui }: { units: Unit[]; organizationId: string; value: string[]; onChange: (ids: string[]) => void; ui: ProfileFormUi }) {
  const available = useMemo(() => unitsUnder(units, organizationId), [units, organizationId]);
  const byId = useMemo(() => new Map(available.map((u) => [u.id, u])), [available]);
  const selected = value.map((id) => byId.get(id)).filter((u): u is Unit => Boolean(u));
  const lch = selected.find((u) => u.type === "LIEN_CHI_HOI") ?? null;
  const ch = selected.find((u) => u.type === "CHI_HOI") ?? null;
  const others = selected.filter((u) => u.type === "CLUB" || u.type === "TEAM");
  const lchOptions = available.filter((u) => u.type === "LIEN_CHI_HOI");
  // Lien chi hoi cap tren cua 1 chi hoi (neu co). Da chon lien chi hoi -> chi hien chi hoi thuoc no (va chi hoi truc thuoc truong); chua chon ->
  // ghi kem ten lien chi hoi vi ten chi hoi hay trung giua cac khoa (vd "Chi hoi K46").
  const lchOfUnit = (unit: Unit) => (unit.parentId && byId.get(unit.parentId)?.type === "LIEN_CHI_HOI" ? byId.get(unit.parentId)! : null);
  const chOptions = available.filter((u) => u.type === "CHI_HOI" && (!lch || !lchOfUnit(u) || lchOfUnit(u)!.id === lch.id));
  const chLabel = (unit: Unit) => (!lch && lchOfUnit(unit) ? `${unit.name} — ${lchOfUnit(unit)!.name}` : unit.name);
  const otherOptions = available.filter((u) => u.type === "CLUB" || u.type === "TEAM");
  const parentLchOf = (unit: Unit | null) => (unit?.parentId && byId.get(unit.parentId)?.type === "LIEN_CHI_HOI" ? byId.get(unit.parentId)! : null);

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
        <p className={ui.hint}>Bạn tự khai; đơn vị cơ sở có thể rà soát và gỡ nếu khai nhầm. Tối đa 1 liên chi hội và 1 chi hội.</p>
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
              // Drop a chi hội that belongs to a different (or no longer chosen) liên chi hội.
              const keepCh = ch && (!parentLchOf(ch) || parentLchOf(ch)?.id === next?.id) ? ch : null;
              emit(next, keepCh, others);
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

      {chOptions.length > 0 && (
        <div className={ui.field}>
          <label className={ui.label} htmlFor="grassroots-ch">
            Chi hội
          </label>
          <select
            id="grassroots-ch"
            className={ui.select}
            value={ch?.id ?? ""}
            onChange={(e) => {
              const next = e.target.value ? (byId.get(e.target.value) ?? null) : null;
              emit(parentLchOf(next) ?? lch, next, others);
            }}
          >
            <option value="">— Không chọn —</option>
            {chOptions.map((u) => (
              <option key={u.id} value={u.id}>
                {chLabel(u)}
              </option>
            ))}
          </select>
          {parentLchOf(ch) && <p className={ui.hint}>Chi hội này thuộc liên chi hội “{parentLchOf(ch)!.name}” nên liên chi hội đó được chọn theo.</p>}
        </div>
      )}

      {otherOptions.length > 0 && (
        <div className={ui.field}>
          <span className={ui.label}>CLB, đội, nhóm</span>
          <div style={{ display: "flex", flexDirection: "column", gap: 4, maxHeight: 192, overflowY: "auto" }}>
            {otherOptions.map((u) => (
              <label key={u.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  type="checkbox"
                  checked={others.some((o) => o.id === u.id)}
                  onChange={() => emit(lch, ch, others.some((o) => o.id === u.id) ? others.filter((o) => o.id !== u.id) : [...others, u])}
                />
                <span>{u.name}</span>
                <span className={ui.hint}>{u.type === "CLUB" ? "CLB" : "Đội/Nhóm"}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
