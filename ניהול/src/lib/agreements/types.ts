import type { AgreementContent, Role } from './content';

export type AgreementStatus = 'pending' | 'completed' | 'superseded';
export type PdfStatus = 'none' | 'generating' | 'ready' | 'failed';

export interface AgreementRecord {
  id: string;
  publicId: string;
  version: number;
  rootId: string;
  status: AgreementStatus;
  content: AgreementContent;
  contentHash: string;
  createdAt: string;
  completedAt: string | null;
  supersededAt: string | null;
  pdfStatus: PdfStatus;
  pdfSha256: string | null;
  clientId: string | null;
  projectId: string | null;
  clientName: string | null;
  projectTitle: string | null;
}

/** What a signature looks like to the document: the image is a PNG data URL. */
export interface SignatureView {
  fullName: string;
  company: string | null;
  signedAt: string;
  image: string;
}
export type SignatureMap = Partial<Record<Role, SignatureView>>;

/** Raw signature row from SQL: the image is base64 PNG without the data: prefix. */
export interface RawSignature {
  fullName: string;
  company: string | null;
  signedAt: string;
  image: string;
  contactEmail?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  contentHash?: string;
}
export type RawSignatureMap = Partial<Record<Role, RawSignature>>;

export interface AdminListItem {
  id: string;
  publicId: string;
  version: number;
  rootId: string;
  status: AgreementStatus;
  createdAt: string;
  completedAt: string | null;
  pdfStatus: PdfStatus;
  clientSigned: boolean;
  providerSigned: boolean;
  inviteEmail: string | null;
  title: string;
  clientId: string | null;
  projectId: string | null;
  clientName: string | null;
  projectTitle: string | null;
}

export interface AgreementEvent {
  id: number;
  at: string;
  kind: 'created' | 'updated' | 'link_created' | 'link_opened' | 'signed' | 'completed' | 'pdf_generated' | 'pdf_failed' | 'downloaded' | 'superseded';
  actor: 'owner' | 'client' | 'system';
  details: Record<string, unknown>;
}

export interface AdminAgreement {
  agreement: AgreementRecord;
  signatures: RawSignatureMap;
  invite: { inviteEmail: string; expiresAt: string; usedAt: string | null; openedAt: string | null; revokedAt: string | null; createdAt: string } | null;
  events: AgreementEvent[];
  versions: { id: string; version: number; status: AgreementStatus; createdAt: string }[];
}

export type PublicAgreement =
  | { state: 'invalid' | 'revoked' | 'expired' | 'superseded' }
  | { state: 'ok'; agreement: AgreementRecord; signatures: RawSignatureMap; expiresAt: string };

export function toSignatureMap(raw: RawSignatureMap): SignatureMap {
  const out: SignatureMap = {};
  for (const role of ['client', 'provider'] as Role[]) {
    const s = raw[role];
    if (s) out[role] = { fullName: s.fullName, company: s.company, signedAt: s.signedAt, image: `data:image/png;base64,${s.image}` };
  }
  return out;
}

export type BadgeKind = 'pending' | 'partial-client' | 'partial-provider' | 'completed' | 'superseded';

export function badgeKind(status: AgreementStatus, signatures: Partial<Record<Role, unknown>>): BadgeKind {
  if (status === 'superseded') return 'superseded';
  if (status === 'completed') return 'completed';
  if (signatures.client && !signatures.provider) return 'partial-client';
  if (signatures.provider && !signatures.client) return 'partial-provider';
  return 'pending';
}

/** `clientName` is the client's first name for the "waiting for …" variants (defaults to the stored name). */
export function badgeText(kind: BadgeKind): string {
  switch (kind) {
    case 'completed': return 'נחתם במלואו';
    case 'partial-client': return 'נחתם חלקית — ממתין לחתימת ינאי';
    case 'partial-provider': return 'נחתם חלקית — ממתין לחתימת גלעד';
    case 'superseded': return 'הוחלף בגרסה חדשה';
    default: return 'ממתין לחתימות';
  }
}

export function pdfFileName(publicId: string, version: number) {
  return `RIMOV-Rentus-Agreement-v${version}-${publicId}.pdf`;
}
