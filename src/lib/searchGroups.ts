import {hrefFor} from './href'

export interface SearchHit {
	_id: string
	_type: string
	title: string
	href: string
	meta?: string
}

export interface SearchGroup {
	label: string
	type: string
	hits: SearchHit[]
	shown: number
	total: number
}

export interface GroupedSearch {
	query: string
	groups: SearchGroup[]
}

export interface SearchCatalogPayload {
	images?: SearchDoc[] | null
	documents?: SearchDoc[] | null
	quarterly?: SearchDoc[] | null
	research?: SearchDoc[] | null
	people?: SearchDoc[] | null
	places?: SearchDoc[] | null
	imageCount?: number | null
	documentCount?: number | null
	quarterlyCount?: number | null
	researchCount?: number | null
	peopleCount?: number | null
	placeCount?: number | null
}

type SearchDoc = {
	_id: string
	_type: string
	title?: string | null
	archiveId?: string | null
	newspaper?: string | null
	sourceKey?: string | null
	slug?: string | null
	firstName?: string | null
	lastName?: string | null
	name?: string | null
}

const ARCHIVE_ID_PATTERN = /^[A-Za-z]{1,8}\d+[A-Za-z0-9+-]*$/

function toHits(
	docs: SearchDoc[] | null | undefined,
	titleOf: (doc: SearchDoc) => string,
	metaOf?: (doc: SearchDoc) => string | null | undefined,
): SearchHit[] {
	return (docs ?? []).map((doc) => ({
		_id: doc._id,
		_type: doc._type,
		title: titleOf(doc),
		href: hrefFor({
			_id: doc._id,
			_type: doc._type,
			archiveId: doc.archiveId ?? undefined,
			slug: doc.slug ?? undefined,
		}),
		meta: metaOf?.(doc) ?? undefined,
	}))
}

function searchGroup(
	label: string,
	type: string,
	hits: SearchHit[],
	count: number | null | undefined,
): SearchGroup {
	const shown = hits.length
	return {
		label,
		type,
		hits,
		shown,
		total: typeof count === 'number' ? count : shown,
	}
}

/** Group GROQ hits and drop empty types. Archive-ID queries pin an exact image match first. */
export function groupSearchHits(
	rawQuery: string,
	result: SearchCatalogPayload | null | undefined,
): GroupedSearch {
	const query = rawQuery.trim()
	if (!query) return {query, groups: []}

	let images = toHits(
		result?.images,
		(doc) => doc.title ?? 'Untitled image',
		(doc) => doc.archiveId,
	)
	if (ARCHIVE_ID_PATTERN.test(query)) {
		images = [...images].sort((a, b) => {
			const aExact = a.meta?.toLowerCase() === query.toLowerCase() ? 0 : 1
			const bExact = b.meta?.toLowerCase() === query.toLowerCase() ? 0 : 1
			return aExact - bExact
		})
	}

	const groups = [
		searchGroup('Images', 'historicalImage', images, result?.imageCount),
		searchGroup(
			'Documents',
			'primarySource',
			toHits(result?.documents, (doc) => doc.title ?? 'Untitled', (doc) => doc.newspaper),
			result?.documentCount,
		),
		searchGroup(
			'Quarterly',
			'quarterlyArticle',
			toHits(
				result?.quarterly,
				(doc) => doc.title ?? 'Untitled',
				(doc) => [doc.archiveId, doc.sourceKey].filter(Boolean).join(' · '),
			),
			result?.quarterlyCount,
		),
		searchGroup(
			'Research',
			'researchArticle',
			toHits(result?.research, (doc) => doc.title ?? 'Untitled'),
			result?.researchCount,
		),
		searchGroup(
			'People',
			'person',
			toHits(
				result?.people,
				(doc) => [doc.firstName, doc.lastName].filter(Boolean).join(' ') || 'Unnamed',
			),
			result?.peopleCount,
		),
		searchGroup(
			'Places',
			'place',
			toHits(result?.places, (doc) => doc.name ?? 'Unnamed'),
			result?.placeCount,
		),
	].filter((group) => group.hits.length > 0)

	return {query, groups}
}
