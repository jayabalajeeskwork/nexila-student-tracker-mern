
export const rolePermissions = {
  superadmin: [
    "dashboard",
    "overview",
    "students",
    "batches",
    "attendance",
    "domains",
    "programs",
    "tutors",
    "fees",
    "exports",
    "users",
    "account",
  ],

  admin: [
    "overview",
    "students",
    "batches",
    "attendance",
    "domains",
    "programs",
    "tutors",
    "fees",
    "exports",
    "account",
  ],

  tutor: [
    "overview",
    "students",
    "batches",
    "attendance",
    "domains",
    "account",
  ],

  student: [
    "overview",
    "attendance",
    "domains",
    "fees",
    "account",
  ],
};

export function canAccessPage(role, page) {
  return rolePermissions[role]?.includes(page) || false;
}
