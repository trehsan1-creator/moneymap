"use client";

import { useState } from "react";
import { ExternalLink, Plus, Save, Pencil, Trash2, Users, X, BookOpen, Globe2, Network } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { WORKSPACE_ID } from "@/lib/constants";
import { Pill } from "@/components/ui";

type KeyPerson = { name: string; role: string };

function latinDigits(value: string) {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const fa = "۰۱۲۳۴۵۶۷۸۹";
    const ar = "٠١٢٣٤٥٦٧٨٩";
    const index = fa.indexOf(digit);
    return String(index >= 0 ? index : ar.indexOf(digit));
  });
}

function parseKeyPeople(value: unknown): KeyPerson[] {
  if (Array.isArray(value)) {
    return value.map((item: any) => ({
      name: String(item?.name ?? item?.full_name ?? item?.display_name ?? "").trim(),
      role: String(item?.role ?? item?.title ?? item?.professional_title ?? "").trim(),
    })).filter((item) => item.name);
  }
  if (typeof value !== "string" || !value.trim()) return [];
  return value.split(/[،,؛;\n]+/).map((part) => {
    const item = part.trim();
    const match = item.match(/^(.+?)\s*\(([^()]*)\)\s*$/);
    return { name: (match?.[1] ?? item).trim(), role: (match?.[2] ?? "").trim() };
  }).filter((item) => item.name);
}

function parseCitationNumbers(value: unknown): number[] {
  const raw = Array.isArray(value) ? value.join("،") : String(value ?? "");
  const matches = raw.match(/[0-9۰-۹٠-٩]+/g) ?? [];
  return [...new Set(matches.map((item) => Number.parseInt(latinDigits(item), 10)).filter((item) => Number.isInteger(item) && item > 0))];
}

function splitWebsite(value: unknown) {
  const raw = String(value ?? "").trim();
  const match = raw.match(/https?:\/\/[^\s)]+/i);
  if (!match) return { url: "", note: raw };
  const url = match[0].replace(/[.,،؛]+$/g, "");
  const note = raw.replace(match[0], "").replace(/[()]/g, "").trim();
  return { url, note };
}

function statusLabel(status?: string) {
  if (status === "verified") return "تأییدشده";
  if (status === "partially_verified") return "تأیید نسبی";
  if (status === "disputed") return "دارای تعارض";
  if (status === "rejected") return "ردشده";
  if (status === "archived") return "بایگانی‌شده";
  return "نیازمند بررسی";
}

