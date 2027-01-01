import {defineQuery} from 'groq'
import {sanityClient} from 'sanity:client'

import {ENTITY_SLUG, HAS_PUBLIC_INCOMING} from './groq'
import {SEARCH_RESULT_LIMIT} from './limits'
import {groupSearchHits, type GroupedSearch} from './searchGroups'

export type {GroupedSearch, SearchHit} from './searchGroups'

const IMAGE_SEARCH_FILTER = /* groq */ `_type == "historicalImage" && (archiveId match $exact || title match $q || archiveId match $q)`
const DOCUMENT_SEARCH_FILTER = /* groq */ `_type == "primarySource" && (archiveId match $exact || title match $q)`
const QUARTERLY_SEARCH_FILTER = /* groq */ `_type == "quarterlyArticle" && (archiveId match $exact || title match $q || sourceKey match $exact || slug.current match $exact)`
const RESEARCH_SEARCH_FILTER = /* groq */ `_type == "researchArticle" && (title match $q || archiveId match $exact)`
const PEOPLE_SEARCH_FILTER = /* groq */ `_type == "person" && (firstName match $q || lastName match $q) && ${HAS_PUBLIC_INCOMING}`
const PLACE_SEARCH_FILTER = /* groq */ `_type in ["township", "location"] && name match $q`

export const SEARCH_CATALOG_QUERY = defineQuery(/* groq */ `{
	"images": *[${IMAGE_SEARCH_FILTER}] | order(title asc)[0...${SEARCH_RESULT_LIMIT}]{
		_id, _type, title, archiveId
	},
	"imageCount": count(*[${IMAGE_SEARCH_FILTER}]),
	"documents": *[${DOCUMENT_SEARCH_FILTER}] | order(title asc)[0...${SEARCH_RESULT_LIMIT}]{
		_id, _type, title, archiveId, newspaper
	},
	"documentCount": count(*[${DOCUMENT_SEARCH_FILTER}]),
	"quarterly": *[${QUARTERLY_SEARCH_FILTER}] | order(title asc)[0...${SEARCH_RESULT_LIMIT}]{
		_id, _type, title, "slug": slug.current, archiveId, sourceKey
	},
	"quarterlyCount": count(*[${QUARTERLY_SEARCH_FILTER}]),
	"research": *[${RESEARCH_SEARCH_FILTER}] | order(title asc)[0...${SEARCH_RESULT_LIMIT}]{
		_id, _type, title, "slug": slug.current, archiveId
	},
	"researchCount": count(*[${RESEARCH_SEARCH_FILTER}]),
	"people": *[${PEOPLE_SEARCH_FILTER}] | order(lastName asc)[0...${SEARCH_RESULT_LIMIT}]{
		_id, _type, firstName, lastName, "slug": ${ENTITY_SLUG}
	},
	"peopleCount": count(*[${PEOPLE_SEARCH_FILTER}]),
	"places": *[${PLACE_SEARCH_FILTER}] | order(name asc)[0...${SEARCH_RESULT_LIMIT}]{
		_id, _type, name, "slug": ${ENTITY_SLUG}
	},
	"placeCount": count(*[${PLACE_SEARCH_FILTER}])
}`)

export async function searchCatalog(rawQuery: string): Promise<GroupedSearch> {
	const query = rawQuery.trim()
	if (!query) return groupSearchHits(query, null)

	const result = await sanityClient.fetch(SEARCH_CATALOG_QUERY, {
		q: `*${query}*`,
		exact: query,
	})
	return groupSearchHits(query, result)
}
