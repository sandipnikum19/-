import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { createSafeId, generateReceiptNo, getCurrentMonth, getTodayDate } from './format';
import { normalizeIndianPhone } from './whatsapp';
import {
  Firm,
  Member,
  MemberRole,
  MemberStatus,
  PaymentMode,
  SCHEMA_LIMITS,
  Transaction,
  TransactionType,
} from '../types';

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function sanitizePhone(val: string): string {
  return val.replace(/[^0-9+\-\s]/g, '').trim().slice(0, SCHEMA_LIMITS.PHONE_MAX);
}

function sanitizeMemberCode(val: string, fallbackIndex: number): string {
  const cleaned = val.replace(/[^a-zA-Z0-9-]/g, '').trim().slice(0, SCHEMA_LIMITS.MEMBER_CODE_MAX);
  return cleaned || `M-${String(fallbackIndex).padStart(2, '0')}`;
}

function toPhoneE164(raw: string): string {
  const digits = normalizeIndianPhone(raw);
  return digits ? `+${digits}` : '';
}

export async function fetchUserFirms(uid: string): Promise<Firm[]> {
  const path = 'firms';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(10));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Firm, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchMemberFirms(phoneNumber: string): Promise<Firm[]> {
  const path = 'firms';
  if (!phoneNumber || phoneNumber.length < 8) return [];
  try {
    const q = query(
      collection(db, path),
      where('memberPhones', 'array-contains', phoneNumber),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Firm, 'id'>) }));
  } catch {
    return [];
  }
}

