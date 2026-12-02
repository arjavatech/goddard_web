import { authedFetch, z } from './common';

export type RequestStatus = 'Pending' | 'In Progress' | 'Completed';
export type RequestScope = 'classroom' | 'teacher' | 'school';

export type Request = {
  id: string;
  schoolId: string;
  requesterId: string;
  requesterName: string;
  requesterRole: 'employee' | 'admin' | 'superadmin' | 'owner' | 'parent';
  item: string;
  quantity: number;
  productLink?: string;
  productImage?: string;
  notes?: string;
  scope: RequestScope;
  classroomId?: string;
  classroomName?: string;
  teacherId?: string;
  teacherName?: string;
  category?: string;
  location?: string;
  status: RequestStatus;
  expectedCompletionDate?: string;
  source?: 'request' | 'manual';
  createdAt: string;
  amountSpent?: number;
  paymentMethod?: string;
  purchaseDate?: string;
  paymentNotes?: string;
  billImageUrls?: string[];
  paidByUserId?: string;
  paidByName?: string;
};

export type PaymentDetails = {
  amountSpent: number;
  paymentMethod: string;
  purchaseDate: string;
  paymentNotes?: string;
};

export type ExpenseRecord = {
  id: string;
  requestId: string;
  schoolId: string;
  item: string;
  requesterName: string;
  requesterRole: Request['requesterRole'];
  scope: RequestScope;
  category?: string;
  quantity: number;
  location?: string;
  classroomName?: string;
  teacherName?: string;
  productLink?: string;
  notes?: string;
  amountSpent: number;
  paymentMethod: string;
  purchaseDate: string;
  paymentNotes?: string;
  billImageUrls?: string[];
  recordedAt: string;
  paidByName?: string;
  paidByUserId?: string;
};

export type ExpenseSummary = {
  totalSpent: number;
  totalRequests: number;
  completedCount: number;
  byClassroom: { name: string; amount: number }[];
  byTeacher: { name: string; amount: number }[];
  byScope: { name: string; amount: number }[];
  byCategory: { name: string; amount: number }[];
  requestWise: {
    requestId: string;
    item: string;
    requesterName: string;
    requesterRole: Request['requesterRole'];
    amount: number;
    purchaseDate: string;
    paymentMethod: string;
  }[];
};

export type RequestExpenseData = { expenses: ExpenseRecord[]; summary: ExpenseSummary };

// ─── Mapping helpers (backend returns snake_case) ─────────────────────────────

function mapRequest(r: any): Request {
  return {
    id: r.id,
    schoolId: r.school_id,
    requesterId: r.requester_id ?? '',
    requesterName: r.requester_name,
    requesterRole: r.requester_role as Request['requesterRole'],
    item: r.item,
    quantity: r.quantity ?? 1,
    productLink: r.product_link ?? undefined,
    productImage: r.product_image ?? undefined,
    notes: r.notes ?? undefined,
    scope: r.scope as RequestScope,
    classroomId: r.classroom_id ?? undefined,
    classroomName: r.classroom_name ?? undefined,
    teacherId: r.teacher_id ?? undefined,
    teacherName: r.teacher_name ?? undefined,
    category: r.category ?? undefined,
    location: r.location ?? undefined,
    status: r.status as RequestStatus,
    expectedCompletionDate: r.expected_completion_date ?? undefined,
    source: r.source ?? 'request',
    createdAt: r.created_at ?? new Date().toISOString(),
    amountSpent: r.amount_spent ?? undefined,
    paymentMethod: r.payment_method ?? undefined,
    purchaseDate: r.purchase_date ?? undefined,
    paymentNotes: r.payment_notes ?? undefined,
    billImageUrls: Array.isArray(r.bill_images) && r.bill_images.length > 0
      ? r.bill_images
      : (r.bill_image ? [r.bill_image] : []),
    paidByUserId: r.paid_by_user_id ?? undefined,
    paidByName: r.paid_by_name ?? undefined,
  };
}

