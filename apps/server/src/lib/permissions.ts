import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements, adminAc } from "better-auth/plugins/admin/access";
import { PERMISSION_STATEMENTS } from "@lms/types";

export const statement = {
  ...defaultStatements,
  ...PERMISSION_STATEMENTS,
} as const;

export const ac = createAccessControl(statement);

export const superadminRole = ac.newRole({
  user: PERMISSION_STATEMENTS.user,
  session: PERMISSION_STATEMENTS.session,
  admin: PERMISSION_STATEMENTS.admin,
  maintainer: PERMISSION_STATEMENTS.maintainer,
  course: PERMISSION_STATEMENTS.course,
  content: PERMISSION_STATEMENTS.content,
  enrollment: PERMISSION_STATEMENTS.enrollment,
  system: PERMISSION_STATEMENTS.system,
  "audit-log": PERMISSION_STATEMENTS["audit-log"],
  "bug-report": PERMISSION_STATEMENTS["bug-report"],
  "video-timestamp": PERMISSION_STATEMENTS["video-timestamp"],
  analytics: PERMISSION_STATEMENTS.analytics,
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
