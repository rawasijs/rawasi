-- One table: invitations, now to an organization with one of its roles. Pending invitations
-- from before named no organization: they are dropped (send them again).
DELETE FROM "invitations";

ALTER TABLE "invitations" DROP CONSTRAINT "invitations_role_id_fkey";
DROP INDEX "invitations_email_key";
ALTER TABLE "invitations" ADD COLUMN "organization_id" UUID NOT NULL;

CREATE UNIQUE INDEX "invitations_organization_id_email_key" ON "invitations"("organization_id", "email");

ALTER TABLE "invitations" ADD CONSTRAINT "invitations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "organization_roles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