function mapExpenseRecord(r: any): ExpenseRecord {
  return {
    id: r.id,
    requestId: r.id,
    schoolId: r.school_id,
    item: r.item,
    requesterName: r.requester_name,
    requesterRole: r.requester_role as Request['requesterRole'],
    scope: (r.scope ?? 'school') as RequestScope,
    category: r.category ?? undefined,
    quantity: r.quantity ?? 1,
    location: r.location ?? undefined,
    classroomName: r.classroom_name ?? undefined,
    teacherName: r.teacher_name ?? undefined,
    productLink: r.product_link ?? undefined,
    notes: r.notes ?? undefined,
    amountSpent: r.amount_spent ?? 0,
    paymentMethod: r.payment_method ?? '',
    purchaseDate: r.purchase_date ?? r.created_at?.slice(0, 10) ?? '',
    paymentNotes: r.payment_notes ?? undefined,
    billImageUrls: Array.isArray(r.bill_images) && r.bill_images.length > 0
      ? r.bill_images
      : (r.bill_image ? [r.bill_image] : []),
    recordedAt: r.created_at ?? new Date().toISOString(),
    paidByName: r.paid_by_name ?? undefined,
  };
}

function mapSummary(s: any, expenseRows: any[]): ExpenseSummary {
  const byScope: { name: string; amount: number }[] = [];
  if (s?.by_scope) {
    if (s.by_scope.classroom > 0) byScope.push({ name: 'Classrooms', amount: s.by_scope.classroom });
    if (s.by_scope.teacher > 0)   byScope.push({ name: 'Teachers',   amount: s.by_scope.teacher });
    if (s.by_scope.school > 0)    byScope.push({ name: 'Entire School', amount: s.by_scope.school });
  }

  return {
    totalSpent: s?.total_spent ?? 0,
    totalRequests: expenseRows.length,
    completedCount: expenseRows.length,
    byClassroom: (s?.by_classroom ?? []).map((x: any) => ({ name: x.name, amount: x.total })),
    byTeacher:   (s?.by_teacher   ?? []).map((x: any) => ({ name: x.name, amount: x.total })),
    byScope,
    byCategory:  (s?.by_category  ?? []).map((x: any) => ({ name: x.name, amount: x.total })),
    requestWise: expenseRows
      .filter((r: any) => r.amount_spent != null)
      .map((r: any) => ({
        requestId:     r.id,
        item:          r.item,
        requesterName: r.requester_name,
        requesterRole: r.requester_role as Request['requesterRole'],
        amount:        r.amount_spent ?? 0,
        purchaseDate:  r.purchase_date ?? '',
        paymentMethod: r.payment_method ?? '',
      })),
  };
}

