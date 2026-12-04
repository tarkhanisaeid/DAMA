// ماتریس دسترسی نقش‌ها — پیش‌فرض بسته (deny by default).
export const ROLES = {
  super_admin: { fa: "مدیر کل / ادمین سامانه", rank: 100 },
  content_editor: { fa: "ویرایشگر محتوا", rank: 60 },
  content_author: { fa: "نویسندهٔ محتوا", rank: 40 },
  event_manager: { fa: "مدیر رویداد", rank: 50 },
  academy_admin: { fa: "مدیر آموزش و آکادمی", rank: 50 },
  b2b_manager: { fa: "مدیر همکاری سازمانی", rank: 50 },
  crm_manager: { fa: "مدیر CRM و باشگاه مشتریان", rank: 50 },
  marketing_manager: { fa: "مدیر بازاریابی", rank: 45 },
  support_agent: { fa: "کارشناس پشتیبانی", rank: 30 },
  finance_manager: { fa: "مدیر مالی", rank: 45 },
  org_admin: { fa: "نمایندهٔ سازمان", rank: 20 },
  member: { fa: "عضو / هنرجو", rank: 10 },
};

// resource -> action -> roles
const MATRIX = {
  user: { list: ["super_admin"], create: ["super_admin"], update: ["super_admin"], delete: ["super_admin"] },
  role: { assign: ["super_admin"] },
  event: {
    read: ["super_admin", "event_manager", "academy_admin", "content_editor", "support_agent", "org_admin"],
    write: ["super_admin", "event_manager", "academy_admin"],
  },
  registration: {
    read: ["super_admin", "event_manager", "academy_admin", "finance_manager", "support_agent", "org_admin"],
    write: ["super_admin", "event_manager", "academy_admin"],
  },
  payment: { read: ["super_admin", "finance_manager"], refund: ["super_admin", "finance_manager"] },
  content: {
    read: ["super_admin", "content_editor", "content_author", "academy_admin"],
    write: ["super_admin", "content_editor", "content_author"],
    publish: ["super_admin", "content_editor"],
  },
  legal: { read: ["super_admin", "content_editor", "support_agent"], write: ["super_admin"], publish: ["super_admin"] },
  faq: {
    read: ["super_admin", "content_editor", "content_author", "support_agent", "marketing_manager"],
    write: ["super_admin", "content_editor", "support_agent"],
    publish: ["super_admin", "content_editor"],
  },
  news: {
    read: ["super_admin", "content_editor", "content_author", "marketing_manager", "event_manager", "academy_admin"],
    write: ["super_admin", "content_editor", "content_author"],
    publish: ["super_admin", "content_editor"],
  },
  crm: {
    read: ["super_admin", "crm_manager", "b2b_manager", "marketing_manager"],
    write: ["super_admin", "crm_manager", "b2b_manager"],
    export: ["super_admin", "crm_manager"],
  },
  campaign: {
    read: ["super_admin", "marketing_manager", "crm_manager"],
    write: ["super_admin", "marketing_manager"],
    send: ["super_admin", "marketing_manager"],
  },
  ticket: {
    read: ["super_admin", "support_agent", "event_manager", "finance_manager"],
    write: ["super_admin", "support_agent"],
    assign: ["super_admin", "support_agent"],
  },
  certificate: {
    read: ["super_admin", "academy_admin", "event_manager", "finance_manager"],
    issue: ["super_admin", "academy_admin"],
    revoke: ["super_admin", "academy_admin"],
  },
  automation: {
    read: ["super_admin", "marketing_manager", "crm_manager"],
    write: ["super_admin", "marketing_manager"],
    run: ["super_admin", "marketing_manager"],
  },
  loyalty: {
    read: ["super_admin", "crm_manager", "marketing_manager"],
    write: ["super_admin", "crm_manager"],
  },
  assistant: {
    read: ["super_admin", "content_editor", "content_author", "marketing_manager"],
    write: ["super_admin", "content_editor", "content_author"],
  },
  analysis: { read: ["super_admin", "marketing_manager", "crm_manager", "support_agent"] },
  chat: { read: ["super_admin", "support_agent"] },
  shop: {
    read: ["super_admin", "finance_manager", "marketing_manager", "content_editor"],
    write: ["super_admin", "marketing_manager", "content_editor"],
  },
  order: {
    read: ["super_admin", "finance_manager", "marketing_manager"],
    write: ["super_admin", "finance_manager"],
  },
  call: {
    read: ["super_admin", "event_manager", "academy_admin", "content_editor"],
    write: ["super_admin", "event_manager", "academy_admin"],
    judge: ["super_admin", "event_manager", "academy_admin"],
  },
  org: {
    read: ["super_admin", "b2b_manager", "org_admin"],
    write: ["super_admin", "b2b_manager"],
  },
  brand: {
    read: ["super_admin", "content_editor", "marketing_manager"],
    write: ["super_admin", "content_editor"],
  },
  media: {
    read: ["super_admin", "content_editor", "marketing_manager", "content_author"],
    write: ["super_admin", "content_editor", "marketing_manager"],
  },
  report: {
    read: ["super_admin", "finance_manager", "event_manager", "academy_admin", "crm_manager", "marketing_manager"],
    write: ["super_admin", "marketing_manager"],
    run: ["super_admin", "marketing_manager"],
  },
  settings: { read: ["super_admin"], write: ["super_admin"] },
  audit: { read: ["super_admin"] },
};

export const RESOURCES = Object.keys(MATRIX);

export function can(role, resource, action) {
  const acts = MATRIX[resource];
  if (!acts) return false;
  const roles = acts[action];
  return Array.isArray(roles) && roles.includes(role);
}

export function permissionsOf(role) {
  const out = {};
  for (const [resource, actions] of Object.entries(MATRIX)) {
    for (const [action, roles] of Object.entries(actions)) {
      if (roles.includes(role)) (out[resource] ||= []).push(action);
    }
  }
  return out;
}

export function isKnownRole(role) {
  return Object.prototype.hasOwnProperty.call(ROLES, role);
}

export function isSuperAdmin(user) {
  return user?.role === "super_admin";
}
