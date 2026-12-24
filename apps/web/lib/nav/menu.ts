import type { LucideIcon } from 'lucide-react';

import type { AuthTenant, AuthUser } from '@/lib/auth/types';
import { ICONS } from './icons';
import { schoolMenu } from './school-menu';

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
}

export interface NavSection {
  id: string;
  label: string;
  items: NavItem[];
}

/**
 * V7 — Resolve the sidebar navigation for a given (user, tenant) pair.
 * - SUPER_ADMIN -> platform console (cross-tenant)
 * - SCHOOL_ADMIN / TEACHER / PARENT / STAFF -> adapted to tenant.type
 */
export function getNavForUser(user: AuthUser, tenant: AuthTenant | null): NavSection[] {
  if (user.role === 'SUPER_ADMIN') return platformNav();
  if (user.role === 'COMMERCIAL') return commercialNav();
  return tenant ? schoolMenu(user.role, tenant.type) : [];
}

/**
 * GTM — COMMERCIAL is a platform sub-admin: it only sees the commercial
 * back-office (sign contracts + create organizations). No access to any
 * tenant data nor to the Klasso platform console.
 */
function commercialNav(): NavSection[] {
  return [
    { id: 'commercial', label: 'Commercial', items: [
      { id: 'organizations', label: 'Mes organisations',     href: '/commercial',     icon: ICONS.tenants },
      { id: 'newOrg',        label: 'Nouvelle organisation', href: '/commercial/new', icon: ICONS.enrollments },
    ]},
    { id: 'compte', label: 'Compte', items: [
      { id: 'profile', label: 'Profil', href: '/profile', icon: ICONS.branding },
    ]},
  ];
}

function platformNav(): NavSection[] {
  return [
    { id: 'plateforme', label: 'Plateforme', items: [
      { id: 'dashboard',     label: 'Tableau de bord',  href: '/admin',               icon: ICONS.dashboard },
      { id: 'tenants',       label: 'Écoles',           href: '/admin/tenants',       icon: ICONS.tenants },
      { id: 'demoRequests',  label: 'Demandes de démo', href: '/admin/demo',          icon: ICONS.bell },
      { id: 'inviteTokens',  label: 'Invitations',      href: '/admin/invite-tokens', icon: ICONS.enrollments },
    ]},
    { id: 'commercial', label: 'Commercial', items: [
      { id: 'organizations', label: 'Organisations',         href: '/commercial',        icon: ICONS.tenants },
      { id: 'newOrg',        label: 'Nouvelle organisation', href: '/commercial/new',    icon: ICONS.enrollments },
      { id: 'agents',        label: 'Commerciaux',           href: '/commercial/agents', icon: ICONS.teachers },
    ]},
    { id: 'systeme', label: 'Système', items: [
      { id: 'audit',     label: 'Journal d’audit', href: '/admin/audit',     icon: ICONS.audit },
      { id: 'analytics', label: 'Analytique',      href: '/admin/analytics', icon: ICONS.audit },
    ]},
    { id: 'compte', label: 'Compte', items: [
      { id: 'profile', label: 'Profil', href: '/profile', icon: ICONS.branding },
    ]},
  ];
}
