# Search on the public site

Collection and search pages are **URL-first** (`GET /search?q=`, `GET /images?township=&location=&subject=&decade=&photographer=&sort=&page=`). They do not use TanStack Query or SWR.

## Today

- Header search posts to `/search`.
- GROQ `match` groups hits as Images, Documents, Quarterly, Research, People, and Places.
- `/search` group headings show the true match total, e.g. `Images (6 results)` or `Documents (1 result)`. Each type still lists at most 12 hits (`SEARCH_RESULT_LIMIT`); capped groups say `shown of total`, e.g. `Images (12 of 593 results)`.
- Archive ID-shaped queries are sorted to the top of Images.
- People hits exclude name-index stubs with no public incoming links (`HAS_PUBLIC_INCOMING` existence check, not a full reverse-link count).
- Facets on `/images` and `/documents` run GROQ on the server (`prerender = false`): township (Tredyffrin/Easttown first), place (images), subject (fuzzy tags last), decade, photographer (images; case-insensitive string match, `photographer=unattributed` for missing/empty), and image sort. Identical facet URLs may be absorbed at the edge (`s-maxage` / `stale-while-revalidate`).
- `/organizations` is also SSR (`prerender = false`) with URL-first `q` (name), `kind` (`business` | `organization`), `subject` (category `_id` on the entity), `letter` (A–Z / `#`), and `page`. It lists both `organization` and `business` documents.
- `/properties` is SSR with URL-first `q` (historical name), `type` (`propertyType`), `township`, `letter`, and `page`.
- `/research` accepts URL-first `q` (title), `township`, and `subject` (category `_id`).
- `/families` is a static A–Z index of `familyLine` documents; detail pages list publicly linked people.
- Photographer remains a free-text string on `historicalImage`. A later Studio migration may replace it with a `photographer` document reference; until then the public facet normalizes casing in the dropdown only.
- Image, people, place, subject, organization, property, and family **detail** HTML is prerendered at build. Document and research details are SSR (`/documents/*`, `/research/*`).
- People `/people/:slug`, places `/places/:slug`, subjects `/subjects/:slug`, organizations `/organizations/:slug`, properties `/properties/:slug`, and families `/families/:slug` prefer `slug.current` and fall back to `_id`. Images and documents stay on `archiveId`.

## Pagefind

[Pagefind](https://pagefind.app/) can index prerendered detail HTML in `dist/`. Do not add it yet — keep URL-first GROQ search for Archive IDs and grouped types. When added, mount it on `/search` alongside GROQ for body text.

Do not add TanStack Query, SWR, or a React search island unless header typeahead starts issuing many overlapping client requests.
