import { authedFetch, z } from './common';

export type SchoolRequestSettingOption = { id: string; label: string };

export type SchoolFeatures = {
  parentManagementEnabled: boolean;
  employeeManagementEnabled: boolean;
  expenseManagementEnabled: boolean;
  taptimeEnabled: boolean;
  conferenceEnabled: boolean;
  surveyEnabled: boolean;
  driveEnabled: boolean;
  offerLetterEnabled: boolean;
  vendorManagementEnabled: boolean;
  taskManagementEnabled: boolean;
  calendarEnabled: boolean;
};

export type SchoolData = {
  id?: string;
  name?: string;
  subdomain?: string;
  timezone?: string;
  settings?: {
    contact_no?: string;
    mail?: string;
    address?: string;
    timezone?: string;
    enrollment_capacity?: number;
    age_groups?: string[];
  };
  requestCategories?: SchoolRequestSettingOption[];
  location?: SchoolRequestSettingOption[];
  offerLetterFilloutFormId?: string;
  vendorOfferLetterFilloutFormId?: string;
  features: SchoolFeatures;
};

export type UserContext = {
  role: string;
  schoolId: string | null;
  parentId: string | null;
  email?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  address?: string;
  taptimeEmployeeId?: string | null;
  taptimePin?: string | null;
  schoolData?: SchoolData | null;
  adminPermissions?: string[];
  offerStatus?: string | null;
  employeeId?: string | null;
  vendorId?: string | null;
  profilePicUrl?: string | null;
};

const schoolSettingsSchema = z.object({
  contact_no: z.string().optional(),
  mail: z.string().optional(),
  address: z.string().optional(),
  timezone: z.string().optional(),
  enrollment_capacity: z.number().optional(),
  age_groups: z.array(z.string()).optional(),
}).passthrough();

const schoolDataSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  subdomain: z.string().optional(),
  timezone: z.string().optional(),
  settings: schoolSettingsSchema.optional(),
  request_categories: z.array(z.object({ id: z.string(), label: z.string() })).nullable().optional(),
  location: z.array(z.object({ id: z.string(), label: z.string() })).nullable().optional(),
  parent_management_enabled: z.boolean().optional(),
  employee_management_enabled: z.boolean().optional(),
  expense_management_enabled: z.boolean().optional(),
  taptime_enabled: z.boolean().optional(),
  conference_enabled: z.boolean().optional(),
  survey_enabled: z.boolean().optional(),
  drive_enabled: z.boolean().optional(),
  offer_letter_enabled: z.boolean().optional(),
  offer_letter_fillout_form_id: z.string().nullable().optional(),
  vendor_management_enabled: z.boolean().optional(),
  vendor_offer_letter_fillout_form_id: z.string().nullable().optional(),
  task_management_enabled: z.boolean().optional(),
}).passthrough();

const userContextSchema = z.object({
  role: z.string(),
  id: z.string().optional(),
  school_id: z.string().nullable().optional(),
  schoolId: z.string().nullable().optional(),
  parent_id: z.string().nullable().optional(),
  parentId: z.string().nullable().optional(),
  user_id: z.string().optional(),
  userId: z.string().optional(),
  email: z.string().optional(),
  first_name: z.string().optional(),
  firstName: z.string().optional(),
  last_name: z.string().optional(),
  lastName: z.string().optional(),
  phone: z.string().optional(),
  phone_number: z.string().optional(),
  address: z.string().optional(),
  taptime_employee_id: z.string().nullable().optional(),
  taptimeEmployeeId: z.string().nullable().optional(),
  taptime_pin: z.string().nullable().optional(),
  taptimePin: z.string().nullable().optional(),
  school_data: schoolDataSchema.nullable().optional(),
  admin_permissions: z.array(z.string()).nullable().optional(),
  offer_status: z.string().nullable().optional(),
  employee_id: z.string().nullable().optional(),
  vendor_id: z.string().nullable().optional(),
  profile_pic_url: z.string().nullable().optional(),
}).passthrough();

let inFlightUserContextRequest: Promise<UserContext> | null = null;

export async function fetchUserContext(): Promise<UserContext> {
  if (inFlightUserContextRequest) return inFlightUserContextRequest;

  const request = (async () => {
    const data = await authedFetch({
      method: 'GET',
      url: '/users/me',
      // Profile data is session-specific; never reuse an HTTP cache entry from
      // a previous login.
      cache: 'no-store'
    }, userContextSchema);

    localStorage.setItem('schoolId', data.school_id || data.schoolId || '');

    const result: UserContext = {
      role: data.role,
      schoolId: data.school_id || data.schoolId || null,
      parentId: data.parent_id || data.parentId || null,
      email: data.email,
      firstName: data.first_name || data.firstName,
      lastName: data.last_name || data.lastName,
      phone: data.phone || data.phone_number,
      address: data.address,
      taptimeEmployeeId: data.taptime_employee_id ?? data.taptimeEmployeeId ?? null,
      taptimePin: data.taptime_pin ?? data.taptimePin ?? null,
      schoolData: data.school_data ? ({
        ...data.school_data,
        requestCategories: data.school_data.request_categories ?? [],
        location: data.school_data.location ?? [],
        features: {
          parentManagementEnabled: data.school_data.parent_management_enabled ?? false,
          employeeManagementEnabled: data.school_data.employee_management_enabled ?? false,
          expenseManagementEnabled: data.school_data.expense_management_enabled ?? false,
          taptimeEnabled: data.school_data.taptime_enabled ?? false,
          conferenceEnabled: data.school_data.conference_enabled ?? false,
          surveyEnabled: data.school_data.survey_enabled ?? false,
          driveEnabled: data.school_data.drive_enabled ?? false,
          offerLetterEnabled: data.school_data.offer_letter_enabled ?? false,
          vendorManagementEnabled: data.school_data.vendor_management_enabled ?? false,
          taskManagementEnabled: data.school_data.task_management_enabled ?? false,
          calendarEnabled: (data.school_data as Record<string, unknown>).calendar_enabled as boolean ?? false,
        },
        offerLetterFilloutFormId: data.school_data.offer_letter_fillout_form_id ?? undefined,
        vendorOfferLetterFilloutFormId: data.school_data.vendor_offer_letter_fillout_form_id ?? undefined,
      } as SchoolData) : null,
      adminPermissions: data.admin_permissions ?? [],
      offerStatus: data.offer_status ?? null,
      employeeId: data.employee_id ?? null,
      vendorId: data.vendor_id ?? null,
      profilePicUrl: data.profile_pic_url ?? null,
    };

    if (!result.parentId && data.id) {
      result.parentId = data.id;
    }

    return result;
  })();

  inFlightUserContextRequest = request;
  try {
    return await request;
  } finally {
    if (inFlightUserContextRequest === request) {
      inFlightUserContextRequest = null;
    }
  }
}

export async function mirrorOwnTapTimePin(pin: string): Promise<void> {
  await authedFetch({
    method: 'PATCH',
    url: '/taptime/me/pin',
    // httpFetch serializes request bodies. Passing a JSON string here would
    // serialize it a second time and make Axum receive a string, not an object.
    body: { pin },
  }, z.object({ status: z.literal('updated') }));
}
