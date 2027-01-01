import {defineQuery} from 'groq'
import {sanityClient} from 'sanity:client'

import type {NavColumn, NavItem, NavLink, NavSubLink, SiteNavigation} from './nav'
import {isNavLink, isNavMenu} from './nav'
import {
	SITE_NAVIGATION_PRIMARY_LINKS,
	SITE_NAVIGATION_SECONDARY_LINKS,
} from './navFallback'

export type {NavColumn, NavItem, NavLink, NavMenu, NavSubLink, SiteNavigation} from './nav'
export {isNavLink, isNavMenu} from './nav'

export const SITE_NAVIGATION_QUERY = defineQuery(/* groq */ `
	*[_id == "siteNavigation"][0]{
		primaryLinks[]{
			_key,
			_type,
			label,
			href,
			kind,
			columns[]{
				_key,
				_type,
				heading,
				links[]{_key, _type, label, href}
			},
			children[]{_key, _type, label, href}
		},
		secondaryLinks[]{
			_key,
			_type,
			label,
			href,
			kind,
			columns[]{
				_key,
				_type,
				heading,
				links[]{_key, _type, label, href}
			},
			children[]{_key, _type, label, href}
		}
	}
`)

function asSubLinks(value: unknown): NavSubLink[] {
	if (!Array.isArray(value)) return []
	const links: NavSubLink[] = []
	for (const item of value) {
		if (!item || typeof item !== 'object') continue
		const record = item as Record<string, unknown>
		if (typeof record.label !== 'string' || typeof record.href !== 'string') {
			continue
		}
		links.push({
			_key: typeof record._key === 'string' ? record._key : record.href,
			label: record.label,
			href: record.href,
		})
	}
	return links
}

function asColumns(value: unknown): NavColumn[] {
	if (!Array.isArray(value)) return []
	const columns: NavColumn[] = []
	for (const item of value) {
		if (!item || typeof item !== 'object') continue
		const record = item as Record<string, unknown>
		const links = asSubLinks(record.links)
		if (links.length === 0) continue
		const heading =
			typeof record.heading === 'string' && record.heading.trim().length > 0
				? record.heading.trim()
				: undefined
		columns.push({
			_key:
				typeof record._key === 'string'
					? record._key
					: (heading ?? links[0]?.href ?? 'column'),
			heading,
			links,
		})
	}
	return columns
}

function asNavItems(value: unknown, fallback: NavItem[]): NavItem[] {
	if (!Array.isArray(value) || value.length === 0) return fallback
	const items: NavItem[] = []
	for (const item of value) {
		if (!item || typeof item !== 'object') continue
		const record = item as Record<string, unknown>
		if (typeof record.label !== 'string') continue

		let columns = asColumns(record.columns)
		if (columns.length === 0) {
			const children = asSubLinks(record.children)
			if (children.length > 0) {
				columns = [
					{
						_key:
							typeof record._key === 'string'
								? `${record._key}-col`
								: `${record.label}-col`,
						links: children,
					},
				]
			}
		}

		const isMenu =
			record._type === 'navMenu' ||
			(Array.isArray(record.columns) && columns.length > 0) ||
			(Array.isArray(record.children) && columns.length > 0)

		if (isMenu) {
			if (columns.length === 0) continue
			items.push({
				_key:
					typeof record._key === 'string' ? record._key : record.label,
				label: record.label,
				columns,
			})
			continue
		}

		if (typeof record.href !== 'string') continue
		items.push({
			_key: typeof record._key === 'string' ? record._key : record.href,
			label: record.label,
			href: record.href,
			kind: record.kind === 'search' ? 'search' : 'page',
		})
	}
	return items.length > 0 ? items : fallback
}

export async function getSiteNavigation(): Promise<SiteNavigation> {
	try {
		const doc = await sanityClient.fetch(SITE_NAVIGATION_QUERY)
		return {
			primaryLinks: asNavItems(
				doc?.primaryLinks,
				SITE_NAVIGATION_PRIMARY_LINKS,
			),
			secondaryLinks: asNavItems(
				doc?.secondaryLinks,
				SITE_NAVIGATION_SECONDARY_LINKS,
			),
		}
	} catch (error) {
		console.error(
			'[siteNavigation] Sanity fetch failed; using fallback links',
			error,
		)
		return {
			primaryLinks: SITE_NAVIGATION_PRIMARY_LINKS,
			secondaryLinks: SITE_NAVIGATION_SECONDARY_LINKS,
		}
	}
}

/** Header items: page leaves and menus; exclude Search leaves. */
export function pageLinks(items: NavItem[]): NavItem[] {
	return items.filter((item) => !isNavLink(item) || item.kind !== 'search')
}

/** Flat page links for footer: leaves + menu column links; no Search. */
export function flattenPageLinks(items: NavItem[]): NavLink[] {
	const links: NavLink[] = []
	for (const item of items) {
		if (isNavMenu(item)) {
			for (const column of item.columns) {
				for (const child of column.links) {
					links.push({
						_key: child._key,
						label: child.label,
						href: child.href,
						kind: 'page',
					})
				}
			}
			continue
		}
		if (item.kind === 'search') continue
		links.push(item)
	}
	return links
}

export function hasSearchControl(items: NavItem[]): boolean {
	return items.some((item) => isNavLink(item) && item.kind === 'search')
}

export function searchHref(items: NavItem[]): string {
	const search = items.find(
		(item) => isNavLink(item) && item.kind === 'search',
	)
	return search && isNavLink(search) ? search.href : '/search'
}
