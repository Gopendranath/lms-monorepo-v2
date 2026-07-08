"use client";

import { useState } from "react";
import { Skeleton } from "@lms/ui/components/skeleton";
import { Button } from "@lms/ui/components/button";
import { Input } from "@lms/ui/components/input";
import { Label } from "@lms/ui/components/label";
import { Switch } from "@lms/ui/components/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lms/ui/components/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { PageHeader } from "@/components/page-header";
import {
  useSettings,
  useSaveSettings,
  type SystemSettings,
} from "@/hooks/use-settings";
import type { UserRole } from "@/hooks/use-users";

interface SettingsFormProps {
  initialData: SystemSettings;
}

export function SettingsForm({ initialData }: SettingsFormProps) {
  const { data: settings, isLoading } = useSettings(initialData);
  const saveSettings = useSaveSettings();
  const [localSettings, setLocalSettings] = useState<SystemSettings | null>(
    null,
  );

  const resolved = localSettings ?? settings;

  if (isLoading) {
    return (
      <div>
        <PageHeader title="Settings" description="System configuration" />
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-28" />
              <Skeleton className="mt-1 h-4 w-44" />
            </CardHeader>
            <CardContent className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-24" />
              <Skeleton className="mt-1 h-4 w-40" />
            </CardHeader>
            <CardContent className="space-y-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-3 w-44" />
                  </div>
                  <Skeleton className="h-6 w-10 rounded-full" />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (!resolved) {
    return (
      <div>
        <PageHeader title="Settings" description="System configuration" />
        <p className="text-muted-foreground">Failed to load settings.</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Settings" description="System configuration">
        <Button
          onClick={() => saveSettings.mutate(resolved)}
          disabled={saveSettings.isPending}
        >
          {saveSettings.isPending ? "Saving..." : "Save Changes"}
        </Button>
      </PageHeader>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>General</CardTitle>
            <CardDescription>Basic platform settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="platformName">Platform Name</Label>
              <Input
                id="platformName"
                value={resolved.platformName}
                onChange={(e) =>
                  setLocalSettings({
                    ...resolved,
                    platformName: e.target.value,
                  })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="supportEmail">Support Email</Label>
              <Input
                id="supportEmail"
                type="email"
                value={resolved.supportEmail}
                onChange={(e) =>
                  setLocalSettings({
                    ...resolved,
                    supportEmail: e.target.value,
                  })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="defaultUserRole">Default User Role</Label>
              <Select
                value={resolved.defaultUserRole}
                onValueChange={(v) =>
                  setLocalSettings({
                    ...resolved,
                    defaultUserRole: v as UserRole,
                  })
                }
              >
                <SelectTrigger id="defaultUserRole">
                  <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="superadmin">Super Admin</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="maintainer">Maintainer</SelectItem>
                  <SelectItem value="user">User</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Features</CardTitle>
            <CardDescription>Toggle platform features</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Registration</p>
                <p className="text-sm text-muted-foreground">
                  Allow new user registration
                </p>
              </div>
              <Switch
                checked={resolved.registrationEnabled}
                onCheckedChange={(checked) =>
                  setLocalSettings({
                    ...resolved,
                    registrationEnabled: checked,
                  })
                }
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Email Verification</p>
                <p className="text-sm text-muted-foreground">
                  Require email verification for new users
                </p>
              </div>
              <Switch
                checked={resolved.emailVerificationRequired}
                onCheckedChange={(checked) =>
                  setLocalSettings({
                    ...resolved,
                    emailVerificationRequired: checked,
                  })
                }
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Analytics</p>
                <p className="text-sm text-muted-foreground">
                  Collect platform analytics
                </p>
              </div>
              <Switch
                checked={resolved.analyticsEnabled}
                onCheckedChange={(checked) =>
                  setLocalSettings({ ...resolved, analyticsEnabled: checked })
                }
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Maintenance Mode</p>
                <p className="text-sm text-muted-foreground">
                  Disable platform access for users
                </p>
              </div>
              <Switch
                checked={resolved.maintenanceMode}
                onCheckedChange={(checked) =>
                  setLocalSettings({ ...resolved, maintenanceMode: checked })
                }
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