export async function syncFirmMemberPhones(firmId: string, ownerId: string): Promise<void> {
  const membersPath = `firms/${firmId}/members`;
  try {
    const q = query(collection(db, membersPath), where('ownerId', '==', ownerId), limit(100));
    const snap = await getDocs(q);
    const uniquePhones = Array.from(
      new Set(
        snap.docs
          .map((d) => d.data() as Partial<Member>)
          .filter((m) => m.status === 'active')
          .map((m) => (m.phoneE164 || toPhoneE164(m.phone || '')))
          .filter((p) => /^\+[0-9]{8,15}$/.test(p))
      )
    ).slice(0, 60);
    await updateDoc(doc(db, 'firms', firmId), {
      memberPhones: uniquePhones,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking sync so member creation succeeds even if firm sync races
  }
}

export interface CreateFirmInput {
  name: string;
  savingsTiers: number[];
  defaultInterestRate: number;
  fyStartMonth: number;
  ownerId: string;
}

export async function createFirm(input: CreateFirmInput): Promise<Firm> {
  const firmId = createSafeId('firm');
  const path = `firms/${firmId}`;
  const cleanName = clampString(input.name, SCHEMA_LIMITS.FIRM_NAME_MAX) || 'जय माता दि सहायता निधी';
  const cleanTiers = input.savingsTiers
    .filter((n) => typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= SCHEMA_LIMITS.MAX_COMMITMENT)
    .slice(0, SCHEMA_LIMITS.MAX_TIERS);
  const finalTiers = cleanTiers.length > 0 ? cleanTiers : [1000, 2000, 5000];
  const cleanRate = Math.max(0, Math.min(SCHEMA_LIMITS.MAX_INTEREST_RATE, Number(input.defaultInterestRate) || 0));
  const cleanFy = Math.max(1, Math.min(12, Math.round(Number(input.fyStartMonth) || 4)));

  const payload = {
    name: cleanName,
    currency: 'INR' as const,
    savingsTiers: finalTiers,
    defaultInterestRate: cleanRate,
    fyStartMonth: cleanFy,
    ownerId: input.ownerId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'firms', firmId), payload);
    return {
      id: firmId,
      name: cleanName,
      currency: 'INR',
      savingsTiers: finalTiers,
      defaultInterestRate: cleanRate,
      fyStartMonth: cleanFy,
      ownerId: input.ownerId,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateFirmSettings(
  firmId: string,
  updates: {
    name: string;
    savingsTiers: number[];
    defaultInterestRate: number;
    fyStartMonth: number;
    whatsappGroupUrl?: string;
    maxWithdrawLimit?: number;
    maxWithdrawPoolPercent?: number;
  }
): Promise<void> {
  const path = `firms/${firmId}`;
  const cleanName = clampString(updates.name, SCHEMA_LIMITS.FIRM_NAME_MAX);
  if (!cleanName) throw new Error('Firm name is required.');
  const cleanTiers = updates.savingsTiers
    .filter((n) => typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= SCHEMA_LIMITS.MAX_COMMITMENT)
    .slice(0, SCHEMA_LIMITS.MAX_TIERS);
  if (cleanTiers.length === 0) throw new Error('Add at least one quick amount button.');
  const cleanRate = Math.max(0, Math.min(SCHEMA_LIMITS.MAX_INTEREST_RATE, Number(updates.defaultInterestRate) || 0));
  const cleanFy = Math.max(1, Math.min(12, Math.round(Number(updates.fyStartMonth) || 4)));
  const rawWaUrl = clampString(updates.whatsappGroupUrl || '', SCHEMA_LIMITS.WHATSAPP_URL_MAX);
  if (rawWaUrl && !SCHEMA_LIMITS.WHATSAPP_URL_PATTERN.test(rawWaUrl)) {
    throw new Error('WhatsApp group link must start with https://chat.whatsapp.com/ or https://wa.me/');
  }
  const cleanMaxLimit = Math.max(0, Math.min(SCHEMA_LIMITS.MAX_AMOUNT, Math.round(Number(updates.maxWithdrawLimit) || 0)));
  const cleanMaxPct = Math.max(0, Math.min(100, Math.round(Number(updates.maxWithdrawPoolPercent) || 0)));

  try {
    await updateDoc(doc(db, 'firms', firmId), {
      name: cleanName,
      savingsTiers: cleanTiers,
      defaultInterestRate: cleanRate,
      fyStartMonth: cleanFy,
      whatsappGroupUrl: rawWaUrl,
      maxWithdrawLimit: cleanMaxLimit,
      maxWithdrawPoolPercent: cleanMaxPct,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export interface AddMemberInput {
  firmId: string;
  ownerId: string;
  memberCode: string;
  name: string;
  phone: string;
  role: MemberRole;
  monthlyCommitment: number;
  joinedDate: string;
}

export async function addMember(input: AddMemberInput, fallbackIndex = 1): Promise<string> {
  const memberId = createSafeId('mem');
  const path = `firms/${input.firmId}/members/${memberId}`;
  const cleanName = clampString(input.name, SCHEMA_LIMITS.MEMBER_NAME_MAX);
  if (!cleanName) throw new Error('Member name is required.');
  const amount = Math.round(Number(input.monthlyCommitment));
  if (!Number.isFinite(amount) || amount <= 0 || amount > SCHEMA_LIMITS.MAX_COMMITMENT) {
    throw new Error('Monthly saving plan must be between ₹1 and ₹10,00,000.');
  }
  const joinedDate = SCHEMA_LIMITS.DATE_PATTERN.test(input.joinedDate) ? input.joinedDate : getTodayDate();

  const phoneClean = sanitizePhone(input.phone);
  const phoneE164 = toPhoneE164(phoneClean);

  try {
    await setDoc(doc(db, 'firms', input.firmId, 'members', memberId), {
      firmId: input.firmId,
      ownerId: input.ownerId,
      memberCode: sanitizeMemberCode(input.memberCode, fallbackIndex),
      name: cleanName,
      phone: phoneClean,
      phoneE164,
      role: input.role,
      monthlyCommitment: amount,
      joinedDate,
      status: 'active' as MemberStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await syncFirmMemberPhones(input.firmId, input.ownerId);
    return memberId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function addMembersBatch(inputs: AddMemberInput[]): Promise<void> {
  if (inputs.length === 0) return;
  const firmId = inputs[0].firmId;
  const ownerId = inputs[0].ownerId;
  const path = `firms/${firmId}/members`;
  try {
    const batch = writeBatch(db);
    inputs.forEach((input, idx) => {
      const cleanName = clampString(input.name, SCHEMA_LIMITS.MEMBER_NAME_MAX);
      if (!cleanName) return;
      const memberId = createSafeId(`m${idx + 1}`);
      const ref = doc(db, 'firms', input.firmId, 'members', memberId);
      const amount = Math.max(1, Math.min(SCHEMA_LIMITS.MAX_COMMITMENT, Math.round(Number(input.monthlyCommitment) || 500)));
      const joinedDate = SCHEMA_LIMITS.DATE_PATTERN.test(input.joinedDate) ? input.joinedDate : getTodayDate();
      const phoneClean = sanitizePhone(input.phone);
      batch.set(ref, {
        firmId: input.firmId,
        ownerId: input.ownerId,
        memberCode: sanitizeMemberCode(input.memberCode, idx + 1),
        name: cleanName,
        phone: phoneClean,
        phoneE164: toPhoneE164(phoneClean),
        role: input.role,
        monthlyCommitment: amount,
        joinedDate,
        status: 'active' as MemberStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    await syncFirmMemberPhones(firmId, ownerId);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateMemberDetails(
  firmId: string,
  memberId: string,
  updates: {
    memberCode: string;
    name: string;
    phone: string;
    role: MemberRole;
    monthlyCommitment: number;
    joinedDate: string;
    ownerId?: string;
  }
): Promise<void> {
  const path = `firms/${firmId}/members/${memberId}`;
  const cleanName = clampString(updates.name, SCHEMA_LIMITS.MEMBER_NAME_MAX);
  if (!cleanName) throw new Error('Member name is required.');
  const amount = Math.round(Number(updates.monthlyCommitment));
  if (!Number.isFinite(amount) || amount <= 0 || amount > SCHEMA_LIMITS.MAX_COMMITMENT) {
    throw new Error('Amount must be between ₹1 and ₹10,00,000.');
  }
  const joinedDate = SCHEMA_LIMITS.DATE_PATTERN.test(updates.joinedDate) ? updates.joinedDate : getTodayDate();
  const phoneClean = sanitizePhone(updates.phone);

  try {
    await updateDoc(doc(db, 'firms', firmId, 'members', memberId), {
      memberCode: sanitizeMemberCode(updates.memberCode, 1),
      name: cleanName,
      phone: phoneClean,
      phoneE164: toPhoneE164(phoneClean),
      role: updates.role,
      monthlyCommitment: amount,
      joinedDate,
      updatedAt: serverTimestamp(),
    });
    if (updates.ownerId) {
      await syncFirmMemberPhones(firmId, updates.ownerId);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function toggleMemberStatus(
  firmId: string,
  memberId: string,
  status: MemberStatus,
  ownerId?: string
): Promise<void> {
  const path = `firms/${firmId}/members/${memberId}`;
  try {
    await updateDoc(doc(db, 'firms', firmId, 'members', memberId), {
      status,
      updatedAt: serverTimestamp(),
    });
    if (ownerId) {
      await syncFirmMemberPhones(firmId, ownerId);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export interface AddTransactionInput {
  firmId: string;
  ownerId: string;
  memberId: string;
  memberCode?: string;
  memberName: string;
  type: TransactionType;
  amount: number;
  interestRate?: number;
  dueDate?: string;
  receiptNo?: string;
  handledBy?: string;
  guarantorName?: string;
  approvedBy?: string;
  proofImage?: string;
  month: string;
  date: string;
  paymentMode: PaymentMode;
  referenceNo: string;
  note: string;
  recordedBy: string;
}

export async function addTransaction(input: AddTransactionInput): Promise<Transaction> {
  const txId = createSafeId('tx');
  const path = `firms/${input.firmId}/transactions/${txId}`;
  const amount = Math.round(Number(input.amount));
  if (!Number.isFinite(amount) || amount <= 0 || amount > SCHEMA_LIMITS.MAX_AMOUNT) {
    throw new Error('Amount must be greater than ₹0.');
  }
  const month = SCHEMA_LIMITS.MONTH_PATTERN.test(input.month) ? input.month : getCurrentMonth();
  const date = SCHEMA_LIMITS.DATE_PATTERN.test(input.date) ? input.date : getTodayDate();
  const memberCode = (input.memberCode ?? '').replace(/[^a-zA-Z0-9-]/g, '').slice(0, SCHEMA_LIMITS.MEMBER_CODE_MAX);
  const memberName = clampString(input.memberName, SCHEMA_LIMITS.MEMBER_NAME_MAX);
  const interestRate =
    input.type === 'withdrawal'
      ? Math.max(0, Math.min(SCHEMA_LIMITS.MAX_INTEREST_RATE, Number(input.interestRate) || 0))
      : 0;
  const dueDate =
    input.dueDate && SCHEMA_LIMITS.DATE_PATTERN.test(input.dueDate) ? input.dueDate : '';
  const receiptNo = clampString(input.receiptNo || generateReceiptNo(input.type, month), SCHEMA_LIMITS.RECEIPT_MAX);
  const handledBy = clampString(input.handledBy || '', SCHEMA_LIMITS.HANDLED_BY_MAX);
  const guarantorName = clampString(input.guarantorName || '', SCHEMA_LIMITS.GUARANTOR_MAX);
  const approvedBy = clampString(input.approvedBy || '', SCHEMA_LIMITS.APPROVED_BY_MAX);
  const proofImage =
    input.proofImage &&
    input.proofImage.length <= SCHEMA_LIMITS.PROOF_IMAGE_MAX &&
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(input.proofImage)
      ? input.proofImage
      : '';
  const referenceNo = clampString(input.referenceNo, SCHEMA_LIMITS.REFERENCE_MAX);
  const note = clampString(input.note, SCHEMA_LIMITS.NOTE_MAX);

  try {
    await setDoc(doc(db, 'firms', input.firmId, 'transactions', txId), {
      firmId: input.firmId,
      ownerId: input.ownerId,
      memberId: input.memberId,
      memberCode,
      memberName,
      type: input.type,
      amount,
      interestRate,
      dueDate,
      receiptNo,
      handledBy,
      guarantorName,
      approvedBy,
      proofImage,
      month,
      date,
      paymentMode: input.paymentMode,
      referenceNo,
      note,
      status: 'completed',
      recordedBy: input.recordedBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: txId,
      firmId: input.firmId,
      ownerId: input.ownerId,
      memberId: input.memberId,
      memberCode,
      memberName,
      type: input.type,
      amount,
      interestRate,
      dueDate,
      receiptNo,
      handledBy,
      guarantorName,
      approvedBy,
      proofImage,
      month,
      date,
      paymentMode: input.paymentMode,
      referenceNo,
      note,
      status: 'completed',
      recordedBy: input.recordedBy,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function addTransactionsBatch(inputs: AddTransactionInput[]): Promise<void> {
  if (inputs.length === 0) return;
  const firmId = inputs[0].firmId;
  const path = `firms/${firmId}/transactions`;
  try {
    const batch = writeBatch(db);
    inputs.forEach((input, idx) => {
      const amount = Math.round(Number(input.amount));
      if (!Number.isFinite(amount) || amount <= 0 || amount > SCHEMA_LIMITS.MAX_AMOUNT) return;
      const txId = createSafeId(`tx${idx + 1}`);
      const ref = doc(db, 'firms', input.firmId, 'transactions', txId);
      const month = SCHEMA_LIMITS.MONTH_PATTERN.test(input.month) ? input.month : getCurrentMonth();
      const date = SCHEMA_LIMITS.DATE_PATTERN.test(input.date) ? input.date : getTodayDate();
      const memberCode = (input.memberCode ?? '').replace(/[^a-zA-Z0-9-]/g, '').slice(0, SCHEMA_LIMITS.MEMBER_CODE_MAX);
      const receiptNo = clampString(input.receiptNo || generateReceiptNo(input.type, month), SCHEMA_LIMITS.RECEIPT_MAX);
      batch.set(ref, {
        firmId: input.firmId,
        ownerId: input.ownerId,
        memberId: input.memberId,
        memberCode,
        memberName: clampString(input.memberName, SCHEMA_LIMITS.MEMBER_NAME_MAX),
        type: input.type,
        amount,
        interestRate: input.type === 'withdrawal' ? Math.max(0, Math.min(SCHEMA_LIMITS.MAX_INTEREST_RATE, Number(input.interestRate) || 0)) : 0,
        dueDate: input.dueDate && SCHEMA_LIMITS.DATE_PATTERN.test(input.dueDate) ? input.dueDate : '',
        receiptNo,
        handledBy: clampString(input.handledBy || '', SCHEMA_LIMITS.HANDLED_BY_MAX),
        guarantorName: clampString(input.guarantorName || '', SCHEMA_LIMITS.GUARANTOR_MAX),
        month,
        date,
        paymentMode: input.paymentMode,
        referenceNo: clampString(input.referenceNo, SCHEMA_LIMITS.REFERENCE_MAX),
        note: clampString(input.note, SCHEMA_LIMITS.NOTE_MAX),
        status: 'completed',
        recordedBy: input.recordedBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function voidTransaction(firmId: string, transactionId: string, reason: string): Promise<void> {
  const path = `firms/${firmId}/transactions/${transactionId}`;
  try {
    await updateDoc(doc(db, 'firms', firmId, 'transactions', transactionId), {
      status: 'voided',
      note: clampString(reason, SCHEMA_LIMITS.NOTE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function amendTransactionNote(
  firmId: string,
  transactionId: string,
  note: string,
  referenceNo: string
): Promise<void> {
  const path = `firms/${firmId}/transactions/${transactionId}`;
  try {
    await updateDoc(doc(db, 'firms', firmId, 'transactions', transactionId), {
      note: clampString(note, SCHEMA_LIMITS.NOTE_MAX),
      referenceNo: clampString(referenceNo, SCHEMA_LIMITS.REFERENCE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function clearFirmTransactions(firmId: string, ownerId: string): Promise<number> {
  const path = `firms/${firmId}/transactions`;
  let deletedTotal = 0;
  try {
    while (true) {
      const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(400));
      const snap = await getDocs(q);
      if (snap.empty) break;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      deletedTotal += snap.size;
      if (snap.size < 400) break;
    }
    return deletedTotal;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function clearAllFirmData(
  firmId: string,
  ownerId: string
): Promise<{ deletedTx: number; deletedMembers: number }> {
  const deletedTx = await clearFirmTransactions(firmId, ownerId);
  const membersPath = `firms/${firmId}/members`;
  let deletedMembers = 0;
  try {
    while (true) {
      const q = query(collection(db, membersPath), where('ownerId', '==', ownerId), limit(400));
      const snap = await getDocs(q);
      if (snap.empty) break;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      deletedMembers += snap.size;
      if (snap.size < 400) break;
    }
    await updateDoc(doc(db, 'firms', firmId), {
      memberPhones: [],
      updatedAt: serverTimestamp(),
    });
    return { deletedTx, deletedMembers };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, membersPath);
  }
}

// Re-export Member & Transaction types nicely for consumers
export type { Member, Transaction };
