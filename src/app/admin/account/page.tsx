import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Plus, ShieldCheck, User as UserIcon } from "lucide-react";
import { getStaff } from "@/auth";
import { prisma } from "@/lib/db";
import { emailConfigured } from "@/lib/email";
import { createTeamMember, deleteTeamMember, setTeamRole } from "@/actions/account";
import { ChangePasswordForm, SetPasswordButton } from "@/components/admin/account-forms";
import { ActionSelect, AdminForm, DeleteButton, SubmitButton } from "@/components/admin/controls";
import { NotificationToggle } from "@/components/admin/live-alerts";
import { PageHeader, Panel } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const me = await getStaff();
  if (!me) redirect("/login");
  const owner = me.role === "ADMIN";
  const team = owner ? await prisma.user.findMany({ orderBy: [{ role: "asc" }, { createdAt: "asc" }] }) : [];

  return (
    <>
      <PageHeader title="Account" description={`Signed in as ${me.email} · ${owner ? "Owner" : "Staff"}`} />

      <div className="space-y-6">
        <Panel title="Alerts on this device" description="Get a sound and a pop-up when a new order or booking arrives while the admin is open in this browser.">
          <NotificationToggle />
        </Panel>

        <Panel title="Change your password" description="You'll be signed out on every device and asked to sign in again.">
          <ChangePasswordForm />
        </Panel>

        {owner && (
          <Panel
            title="Team"
            description="Staff can manage orders, bookings, the menu, services and content. Only owners can open Settings, Reports and this team list."
          >
            <ul className="space-y-3">
              {team.map((user) => {
                const self = user.id === me.id;
                return (
                  <li key={user.id} className="rounded-lg border border-charcoal/10 bg-white/60 p-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-cream-deep text-terracotta">
                        {user.role === "ADMIN" ? <ShieldCheck className="h-4 w-4" /> : <UserIcon className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {user.name ?? user.email} {self && <Badge variant="soft" className="ml-1">You</Badge>}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                      </div>
                      <ActionSelect
                        key={user.role}
                        label={`Role for ${user.email}`}
                        value={user.role}
                        action={setTeamRole.bind(null, user.id)}
                        options={[
                          { value: "ADMIN", label: "Owner" },
                          { value: "STAFF", label: "Staff" },
                        ]}
                      />
                      {!self && (
                        <DeleteButton
                          iconOnly
                          label={`Remove ${user.email}`}
                          confirm={`Remove ${user.name ?? user.email} from the team? They will be signed out immediately.`}
                          action={deleteTeamMember.bind(null, user.id)}
                        />
                      )}
                    </div>
                    {!self && (
                      <div className="mt-3 flex flex-wrap gap-2 border-t border-charcoal/10 pt-3">
                        <SetPasswordButton userId={user.id} name={user.name ?? user.email} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            <AdminForm action={createTeamMember} success="Team member added" resetOnSuccess className="mt-5 space-y-4 rounded-lg border border-dashed border-charcoal/20 p-4">
              <p className="text-sm font-semibold">Add a team member</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name" htmlFor="tm-name">
                  <Input id="tm-name" name="name" required minLength={2} maxLength={60} autoComplete="off" />
                </Field>
                <Field label="Email (their login)" htmlFor="tm-email">
                  <Input id="tm-email" name="email" type="email" required maxLength={120} autoComplete="off" />
                </Field>
                <Field label="Role" htmlFor="tm-role">
                  <Select id="tm-role" name="role" defaultValue="STAFF">
                    <option value="STAFF">Staff — day-to-day orders and menu</option>
                    <option value="ADMIN">Owner — full access</option>
                  </Select>
                </Field>
                <Field label="Starting password (10+ characters)" htmlFor="tm-password" hint="Share it with them privately; they can change it after signing in.">
                  <Input id="tm-password" name="password" type="text" required minLength={10} autoComplete="off" />
                </Field>
              </div>
              <SubmitButton><Plus /> Add team member</SubmitButton>
            </AdminForm>

            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              {emailConfigured()
                ? "Anyone on the team can also use “Forgot your password?” on the sign-in page to get a reset link by email."
                : "“Forgot your password?” emails are not active yet — add the SMTP settings to the site's environment variables to switch them on. Until then, an owner resets passwords here."}
            </p>
          </Panel>
        )}
      </div>
    </>
  );
}
