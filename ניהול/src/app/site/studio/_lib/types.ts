export type Device = 'desktop' | 'mobile';
export type DeviceKind = 'laptop' | 'phone';

export interface Crop {
  x: number;
  y: number;
  zoom: number;
}

export interface Capture {
  id: string;
  device: Device;
  label: string;
  y: number;
  width: number;
  height: number;
  kind: 'hero' | 'section' | 'footer' | 'custom' | 'upload' | 'backdrop';
  score: number;
  page: string;
  createdAt: number;
  src: string;
}

export interface Section {
  id: string;
  device: Device;
  label: string;
  y: number;
  blockHeight: number;
  kind: string;
  score: number;
  captureId: string;
}

export interface Comp {
  id: string;
  templateId: string;
  slots: Record<string, { captureId: string; crop: Crop }>;
  selected: boolean;
  /** its place among the chosen ones (1 = chosen first) */
  pick?: number;
  /** plate colour (#rrggbb) for templates with a free background; missing = taken from the site */
  background?: string;
  backdrop?: Backdrop;
}

/** Behind a transparent phone: an uploaded picture (none = the example), where it sits and how blurred. */
export interface Backdrop extends Crop {
  blur: number;
  captureId?: string;
}
export const DEFAULT_BACKDROP: Backdrop = { x: 0.5, y: 0.5, zoom: 1, blur: 35 };

export interface JobDto {
  id: string;
  url: string;
  title: string;
  mode: 'auto' | 'manual';
  createdAt: number;
  captures: Capture[];
  sections: Section[];
  overview: Partial<Record<Device, { width: number; height: number; scale: number; pageHeight: number }>>;
  overviewUrls: Partial<Record<Device, string>>;
  links: { href: string; label: string }[];
  /** the site's own colours, the main one first */
  colors?: string[];
  compositions: Comp[];
}

export interface TemplateMeta {
  id: string;
  name: string;
  width: number;
  height: number;
  screens: { id: string; kind: DeviceKind; /** width ÷ height */ aspect?: number }[];
  /** made by a user from their own photo (can be deleted) */
  custom?: boolean;
  /** the background colour can be chosen */
  plate?: boolean;
  /** starts on the plain studio grey rather than the site's colour */
  grey?: boolean;
  /** stands on a picture or video of the user's choice */
  backdrop?: boolean;
  /** no longer offered; only old sessions still hold it */
  retired?: boolean;
}

export interface RecentJob {
  id: string;
  url: string;
  title: string;
  mode: 'auto' | 'manual';
  createdAt: number;
  captures: number;
  thumb: string;
}

/** The plain studio grey. */
export const GREY = '#c9cacd';
export const DEFAULT_CROP: Crop = { x: 0.5, y: 0, zoom: 1 };
export const deviceOf = (k: DeviceKind): Device => (k === 'laptop' ? 'desktop' : 'mobile');
export const SCREEN_ASPECT: Record<DeviceKind, number> = { laptop: 1.6, phone: 390 / 844 };

export const ERRORS: Record<string, string> = {
  invalid_url: 'הכתובת לא תקינה. הזן כתובת אתר כמו example.com',
  scheme: 'אפשר לצלם רק אתרים בכתובת http או https.',
  credentials: 'כתובת עם שם משתמש וסיסמה אינה נתמכת.',
  port: 'אפשר לצלם רק אתרים בפורטים הרגילים (80 / 443).',
  private_address: 'הכתובת מפנה לרשת פנימית או פרטית — הצילום חסום מטעמי אבטחה.',
  private_host: 'שמות פנימיים (localhost, .local ודומיהם) חסומים לצילום מטעמי אבטחה.',
  unresolvable: 'לא הצלחתי למצוא את האתר. בדוק את הכתובת.',
  timeout: 'האתר לא נטען בזמן. נסה שוב או נסה עמוד אחר.',
  no_content: 'לא נמצא באתר תוכן לצילום.',
  other_site: 'אפשר לצלם רק עמודים מאותו אתר.',
  busy: 'המערכת עסוקה בסריקות אחרות. נסה שוב בעוד רגע.',
  storage: 'שמירת הקבצים נכשלה. ייתכן שחסרה הרשאה לאחסון.',
  scan_failed: 'הצילום נכשל. נסה שוב, או נסה כתובת אחרת.',
  render_failed: 'ההרכבה נכשלה. נסה שוב.',
  too_large: 'הקובץ גדול מדי גם אחרי כיווץ. נסה צילום קטן יותר.',
  bad_image: 'הקובץ אינו תמונה נתמכת (JPG, PNG, WebP).',
  bad_quad: 'ארבע הפינות לא יוצרות מסך תקין. סמן אותן שוב סביב המסך.',
  unauthorized: 'פג תוקף ההתחברות. רענן את הדף והתחבר מחדש.',
};
export const errText = (code: string) => ERRORS[code] ?? 'משהו השתבש. נסה שוב.';