async function compressImage(file: File): Promise<{ base64: string; contentType: string }> {
  if (file.type === 'application/pdf') {
    const base64 = await new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => res((r.result as string).split(',')[1]);
      r.onerror = rej;
      r.readAsDataURL(file);
    });
    return { base64, contentType: file.type };
  }

  const MAX_DIM = 1920;
  const QUALITY = 0.75;

  const bitmap = await createImageBitmap(file);
  let { width, height } = bitmap;

  if (width > MAX_DIM || height > MAX_DIM) {
    const scale = Math.min(MAX_DIM / width, MAX_DIM / height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const base64 = canvas.toDataURL('image/jpeg', QUALITY).split(',')[1];
  return { base64, contentType: 'image/jpeg' };
}

async function toBillPayload(file: File) {
  const { base64, contentType } = await compressImage(file);
  return { base64, name: file.name, content_type: contentType };
}

// ─── Service ─────────────────────────────────────────────────────────────────

export const RequestService = {
  /** GET /requests */
  async fetchRequests(schoolId?: string, userRole?: string, userId?: string): Promise<Request[]> {
    const params = new URLSearchParams();
    if (schoolId)  params.set('schoolId', schoolId);
    if (userId)    params.set('userId', userId);
    if (userRole)  params.set('requesterRole', userRole);
    params.set('limit', '100');

    const data = await authedFetch(
      { method: 'GET', url: `/requests?${params.toString()}` },
      z.any()
    );
    const rows: any[] = data?.data ?? [];
    return rows.map(mapRequest);
  },

  /** POST /requests — image (if any) sent as base64; backend uploads to S3 */
  async createRequest(
    req: Omit<Request, 'id' | 'status' | 'createdAt'>,
    imageFile?: File,
  ): Promise<Request> {
    let imageBase64: string | undefined;
    let imageName: string | undefined;
    let imageContentType: string | undefined;

    if (imageFile) {
      imageBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result as string;
          resolve(result.split(',')[1]); // strip "data:image/...;base64," prefix
        };
        reader.onerror = reject;
        reader.readAsDataURL(imageFile);
      });
      imageName = imageFile.name;
      imageContentType = imageFile.type;
    }

    const data = await authedFetch(
      {
        method: 'POST',
        url: '/requests',
        body: {
          schoolId:         req.schoolId,
          requesterId:      req.requesterId,
          requesterName:    req.requesterName,
          requesterRole:    req.requesterRole,
          item:             req.item,
          quantity:         Number(req.quantity),
          category:         req.category,
          location:         req.location,
          scope:            req.scope,
          classroomId:      req.classroomId,
          classroomName:    req.classroomName,
          teacherId:        req.teacherId,
          teacherName:      req.teacherName,
          productLink:      req.productLink,
          notes:            req.notes,
          imageBase64,
          imageName,
          imageContentType,
        },
      },
      z.any()
    );
    return mapRequest(data);
  },

  /** PATCH /requests/:id/status */
  async updateRequestStatus(requestId: string, status: RequestStatus, expectedCompletionDate?: string): Promise<Request> {
    const data = await authedFetch(
      { method: 'PATCH', url: `/requests/${requestId}/status`, body: { status, expectedCompletionDate } },
      z.any()
    );
    return mapRequest(data);
  },

  /** Admin validation — moves employee request to In Progress */
  async validateRequest(requestId: string, _schoolId?: string, expectedCompletionDate?: string): Promise<Request> {
    const data = await authedFetch(
      { method: 'PATCH', url: `/requests/${requestId}/status`, body: { status: 'In Progress', expectedCompletionDate } },
      z.any()
    );
    return mapRequest(data);
  },

  async updateExpectedCompletionDate(requestId: string, expectedCompletionDate: string): Promise<Request> {
    const data = await authedFetch(
      { method: 'PATCH', url: `/requests/${requestId}/expected-completion-date`, body: { expectedCompletionDate } },
      z.any(),
    );
    return mapRequest(data);
  },

  async updateRequest(requestId: string, request: Partial<Pick<Request,
    'item' | 'quantity' | 'category' | 'location' | 'scope' | 'classroomId' | 'classroomName' |
    'teacherId' | 'teacherName' | 'productLink' | 'productImage' | 'notes'>> & {
    deleteProductImage?: boolean;
    billImageUrls?: string[];
  }, imageFile?: File): Promise<Request> {
    let imageBase64: string | undefined;
    if (imageFile) {
      imageBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(imageFile);
      });
    }
    const data = await authedFetch(
      {
        method: 'PATCH', url: `/requests/${requestId}`,
        body: {
          item: request.item, quantity: request.quantity != null ? Number(request.quantity) : undefined, category: request.category, location: request.location,
          scope: request.scope, classroomId: request.classroomId, classroomName: request.classroomName,
          teacherId: request.teacherId, teacherName: request.teacherName, productLink: request.productLink,
          productImage: request.productImage, notes: request.notes,
          imageBase64,
          imageName: imageFile?.name,
          imageContentType: imageFile?.type,
          deleteProductImage: request.deleteProductImage,
          billImageUrls: request.billImageUrls,
        },
      },
      z.any(),
    );
    return mapRequest(data);
  },

  /** POST /requests/:id/pay — mark as Completed and record payment */
  async processPayment(requestId: string, paymentDetails: PaymentDetails, billFiles?: File[]): Promise<Request> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: `/requests/${requestId}/pay`,
        body: {
          amountSpent:   paymentDetails.amountSpent,
          paymentMethod: paymentDetails.paymentMethod,
          purchaseDate:  paymentDetails.purchaseDate,
          paymentNotes:  paymentDetails.paymentNotes,
          billImages:    await Promise.all((billFiles ?? []).map(toBillPayload)),
        },
      },
      z.any()
    );
    return mapRequest(data);
  },

  /** POST /expenses — manual expense entry with full fields */
  async recordExpense(details: Omit<ExpenseRecord, 'id' | 'recordedAt'>, billFiles?: File[]): Promise<ExpenseRecord> {
    const data = await authedFetch(
      {
        method: 'POST',
        url: '/expenses',
        body: {
          schoolId:      details.schoolId,
          requesterName: details.requesterName,
          requesterRole: details.requesterRole,
          item:          details.item,
          quantity:      Number(details.quantity),
          category:      details.category,
          scope:         details.scope,
          location:      details.location,
          classroomName: details.classroomName,
          teacherName:   details.teacherName,
          productLink:   details.productLink,
          notes:         details.notes,
          amountSpent:   details.amountSpent,
          paymentMethod: details.paymentMethod,
          purchaseDate:  details.purchaseDate,
          paymentNotes:  details.paymentNotes,
          billImages:    await Promise.all((billFiles ?? []).map(toBillPayload)),
          paid_by_user_id: details.paidByUserId,
          paid_by_name:    details.paidByName,
        },
      },
      z.any()
    );
    return mapExpenseRecord(data);
  },

  /** GET /expenses?include=summary — expense list + analytics in one call */
  async fetchExpenseData(schoolId?: string): Promise<RequestExpenseData> {
    const params = new URLSearchParams({ include: 'summary', limit: '100' });
    if (schoolId) params.set('schoolId', schoolId);

    const data = await authedFetch(
      { method: 'GET', url: `/expenses?${params.toString()}` },
      z.any()
    );

    const rows: any[] = data?.data ?? [];
    return {
      expenses: rows.map(mapExpenseRecord),
      summary:  mapSummary(data?.summary, rows),
    };
  },

  /** Legacy alias for processPayment */
  async verifyRequest(requestId: string, paymentDetails: PaymentDetails, billFiles?: File[]): Promise<Request> {
    return RequestService.processPayment(requestId, paymentDetails, billFiles);
  },

  /** DELETE /requests/:id */
  async deleteRequest(requestId: string): Promise<void> {
    await authedFetch(
      { method: 'DELETE', url: `/requests/${requestId}` },
      z.any()
    );
  },

  /** PATCH /expenses/:id */
  async updateExpense(expenseId: string, expense: {
    item?: string;
    quantity?: number;
    category?: string | null;
    scope?: string;
    classroomName?: string | null;
    teacherName?: string | null;
    location?: string | null;
    productLink?: string | null;
    notes?: string | null;
    amountSpent?: number;
    paymentMethod?: string;
    purchaseDate?: string;
    paymentNotes?: string | null;
    billImageUrls?: string[];
  }, billFiles?: File[]): Promise<ExpenseRecord> {
    const billImages = await Promise.all((billFiles ?? []).map(toBillPayload));
    const data = await authedFetch(
      {
        method: 'PATCH',
        url: `/expenses/${expenseId}`,
        body: {
          item: expense.item,
          quantity: expense.quantity != null ? Number(expense.quantity) : undefined,
          category: expense.category,
          scope: expense.scope,
          classroomName: expense.classroomName,
          teacherName: expense.teacherName,
          location: expense.location,
          productLink: expense.productLink,
          notes: expense.notes,
          amountSpent: expense.amountSpent,
          paymentMethod: expense.paymentMethod,
          purchaseDate: expense.purchaseDate,
          paymentNotes: expense.paymentNotes,
          billImageUrls: expense.billImageUrls,
          billImages: billImages.length > 0 ? billImages : undefined,
        },
      },
      z.any(),
    );
    return mapExpenseRecord(data);
  },

  /** DELETE /expenses/:id */
  async deleteExpense(expenseId: string): Promise<void> {
    await authedFetch(
      { method: 'DELETE', url: `/expenses/${expenseId}` },
      z.any()
    );
  },
};
