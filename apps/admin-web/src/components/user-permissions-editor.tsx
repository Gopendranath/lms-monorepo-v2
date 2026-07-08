"use client";

import { useEffect, useMemo, useState } from "react";
import { RotateCcw, Save } from "lucide-react";
import { Checkbox } from "@lms/ui/components/checkbox";
import { Badge } from "@lms/ui/components/badge";
import { Button } from "@lms/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { PERMISSION_STATEMENTS } from "@/lib/permissions";
import {
  useUserPermissions,
  useUpdateUserPermissions,
  useResetUserPermissions,
  type UserPermissionsMap,
} from "@/hooks/use-user-permissions";
import type { UserRole } from "@/hooks/use-users";

interface UserPermissionsEditorProps {
  userId: string;
  /** Whether the current viewer can manage this user's permissions. */
  canManage: boolean;
  /** Whether the target user is superadmin (always full, not editable). */
  isTargetSuperadmin: boolean;
  /** The target user's current role. */
  targetRole: UserRole;
}

function buildGrantedSet(perms: UserPermissionsMap | undefined): Set<string> {
  const set = new Set<string>();
  if (!perms) return set;
  for (const resource of Object.keys(perms)) {
    const actions = perms[resource];
    if (!actions) continue;
    for (const action of actions) {
      set.add(`${resource}:${action}`);
    }
  }
  return set;
}

export function UserPermissionsEditor({
  userId,
  canManage,
  isTargetSuperadmin,
  targetRole,
}: UserPermissionsEditorProps) {
  const { data, isLoading } = useUserPermissions(
    canManage ? userId : undefined,
  );
  const update = useUpdateUserPermissions(userId);
  const reset = useResetUserPermissions(userId);

  const [draft, setDraft] = useState<Set<string>>(new Set());
  const [initialized, setInitialized] = useState(false);

  const currentSet = useMemo(() => buildGrantedSet(data), [data]);
  const effectiveSet = initialized ? draft : currentSet;

  // Reset local draft when the data changes from the server.
  useEffect(() => {
    setDraft(new Set(currentSet));
    setInitialized(false);
  }, [currentSet]);

  const roleScopes = useMemo(() => {
    if (targetRole === "admin") return PERMISSION_STATEMENTS;
    if (targetRole === "maintainer")
      return PERMISSION_STATEMENTS.filter(
        (s) => s.resource === "bug-report" || s.resource === "video-timestamp",
      );
    return [];
  }, [targetRole]);

  if (isTargetSuperadmin) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Permissions</CardTitle>
          <CardDescription>
            Superadmin always has full access and cannot be restricted.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            All scopes and actions are granted automatically.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (!canManage) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Permissions</CardTitle>
          <CardDescription>
            Only superadmins can edit user permissions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {data
              ? `${Object.values(data).reduce(
                  (acc, actions) => acc + (actions?.length ?? 0),
                  0,
                )} permission(s) granted across ${Object.keys(data).length} scope(s).`
              : "No permissions assigned."}
          </p>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Permissions</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Loading...</p>
        </CardContent>
      </Card>
    );
  }

  if (targetRole === "user") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Permissions</CardTitle>
          <CardDescription>
            Standard users have no configurable permissions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Users with this role do not have any configurable scopes or actions.
          </p>
        </CardContent>
      </Card>
    );
  }

  function ensureInit() {
    if (!initialized) {
      setDraft(new Set(currentSet));
      setInitialized(true);
    }
  }

  function isGranted(resource: string, action: string) {
    return effectiveSet.has(`${resource}:${action}`);
  }

  function toggle(resource: string, action: string) {
    ensureInit();
    setDraft((prev) => {
      const next = new Set(prev);
      const key = `${resource}:${action}`;
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleScope(resource: string) {
    ensureInit();
    setDraft((prev) => {
      const next = new Set(prev);
      const statement = PERMISSION_STATEMENTS.find(
        (s) => s.resource === resource,
      );
      if (!statement) return prev;
      const allKeys = statement.actions.map((a) => `${resource}:${a}`);
      const allOn = allKeys.every((k) => next.has(k));
      if (allOn) {
        allKeys.forEach((k) => next.delete(k));
      } else {
        allKeys.forEach((k) => next.add(k));
      }
      return next;
    });
  }

  function isScopeAllOn(resource: string) {
    const statement = PERMISSION_STATEMENTS.find(
      (s) => s.resource === resource,
    );
    if (!statement) return false;
    return statement.actions.every((a) => effectiveSet.has(`${resource}:${a}`));
  }

  function isScopePartiallyOn(resource: string) {
    const statement = PERMISSION_STATEMENTS.find(
      (s) => s.resource === resource,
    );
    if (!statement) return false;
    const onCount = statement.actions.filter((a) =>
      effectiveSet.has(`${resource}:${a}`),
    ).length;
    return onCount > 0 && onCount < statement.actions.length;
  }

  const dirty =
    initialized &&
    (Array.from(currentSet).some((k) => !draft.has(k)) ||
      Array.from(draft).some((k) => !currentSet.has(k)));

  function buildPayload() {
    const permissions: { resource: string; action: string }[] = [];
    for (const statement of roleScopes) {
      for (const action of statement.actions) {
        if (effectiveSet.has(`${statement.resource}:${action}`)) {
          permissions.push({ resource: statement.resource, action });
        }
      }
    }
    return { permissions };
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle>Permissions</CardTitle>
          <CardDescription>
            Toggle which actions this user can perform. Superadmins always have
            full access.
          </CardDescription>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => reset.mutate()}
            disabled={reset.isPending}
          >
            <RotateCcw className="mr-2 size-4" />
            Reset to role default
          </Button>
          <Button
            onClick={() => update.mutate(buildPayload())}
            disabled={!dirty || update.isPending}
          >
            <Save className="mr-2 size-4" />
            Save
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {roleScopes.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            This user has no permissions.
          </p>
        ) : (
          <div className="space-y-3">
            {roleScopes.map((statement) => {
              const allOn = isScopeAllOn(statement.resource);
              const partial = isScopePartiallyOn(statement.resource);
              return (
                <div key={statement.resource} className="rounded-lg border p-3">
                  <div className="mb-2 flex items-center gap-3">
                    <Checkbox
                      id={`user-scope-${userId}-${statement.resource}`}
                      checked={allOn}
                      onCheckedChange={() => toggleScope(statement.resource)}
                      aria-label={`Toggle ${statement.resource} scope`}
                    />
                    <label
                      htmlFor={`user-scope-${userId}-${statement.resource}`}
                      className="cursor-pointer text-sm font-medium"
                    >
                      {statement.resource}
                    </label>
                    {partial && !allOn && (
                      <Badge variant="secondary" className="text-xs">
                        partial
                      </Badge>
                    )}
                  </div>
                  <div className="ml-7 flex flex-wrap gap-3">
                    {statement.actions.map((action) => {
                      const checked = isGranted(statement.resource, action);
                      return (
                        <label
                          key={`${userId}-${statement.resource}-${action}`}
                          className="flex cursor-pointer items-center gap-2 text-sm"
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={() =>
                              toggle(statement.resource, action)
                            }
                            aria-label={`${statement.resource}:${action}`}
                          />
                          <span className="font-mono text-xs">{action}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
