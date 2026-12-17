-- One table: roles, now the roles of the app's own staff: none is given to new people.
ALTER TABLE "roles" DROP COLUMN "is_default";
