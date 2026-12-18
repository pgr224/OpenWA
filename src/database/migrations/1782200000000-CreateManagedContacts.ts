import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateManagedContacts1782200000000 implements MigrationInterface {
  name = 'CreateManagedContacts1782200000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "managed_contacts" ("id" varchar PRIMARY KEY NOT NULL, "sessionId" varchar NOT NULL, "phone" varchar NOT NULL, "name" varchar NOT NULL DEFAULT '', "tags" text NOT NULL DEFAULT '[]', "groups" text NOT NULL DEFAULT '[]')`);
    await queryRunner.query('CREATE UNIQUE INDEX IF NOT EXISTS "IDX_managed_contacts_session_phone" ON "managed_contacts" ("sessionId", "phone")');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "managed_contacts"');
  }
}
