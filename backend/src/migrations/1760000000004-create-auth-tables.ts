import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthTables1760000000004 implements MigrationInterface {
  name = 'CreateAuthTables1760000000004';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE moderators (
        id BIGSERIAL CONSTRAINT pk_moderators PRIMARY KEY,
        username VARCHAR(100) NOT NULL,
        password_hash TEXT NOT NULL,
        active BOOLEAN NOT NULL DEFAULT true,
        must_change_password BOOLEAN NOT NULL DEFAULT true,
        session_version INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT uq_moderators_username UNIQUE (username),
        CONSTRAINT chk_moderators_username_nonblank CHECK (btrim(username) <> '')
      )
    `);
    await queryRunner.query(`
      CREATE TABLE auth_sessions (
        token_hash CHAR(64) CONSTRAINT pk_auth_sessions PRIMARY KEY,
        role VARCHAR(10) NOT NULL,
        moderator_id BIGINT NULL REFERENCES moderators(id) ON DELETE CASCADE,
        version INTEGER NOT NULL DEFAULT 0,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT chk_auth_sessions_role CHECK (role IN ('admin', 'moderator')),
        CONSTRAINT chk_auth_sessions_owner CHECK (
          (role = 'admin' AND moderator_id IS NULL) OR
          (role = 'moderator' AND moderator_id IS NOT NULL)
        )
      )
    `);
    await queryRunner.query('CREATE INDEX idx_auth_sessions_moderator_id ON auth_sessions (moderator_id)');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE auth_sessions');
    await queryRunner.query('DROP TABLE moderators');
  }
}
