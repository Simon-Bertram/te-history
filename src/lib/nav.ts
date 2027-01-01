export interface NavLink {
	_key: string
	label: string
	href: string
	kind: 'page' | 'search'
}

export interface NavSubLink {
	_key: string
	label: string
	href: string
}

export interface NavColumn {
	_key: string
	heading?: string
	links: NavSubLink[]
}

export interface NavMenu {
	_key: string
	label: string
	columns: NavColumn[]
}

export type NavItem = NavLink | NavMenu

export function isNavMenu(item: NavItem): item is NavMenu {
	return 'columns' in item
}

export function isNavLink(item: NavItem): item is NavLink {
	return 'href' in item && !('columns' in item)
}

export interface SiteNavigation {
	primaryLinks: NavItem[]
	secondaryLinks: NavItem[]
}