export function PartnerProfilePanel({
  fact,
  source,
  entityId,
  entityName,
  canEdit,
  onSaved,
}: {
  fact: any;
  source: any;
  entityId: string;
  entityName: string;
  canEdit: boolean;
  onSaved: () => void;
}) {
  const value = fact?.value_json && typeof fact.value_json === "object" ? fact.value_json : {};
  const websiteParts = splitWebsite(value.website);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [country, setCountry] = useState(String(value.country ?? ""));
  const [website, setWebsite] = useState(websiteParts.url);
  const [websiteNote, setWebsiteNote] = useState(String(value.website_note ?? websiteParts.note));
  const [role, setRole] = useState(String(value.role_in_ecosystem ?? ""));
  const [keyPeople, setKeyPeople] = useState<KeyPerson[]>(parseKeyPeople(value.key_people));
  const [citations, setCitations] = useState(parseCitationNumbers(value.citation_numbers).join("، "));

  function resetForm() {
    const current = fact?.value_json && typeof fact.value_json === "object" ? fact.value_json : {};
    const currentWebsite = splitWebsite(current.website);
    setCountry(String(current.country ?? ""));
    setWebsite(currentWebsite.url);
    setWebsiteNote(String(current.website_note ?? currentWebsite.note));
    setRole(String(current.role_in_ecosystem ?? ""));
    setKeyPeople(parseKeyPeople(current.key_people));
    setCitations(parseCitationNumbers(current.citation_numbers).join("، "));
    setError("");
  }

  function updatePerson(index: number, field: keyof KeyPerson, nextValue: string) {
    setKeyPeople((current) => current.map((person, i) => i === index ? { ...person, [field]: nextValue } : person));
  }

  async function save() {
    setError("");
    if (website.trim() && !/^https?:\/\/\S+$/i.test(website.trim())) {
      setError("نشانی وب‌سایت باید با https:// یا http:// شروع شود.");
      return;
    }
    const citationNumbers = parseCitationNumbers(citations);
    if (citations.trim() && citationNumbers.length === 0) {
      setError("شماره منابع را به‌صورت عددی وارد کن؛ مثلاً ۳۳، ۱۳۹.");
      return;
    }
    setSaving(true);
    try {
      const db = createClient() as any;
      let sourceId = fact?.source_id ?? source?.id ?? null;
      if (!sourceId) {
        const { data: createdSource, error: sourceError } = await db.from("sources").insert({
          workspace_id: WORKSPACE_ID,
          source_type: "user_provided",
          title: "ثبت داخلی پروفایل تجاری — " + entityName,
          publisher: "MoneyMap",
          access_level: "internal",
          notes: "منبع داخلی برای ثبت اطلاعات واردشده از پنل؛ این منبع به‌معنای راستی‌آزمایی مستقل نیست.",
        }).select("id").single();
        if (sourceError) throw sourceError;
        sourceId = createdSource.id;
      }

      const nextValue = {
        ...value,
        country: country.trim() || null,
        website: website.trim() || null,
        website_note: websiteNote.trim() || null,
        key_people_legacy: typeof value.key_people === "string" ? value.key_people : (value.key_people_legacy ?? null),
        key_people: keyPeople.filter((person) => person.name.trim()).map((person) => ({
          name: person.name.trim(),
          role: person.role.trim() || null,
        })),
        role_in_ecosystem: role.trim() || null,
        citation_numbers: citationNumbers,
      };
      const previousNotes = String(fact?.notes ?? "").trim();
      const editNote = "نسخه ساختاریافته از پنل MoneyMap ثبت شد؛ این تغییر به‌تنهایی به‌معنای تأیید مستقل اطلاعات نیست.";
      const { error: factError } = await db.from("entity_facts").insert({
        workspace_id: WORKSPACE_ID,
        entity_id: entityId,
        fact_key: "partner_profile",
        value_json: nextValue,
        source_id: sourceId,
        observed_at: new Date().toISOString(),
        verification_status: fact?.verification_status === "verified" ? "partially_verified" : (fact?.verification_status ?? "unverified"),
        confidence: null,
        visibility: fact?.visibility ?? "internal",
        notes: [previousNotes, editNote].filter(Boolean).join("\n"),
      });
      if (factError) throw factError;
      setEditing(false);
      onSaved();
    } catch (saveError: any) {
      setError(saveError?.message || "ذخیره اطلاعات انجام نشد. دسترسی و منبع اطلاعات را بررسی کن.");
    } finally {
      setSaving(false);
    }
  }

  const people = parseKeyPeople(value.key_people);
  const citationNumbers = parseCitationNumbers(value.citation_numbers);
  const displayWebsite = splitWebsite(value.website);

  return (
    <section className="section-card partner-profile-card" style={{ marginTop: 16 }}>
      <div className="section-head">
        <div>
          <h2 className="section-title">پروفایل پژوهشی و نقش در شبکه</h2>
          <p className="section-subtitle">افراد کلیدی، نقش اکوسیستمی و ارجاعات پژوهشی به‌صورت ساختاریافته</p>
        </div>
        {canEdit && !editing ? (
          <button type="button" className="btn btn-secondary" onClick={() => { resetForm(); setEditing(true); }}>
            <Pencil size={14} /> ویرایش اطلاعات
          </button>
        ) : null}
      </div>

      {editing ? (
        <div className="partner-editor">
          <div className="field-grid">
            <div className="field">
              <label className="field-label">کشور</label>
              <input className="field-input" value={country} onChange={(event) => setCountry(event.target.value)} placeholder="مثلاً ایران / افغانستان" />
            </div>
            <div className="field">
              <label className="field-label">وب‌سایت</label>
              <input className="field-input" dir="ltr" value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="https://example.com" />
              <span className="field-hint">فقط نشانی وب‌سایت را وارد کن.</span>
            </div>
            {websiteNote ? (
              <div className="field full">
                <label className="field-label">توضیح همراه وب‌سایت</label>
                <input className="field-input" value={websiteNote} onChange={(event) => setWebsiteNote(event.target.value)} />
              </div>
            ) : null}
            <div className="field full">
              <label className="field-label">نقش در اکوسیستم</label>
              <textarea className="field-textarea" value={role} onChange={(event) => setRole(event.target.value)} placeholder="نقش و جایگاه این مجموعه در شبکه تجاری را بنویس..." />
            </div>
            <div className="field full">
              <div className="partner-editor-heading">
                <label className="field-label">افراد کلیدی</label>
                <button type="button" className="btn btn-ghost" onClick={() => setKeyPeople((current) => [...current, { name: "", role: "" }])}>
                  <Plus size={14} /> افزودن فرد
                </button>
              </div>
              <div className="partner-person-editor-list">
                {keyPeople.map((person, index) => (
                  <div className="partner-person-editor-row" key={index}>
                    <input className="field-input" value={person.name} onChange={(event) => updatePerson(index, "name", event.target.value)} placeholder="نام فرد" />
                    <input className="field-input" value={person.role} onChange={(event) => updatePerson(index, "role", event.target.value)} placeholder="سمت / نقش" />
                    <button type="button" className="partner-remove-person" aria-label="حذف فرد" onClick={() => setKeyPeople((current) => current.filter((_, i) => i !== index))}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
                {!keyPeople.length ? <p className="field-hint">هنوز فردی اضافه نشده است.</p> : null}
              </div>
            </div>
            <div className="field full">
              <label className="field-label">شماره منابع</label>
              <input className="field-input" dir="ltr" value={citations} onChange={(event) => setCitations(event.target.value)} placeholder="مثلاً ۳۳، ۱۳۹، ۲۴۱" />
              <span className="field-hint">شماره‌ها را با ویرگول جدا کن. شماره‌ها به‌عنوان ارجاع ثبت می‌شوند؛ منبع اصلی باید جداگانه بررسی شود.</span>
            </div>
          </div>
          {error ? <div className="notice notice-error">{error}</div> : null}
          <div className="form-actions">
            <button type="button" className="btn btn-primary" onClick={save} disabled={saving}>
              {saving ? <span className="spinner" /> : <Save size={15} />} {saving ? "در حال ذخیره..." : "ذخیره نسخه جدید"}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => { resetForm(); setEditing(false); }} disabled={saving}>
              <X size={15} /> انصراف
            </button>
          </div>
          <p className="partner-editor-footnote">اطلاعات جدید به‌صورت نسخه تازه ذخیره می‌شود تا سابقه قبلی باقی بماند. وضعیت تأیید به‌طور خودکار ارتقا پیدا نمی‌کند.</p>
        </div>
      ) : (
        <>
          <div className="partner-overview-grid">
            <div className="partner-info-tile">
              <span className="partner-info-label"><Globe2 size={14} /> کشور</span>
              <strong>{value.country || "ثبت نشده"}</strong>
            </div>
            <div className="partner-info-tile">
              <span className="partner-info-label"><ExternalLink size={14} /> وب‌سایت</span>
              {displayWebsite.url ? (
                <a href={displayWebsite.url} target="_blank" rel="noreferrer" dir="ltr" className="partner-website">{displayWebsite.url}</a>
              ) : <strong>ثبت نشده</strong>}
              {value.website_note || displayWebsite.note ? <span className="field-hint">{value.website_note || displayWebsite.note}</span> : null}
            </div>
          </div>

          <div className="partner-detail-section">
            <h3><Network size={15} /> نقش در اکوسیستم</h3>
            <p>{value.role_in_ecosystem || "نقش این مجموعه هنوز ثبت نشده است."}</p>
          </div>

          <div className="partner-detail-section">
            <h3><Users size={15} /> افراد کلیدی <span className="partner-count">{people.length.toLocaleString("fa-IR")}</span></h3>
            {people.length ? (
              <div className="partner-people-grid">
                {people.map((person, index) => (
                  <div className="partner-person-card" key={index}>
                    <strong>{person.name}</strong>
                    <span>{person.role || "سمت ثبت نشده"}</span>
                  </div>
                ))}
              </div>
            ) : <p className="entity-meta">فرد کلیدی ثبت نشده است.</p>}
          </div>

          <div className="partner-detail-section">
            <h3><BookOpen size={15} /> شماره ارجاعات پژوهشی <span className="partner-count">{citationNumbers.length.toLocaleString("fa-IR")}</span></h3>
            {citationNumbers.length ? (
              <div className="partner-citation-list">
                {citationNumbers.map((number) => <span className="partner-citation-chip" key={number}>منبع {number.toLocaleString("fa-IR")}</span>)}
              </div>
            ) : <p className="entity-meta">ارجاعی ثبت نشده است.</p>}
          </div>

          <div className="partner-evidence-row">
            <div>
              <span className="partner-info-label">وضعیت بررسی</span>
              <Pill tone={fact?.verification_status === "verified" ? "green" : fact?.verification_status === "disputed" || fact?.verification_status === "rejected" ? "red" : "amber"}>
                {statusLabel(fact?.verification_status)}
              </Pill>
            </div>
            <div>
              <span className="partner-info-label">درجه اطمینان</span>
              <strong>{fact?.confidence == null ? "ارزیابی نشده" : Math.round(Number(fact.confidence) * 100).toLocaleString("fa-IR") + "٪"}</strong>
            </div>
            <div>
              <span className="partner-info-label">منبع ثبت</span>
              <strong>{source?.title || "منبع ثبت نشده"}</strong>
            </div>
          </div>
          {fact?.notes ? <p className="partner-evidence-note">{fact.notes}</p> : null}
          {source?.url ? <div className="fact-source"><span>پیوند منبع</span><a href={source.url} target="_blank" rel="noreferrer">مشاهده منبع <ExternalLink size={12} /></a></div> : null}
          {!fact && canEdit ? <p className="partner-empty-note">برای این سازمان هنوز پروفایل پژوهشی ثبت نشده است. از «ویرایش اطلاعات» می‌توانی اولین نسخه را بسازی.</p> : null}
        </>
      )}
    </section>
  );
}
