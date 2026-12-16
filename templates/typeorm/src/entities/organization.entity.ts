import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

/**
 * @rawasi/nest-organizations: an organization, each with its own roles and members. `user_id` is
 * the project's users table: add the relation to it in a project.
 */
@Entity('organizations')
export class OrganizationEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'text' }) name: string;
  /** False while the people who run the app have suspended it. */
  @Column({ type: 'boolean', name: 'is_active', default: true }) isActive: boolean;
  @Column({ type: 'timestamptz', name: 'created_at', default: () => 'now()' }) createdAt: Date;
  @OneToMany(() => MembershipEntity, (m) => m.organization) members: MembershipEntity[];
}

/**
 * A role inside one organization: organization keys only. The owners' role (`is_owner`) holds
 * every one of them whatever is stored; `is_default` is what an invitation gives.
 */
@Entity('organization_roles')
@Unique('organization_roles_name_key', ['organizationId', 'name'])
export class OrganizationRoleEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid', name: 'organization_id' }) organizationId: string;
  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'organization_id',
    foreignKeyConstraintName: 'organization_roles_organization_fk',
  })
  organization: OrganizationEntity;
  @Column({ type: 'text' }) name: string;
  @Column({ type: 'text', array: true, default: () => "'{}'" }) permissions: string[];
  @Column({ type: 'boolean', name: 'is_owner', default: false }) isOwner: boolean;
  @Column({ type: 'boolean', name: 'is_default', default: false }) isDefault: boolean;
  @Column({ type: 'timestamptz', name: 'created_at', default: () => 'now()' }) createdAt: Date;
}

/** A person in an organization, with one role there. */
@Entity('memberships')
@Unique('memberships_member_key', ['organizationId', 'userId'])
@Index('memberships_user_idx', ['userId'])
@Index('memberships_role_idx', ['roleId'])
export class MembershipEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid', name: 'organization_id' }) organizationId: string;
  @ManyToOne(() => OrganizationEntity, (o) => o.members, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id', foreignKeyConstraintName: 'memberships_organization_fk' })
  organization: OrganizationEntity;
  @Column({ type: 'uuid', name: 'user_id' }) userId: string;
  @Column({ type: 'uuid', name: 'role_id' }) roleId: string;
  @ManyToOne(() => OrganizationRoleEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'role_id', foreignKeyConstraintName: 'memberships_role_fk' })
  role: OrganizationRoleEntity;
  @Column({ type: 'timestamptz', name: 'created_at', default: () => 'now()' }) createdAt: Date;
}
