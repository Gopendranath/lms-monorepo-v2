import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements, adminAc } from "better-auth/plugins/admin/access";

export const statement = {
  ...defaultStatements,
  maintainer: ["assign", "revoke"],
  course: ["create", "read", "update", "delete", "publish", "archive"],
  content: ["create", "read", "update", "delete", "publish"],
  enrollment: ["create", "read", "update", "delete", "approve"],
  system: ["read", "update"],
  "audit-log": ["read", "export"],
  "bug-report": ["create", "read"],
  "video-timestamp": ["edit"],
  admin: ["create", "list", "update", "delete"],
} as const;

export const ac = createAccessControl(statement);

export const superadminRole = ac.newRole({
  user: [
    "create",
    "list",
    "get",
    "update",
    "delete",
    "set-role",
    "ban",
    "impersonate",
    "set-password",
    "set-email",
  ],
  session: ["list", "revoke", "delete"],
  admin: ["create", "list", "update", "delete"],
  maintainer: ["assign", "revoke"],
  course: ["create", "read", "update", "delete", "publish", "archive"],
  content: ["create", "read", "update", "delete", "publish"],
  enrollment: ["create", "read", "update", "delete", "approve"],
  system: ["read", "update"],
  "audit-log": ["read", "export"],
  "bug-report": ["create", "read"],
  "video-timestamp": ["edit"],
});

export const adminRole = ac.newRole({
  ...adminAc.statements,
  user: [],
  session: [],
});

export const maintainerRole = ac.newRole({
  "bug-report": ["create"],
  "video-timestamp": ["edit"],
});

export const userRole = ac.newRole({
  user: [],
});

export const roles = {
  superadmin: superadminRole,
  admin: adminRole,
  maintainer: maintainerRole,
  user: userRole,
};
