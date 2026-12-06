export const WORKSPACE_ID = process.env.NEXT_PUBLIC_WORKSPACE_ID ?? "";
export const COUNTRY_OPTIONS = [
  { value: "IR", label: "ایران" }, { value: "AF", label: "افغانستان" }, { value: "AE", label: "امارات متحده عربی" },
  { value: "TR", label: "ترکیه" }, { value: "PK", label: "پاکستان" }, { value: "CN", label: "چین" }, { value: "OT", label: "سایر کشورها" },
];
export const RELATIONSHIP_LABELS: Record<string,string> = {
  member_of:"عضوِ",board_member_of:"عضو هیئت‌مدیره",secretary_general_of:"دبیرکلِ",advisor_to:"مشاورِ",owns:"مالکِ",manages:"مدیرِ",
  employee_of:"کارمندِ",represents:"نمایندهٔ",partner_of:"شریکِ",introduced_by:"معرفی‌شده توسط",operates_in:"فعال در",supplies_to:"تأمین‌کنندهٔ",customer_of:"مشتریِ",affiliated_with:"وابسته به",other:"سایر ارتباط",
};
export const ORGANIZATION_TYPES = [
  {value:"company",label:"شرکت"},{value:"chamber",label:"اتاق بازرگانی"},{value:"association",label:"انجمن یا تشکل"},
  {value:"government",label:"نهاد دولتی"},{value:"manufacturer",label:"تولیدکننده"},{value:"importer",label:"واردکننده"},
  {value:"exporter",label:"صادرکننده"},{value:"distributor",label:"توزیع‌کننده"},{value:"logistics_provider",label:"ارائه‌دهنده لجستیک"},
  {value:"service_provider",label:"ارائه‌دهنده خدمات"},{value:"other",label:"سایر"},
];
export const ACTIVITY_ROLES = [
  {value:"buyer",label:"خریدار"},{value:"importer",label:"واردکننده"},{value:"exporter",label:"صادرکننده"},{value:"manufacturer",label:"تولیدکننده"},
  {value:"supplier",label:"تأمین‌کننده"},{value:"distributor",label:"توزیع‌کننده"},{value:"broker",label:"کارگزار"},{value:"investor",label:"سرمایه‌گذار"},
  {value:"service_provider",label:"ارائه‌دهنده خدمات"},{value:"other",label:"سایر"},
];