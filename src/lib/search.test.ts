import {readFileSync} from 'node:fs'

import {describe, expect, test} from 'bun:test'

import {groupSearchHits} from './searchGroups'

const searchQuerySource = readFileSync(new URL('./search.ts', import.meta.url), 'utf8')

describe('groupSearchHits', () => {
	test('returns no groups for a blank query', () => {
		expect(groupSearchHits('  ', {images: [{_id: '1', _type: 'historicalImage'}]})).toEqual({
			query: '',
			groups: [],
		})
	})

	test('omits empty types and maps titles, hrefs, and meta', () => {
		const grouped = groupSearchHits('paoli', {
			images: [{_id: 'i1', _type: 'historicalImage', title: 'Station', archiveId: 'MF37'}],
			documents: [
				{
					_id: 'd1',
					_type: 'primarySource',
					title: 'Deed',
					archiveId: '941',
					newspaper: 'Local',
				},
			],
			quarterly: [],
			research: [{_id: 'r1', _type: 'researchArticle', title: 'Sioux', slug: 'my-people-the-sioux'}],
			people: [{_id: 'p1', _type: 'person', firstName: 'John', lastName: 'Croasdale', slug: 'p1'}],
			places: [{_id: 'l1', _type: 'location', name: 'Paoli', slug: 'l1'}],
		})
		expect(grouped.query).toBe('paoli')
		expect(grouped.groups.map((group) => group.label)).toEqual([
			'Images',
			'Documents',
			'Research',
			'People',
			'Places',
		])
		expect(grouped.groups[0]?.hits[0]).toEqual({
			_id: 'i1',
			_type: 'historicalImage',
			title: 'Station',
			href: '/images/MF37',
			meta: 'MF37',
		})
		expect(grouped.groups[1]?.hits[0]?.meta).toBe('Local')
		expect(grouped.groups[2]?.hits[0]?.href).toBe('/research/my-people-the-sioux')
		expect(grouped.groups[3]?.hits[0]?.title).toBe('John Croasdale')
		expect(grouped.groups[3]?.hits[0]?.href).toBe('/people/p1')
		expect(grouped.groups[4]?.hits[0]?.title).toBe('Paoli')
		expect(grouped.groups[4]?.hits[0]?.href).toBe('/places/l1')
	})

	test('shows the Quarterly archiveId and sourceKey as meta', () => {
		const grouped = groupSearchHits('Q16,1,2', {
			quarterly: [
				{
					_id: 'q1',
					_type: 'quarterlyArticle',
					title: 'The Upper Main Line Area, an Introduction to its History',
					slug: 'the-upper-main-line-area-an-introduction-to-its-history',
					archiveId: 'Q16,1,2',
					sourceKey: 'v16n1p002',
				},
			],
		})
		expect(grouped.groups.map((group) => group.label)).toEqual(['Quarterly'])
		expect(grouped.groups[0]?.hits[0]?.meta).toBe('Q16,1,2 · v16n1p002')
		expect(grouped.groups[0]?.hits[0]?.href).toBe(
			'/quarterly/the-upper-main-line-area-an-introduction-to-its-history',
		)
	})

	test('pins an exact Archive ID image match first', () => {
		const grouped = groupSearchHits('MF37', {
			images: [
				{_id: 'a', _type: 'historicalImage', title: 'Other', archiveId: 'MF01'},
				{_id: 'b', _type: 'historicalImage', title: 'Exact', archiveId: 'MF37'},
			],
		})
		expect(grouped.groups[0]?.hits.map((hit) => hit.meta)).toEqual(['MF37', 'MF01'])
	})

	test('keeps the true match total when a group is capped', () => {
		const images = Array.from({length: 12}, (_, index) => ({
			_id: `i${index}`,
			_type: 'historicalImage' as const,
			title: `Image ${index}`,
			archiveId: `MF${index}`,
		}))
		const grouped = groupSearchHits('paoli', {images, imageCount: 593})
		expect(grouped.groups[0]?.shown).toBe(12)
		expect(grouped.groups[0]?.total).toBe(593)
	})

	test('keeps the shared total when a group is complete', () => {
		const grouped = groupSearchHits('wilson', {
			documents: [{_id: 'd1', _type: 'primarySource', title: 'Letter', archiveId: 'DOC001'}],
			documentCount: 1,
		})
		expect(grouped.groups[0]?.shown).toBe(1)
		expect(grouped.groups[0]?.total).toBe(1)
	})
})

describe('SEARCH_CATALOG_QUERY', () => {
	test('counts each type with the same filter as the sliced list', () => {
		const filters = [
			['images', 'imageCount', 'IMAGE_SEARCH_FILTER'],
			['documents', 'documentCount', 'DOCUMENT_SEARCH_FILTER'],
			['quarterly', 'quarterlyCount', 'QUARTERLY_SEARCH_FILTER'],
			['research', 'researchCount', 'RESEARCH_SEARCH_FILTER'],
			['people', 'peopleCount', 'PEOPLE_SEARCH_FILTER'],
			['places', 'placeCount', 'PLACE_SEARCH_FILTER'],
		] as const

		for (const [listKey, countKey, filter] of filters) {
			expect(searchQuerySource).toContain(`"${listKey}": *[\${${filter}}]`)
			expect(searchQuerySource).toContain(`"${countKey}": count(*[\${${filter}}])`)
		}
	})

	test('keeps the public incoming-link filter on the People count', () => {
		expect(searchQuerySource).toContain('HAS_PUBLIC_INCOMING')
		expect(searchQuerySource).toMatch(
			/PEOPLE_SEARCH_FILTER[\s\S]*HAS_PUBLIC_INCOMING/,
		)
		expect(searchQuerySource).toContain('"peopleCount": count(*[${PEOPLE_SEARCH_FILTER}])')
	})
})
